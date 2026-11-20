import { expect, test } from '@playwright/test'
import { assertE2EBaseline, E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    closeOpenApplications,
    foundryConfig,
    loginAndJoinWorld,
    openEffectsTab,
} from '../../shared/fixtures/foundry'

for (const role of ['gm', 'player'] as const) {
    test(`E2E-034 · ${role} removes only the Item linked to a deleted summon marker`, async ({
        page: gm,
        browser,
    }, testInfo) => {
        const playerContext = role === 'player' ? await browser.newContext() : null
        const player = playerContext ? await playerContext.newPage() : null
        const actingPage = player ?? gm
        const diagnostics: string[] = []
        const mismatchMessage =
            'Der Gegenstand stimmt nicht mit dem Beschwörungseffekt überein. Bitte die Spielleitung prüfen lassen.'
        let expectingMismatch = false
        let actorId = ''
        try {
            await loginAndJoinWorld(gm)
            await assertE2EBaseline(gm)
            if (player)
                await loginAndJoinWorld(player, {
                    ...foundryConfig,
                    username: E2E_BASELINE.users.player,
                })
            for (const page of [gm, ...(player ? [player] : [])]) {
                page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
                page.on('console', (message) => {
                    if (page === actingPage && expectingMismatch && message.type() === 'error') {
                        const text = message.text().trim()
                        if (
                            text === mismatchMessage ||
                            text.startsWith(
                                `ILARIS | Error deleting item: Error: ${mismatchMessage}`,
                            )
                        )
                            return
                    }
                    if (['error', 'warning'].includes(message.type()))
                        diagnostics.push(`${message.type()}: ${message.text()}`)
                })
            }

            // Fixture setup uses the real summon helper; the deletion under test
            // is performed solely with the visible Actor sheet's trash control.
            actorId = await gm.evaluate(() => foundry.utils.randomID())
            const fixture = await gm.evaluate(
                async ({ id, playerName, baselineName }) => {
                    const baseline = game.actors.getName(baselineName) as any
                    const owner = game.users.getName(playerName)
                    const pack = game.packs.get('Ilaris.liturgien-und-mirakel')
                    const spell = (await pack.getDocuments()).find(
                        (item: any) => item.name === 'Segen der Heiligen Ardare',
                    )
                    if (!baseline || !owner || !spell) throw new Error('E2E summon fixture missing')
                    const data = baseline.toObject()
                    data._id = id
                    data.name = `E2E marker deletion ${id}`
                    data.ownership = { default: 0, [owner.id]: 3 }
                    data.effects = []
                    const actor = await game.actors.documentClass.create(data, {
                        keepId: true,
                        keepEmbeddedIds: true,
                    })
                    const unrelatedId = actor.items.contents[0]?.id
                    if (!unrelatedId) throw new Error('Missing unrelated Item')
                    const { summonItemFromPreEffect } =
                        await import('/systems/Ilaris/scripts/effects/pre-effects/summoned-items.js')
                    const pairs = []
                    for (let index = 0; index < 3; index++) {
                        const applicationId = foundry.utils.randomID()
                        const item = await summonItemFromPreEffect({
                            targetActor: actor,
                            caster: actor,
                            spellItem: spell,
                            preEffect: spell.system.preEffects[0],
                            effectiveDuration: 16,
                            maechtigeQs: 0,
                            preEffectIndex: 0,
                            applicationId,
                        })
                        const marker = actor.effects.find(
                            (entry: any) => entry.flags?.ilaris?.applicationId === applicationId,
                        )
                        if (!item || !marker) throw new Error('Could not set up linked summon')
                        pairs.push({ itemId: item.id, markerId: marker.id })
                    }
                    return { name: actor.name, unrelatedId, pairs }
                },
                {
                    id: actorId,
                    playerName: E2E_BASELINE.users.player,
                    baselineName: E2E_BASELINE.actors.allCapabilities,
                },
            )
            if (player)
                await expect
                    .poll(() =>
                        player.evaluate((id) => Boolean(game.actors.get(id)?.isOwner), actorId),
                    )
                    .toBe(true)

            const { actorWindow, section } = await openEffectsTab(actingPage, fixture.name)
            const [first, second, missing] = fixture.pairs
            for (const { markerId } of fixture.pairs)
                await expect(
                    section.locator(`tr.effekt-row[data-itemid="${markerId}"]`),
                ).toBeVisible()
            await actorWindow.screenshot({ path: testInfo.outputPath('summon-markers-before.png') })
            const removeMarker = (markerId: string) =>
                section.locator(
                    `[data-action="itemDelete"][data-itemclass="effect"][data-itemid="${markerId}"]`,
                )
            await expect(removeMarker(first.markerId)).toBeVisible()
            await removeMarker(first.markerId).click()
            await expect(
                section.locator(`tr.effekt-row[data-itemid="${first.markerId}"]`),
            ).toHaveCount(0)
            await expect(
                section.locator(`tr.effekt-row[data-itemid="${second.markerId}"]`),
            ).toBeVisible()
            await expect
                .poll(() =>
                    gm.evaluate(
                        ({ id, first, second, missing, unrelatedId }) => {
                            const actor = game.actors.get(id)
                            return {
                                firstItem: actor.items.has(first.itemId),
                                firstMarker: actor.effects.has(first.markerId),
                                secondItem: actor.items.has(second.itemId),
                                secondMarker: actor.effects.has(second.markerId),
                                missingItem: actor.items.has(missing.itemId),
                                missingMarker: actor.effects.has(missing.markerId),
                                unrelated: actor.items.has(unrelatedId),
                            }
                        },
                        { id: actorId, first, second, missing, unrelatedId: fixture.unrelatedId },
                    ),
                )
                .toEqual({
                    firstItem: false,
                    firstMarker: false,
                    secondItem: true,
                    secondMarker: true,
                    missingItem: true,
                    missingMarker: true,
                    unrelated: true,
                })

            // Prepare the specified already-deleted-Item case, then exercise the
            // real effect-tab action rather than invoking the lifecycle directly.
            await gm.evaluate(
                async ({ id, itemId }) => {
                    await game.actors.get(id).deleteEmbeddedDocuments('Item', [itemId])
                },
                { id: actorId, itemId: missing.itemId },
            )
            await expect(removeMarker(missing.markerId)).toBeVisible()
            await removeMarker(missing.markerId).click()
            await expect(
                section.locator(`tr.effekt-row[data-itemid="${missing.markerId}"]`),
            ).toHaveCount(0)
            await expect(
                section.locator(`tr.effekt-row[data-itemid="${second.markerId}"]`),
            ).toBeVisible()
            await expect
                .poll(() =>
                    gm.evaluate(
                        ({ id, second, missing, unrelatedId }) => {
                            const actor = game.actors.get(id)
                            return [
                                actor.items.has(second.itemId),
                                actor.effects.has(second.markerId),
                                actor.effects.has(missing.markerId),
                                actor.items.has(unrelatedId),
                            ]
                        },
                        { id: actorId, second, missing, unrelatedId: fixture.unrelatedId },
                    ),
                )
                .toEqual([true, true, false, true])

            // An Item at the original ID with different provenance must not be
            // deleted; exercise the real control and the visible repair message.
            await gm.evaluate(
                async ({ id, itemId }) => {
                    await game.actors.get(id).items.get(itemId).update({
                        'flags.ilaris.applicationId': 'e2e-different-application',
                    })
                },
                { id: actorId, itemId: second.itemId },
            )
            await expect
                .poll(() =>
                    actingPage.evaluate(
                        ({ id, itemId }) =>
                            game.actors.get(id).items.get(itemId).flags.ilaris.applicationId,
                        { id: actorId, itemId: second.itemId },
                    ),
                )
                .toBe('e2e-different-application')
            expectingMismatch = true
            await removeMarker(second.markerId).click()
            await expect(actingPage.locator('#notifications')).toContainText(mismatchMessage)
            await expect(
                section.locator(`tr.effekt-row[data-itemid="${second.markerId}"]`),
            ).toBeVisible()
            await expect
                .poll(() =>
                    gm.evaluate(
                        ({ id, second }) => {
                            const actor = game.actors.get(id)
                            return [
                                actor.items.has(second.itemId),
                                actor.effects.has(second.markerId),
                            ]
                        },
                        { id: actorId, second },
                    ),
                )
                .toEqual([true, true])
            expectingMismatch = false
            await actorWindow.locator('nav [data-tab="kampf"]').click()
            await expect(
                actorWindow.locator(`section.tab.kampf [data-itemid="${second.itemId}"]`).first(),
            ).toBeVisible()
            await expect(
                actorWindow.locator(`section.tab.kampf [data-itemid="${first.itemId}"]`),
            ).toHaveCount(0)
            await actorWindow.screenshot({ path: testInfo.outputPath('summon-item-after.png') })
        } finally {
            await runE2ECleanups([
                { name: 'close sheets', run: () => closeOpenApplications(actingPage) },
                {
                    name: 'delete test-owned Actor',
                    run: () =>
                        gm.evaluate(async (id) => {
                            if (id) await game.actors.get(id)?.delete()
                        }, actorId),
                },
                { name: 'close player session', run: () => playerContext?.close() },
                {
                    name: 'browser diagnostics',
                    run: () => {
                        const warnings = diagnostics
                            .filter((entry) => entry.startsWith('warning: '))
                            .map((entry) => entry.slice(9))
                        expect([
                            ...diagnostics.filter((entry) => !entry.startsWith('warning: ')),
                            ...classifyUIRuntimeDiagnostics(warnings).unexpected,
                        ]).toEqual([])
                    },
                },
            ])
        }
    })
}
