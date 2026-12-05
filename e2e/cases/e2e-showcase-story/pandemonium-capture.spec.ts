/** Recorded showcase of the authored Pandämonium spell, with visible Foundry controls. */
import { expect, test, type Page } from '@playwright/test'
import {
    openChatSidebar,
    openSpellDialog,
    enableTargetSelectionForTest,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'
import { dragSceneToken } from '../../shared/fixtures/token-movement'

async function moveShowcaseRegion(page: Page, regionId: string, delta: { x: number; y: number }) {
    const readShape = () =>
        page.evaluate((id) => {
            const shape = (canvas.scene?.regions.get(id) as any)?.shapes?.[0]
            return shape ? { x: shape.x, y: shape.y, radius: shape.radius } : null
        }, regionId)
    const before = await readShape()
    if (!before) throw new Error('Region shape missing')
    await page.evaluate(async ({ x, y }) => canvas.animatePan({ x, y, scale: 1 }), before)
    await page.locator('#scene-controls button.layer[data-control="regions"]').first().click()
    await page
        .locator('#scene-controls-tools button.tool[data-tool="ilarisZoneAdministration"]')
        .first()
        .click()
    const manager = page.locator('.zone-administration-dialog').last()
    await expect(manager).toBeVisible()
    await manager.locator(`[data-zone-id="${regionId}"] [data-action="selectZone"]`).click()
    await expect
        .poll(() => page.evaluate((id) => canvas.regions?.get(id)?.controlled, regionId))
        .toBe(true)
    await manager.locator('.window-header [data-action="close"]').click()
    await page.locator('#scene-controls-tools button.tool[data-tool="select"]').first().click()
    await expect
        .poll(() => page.evaluate((id) => canvas.regions?.get(id)?.isInteractable, regionId))
        .toBe(true)
    // The manager pans to the selection; wait for its camera animation to settle.
    await page.waitForTimeout(2000)
    const points = await page.evaluate(
        ({ before, delta }) => {
            const transform = canvas.stage.worldTransform
            const start = transform.apply({ x: before.x, y: before.y - before.radius / 2 })
            const end = transform.apply({
                x: before.x + delta.x,
                y: before.y - before.radius / 2 + delta.y,
            })
            return { start: { x: start.x, y: start.y }, end: { x: end.x, y: end.y } }
        },
        { before, delta },
    )
    await page.mouse.move(points.start.x, points.start.y)
    await page.mouse.down()
    await page.mouse.move(points.end.x, points.end.y, { steps: 20 })
    await page.mouse.up()
    await expect
        .poll(readShape)
        .toEqual({ x: before.x + delta.x, y: before.y + delta.y, radius: before.radius })
    const after = await readShape()
    await page.waitForTimeout(2000)
    await page.reload()
    await page.waitForFunction(() => typeof game !== 'undefined' && game.ready && canvas.ready)
    await expect.poll(readShape).toEqual(after)
    return { before, after }
}

test('Pandämonium: platzieren, Zone verschieben und Bewegung prüfen', async ({ browser }) => {
    test.setTimeout(180000)
    const context = await browser.newContext({
        viewport: { width: 1366, height: 768 },
        recordVideo: { dir: '.tmp/showcase-story-pand', size: { width: 1366, height: 768 } },
    })
    const page = await context.newPage()
    let snapshot: any
    let setting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
    let toolclips: boolean | undefined
    let regionId: string | undefined
    try {
        await page.goto('http://127.0.0.1:30152')
        await page.waitForURL(/\/(join|game)/)
        if (page.url().includes('/join')) {
            await page
                .locator('select[name="userid"]')
                .selectOption({ label: process.env.E2E_FOUNDRY_USER ?? 'e2e-gm' })
            if (process.env.E2E_FOUNDRY_PASSWORD)
                await page.locator('input[name="password"]').fill(process.env.E2E_FOUNDRY_PASSWORD)
            await page.locator('button[type="submit"], input[type="submit"]').first().click()
        }
        await page.waitForURL(/\/game/)
        await page.waitForFunction(() => typeof game !== 'undefined' && game.ready && canvas.ready)
        const acknowledge = page.getByRole('button', { name: /Verstanden/ })
        if (await acknowledge.isVisible().catch(() => false)) await acknowledge.click()
        snapshot = await page.evaluate(() => {
            if (game.world.id !== 'ilaris-showcase-story' || !game.user.isGM)
                throw new Error('Wrong showcase world or user')
            const scene = canvas.scene as any
            const caster = game.actors.getName('Mira – Zauberin') as any
            const target = game.actors.getName('Ardo – Ziel') as any
            const casterToken = scene?.tokens.find((t: any) => t.actorId === caster?.id)
            const targetToken = scene?.tokens.find((t: any) => t.actorId === target?.id)
            const spell = caster?.items.find((i: any) => i.name === 'Pandämonium')
            if (
                !casterToken ||
                !targetToken ||
                !spell ||
                scene.flags?.Ilaris?.showcaseOwner !== 'e2e-showcase-story'
            )
                throw new Error('Showcase fixture missing')
            return {
                sceneId: scene.id,
                casterId: caster.id,
                targetId: target.id,
                casterTokenId: casterToken.id,
                targetTokenId: targetToken.id,
                spellUuid: spell.uuid,
                casterSystem: caster.toObject().system,
                targetPosition: {
                    x: targetToken.x,
                    y: targetToken.y,
                    rotation: targetToken.rotation,
                },
                targetEffectIds: target.effects.map((e: any) => e.id),
                regionIds: scene.regions.map((r: any) => r.id),
                messageIds: game.messages.map((m: any) => m.id),
                paused: game.paused,
            }
        })
        expect(snapshot.targetPosition.rotation).toBe(0)
        if (snapshot.paused) await page.evaluate(() => game.togglePause(false, { broadcast: true }))
        toolclips = await page.evaluate(async () => {
            const previous = game.settings.get('core', 'showToolclips') as boolean
            await game.settings.set('core', 'showToolclips', false)
            return previous
        })
        setting = await enableTargetSelectionForTest(page)
        await openChatSidebar(page)
        await page.evaluate(async (id) => {
            const token = canvas.tokens.get(id)
            await canvas.animatePan({ x: token.center.x + 500, y: token.center.y, scale: 0.8 })
        }, snapshot.targetTokenId)
        await page.waitForTimeout(2500)
        // Open through the directory and actual sheet controls, with no API fallback.
        await page.locator('[data-tab="actors"]').first().click()
        await page
            .locator('.directory-item, li.actor, [data-document-id]')
            .filter({ hasText: 'Mira – Zauberin' })
            .first()
            .dblclick()
        const sheet = page
            .locator('.window-app, .application')
            .filter({ hasText: 'Mira – Zauberin' })
            .last()
        await expect(sheet).toBeVisible()
        await openSpellDialog(sheet, 'Pandämonium')
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        await page.waitForTimeout(2500)
        await sheet.locator('.window-header button').last().click()
        const point = { x: 140, y: 400 }
        await dialog.locator('button[data-action="placeZone"]').click()
        await page.waitForFunction(() => Boolean((canvas.regions as any)?._placementContext))
        await page.mouse.move(point.x, point.y, { steps: 20 })
        await page.waitForTimeout(1500)
        await page.mouse.click(point.x, point.y)
        await expect(dialog).toContainText('Zone platziert')
        // Fix only the random draw during the cast, preserving the authored spell and displayed modifiers.
        await page.evaluate(() => {
            ;(window as any).__showcasePandDice = CONFIG.Dice.randomUniform
            CONFIG.Dice.randomUniform = () => 0.01
        })
        await page.waitForTimeout(1500)
        await dialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        await page.waitForFunction(
            ({ uuid, before }) =>
                Array.from(canvas.scene.regions).some(
                    (r: any) => !before.includes(r.id) && r.flags?.Ilaris?.zone?.spellUuid === uuid,
                ),
            { uuid: snapshot.spellUuid, before: snapshot.regionIds },
        )
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = (window as any).__showcasePandDice
            delete (window as any).__showcasePandDice
        })
        regionId = await page.evaluate(
            ({ uuid, before }) =>
                (Array.from(canvas.scene.regions) as any[]).find(
                    (r) => !before.includes(r.id) && r.flags?.Ilaris?.zone?.spellUuid === uuid,
                ).id,
            { uuid: snapshot.spellUuid, before: snapshot.regionIds },
        )
        await dialog.locator('.window-header button').last().click()
        if (await acknowledge.isVisible().catch(() => false)) await acknowledge.click()
        await page.waitForTimeout(3000)
        const moved = await moveShowcaseRegion(page, regionId!, { x: 100, y: 0 })
        console.log('Verified Region geometry before and after reload:', JSON.stringify(moved))
        if (await acknowledge.isVisible().catch(() => false)) await acknowledge.click()
        await page.waitForTimeout(2500)
        await openChatSidebar(page)
        await page.locator('#scene-controls button.layer[data-control="tokens"]').first().click()
        const destination = await page.evaluate(
            ({ tokenId, id }) => {
                const token = canvas.tokens.get(tokenId)
                return { x: token.center.x, y: token.center.y + canvas.grid.size }
            },
            { tokenId: snapshot.targetTokenId, id: regionId },
        )
        await dragSceneToken(page, snapshot.targetTokenId, destination)
        await expect
            .poll(() =>
                page.evaluate(
                    (id) => canvas.scene.tokens.get(id).getCenterPoint().y,
                    snapshot.targetTokenId,
                ),
            )
            .toBeCloseTo(destination.y, 0)
        await expect
            .poll(() =>
                page.evaluate((id) => canvas.scene.tokens.get(id).rotation, snapshot.targetTokenId),
            )
            .toBe(0)
        const prompt = page
            .locator(
                `.resist-button[data-pre-effect-data*="${regionId}"][data-pre-effect-data*="${snapshot.targetTokenId}"]`,
            )
            .last()
        await expect(prompt).toBeVisible()
        await expect(prompt).toHaveText('Widerstand leisten (GE)')
        await page.screenshot({ path: '.tmp/showcase-story-pand/outcome.png' })
        await page.waitForTimeout(8000)
    } finally {
        if (snapshot && !page.isClosed()) {
            await page.evaluate(
                async ({ snap }) => {
                    if ((window as any).__showcasePandDice)
                        CONFIG.Dice.randomUniform = (window as any).__showcasePandDice
                    const scene = game.scenes.get(snap.sceneId)
                    const ownedRegions = scene.regions
                        .filter(
                            (r: any) =>
                                !snap.regionIds.includes(r.id) &&
                                r.flags?.Ilaris?.zone?.spellUuid === snap.spellUuid,
                        )
                        .map((r: any) => r.id)
                    if (ownedRegions.length)
                        await scene.deleteEmbeddedDocuments('Region', ownedRegions)
                    // Deleting the Region removes its own effects asynchronously; do not race that cleanup.
                    await scene.tokens.get(snap.targetTokenId).update(snap.targetPosition)
                    await game.actors
                        .get(snap.casterId)
                        .update({ system: snap.casterSystem }, { diff: false, recursive: false })
                    const messages = game.messages
                        .filter((m: any) => !snap.messageIds.includes(m.id))
                        .map((m: any) => m.id)
                    if (messages.length) await ChatMessage.deleteDocuments(messages)
                    if (game.paused !== snap.paused)
                        await game.togglePause(snap.paused, { broadcast: true })
                },
                { snap: snapshot },
            )
            await expect
                .poll(() =>
                    page.evaluate(
                        (id) => canvas.scene.tokens.get(id).rotation,
                        snapshot.targetTokenId,
                    ),
                )
                .toBe(snapshot.targetPosition.rotation)
        }
        if (setting) await restoreFoundrySetting(page, setting)
        if (toolclips !== undefined)
            await page.evaluate(
                (value) => game.settings.set('core', 'showToolclips', value),
                toolclips,
            )
        await context.close()
    }
})
