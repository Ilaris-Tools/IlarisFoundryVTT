/** Record the actual Pestgestank flow in the dedicated showcase world. */
import { expect, test } from '@playwright/test'
import {
    openActorSheet,
    openChatSidebar,
    openSpellDialog,
    enableTargetSelectionForTest,
    restoreFoundrySetting,
    dismissBreakingChangeDialogIfPresent,
} from '../../shared/fixtures/foundry'

test('showcase: Tlalucs Odem trifft Ardo', async ({ browser }) => {
    test.setTimeout(120000)
    const context = await browser.newContext({
        viewport: { width: 1366, height: 768 },
        recordVideo: { dir: '.tmp/showcase-story-tlaluc', size: { width: 1366, height: 768 } },
    })
    const page = await context.newPage()
    let setting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
    let baseline:
        | {
              sceneId: string
              itemUuid: string
              targetId: string
              regions: string[]
              effects: string[]
              messages: string[]
              asp: number
              health: any
              skillId: string
              skillFw: number
              attributes: Record<string, number>
          }
        | undefined
    let paused: boolean | undefined
    try {
        await page.goto('http://127.0.0.1:30152')
        await page.waitForURL(/\/(join|game)/)
        if (page.url().includes('/join')) {
            await page
                .locator('select[name="userid"]')
                .selectOption({ label: process.env.E2E_FOUNDRY_USER ?? 'e2e-gm' })
            if (process.env.E2E_FOUNDRY_PASSWORD)
                await page.locator('input[type="password"]').fill(process.env.E2E_FOUNDRY_PASSWORD)
            await page.locator('button[type="submit"], input[type="submit"]').first().click()
        }
        await page.waitForURL(/\/game/)
        await page.waitForFunction(
            () => (globalThis as any).game?.ready && (globalThis as any).canvas?.ready,
        )
        await dismissBreakingChangeDialogIfPresent(page)
        console.log(
            'LEVEL BACKGROUND',
            await page.evaluate(async () => {
                if (game.world.id !== 'ilaris-showcase-story' || !game.user.isGM)
                    throw new Error('Wrong world')
                const scene = canvas.scene as any
                const level = scene.levels.contents[0]
                if (!level || scene.name !== 'Vorführung – Zauberzonen')
                    throw new Error('Showcase level missing')
                const { serializeDefaultDamageTypes } =
                    await import('/systems/Ilaris/scripts/settings/damage-types.js')
                const types = serializeDefaultDamageTypes()
                if (!types.includes('TRUE_DAMAGE'))
                    throw new Error('Default damage types missing TRUE_DAMAGE')
                await game.settings.set('Ilaris', 'damageTypes', types)
                const original = game.actors.getName('HatAlles') as any
                const target = game.actors.getName('Ardo – Ziel') as any
                if (!original || !target) throw new Error('Showcase health baseline missing')
                await target.update({
                    'system.gesundheit': foundry.utils.deepClone(
                        original.toObject().system.gesundheit,
                    ),
                })
                await level.update({
                    'background.src': 'systems/Ilaris/assets/showcase-story/courtyard.png',
                })
                await canvas.draw()
                return {
                    level: level.toObject(),
                    texture: Boolean(
                        (canvas as any).primary?.background?.texture?.baseTexture?.valid,
                    ),
                }
            }),
        )
        baseline = await page.evaluate(() => {
            if (game.world.id !== 'ilaris-showcase-story' || !game.user.isGM)
                throw new Error('Wrong world or user')
            const caster = game.actors.getName('Mira – Zauberin') as any
            const target = game.actors.getName('Ardo – Ziel') as any
            const scene = canvas.scene as any
            const spell = caster?.items.find((i: any) => i.name === 'Tlalucs Odem Pestgestank')
            if (!caster || !target || !spell || scene?.name !== 'Vorführung – Zauberzonen')
                throw new Error('Showcase scene or actors missing')
            const skill = target.items.find(
                (i: any) => i.type === 'fertigkeit' && i.name === 'Selbstbeherrschung',
            )
            if (!skill) throw new Error('Ziel hat keine Selbstbeherrschung')
            const attributes = Object.fromEntries(
                [skill.system.attribut_0, skill.system.attribut_1, skill.system.attribut_2].map(
                    (key: string) => [key, target.toObject().system.attribute[key].wert],
                ),
            )
            ;(window as any).__showcaseOriginalDice = CONFIG.Dice.randomUniform
            return {
                sceneId: scene.id,
                itemUuid: spell.uuid,
                targetId: target.id,
                regions: scene.regions.map((r: any) => r.id),
                effects: target.effects.map((e: any) => e.id),
                messages: game.messages.contents.map((m: any) => m.id),
                asp: caster.system.abgeleitete.asp_stern,
                health: foundry.utils.deepClone(target.toObject().system.gesundheit),
                skillId: skill.id,
                skillFw: skill.toObject().system.fw,
                attributes,
            }
        })
        console.log(
            'BACKGROUND',
            await page.evaluate(() => ({
                scene: canvas.scene?.toObject().background,
                texture: Boolean((canvas as any).primary?.background?.texture),
                primary: (canvas as any).primary?.background?.texture?.baseTexture?.valid,
                image: (canvas as any).primary?.background?.texture?.src,
            })),
        )
        await page.evaluate(async ({ targetId, skillId, attributes }) => {
            const target = game.actors.get(targetId) as any
            await target.update(
                Object.fromEntries(
                    Object.keys(attributes).map((key) => ['system.attribute.' + key + '.wert', 8]),
                ),
            )
            await target.items.get(skillId).update({ 'system.fw': 4 })
            const skill = target.items.get(skillId)
            if (Number(skill.system.pwt) >= 15)
                throw new Error('Zähigkeit-Probenwert ist für die geplante Gegenprobe zu hoch')
        }, baseline)
        paused = await page.evaluate(() => game.paused)
        if (paused) {
            await page.keyboard.press('Space')
            await expect.poll(() => page.evaluate(() => game.paused)).toBe(false)
        }
        setting = await enableTargetSelectionForTest(page)
        await openChatSidebar(page)
        await page.evaluate(async () => {
            const caster = canvas.tokens.placeables.find(
                (t: any) => t.actor?.name === 'Mira – Zauberin',
            )
            const target = canvas.tokens.placeables.find(
                (t: any) => t.actor?.name === 'Ardo – Ziel',
            )
            if (!caster || !target) throw new Error('Showcase tokens missing')
            caster.control({ releaseOthers: true })
            await canvas.animatePan({
                x: (caster.center.x + target.center.x) / 2,
                y: caster.center.y,
                scale: 1,
            })
        })
        await page.waitForTimeout(4000)
        const sheet = await openActorSheet(page, 'Mira – Zauberin')
        await openSpellDialog(sheet, 'Tlalucs Odem Pestgestank')
        const cast = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(cast).toBeVisible()
        await page.waitForTimeout(4000)
        await sheet.locator('.window-header button').last().click()
        await cast.locator('button[data-action="placeZone"]').click()
        await page.waitForFunction(() => Boolean((canvas.regions as any)?._placementContext))
        await page.evaluate(async () => {
            const app = Array.from((foundry.applications as any).instances.values()).find(
                (a: any) => a.element?.classList.contains('uebernatuerlich-dialog'),
            ) as any
            await app.minimize()
        })
        const points = await page.evaluate(() => {
            const caster = canvas.tokens.placeables.find(
                (t: any) => t.actor?.name === 'Mira – Zauberin',
            )
            const target = canvas.tokens.placeables.find(
                (t: any) => t.actor?.name === 'Ardo – Ziel',
            )
            const transform = canvas.stage.worldTransform
            return {
                from: transform.apply({ x: caster.center.x, y: caster.center.y - 250 }),
                to: transform.apply({ x: target.center.x + 80, y: target.center.y }),
            }
        })
        await dismissBreakingChangeDialogIfPresent(page)
        await page.mouse.move(points.from.x, points.from.y)
        await page.waitForTimeout(1500)
        await page.mouse.move(points.to.x, points.to.y, { steps: 35 })
        await page.waitForTimeout(4000)
        await page.screenshot({ path: '.tmp/showcase-story-tlaluc/placement.png' })
        await page.mouse.click(points.to.x, points.to.y)
        await page.evaluate(async () => {
            const app = Array.from((foundry.applications as any).instances.values()).find(
                (a: any) => a.element?.classList.contains('uebernatuerlich-dialog'),
            ) as any
            await app.maximize()
        })
        await expect(cast).toContainText('Zone platziert')
        await page.waitForTimeout(3000)
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })
        await cast.locator('[data-action="angreifen"]').click()
        await page.waitForFunction(
            (before) =>
                game.messages.contents.some(
                    (m: any) => !before.includes(m.id) && m.content?.includes('resist-button'),
                ),
            baseline.messages,
            { timeout: 20000 },
        )
        await cast.locator('.window-header button').last().click()
        await openChatSidebar(page)
        const prompt = page.locator('.chat-message .resist-button').last()
        await expect(prompt).toBeVisible({ timeout: 20000 })
        await page.waitForTimeout(5000)
        await prompt.click()
        const resistance = page.locator('.application.fertigkeit-dialog').last()
        await expect(resistance).toBeVisible()
        await expect(resistance).toContainText('Zähigkeit')
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.99
        })
        await expect(resistance.locator('input[id^="modifikator-"]')).toHaveValue('0')
        await page.waitForTimeout(4000)
        await resistance.locator('[data-action="previewClick"]').click()
        await expect(page.locator('.chat-message .ilaris-resist-result').last()).toContainText(
            'misslungen',
        )
        await page.waitForTimeout(5000)
        const effectId = await page
            .waitForFunction(({ targetId, effects }) => {
                const target = game.actors.get(targetId) as any
                return target?.effects.find((e: any) => !effects.includes(e.id))?.id ?? false
            }, baseline)
            .then((handle) => handle.jsonValue())
        await cast
            .locator('.window-header button')
            .last()
            .click()
            .catch(() => {})
        await resistance
            .locator('.window-header button')
            .last()
            .click()
            .catch(() => {})
        const target = await openActorSheet(page, 'Ardo – Ziel')
        await target.locator('nav [data-tab="effekte"]').click()
        const effect = target.locator(
            `section.tab.effekte tr.effekt-row[data-itemid="${effectId}"]`,
        )
        await expect(effect).toBeVisible()
        await expect(effect).toContainText(/Tlaluc|Pestgestank/i)
        await page.waitForTimeout(5000)
        await effect.locator('[data-action="itemEdit"]').click()
        const effectSheet = page
            .locator('.application')
            .filter({ has: page.locator('nav [data-tab="ilarisModifiers"]') })
            .last()
        await effectSheet.locator('nav [data-tab="ilarisModifiers"] ').click()
        const value = effectSheet.locator('input[name="system.ilarisModifiers.0.value"]')
        await expect(value).toHaveValue('-4')
        await value.scrollIntoViewIfNeeded()
        await expect(value).toBeInViewport()
        await page.screenshot({ path: '.tmp/showcase-story-tlaluc/effect-minus-four.png' })
        await page.waitForTimeout(8000)
    } finally {
        if (baseline)
            await page.evaluate(
                async ({
                    sceneId,
                    itemUuid,
                    targetId,
                    regions,
                    effects,
                    messages,
                    asp,
                    health,
                    skillId,
                    skillFw,
                    attributes,
                }) => {
                    CONFIG.Dice.randomUniform = (window as any).__showcaseOriginalDice
                    const scene = game.scenes.get(sceneId) as any
                    const createdRegions = scene.regions
                        .filter(
                            (r: any) =>
                                !regions.includes(r.id) &&
                                r.flags?.Ilaris?.zone?.spellUuid === itemUuid,
                        )
                        .map((r: any) => r.id)
                    if (createdRegions.length)
                        await scene.deleteEmbeddedDocuments('Region', createdRegions)
                    const actor = game.actors.get(targetId) as any
                    const createdEffects = actor.effects
                        .filter((e: any) => !effects.includes(e.id))
                        .map((e: any) => e.id)
                    if (createdEffects.length)
                        await actor.deleteEmbeddedDocuments('ActiveEffect', createdEffects)
                    await actor.update({ 'system.gesundheit': health })
                    await actor.items.get(skillId).update({ 'system.fw': skillFw })
                    await actor.update(
                        Object.fromEntries(
                            Object.entries(attributes).map(([key, value]) => [
                                'system.attribute.' + key + '.wert',
                                value,
                            ]),
                        ),
                    )
                    const createdMessages = game.messages.contents
                        .filter((m: any) => !messages.includes(m.id))
                        .map((m: any) => m.id)
                    if (createdMessages.length) await ChatMessage.deleteDocuments(createdMessages)
                    await (game.actors.getName('Mira – Zauberin') as any).update({
                        'system.abgeleitete.asp_stern': asp,
                    })
                },
                baseline,
            )
        if (setting) await restoreFoundrySetting(page, setting)
        if (paused !== undefined && (await page.evaluate(() => game.paused)) !== paused) {
            await page.keyboard.press('Space')
        }
        await context.close()
    }
})
