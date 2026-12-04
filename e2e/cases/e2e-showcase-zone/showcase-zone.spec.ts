/** Visible zone placement and its real initial-occupant resistance prompt. */
import { expect, test } from '@playwright/test'
import {
    loginAndJoinWorld,
    openActorSheet,
    openChatSidebar,
    openSpellDialog,
    enableTargetSelectionForTest,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

test('showcase: place a zone and trigger its occupant', async ({ browser }) => {
    test.setTimeout(120000)
    const context = await browser.newContext({
        viewport: { width: 1366, height: 768 },
        recordVideo: { dir: '.tmp/showcase-zone', size: { width: 1366, height: 768 } },
    })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
    })
    let ids:
        | {
              actorId: string
              itemUuid: string
              targetTokenId: string
              casterTokenId: string
              messageIds: string[]
          }
        | undefined
    let targetSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
    let wasPaused: boolean | undefined
    try {
        await loginAndJoinWorld(page)
        wasPaused = await page.evaluate(() => game.paused)
        if (wasPaused) {
            await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
            await page.keyboard.press('Space')
            await expect.poll(() => page.evaluate(() => game.paused)).toBe(false)
        }
        await openChatSidebar(page)
        targetSetting = await enableTargetSelectionForTest(page)
        ids = await page.evaluate(async () => {
            const original = game.actors.getName('HatAlles') as any
            const pack = game.packs.get('Ilaris.zauberspruche-und-rituale')
            const source = (await pack.getDocuments()).find(
                (entry: any) => entry.name === 'Wand aus Dornen',
            ) as any
            if (!original || !source || !canvas.scene)
                throw new Error('Showcase fixture unavailable')
            const data = original.toObject()
            delete data._id
            data.name = 'Zonenmagier'
            data.system.abgeleitete.asp_stern = 100
            const actor = await game.actors.documentClass.create(data)
            const spell = source.toObject()
            delete spell._id
            spell.name = 'Dornenkreis'
            spell.system.zone = {
                shape: 'circle',
                distance: 3,
                placement: { anchor: 'caster', pivot: 'center' },
                lifecycle: 'persistent',
                duration: { remaining: 4, originalValue: 4 },
                targeting: { includeCaster: false },
                trigger: {
                    triggerOnCreate: true,
                    onEnter: false,
                    onTurnStart: false,
                    onRoundStart: false,
                },
            }
            spell.system.preEffects = [
                {
                    baseDuration: 1,
                    instant: false,
                    changes: [],
                    avoidTest: { enabled: true, attribut: 'KO', diminishedOnly: false },
                },
            ]
            const [item] = await actor.createEmbeddedDocuments('Item', [spell])
            const x = canvas.dimensions.sceneX + canvas.grid.size * 6,
                y = canvas.dimensions.sceneY + canvas.grid.size * 6
            const tokens = await canvas.scene.createEmbeddedDocuments('Token', [
                { name: 'Zonenmagier', actorId: actor.id, actorLink: true, x, y },
                {
                    name: 'Ziel',
                    actorId: original.id,
                    actorLink: false,
                    x: x + canvas.grid.size,
                    y,
                },
            ])
            return {
                actorId: actor.id,
                itemUuid: item.uuid,
                casterTokenId: tokens.find((t: any) => t.name === 'Zonenmagier').id,
                targetTokenId: tokens.find((t: any) => t.name === 'Ziel').id,
                messageIds: game.messages.contents.map((m: any) => m.id),
            }
        })
        await page.evaluate(({ casterTokenId }) => {
            const token = canvas.tokens.get(casterTokenId)
            canvas.animatePan({ x: token.center.x, y: token.center.y, scale: 1 })
        }, ids)
        const sheet = await openActorSheet(page, 'Zonenmagier')
        await openSpellDialog(sheet, 'Dornenkreis')
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        await sheet.locator('.window-header button').last().click()
        await dialog.locator('button[data-action="placeZone"]').click()
        await page.waitForFunction(() => Boolean((canvas.regions as any)?._placementContext))
        await page.mouse.move(120, 400)
        await page.mouse.click(120, 400)
        await expect(dialog).toContainText('Zone platziert')
        await page.evaluate(() => {
            ;(window as any).__showcaseDice = CONFIG.Dice.randomUniform
            CONFIG.Dice.randomUniform = () => 0.01
        })
        await dialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        await page.waitForFunction(
            (uuid) =>
                Array.from(canvas.scene?.regions ?? []).some(
                    (r: any) => r.flags?.Ilaris?.zone?.spellUuid === uuid,
                ),
            ids.itemUuid,
        )
        await dialog.locator('.window-header button').last().click()
        await openChatSidebar(page)
        const fragment = encodeURIComponent(`\"targetTokenId\":\"${ids.targetTokenId}\"`)
        const prompt = page
            .locator(`.chat-message .resist-button[data-pre-effect-data*=\"${fragment}\"]`)
            .last()
        await expect(prompt).toBeVisible({ timeout: 15000 })
        await expect(prompt).toContainText(/Widerstand/i)
        await page.screenshot({ path: '.tmp/showcase-zone/outcome.png' })
        // Hold the verified result on screen for the video edit.
        await page.waitForTimeout(8000)
        expect(errors).toEqual([])
    } finally {
        if (ids)
            await page.evaluate(
                async ({ actorId, casterTokenId, targetTokenId, itemUuid, messageIds }) => {
                    CONFIG.Dice.randomUniform =
                        (window as any).__showcaseDice ?? CONFIG.Dice.randomUniform
                    const regions = Array.from(canvas.scene?.regions ?? [])
                        .filter((r: any) => r.flags?.Ilaris?.zone?.spellUuid === itemUuid)
                        .map((r: any) => r.id)
                    if (regions.length)
                        await canvas.scene.deleteEmbeddedDocuments('Region', regions)
                    const tokens = [casterTokenId, targetTokenId].filter((id) =>
                        canvas.scene?.tokens.has(id),
                    )
                    if (tokens.length) await canvas.scene.deleteEmbeddedDocuments('Token', tokens)
                    await game.actors.get(actorId)?.delete()
                    const messages = game.messages.contents
                        .filter((m: any) => !messageIds.includes(m.id))
                        .map((m: any) => m.id)
                    if (messages.length) await ChatMessage.deleteDocuments(messages)
                },
                ids,
            )
        if (targetSetting) await restoreFoundrySetting(page, targetSetting)
        if (wasPaused !== undefined && (await page.evaluate(() => game.paused)) !== wasPaused) {
            await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
            await page.keyboard.press('Space')
            await expect.poll(() => page.evaluate(() => game.paused)).toBe(wasPaused)
        }
        await context.close()
    }
})
