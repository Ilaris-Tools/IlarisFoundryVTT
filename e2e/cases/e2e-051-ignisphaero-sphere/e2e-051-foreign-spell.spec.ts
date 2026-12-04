/** Player spell damage against a GM-owned concentrating target. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    createE2ESession,
    loginAndJoinWorld,
    foundryConfig,
    openActorSheet,
    openSpellDialog,
    enableTargetSelectionForTest,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

test('player spell damage requests the GM fallback for an unowned target', async ({ browser }) => {
    test.setTimeout(120000)
    const session = await createE2ESession(browser)
    const gm = session.page
    const playerContext = await browser.newContext()
    const player = await playerContext.newPage()
    const diagnostics: string[] = []
    for (const [label, page] of [
        ['GM', gm],
        ['player', player],
    ] as const) {
        page.on('pageerror', (error) => diagnostics.push(`${label}: ${error.message}`))
        page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`${label}: ${message.text()}`)
        })
    }
    let setting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
    let weaponSnapshot: Array<{ _id: string; 'system.eigenschaften': unknown }> = []
    try {
        await assertE2EBaseline(gm)
        weaponSnapshot = await gm.evaluate(async () => {
            const actor = game.actors.getName('HatAlles') as any
            const changes = actor.items
                .filter((item: any) => item.type === 'nahkampfwaffe')
                .flatMap((item: any) => {
                    const value = foundry.utils.deepClone(item.system.eigenschaften)
                    const entries = Array.isArray(value) ? value : Object.values(value || {})
                    const filtered = entries.filter(
                        (entry: any) => (typeof entry === 'string' ? entry : entry?.key) !== 'Test',
                    )
                    return filtered.length === entries.length
                        ? []
                        : [{ _id: item.id, 'system.eigenschaften': value, filtered }]
                })
            if (changes.length)
                await actor.updateEmbeddedDocuments(
                    'Item',
                    changes.map(({ _id, filtered }: any) => ({
                        _id,
                        'system.eigenschaften': filtered,
                    })),
                )
            return changes.map(({ _id, ...rest }: any) => ({
                _id,
                'system.eigenschaften': rest['system.eigenschaften'],
            }))
        })
        await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
        setting = await enableTargetSelectionForTest(gm)
        const fixture = await gm.evaluate(async () => {
            const casterSource = game.actors.getName('HatAlles') as any
            const targetSource = game.actors.getName('Testlauf-Held') as any
            const user = game.users.getName('e2e-player') as any
            const scene = canvas.scene as any
            const baseToken = casterSource?.getActiveTokens()[0]?.document
            const spell = (
                await game.packs.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
            )?.find((item: any) => item.name === 'Fulminictus Donnerkeil') as any
            if (!casterSource || !targetSource || !user || !scene || !baseToken || !spell)
                throw new Error('Missing spell routing baseline')
            const cleanup = {
                actorIds: [] as string[],
                tokenIds: [] as string[],
                messageIds: [] as string[],
                hook: 0,
            }
            ;(window as any).__foreignSpellCleanup = cleanup
            cleanup.hook = Hooks.on('createChatMessage', (message: any) =>
                cleanup.messageIds.push(message.id),
            )
            const casterData = casterSource.toObject()
            delete casterData._id
            casterData.name = 'E2E fremder Zauber Angreifer'
            casterData.ownership = { default: 0, [user.id]: 3 }
            casterData.items = casterData.items.filter(
                (item: any) => !['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type),
            )
            const caster = (await Actor.create(casterData)) as any
            cleanup.actorIds.push(caster.id)
            await caster.update({ 'system.abgeleitete.asp_stern': 50 })
            const targetData = targetSource.toObject()
            delete targetData._id
            targetData.name = 'E2E fremdes Konzentrationsziel'
            targetData.ownership = { default: 0 }
            targetData.items = targetData.items.filter(
                (item: any) =>
                    !(item.type === 'talent' && item.name === 'Willenskraft') &&
                    !['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type),
            )
            const target = (await Actor.create(targetData)) as any
            cleanup.actorIds.push(target.id)
            const spellData = spell.toObject()
            delete spellData._id
            spellData.system.preEffects[0].changes[0].damageType = 'PROFAN'
            await caster.createEmbeddedDocuments('Item', [spellData])
            const tokens = await scene.createEmbeddedDocuments('Token', [
                {
                    name: caster.name,
                    actorId: caster.id,
                    actorLink: true,
                    x: baseToken.x + canvas.grid.size * 3,
                    y: baseToken.y,
                },
                {
                    name: target.name,
                    actorId: target.id,
                    actorLink: true,
                    x: baseToken.x + canvas.grid.size * 4,
                    y: baseToken.y,
                },
            ])
            cleanup.tokenIds.push(...tokens.map((token: any) => token.id))
            const [effect] = await target.createEmbeddedDocuments('ActiveEffect', [
                {
                    name: 'E2E fremde Konzentration',
                    disabled: false,
                    flags: {
                        ilaris: {
                            concentration: {
                                casterUuid: target.uuid,
                                applicationId: foundry.utils.randomID(),
                            },
                        },
                    },
                },
            ])
            return {
                targetId: target.id,
                effectId: effect.id,
                woundsBefore: Number(target.system.gesundheit.wunden),
            }
        })
        expect(await player.evaluate((id) => game.actors.get(id)?.isOwner, fixture.targetId)).toBe(
            false,
        )
        await player.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })
        const sheet = await openActorSheet(player, 'E2E fremder Zauber Angreifer')
        await openSpellDialog(sheet, 'Fulminictus Donnerkeil')
        const dialog = player.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        await dialog.locator('button[data-action="showNearby"]').click()
        const targets = player.locator('.target-selection-dialog').last()
        await expect(targets).toBeVisible()
        await targets
            .locator('.target-sel-row')
            .filter({ hasText: 'E2E fremdes Konzentrationsziel' })
            .first()
            .click()
        await targets.locator('button.submit').click()
        await dialog.locator('input[id^="modifikator-"]').fill('100')
        await dialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        const fallback = gm
            .locator('.application')
            .filter({ has: gm.locator('input[name="pw"]') })
            .last()
        await expect(fallback).toBeVisible({ timeout: 30000 })
        await expect(fallback).toContainText('keine Willenskraft')
        await fallback.locator('input[name="pw"]').fill('-100')
        await fallback.getByRole('button', { name: 'Probe öffnen' }).click()
        const check = gm
            .locator('.application.ilaris.fertigkeit-dialog')
            .filter({ hasText: 'Willenskraft' })
            .last()
        await expect(check).toBeVisible()
        const woundsAfter = await gm.evaluate(
            (id) => Number(game.actors.get(id)?.system.gesundheit.wunden),
            fixture.targetId,
        )
        expect(woundsAfter).toBeGreaterThanOrEqual(fixture.woundsBefore)
        await expect(check.locator('.modifier-item.difficulty')).toContainText(
            String(16 + 4 * (woundsAfter - fixture.woundsBefore)),
        )
        await check.locator('[data-action="previewClick"]').click()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ targetId, effectId }) =>
                        Boolean(game.actors.get(targetId)?.effects.get(effectId)),
                    fixture,
                ),
            )
            .toBe(false)
        expect(diagnostics).toEqual([])
    } finally {
        await runE2ECleanups([
            { name: 'player session', run: () => playerContext.close() },
            {
                name: 'restore baseline weapons',
                run: () =>
                    gm.evaluate(async (updates) => {
                        if (updates.length)
                            await game.actors
                                .getName('HatAlles')
                                ?.updateEmbeddedDocuments('Item', updates)
                    }, weaponSnapshot),
            },
            {
                name: 'owned documents',
                run: () =>
                    gm.evaluate(async () => {
                        const data = (window as any).__foreignSpellCleanup
                        if (!data) return
                        Hooks.off('createChatMessage', data.hook)
                        const tokens = data.tokenIds.filter((id: string) =>
                            canvas.scene?.tokens.get(id),
                        )
                        if (tokens.length)
                            await canvas.scene?.deleteEmbeddedDocuments('Token', tokens)
                        const actors = data.actorIds.filter((id: string) => game.actors.get(id))
                        if (actors.length) await Actor.deleteDocuments(actors)
                        const messages = data.messageIds.filter((id: string) =>
                            game.messages.get(id),
                        )
                        if (messages.length) await ChatMessage.deleteDocuments(messages)
                        delete (window as any).__foreignSpellCleanup
                    }),
            },
            {
                name: 'setting',
                run: () => (setting ? restoreFoundrySetting(gm, setting) : Promise.resolve()),
            },
            { name: 'baseline', run: () => assertE2EBaseline(gm) },
            { name: 'GM session', run: () => session.close() },
        ])
    }
})
