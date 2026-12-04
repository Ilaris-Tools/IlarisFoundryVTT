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

const CASTER_NAME = 'HatAlles'
const TARGET_NAME = 'Testlauf-Held'
const SPELL_NAME = 'Armatrutz'
const ARMATRUTZ_UUID = 'Compendium.Ilaris.zauberspruche-und-rituale.Item.Eeh413BFGJnq3QiV'

test.describe('E2E-046 · Armatrutz armor protection', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let casterSnapshot: ActorDefaultSnapshot | undefined
    let targetSnapshot: ActorDefaultSnapshot | undefined
    let targetSelectionSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let lepSystemSetting: import('../../shared/fixtures/foundry').FoundrySettingSnapshot | undefined
    let initialTargetEffectIds: string[] | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        casterSnapshot = undefined
        targetSnapshot = undefined
        targetSelectionSetting = undefined
        lepSystemSetting = undefined
        initialTargetEffectIds = undefined
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page)
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        lepSystemSetting = await setFoundrySettingForTest(page, 'Ilaris', 'lepSystem', false)
        casterSnapshot = await captureActorDefaultSnapshot(page, CASTER_NAME)
        targetSnapshot = await captureActorDefaultSnapshot(page, TARGET_NAME)
        initialTargetEffectIds = await page.evaluate(
            (name) =>
                Array.from(game.actors.getName(name)?.effects ?? []).map(
                    (effect: any) => effect.id,
                ),
            TARGET_NAME,
        )
        await page.evaluate(
            async ({ casterName, spellUuid }) => {
                const caster = game.actors.getName(casterName)
                const source = await foundry.utils.fromUuid(spellUuid)
                if (!caster || !source) throw new Error('Armatrutz source or caster is missing')
                const data = source.toObject()
                delete data._id
                await caster.createEmbeddedDocuments('Item', [data])
                await caster.update({ 'system.abgeleitete.asp_stern': 50 })
            },
            { casterName: CASTER_NAME, spellUuid: ARMATRUTZ_UUID },
        )
        await clearChatLog(page)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'remove target effects',
                run: () =>
                    initialTargetEffectIds
                        ? page.evaluate(
                              async ({ name, effectIds }) => {
                                  const actor = game.actors.getName(name)
                                  if (!actor) throw new Error(`Missing target actor ${name}`)
                                  const createdIds = Array.from(actor?.effects ?? [])
                                      .filter((effect: any) => !effectIds.includes(effect.id))
                                      .map((effect: any) => effect.id)
                                  if (createdIds.length)
                                      await actor?.deleteEmbeddedDocuments(
                                          'ActiveEffect',
                                          createdIds,
                                      )
                              },
                              { name: TARGET_NAME, effectIds: initialTargetEffectIds },
                          )
                        : Promise.resolve(),
            },
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'restore caster',
                run: () =>
                    casterSnapshot
                        ? restoreActorFromDefaultSnapshot(page, casterSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'restore target',
                run: () =>
                    targetSnapshot
                        ? restoreActorFromDefaultSnapshot(page, targetSnapshot)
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
                name: 'restore lep system',
                run: () =>
                    lepSystemSetting
                        ? restoreFoundrySetting(page, lepSystemSetting)
                        : Promise.resolve(),
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
    })

    test('casts Armatrutz through the dialog, raises WS*, and removes only its effect', async () => {
        const page = session!.page
        const baselineWsStern = await page.evaluate(
            (name) => Number(game.actors.getName(name)?.system?.abgeleitete?.ws_stern),
            TARGET_NAME,
        )

        const casterSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(casterSheet, SPELL_NAME)
        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(spellDialog).toBeVisible({ timeout: 15000 })

        await spellDialog.locator('button[data-action="showNearby"]').click()
        const targetDialog = page.locator('.target-selection-dialog').last()
        await expect(targetDialog).toBeVisible({ timeout: 5000 })
        await targetDialog
            .locator('.target-sel-row')
            .filter({ hasText: TARGET_NAME })
            .first()
            .click()
        await targetDialog.locator('button.submit').click()

        const neutralModifier = await page.evaluate(
            ({ casterName, spellName }) => {
                const spell = game.actors
                    .getName(casterName)
                    ?.items.find((item: any) => item.name === spellName)
                return -Number(spell?.system?.pw ?? 0)
            },
            { casterName: CASTER_NAME, spellName: SPELL_NAME },
        )
        const modifierInput = spellDialog.locator('input[id^="modifikator-"]')
        await modifierInput.fill(String(neutralModifier))
        await modifierInput.dispatchEvent('change')
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })

        const beforeChatCount = await page.evaluate(() => game.messages.contents.length)
        await spellDialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        await page.waitForFunction(
            (count) => game.messages.contents.length > count,
            beforeChatCount,
        )

        await page.waitForFunction(
            ({ name, spellName, initialIds }) => {
                const actor = game.actors.getName(name)
                return Array.from(actor?.effects ?? []).some(
                    (effect: any) =>
                        !initialIds.includes(effect.id) &&
                        effect.flags?.ilaris?.spellName === spellName,
                )
            },
            { name: TARGET_NAME, spellName: SPELL_NAME, initialIds: initialTargetEffectIds },
            { timeout: 20000 },
        )

        const effectState = await page.evaluate(
            ({ name, spellName }) => {
                const actor = game.actors.getName(name)
                const effect = Array.from(actor?.effects ?? []).find(
                    (entry: any) => entry.flags?.ilaris?.spellName === spellName,
                ) as any
                return {
                    id: effect?.id,
                    duration: effect?.system?.ilarisTiming?.remaining,
                    modifier: effect?.system?.ilarisModifiers?.[0],
                    wsStern: Number(actor?.system?.abgeleitete?.ws_stern),
                }
            },
            { name: TARGET_NAME, spellName: SPELL_NAME },
        )

        expect(effectState.id).toBeTruthy()
        expect(effectState.duration).toBe(64)
        expect(effectState.modifier).toMatchObject({ phase: 'prepare', target: 'rs', value: '1' })
        expect(effectState.wsStern).toBe(baselineWsStern + 1)

        await closeOpenApplications(page)
        const targetSheet = await openActorSheet(page, TARGET_NAME)
        await targetSheet.locator('nav [data-tab="effekte"]').click()
        const effectsTab = targetSheet.locator('section.tab.effekte')
        const effectRow = effectsTab.locator(`tr.effekt-row[data-itemid="${effectState.id}"]`)
        const effectLink = effectRow.locator(
            `[data-action="itemEdit"][data-itemid="${effectState.id}"]`,
        )
        await expect(effectLink).toBeVisible({ timeout: 10000 })
        const deleteButton = effectRow.locator(
            `[data-action="itemDelete"][data-itemid="${effectState.id}"]`,
        )
        await expect(deleteButton).toBeVisible({ timeout: 10000 })
        await deleteButton.click()
        await expect(effectRow).toHaveCount(0, { timeout: 10000 })
        await page.waitForFunction(
            ({ name, baseline }) =>
                Number(game.actors.getName(name)?.system?.abgeleitete?.ws_stern) === baseline,
            { name: TARGET_NAME, baseline: baselineWsStern },
        )
    })

    test('uses effective WS* for deterministic ordinary damage and restores the prior threshold', async () => {
        const state = await session!.page.evaluate(
            async ({ casterName, targetName, spellUuid }) => {
                const caster = game.actors.getName(casterName) as any
                const target = game.actors.getName(targetName) as any
                const spell = (await foundry.utils.fromUuid(spellUuid)) as any
                if (!caster || !target || !spell)
                    throw new Error('Armatrutz-Damage-Fixierung fehlt.')

                const preEffect = spell.system.preEffects?.[0]
                const [effect] = await ActiveEffect.createDocuments(
                    [
                        {
                            name: 'Armatrutz — E2E Schaden',
                            origin: caster.uuid,
                            system: {
                                ilarisSource: 'uebernatuerlich',
                                ilarisModifiers: foundry.utils.deepClone(preEffect.ilarisModifiers),
                                ilarisTiming: {
                                    durationType: 'ownerTurns',
                                    expiresOn: 'turnEnd',
                                    remaining: preEffect.baseDuration,
                                    originalValue: preEffect.baseDuration,
                                },
                            },
                            flags: {
                                ilaris: {
                                    sourceType: 'uebernatuerlich',
                                    spellName: spell.name,
                                    spellUuid: spell.uuid,
                                    sourceItemUuid: spell.uuid,
                                    casterUuid: caster.uuid,
                                },
                            },
                        },
                    ],
                    { parent: target },
                )
                const protectedWs = Number(target.system.abgeleitete.ws_stern)
                const woundsBefore = Number(target.system.gesundheit.wunden)
                const { _applyDamageDirectly } =
                    await import('/systems/Ilaris/scripts/combat/dialogs/shared-dialog-helpers.js')

                await _applyDamageDirectly(target, protectedWs, 'PROFAN', false, {})
                const protectedWounds = Number(target.system.gesundheit.wunden)
                await target.deleteEmbeddedDocuments('ActiveEffect', [effect.id])
                const restoredWs = Number(target.system.abgeleitete.ws_stern)
                await _applyDamageDirectly(target, protectedWs, 'PROFAN', false, {})

                return {
                    woundsBefore,
                    protectedWounds,
                    woundsAfterRemoval: Number(target.system.gesundheit.wunden),
                    protectedWs,
                    restoredWs,
                }
            },
            { casterName: CASTER_NAME, targetName: TARGET_NAME, spellUuid: ARMATRUTZ_UUID },
        )

        expect(state.protectedWs).toBe(state.restoredWs + 1)
        expect(state.protectedWounds).toBe(state.woundsBefore)
        expect(state.woundsAfterRemoval).toBe(state.woundsBefore + 1)
    })
})
