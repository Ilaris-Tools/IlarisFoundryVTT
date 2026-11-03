/**
 * E2E-047 · Corpofesso Gliederschmerz
 * @spec openspec/changes/redesign-corpofesso-periodic-exhaustion/specs/physical-exertion-effects/spec.md
 * @scenario Encounter owner phases, including phases without rolls
 */

import { expect, test } from '@playwright/test'
import { E2E_BASELINE, assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    openActorSheet,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

const CASTER_NAME = E2E_BASELINE.actors.allCapabilities
const TARGET_NAME = E2E_BASELINE.actors.hero
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'

async function rollPhysicalSkill(page: import('@playwright/test').Page) {
    await closeOpenApplications(page)
    const sheet = await openActorSheet(page, TARGET_NAME)
    await sheet.locator('nav [data-tab="fertigkeiten"]').click()
    const row = sheet
        .locator('section.tab.fertigkeiten tr.main-row')
        .filter({ hasText: 'Athletik' })
        .first()
    await expect(row).toBeVisible()
    await row.locator('[data-action="rollable"][data-rolltype="fertigkeit_diag"]').click()
    const dialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
    await expect(dialog).toBeVisible()
    await dialog.locator('select[id^="situation-"]').selectOption('koerperlicheAnstrengung')
    await dialog.locator('[data-action="previewClick"]').click()
}

async function effectState(page: import('@playwright/test').Page, effectId: string) {
    return page.evaluate(
        ({ actorName, id }) => {
            const actor = game.actors?.getName(actorName) as any
            const effect = actor?.effects.get(id)
            return {
                exhaustion: Number(actor?.system.gesundheit?.erschoepfung ?? 0),
                progress: effect?.system?.ilarisPhysicalExertion?.progress,
                interval: effect?.system?.ilarisPhysicalExertion?.interval,
            }
        },
        { actorName: TARGET_NAME, id: effectId },
    )
}

test.describe('E2E-047 · Corpofesso Gliederschmerz', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let casterSnapshot: ActorDefaultSnapshot
    let targetSnapshot: ActorDefaultSnapshot
    let targetEffectIdsBefore: string[] = []
    let targetSelectionSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | null =
        null
    let exhaustionBefore = 0
    let combatId = ''
    let tokenIds: string[] = []
    let previousActiveCombatIds: string[] = []
    let wasPaused = false
    let diagnostics: string[] = []

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('console', (message) => {
            if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text())
        })
        session.page.on('pageerror', (error) => diagnostics.push(error.stack || error.message))
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        const page = session!.page
        diagnostics = []
        combatId = ''
        tokenIds = []
        await assertE2EBaseline(page)
        await closeOpenApplications(page)
        await clearChatLog(page)
        casterSnapshot = await captureActorDefaultSnapshot(page, CASTER_NAME)
        targetSnapshot = await captureActorDefaultSnapshot(page, TARGET_NAME)
        targetEffectIdsBefore = await page.evaluate(
            (name) => game.actors?.getName(name)?.effects.map((effect: any) => effect.id) ?? [],
            TARGET_NAME,
        )
        await captureDiceRandomUniform(page)
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        const baseline = await page.evaluate(async (name) => {
            const actor = game.actors?.getName(name) as any
            if (!actor) throw new Error(`${name} fehlt.`)
            const paused = game.paused
            const activeCombatIds = game.combats.contents
                .filter((combat: any) => combat.active)
                .map((combat: any) => combat.id)
            // Set the source attribute so the live DH* interval survives Actor preparation.
            await actor.update({ 'system.attribute.KO.wert': 2 })
            if (Number(actor.system.abgeleitete.dh) !== 2)
                throw new Error('Corpofesso-Ziel hat nach Vorbereitung nicht DH* 2.')
            return {
                exhaustion: Number(actor.system.gesundheit.erschoepfung ?? 0),
                paused,
                activeCombatIds,
            }
        }, TARGET_NAME)
        exhaustionBefore = baseline.exhaustion
        wasPaused = baseline.paused
        previousActiveCombatIds = baseline.activeCombatIds
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'Corpofesso Encounter and tokens',
                run: () =>
                    page.evaluate(
                        async ({ ownedCombatId, ownedTokenIds, activeCombatIds, paused }) => {
                            const combat = game.combats?.get(ownedCombatId)
                            if (combat) await combat.delete()
                            const scene = canvas.scene
                            const existing = ownedTokenIds.filter((id) => scene?.tokens.get(id))
                            if (existing.length)
                                await scene.deleteEmbeddedDocuments('Token', existing)
                            if (activeCombatIds.length)
                                await Combat.updateDocuments(
                                    activeCombatIds.map((id) => ({ _id: id, active: true })),
                                )
                            if (game.paused !== paused) await game.togglePause(paused)
                        },
                        {
                            ownedCombatId: combatId,
                            ownedTokenIds: tokenIds,
                            activeCombatIds: previousActiveCombatIds,
                            paused: wasPaused,
                        },
                    ),
            },
            {
                name: 'Corpofesso Active Effects',
                run: () =>
                    page.evaluate(
                        async ({ name, baselineIds }) => {
                            const actor = game.actors?.getName(name)
                            if (!actor) throw new Error(`Actor not found: ${name}`)
                            const createdIds = actor.effects
                                .map((effect: any) => effect.id)
                                .filter((id: string) => !baselineIds.includes(id))
                            if (createdIds.length)
                                await actor.deleteEmbeddedDocuments('ActiveEffect', createdIds)
                        },
                        { name: TARGET_NAME, baselineIds: targetEffectIdsBefore },
                    ),
            },
            {
                name: 'Corpofesso target',
                run: () => restoreActorFromDefaultSnapshot(page, targetSnapshot),
            },
            {
                name: 'Corpofesso caster and Items',
                run: () => restoreActorFromDefaultSnapshot(page, casterSnapshot),
            },
            {
                name: 'target selection setting',
                run: () =>
                    targetSelectionSetting
                        ? restoreFoundrySetting(page, targetSelectionSetting)
                        : Promise.resolve(),
            },
            { name: 'dice source', run: () => restoreDiceRandomUniform(page) },
            { name: 'chat log', run: () => clearChatLog(page) },
            { name: 'canonical E2E baseline', run: () => assertE2EBaseline(page) },
        ])
        // The canonical HatAlles fixture has a weapon property named "Test";
        // opening its sheet emits this pre-existing data warning.
        expect(
            diagnostics.filter(
                (message) => message !== 'Waffeneigenschaft "Test" not found - skipping',
            ),
        ).toEqual([])
    })

    async function createEncounter(page: import('@playwright/test').Page, includeTarget: boolean) {
        const fixture = await page.evaluate(
            async ({ targetName, casterName, withTarget }) => {
                const target = game.actors?.getName(targetName)
                const caster = game.actors?.getName(casterName)
                const scene = canvas.scene
                if (!target || !caster || !scene) throw new Error('Encounter-Grundlage fehlt.')
                if (game.paused) await game.togglePause(false)
                const activeIds = game.combats.contents
                    .filter((combat: any) => combat.active)
                    .map((combat: any) => combat.id)
                if (activeIds.length)
                    await Combat.updateDocuments(
                        activeIds.map((id) => ({ _id: id, active: false })),
                    )
                const grid = canvas.grid.size
                const tokens = await scene.createEmbeddedDocuments('Token', [
                    {
                        actorId: target.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + grid * 14,
                        y: canvas.dimensions.sceneY + grid * 14,
                    },
                    {
                        actorId: caster.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + grid * 16,
                        y: canvas.dimensions.sceneY + grid * 14,
                    },
                ])
                const targetToken = tokens.find((token: any) => token.actorId === target.id)
                const casterToken = tokens.find((token: any) => token.actorId === caster.id)
                if (!targetToken || !casterToken) throw new Error('Encounter-Token fehlen.')
                const combat = await Combat.create({
                    name: 'E2E Corpofesso-Phasen',
                    scene: scene.id,
                    active: true,
                    round: 0,
                    turn: null,
                    flags: { Ilaris: { e2eCorpofesso: true } },
                })
                await combat.createEmbeddedDocuments('Combatant', [
                    ...(withTarget ? [{ tokenId: targetToken.id, initiative: 20 }] : []),
                    { tokenId: casterToken.id, initiative: 10 },
                ])
                ui.combat.viewed = combat
                ui.combat.render(true)
                return { id: combat.id, tokenIds: tokens.map((token: any) => token.id) }
            },
            { targetName: TARGET_NAME, casterName: CASTER_NAME, withTarget: includeTarget },
        )
        combatId = fixture.id
        tokenIds = fixture.tokenIds
        await closeOpenApplications(page)
        const combatTab = page.locator('#sidebar-tabs [data-tab="combat"]').first()
        await expect(combatTab).toBeVisible()
        await combatTab.click()
        return page.locator('#sidebar .combat-controls').last()
    }

    test('counts Encounter phases without rolls and ignores extra physical rolls', async () => {
        const page = session!.page
        const spellName = `E2E Corpofesso ${Date.now()}`
        await page.evaluate(
            async ({ actorName, packId, name }) => {
                const actor = game.actors?.getName(actorName) as any
                const source = (await game.packs?.get(packId)?.getDocuments())?.find(
                    (item: any) => item.name === 'Corpofesso Gliederschmerz',
                ) as any
                if (!actor || !source) throw new Error('Corpofesso oder Zauberer fehlt.')
                const itemSource = source.toObject()
                delete itemSource._id
                itemSource.name = name
                // MR routing is exercised by E2E-039; this case starts after a successful cast.
                delete itemSource.system.magicResistance
                await actor.createEmbeddedDocuments('Item', [itemSource])
            },
            { actorName: CASTER_NAME, packId: SPELL_PACK, name: spellName },
        )

        const casterSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(casterSheet, spellName)
        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await spellDialog.locator('[data-action="showNearby"]').click()
        const targetDialog = page.locator('.target-selection-dialog').last()
        await expect(targetDialog).toBeVisible()
        await targetDialog
            .locator('.target-sel-row')
            .filter({ hasText: TARGET_NAME })
            .first()
            .click()
        await targetDialog.locator('button.submit').click()
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await spellDialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()

        const effectId = await page.waitForFunction(
            ({ actorName, name }) =>
                Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).find(
                    (effect: any) => effect.flags?.ilaris?.spellName === name,
                )?.id,
            { actorName: TARGET_NAME, name: spellName },
        )
        const appliedId = (await effectId.jsonValue()) as string
        expect(await effectState(page, appliedId)).toEqual({
            exhaustion: exhaustionBefore,
            progress: 0,
            interval: 2,
        })

        const controls = await createEncounter(page, true)
        // A listed Combatant alone does not advance the effect.
        expect(await effectState(page, appliedId)).toMatchObject({ progress: 0 })
        await rollPhysicalSkill(page)
        expect(await effectState(page, appliedId)).toMatchObject({ progress: 0 })

        await closeOpenApplications(page)
        await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
        const startCombat = controls.locator('button[data-action="startCombat"]')
        await expect(startCombat).toBeVisible()
        await startCombat.click()
        await expect
            .poll(() => page.evaluate((id) => game.combats?.get(id)?.round, combatId))
            .toBe(1)
        await expect
            .poll(() => effectState(page, appliedId))
            .toMatchObject({
                exhaustion: exhaustionBefore,
                progress: 1,
            })

        await rollPhysicalSkill(page)
        await rollPhysicalSkill(page)
        expect(await effectState(page, appliedId)).toMatchObject({
            exhaustion: exhaustionBefore,
            progress: 1,
        })

        await closeOpenApplications(page)
        await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
        const nextTurn = controls.locator('button[data-action="nextTurn"]').last()
        await expect(nextTurn).toBeVisible()
        await nextTurn.click()
        await expect
            .poll(() => page.evaluate((id) => game.combats?.get(id)?.turn, combatId))
            .toBe(1)
        expect(await effectState(page, appliedId)).toMatchObject({ progress: 1 })
        await nextTurn.click()
        await expect
            .poll(() => effectState(page, appliedId))
            .toMatchObject({
                exhaustion: exhaustionBefore + 1,
                progress: 0,
            })

        await closeOpenApplications(page)
        const targetSheet = await openActorSheet(page, TARGET_NAME)
        await expect(targetSheet.locator('#lebensleiste .triStateBtn.state-2')).toHaveCount(
            exhaustionBefore + 1,
        )

        await closeOpenApplications(page)
        await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
        // Put the target between turns so its next entering phase is still
        // eligible for exertion before its final turn-end duration expiry.
        await nextTurn.click()
        await expect
            .poll(() => page.evaluate((id) => game.combats?.get(id)?.turn, combatId))
            .toBe(1)
        // Edge fixture: the target's next owner-turn start is its final active
        // exertion phase, followed by natural expiry at that turn's end.
        await page.evaluate(
            async ({ actorName, id }) => {
                const effect = game.actors?.getName(actorName)?.effects.get(id)
                if (!effect) throw new Error('Corpofesso-Effekt vor Ablauf fehlt.')
                await effect.update({
                    'system.ilarisPhysicalExertion.progress': 1,
                    'system.ilarisTiming.remaining': 1,
                })
            },
            { actorName: TARGET_NAME, id: appliedId },
        )
        await closeOpenApplications(page)
        await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
        await nextTurn.click()
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorName, id }) => {
                        const actor = game.actors?.getName(actorName) as any
                        return {
                            exhaustion: actor?.system.gesundheit?.erschoepfung,
                            effectExists: Boolean(actor?.effects.get(id)),
                        }
                    },
                    { actorName: TARGET_NAME, id: appliedId },
                ),
            )
            .toEqual({ exhaustion: exhaustionBefore + 2, effectExists: true })
        await nextTurn.click()
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorName, id }) => {
                        const actor = game.actors?.getName(actorName) as any
                        return {
                            exhaustion: actor?.system.gesundheit?.erschoepfung,
                            effectExists: Boolean(actor?.effects.get(id)),
                        }
                    },
                    { actorName: TARGET_NAME, id: appliedId },
                ),
            )
            .toEqual({ exhaustion: exhaustionBefore + 2, effectExists: false })
    })

    test('does not count an Encounter that omits the affected Actor', async () => {
        const page = session!.page
        const effectId = await page.evaluate(async (name) => {
            const actor = game.actors?.getName(name)
            if (!actor) throw new Error('Corpofesso-Ziel fehlt.')
            const created = await actor.createEmbeddedDocuments('ActiveEffect', [
                {
                    name: 'E2E Corpofesso ohne Combatant',
                    changes: [],
                    system: { ilarisPhysicalExertion: { interval: 1, progress: 0 } },
                },
            ])
            return created[0].id
        }, TARGET_NAME)

        const controls = await createEncounter(page, false)
        expect(await effectState(page, effectId)).toMatchObject({ progress: 0 })
        await controls.locator('button[data-action="startCombat"]').click()
        const nextTurn = controls.locator('button[data-action="nextTurn"]').last()
        await expect(nextTurn).toBeVisible()
        await nextTurn.click()
        await rollPhysicalSkill(page)
        expect(await effectState(page, effectId)).toMatchObject({
            exhaustion: exhaustionBefore,
            progress: 0,
        })
    })
})
