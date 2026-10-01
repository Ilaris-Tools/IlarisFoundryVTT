/**
 * E2E-028 – Pre-Effect: Buff ActiveEffect Creation
 *
 * @spec openspec/changes/add-pre-effect-e2e-tests/specs/pre-effect-e2e-tests/spec.md
 * @scenario Buff spell creates ActiveEffect on target
 * @scenario ActiveEffect contains all configured changes
 * @scenario ActiveEffect has correct base duration
 *
 * Verifies that casting a spell with a non-instant pre-effect:
 *   1. Creates an ActiveEffect on the target actor
 *   2. The effect has `system.ilarisTiming.durationType: "ownerTurns"`
 *   3. The effect's `changes` array contains the configured modifications
 *
 * Uses Axxeleratus. Processor tags AEs with flags.ilaris.sourceType = 'uebernatuerlich'
 * and flags.ilaris.spellName = spell name.
 */

import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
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
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const SPELL_NAME = 'Axxeleratus'

test.describe('E2E-028 · Pre-Effect Buff ActiveEffect Creation', () => {
    let snapshot: ActorDefaultSnapshot | undefined
    let targetSelectionSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let supernaturalStackingSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let initialEffectIds: string[] | undefined
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(() => {
        session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        snapshot = undefined
        targetSelectionSetting = undefined
        initialEffectIds = undefined
        supernaturalStackingSetting = undefined
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page).catch(() => {})
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        snapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        initialEffectIds = await page.evaluate(
            (name) =>
                Array.from(game.actors.getName(name)?.effects ?? []).map(
                    (effect: any) => effect.id,
                ),
            ACTOR_NAME,
        )

        await page.evaluate((name) => {
            const actor = game.actors.getName(name)
            return actor?.update({
                'system.abgeleitete.asp_stern': 50,
                'system.gesundheit.wunden': 0,
                'system.gesundheit.erschoepfung': 0,
            })
        }, ACTOR_NAME)

        await clearChatLog(page)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'restore actor',
                run: () =>
                    snapshot ? restoreActorFromDefaultSnapshot(page, snapshot) : Promise.resolve(),
            },
            {
                name: 'remove test effects',
                run: () =>
                    initialEffectIds
                        ? page.evaluate(
                              async ({ name, effectIds }) => {
                                  const actor = game.actors.getName(name)
                                  const createdEffectIds = Array.from(actor?.effects ?? [])
                                      .filter((effect: any) => !effectIds.includes(effect.id))
                                      .map((effect: any) => effect.id)
                                  if (createdEffectIds.length > 0) {
                                      await actor?.deleteEmbeddedDocuments(
                                          'ActiveEffect',
                                          createdEffectIds,
                                      )
                                  }
                              },
                              { name: ACTOR_NAME, effectIds: initialEffectIds },
                          )
                        : Promise.resolve(),
            },
            {
                name: 'restore target selection',
                run: () =>
                    targetSelectionSetting
                        ? restoreFoundrySetting(page, targetSelectionSetting)
                        : Promise.resolve(),
            },
            {
                name: 'restore stacking setting',
                run: () =>
                    supernaturalStackingSetting
                        ? restoreFoundrySetting(page, supernaturalStackingSetting)
                        : Promise.resolve(),
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
        ])
    })

    test('Buff spell creates ActiveEffect with correct properties', async () => {
        const page = session!.page
        const actorWindow = await openActorSheet(page, ACTOR_NAME)
        await openSpellDialog(actorWindow, SPELL_NAME)

        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(spellDialog).toBeVisible({ timeout: 15000 })

        await spellDialog.locator('button[data-action="showNearby"]').click()
        const targetDialog = page.locator('.target-selection-dialog').last()
        await expect(targetDialog).toBeVisible({ timeout: 5000 })
        const targetRow = targetDialog
            .locator('.target-sel-row')
            .filter({ hasText: ACTOR_NAME })
            .first()
        await targetRow.click()
        await targetDialog.locator('button.submit').click()

        const effectsBefore = await page.evaluate(
            ({ name, spellName }) => {
                const actor = game.actors.getName(name)
                if (!actor) return 0
                return actor.effects.filter(
                    (e: any) =>
                        e.flags?.ilaris?.spellName?.includes?.(spellName) ||
                        e.name?.includes?.(spellName),
                ).length
            },
            { name: ACTOR_NAME, spellName: SPELL_NAME },
        )

        const neutralMod = await page.evaluate(
            ({ name, spellName }) => {
                const actor = game.actors.getName(name)
                const spell = actor?.items.find((i: any) => i.name?.includes(spellName))
                const pw = spell?.system?.pw ?? 0
                return -pw
            },
            { name: ACTOR_NAME, spellName: SPELL_NAME },
        )

        const modInput = spellDialog.locator('input[id^="modifikator-"]')
        await modInput.fill(String(neutralMod))
        await modInput.dispatchEvent('change')

        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })

        const beforeCount = await page.evaluate(() => game.messages.contents.length)
        const rollButton = spellDialog.locator(
            '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
        )
        await rollButton.click()

        const chatIncreased = await page
            .waitForFunction((baseline) => game.messages.contents.length > baseline, beforeCount, {
                timeout: 4000,
            })
            .then(() => true)
            .catch(() => false)

        if (!chatIncreased) {
            await page.evaluate(() => {
                const node = document.querySelector(
                    '.application.uebernatuerlich-dialog .modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
                )
                node?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
            })
        }

        // ActiveEffect creation is fire-and-forget after the roll chat message.
        await page.waitForFunction(
            ({ name, spellName, before }) => {
                const actor = game.actors.getName(name)
                if (!actor) return false
                const count = actor.effects.filter(
                    (e: any) =>
                        e.flags?.ilaris?.spellName?.includes?.(spellName) ||
                        e.name?.includes?.(spellName),
                ).length
                return count > before
            },
            { name: ACTOR_NAME, spellName: SPELL_NAME, before: effectsBefore },
            { timeout: 20000 },
        )

        const effectInfo = await page.evaluate(
            async ({ name, spellName }) => {
                const actor = game.actors.getName(name)
                if (!actor) return null
                const matches = actor.effects.filter(
                    (e: any) =>
                        e.flags?.ilaris?.spellName?.includes?.(spellName) ||
                        e.name?.includes?.(spellName),
                )
                if (matches.length === 0) return null
                const latest = matches[matches.length - 1] as any
                const spell = await foundry.utils.fromUuid(latest.flags?.ilaris?.spellUuid)
                const source = Object.values(spell?.system?.preEffects ?? {})[0] as any
                const normalizeChange = (change: any) => ({
                    key: change.key ?? '',
                    mode:
                        typeof change.mode === 'number'
                            ? change.mode
                            : change.type === 'custom'
                              ? 10
                              : change.type === 'multiply'
                                ? 4
                                : change.type === 'override'
                                  ? 1
                                  : 2,
                    value: change.value ?? '0',
                    priority: change.priority ?? null,
                })
                return {
                    name: latest.name ?? '',
                    durationType: latest.system?.ilarisTiming?.durationType ?? null,
                    turns:
                        latest.duration?.turns ??
                        latest._source?.duration?.turns ??
                        latest._source?.duration?.value ??
                        null,
                    remaining: latest.system?.ilarisTiming?.remaining ?? null,
                    original: latest.system?.ilarisTiming?.originalValue ?? null,
                    changes: (latest._source?.changes ?? latest.changes ?? []).map(normalizeChange),
                    ilarisSource: latest.system?.ilarisSource ?? null,
                    ilarisModifiers: latest.system?.ilarisModifiers ?? [],
                    sourceType: latest.flags?.ilaris?.sourceType ?? null,
                    expectedChanges: (source?.changes ?? []).map(normalizeChange),
                    expectedIlarisModifiers: (source?.ilarisModifiers ?? []).map(
                        (modifier: any) => ({
                            phase: modifier.phase,
                            target: modifier.target,
                            value: modifier.value,
                            stacking: modifier.stacking,
                        }),
                    ),
                    expectedDuration: (source?.baseDuration ?? 0) + 1,
                }
            },
            { name: ACTOR_NAME, spellName: SPELL_NAME },
        )

        expect(effectInfo).not.toBeNull()
        expect(effectInfo!.name).toContain(SPELL_NAME)
        expect(effectInfo!.durationType).toBe('ownerTurns')
        expect(effectInfo!.ilarisSource).toBe('uebernatuerlich')
        expect(effectInfo!.sourceType).toBe('uebernatuerlich')
        expect(effectInfo!.changes).toEqual(effectInfo!.expectedChanges)
        expect(effectInfo!.ilarisModifiers).toEqual(
            expect.arrayContaining(effectInfo!.expectedIlarisModifiers),
        )
        expect(effectInfo!.turns).toBe(effectInfo!.expectedDuration)
        expect(effectInfo!.remaining).toBe(effectInfo!.expectedDuration)
        expect(effectInfo!.original).toBe(effectInfo!.expectedDuration)
    })

    test('materializes semantic amplification, keeps native changes, and redirects main attributes', async () => {
        const page = session!.page
        const effectData = await page.evaluate(async (actorName) => {
            const actor = game.actors.getName(actorName)
            const spell = actor?.items.find((item: any) => item.name?.includes('Axxeleratus'))
            if (!actor || !spell) throw new Error('Actor or Axxeleratus not found')
            const existingEffectIds = new Set(actor.effects.map((effect: any) => effect.id))

            const { createActiveEffectFromPreEffect } =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            await createActiveEffectFromPreEffect(
                actor,
                {
                    baseDuration: 3,
                    instant: false,
                    changes: [
                        {
                            key: 'system.attribute.GE.wert',
                            type: 'add',
                            value: '1',
                            amplifiedByMaechtigeMagie: true,
                            maechtigBonus: '+1',
                        },
                        {
                            key: 'system.modifikatoren.manuellermod',
                            type: 'add',
                            value: '2',
                        },
                    ],
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'at',
                            value: '2',
                            stacking: 'strongest-supernatural',
                            amplifiedByMaechtigeMagie: true,
                            maechtigBonus: '+1',
                            diminishedValue: '-2',
                            diminishedMaechtigBonus: '-1',
                        },
                    ],
                },
                actor,
                spell,
                3,
                2,
            )

            const latest = actor.effects.find((effect: any) => !existingEffectIds.has(effect.id))
            if (!latest) throw new Error('Materialized effect not found')
            return {
                changes: Array.from(latest.changes ?? latest._source?.changes ?? []).map(
                    (change: any) => ({ ...change }),
                ),
                ilarisModifiers: Array.from(latest.system?.ilarisModifiers ?? []).map(
                    (modifier: any) => ({ ...modifier }),
                ),
            }
        }, ACTOR_NAME)

        expect(effectData.changes).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    key: 'system.modifikatoren.manuellermod',
                    type: 'add',
                    value: 2,
                }),
            ]),
        )
        expect(effectData.changes).not.toEqual(
            expect.arrayContaining([expect.objectContaining({ key: 'system.attribute.GE.wert' })]),
        )
        expect(effectData.ilarisModifiers).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ target: 'ge', value: '1+1+1' }),
                expect.objectContaining({ target: 'at', value: '2+1+1' }),
            ]),
        )
    })

    // Existing actor and setting fixtures are sufficient; no new e2e/shared helper is needed.
    test('recasts retain in Ilaris mode, replace their whole source in Foundry mode, and resolve semantic MR', async () => {
        const page = session!.page
        supernaturalStackingSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'supernaturalEffectStacking',
            'ilaris',
        )

        const recastInfo = await page.evaluate(async (actorName) => {
            const actor = game.actors.getName(actorName)
            const spell = actor?.items.find((item: any) => item.name?.includes('Axxeleratus'))
            if (!actor || !spell) throw new Error('Actor or Axxeleratus not found')
            const { createActiveEffectFromPreEffect } =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            const { resolveIlarisModifiers } =
                await import('/systems/Ilaris/scripts/effects/utils/ilaris-modifier-resolver.js')
            const preEffect = {
                instant: false,
                changes: [],
                ilarisModifiers: [
                    {
                        phase: 'prepare',
                        target: 'mr',
                        value: '4',
                        stacking: 'strongest-supernatural',
                    },
                ],
            }
            const matching = () =>
                actor.effects.filter(
                    (effect: any) => effect.flags?.ilaris?.spellUuid === spell.uuid,
                )

            await createActiveEffectFromPreEffect(
                actor,
                preEffect,
                actor,
                spell,
                3,
                0,
                0,
                'ilaris-first',
            )
            await createActiveEffectFromPreEffect(
                actor,
                preEffect,
                actor,
                spell,
                3,
                0,
                0,
                'ilaris-second',
            )
            const ilarisCount = matching().filter(
                (effect: any) => effect.flags?.ilaris?.preEffectIndex === 0,
            ).length
            const ilarisMr = resolveIlarisModifiers({ actor, phase: 'prepare', target: 'mr' }).value

            await game.settings.set('Ilaris', 'supernaturalEffectStacking', 'foundry')
            await createActiveEffectFromPreEffect(
                actor,
                preEffect,
                actor,
                spell,
                4,
                0,
                0,
                'foundry-cast',
            )
            await createActiveEffectFromPreEffect(
                actor,
                preEffect,
                actor,
                spell,
                4,
                0,
                1,
                'foundry-cast',
            )
            const foundryReplacementCount = matching().length
            const foundryApplicationIds = matching().map(
                (effect: any) => effect.flags?.ilaris?.applicationId,
            )
            const foundryMr = resolveIlarisModifiers({
                actor,
                phase: 'prepare',
                target: 'mr',
            }).value

            return {
                ilarisCount,
                ilarisMr,
                foundryReplacementCount,
                foundryApplicationIds,
                foundryMr,
            }
        }, ACTOR_NAME)

        expect(recastInfo).toEqual({
            ilarisCount: 2,
            ilarisMr: 4,
            foundryReplacementCount: 2,
            foundryApplicationIds: ['foundry-cast', 'foundry-cast'],
            foundryMr: 8,
        })
    })
})
