/**
 * E2E-048 – concentration provenance survives a real cast and is cleaned up
 * by the normal player-facing interruption paths.
 *
 * @spec openspec/changes/add-concentration-lifecycle/specs/concentration-lifecycle/spec.md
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
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const SOURCE_SPELL_NAME = 'Axxeleratus'
const FLAG_KEY = 'e2eConcentrationLifecycle'

type Provenance = { casterUuid: string; applicationId: string }

async function prepareConcentrationSpell(page: import('@playwright/test').Page): Promise<string> {
    return page.evaluate(
        async ({ actorName, sourceSpellName, flagKey }) => {
            const actor = game.actors?.getName(actorName) as any
            const source = actor?.items.find(
                (item: any) =>
                    item.name?.includes(sourceSpellName) &&
                    Object.keys(item.system?.preEffects ?? {}).length > 0,
            )
            if (!actor || !source) throw new Error('E2E-Konzentrationszauber-Grundlage fehlt.')

            // Use the existing pre-effect spell directly: embedded Item
            // creation normalizes its ObjectField before the client can cast.
            await source.update({
                'system.requiresConcentration': true,
                [`flags.Ilaris.${flagKey}`]: true,
            })
            await actor.update({
                'system.abgeleitete.asp_stern': 50,
                'system.gesundheit.wunden': 0,
                'system.gesundheit.erschoepfung': 0,
            })
            const skillPack = game.packs?.get('Ilaris.fertigkeiten-und-talente') as any
            const willenskraftSource = (await skillPack?.getDocuments())?.find(
                (item: any) => item.type === 'talent' && item.name === 'Willenskraft',
            ) as any
            if (!willenskraftSource) throw new Error('E2E-Willenskraft-Grundlage fehlt.')
            const willenskraft = willenskraftSource.toObject()
            delete willenskraft._id
            willenskraft.flags ??= {}
            willenskraft.flags.Ilaris = { ...(willenskraft.flags.Ilaris || {}), [flagKey]: true }
            await actor.createEmbeddedDocuments('Item', [willenskraft])
            return source.name
        },
        {
            actorName: ACTOR_NAME,
            sourceSpellName: SOURCE_SPELL_NAME,
            flagKey: FLAG_KEY,
        },
    )
}

async function castConcentrationSpell(
    page: import('@playwright/test').Page,
    concentrationSpellName: string,
): Promise<Provenance> {
    const actorWindow = await openActorSheet(page, ACTOR_NAME)
    await openSpellDialog(actorWindow, concentrationSpellName)

    const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(spellDialog).toBeVisible({ timeout: 15000 })

    await spellDialog.locator('button[data-action="showNearby"]').click()
    const targetDialog = page.locator('.target-selection-dialog').last()
    await expect(targetDialog).toBeVisible({ timeout: 5000 })
    await targetDialog.locator('.target-sel-row').filter({ hasText: ACTOR_NAME }).first().click()
    await targetDialog.locator('button.submit').click()

    const modifier = spellDialog.locator('input[id^="modifikator-"]')
    // A deliberately overwhelming modifier makes the test independent of the
    // selected source tradition's PW while still using the visible spell roll.
    await modifier.fill('100')
    await modifier.dispatchEvent('change')

    await page.evaluate(() => {
        CONFIG.Dice.randomUniform = () => 0.01
    })
    const rollButton = spellDialog.locator(
        '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
    )
    const messagesBefore = await page.evaluate(() => game.messages?.contents?.length ?? 0)
    await rollButton.click()
    const chatCreated = await page
        .waitForFunction(
            (baseline) => (game.messages?.contents?.length ?? 0) > baseline,
            messagesBefore,
            { timeout: 4000 },
        )
        .then(() => true)
        .catch(() => false)
    if (!chatCreated) {
        await page.evaluate(() => {
            const node = document.querySelector(
                '.application.uebernatuerlich-dialog .modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
            )
            node?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        })
    }

    const effectCreated = await page
        .waitForFunction(
            ({ actorName, concentrationSpellName }) => {
                const actor = game.actors?.getName(actorName) as any
                return Array.from(actor?.effects ?? []).some(
                    (effect: any) =>
                        effect.flags?.ilaris?.spellName?.includes?.(concentrationSpellName) &&
                        effect.flags?.ilaris?.concentration?.applicationId,
                )
            },
            { actorName: ACTOR_NAME, concentrationSpellName },
            { timeout: 20000 },
        )
        .then(() => true)
        .catch(() => false)
    if (!effectCreated) {
        const state = await page.evaluate(
            ({ actorName, concentrationSpellName }) => {
                const actor = game.actors?.getName(actorName) as any
                const spell = actor?.items.find((item: any) => item.name === concentrationSpellName)
                return {
                    effects: Array.from(actor?.effects ?? []).map((effect: any) => ({
                        name: effect.name,
                        flags: effect.flags?.ilaris,
                    })),
                    requiresConcentration: spell?.system?.requiresConcentration,
                    preEffects: spell?.system?.preEffects,
                    lastMessage: game.messages?.contents?.at(-1)?.flavor,
                }
            },
            { actorName: ACTOR_NAME, concentrationSpellName },
        )
        throw new Error(`Konzentrierter Effekt wurde nicht angelegt: ${JSON.stringify(state)}`)
    }
    return page.evaluate(
        ({ actorName, concentrationSpellName }) => {
            const actor = game.actors?.getName(actorName) as any
            const effect = Array.from(actor?.effects ?? []).find(
                (candidate: any) =>
                    candidate.flags?.ilaris?.spellName?.includes?.(concentrationSpellName) &&
                    candidate.flags?.ilaris?.concentration?.applicationId,
            ) as any
            if (!effect) throw new Error('Konzentrierter Effekt wurde nicht angelegt.')
            return effect.flags.ilaris.concentration as Provenance
        },
        { actorName: ACTOR_NAME, concentrationSpellName },
    )
}

async function createSiblingArtifacts(
    page: import('@playwright/test').Page,
    concentration: Provenance,
) {
    return page.evaluate(
        async ({ actorName, flagKey, concentration }) => {
            const actor = game.actors?.getName(actorName) as any
            const scene = canvas.scene as any
            if (!actor || !scene)
                throw new Error('E2E-Konzentrationsartefakte benötigen Akteur und Szene.')

            const [item] = await actor.createEmbeddedDocuments('Item', [
                {
                    name: 'E2E Konzentrationsgegenstand',
                    type: 'gegenstand',
                    flags: {
                        Ilaris: { [flagKey]: true },
                        ilaris: { concentration },
                    },
                },
            ])
            const origin = {
                x: canvas.dimensions.sceneX + canvas.grid.size * 3,
                y: canvas.dimensions.sceneY + canvas.grid.size * 3,
            }
            const [token] = await scene.createEmbeddedDocuments('Token', [
                {
                    name: 'E2E Konzentrationsbeschwörung',
                    actorId: actor.id,
                    x: origin.x,
                    y: origin.y,
                    flags: {
                        Ilaris: { [flagKey]: true },
                        ilaris: { concentration },
                    },
                },
            ])
            const { createZoneRegionData } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
            const regionData = createZoneRegionData(
                { shape: 'circle', distance: 1, placement: { anchor: 'any', range: 0 } },
                origin,
                {
                    flags: {
                        Ilaris: {
                            [flagKey]: true,
                            zone: { concentration },
                        },
                    },
                },
            )
            const [region] = await scene.createEmbeddedDocuments('Region', [regionData])
            return { itemId: item.id, tokenId: token.id, regionId: region.id }
        },
        { actorName: ACTOR_NAME, flagKey: FLAG_KEY, concentration },
    )
}

async function matchingArtifactCount(
    page: import('@playwright/test').Page,
    concentration: Provenance,
) {
    return page.evaluate(
        ({ actorName, concentration }) => {
            const actor = game.actors?.getName(actorName) as any
            const scene = canvas.scene as any
            const matches = (document: any, provenance: any) =>
                provenance?.casterUuid === concentration.casterUuid &&
                provenance?.applicationId === concentration.applicationId
            return {
                effects: Array.from(actor?.effects ?? []).filter((effect: any) =>
                    matches(effect, effect.flags?.ilaris?.concentration),
                ).length,
                items: Array.from(actor?.items ?? []).filter((item: any) =>
                    matches(item, item.flags?.ilaris?.concentration),
                ).length,
                tokens: Array.from(scene?.tokens ?? []).filter((token: any) =>
                    matches(token, token.flags?.ilaris?.concentration),
                ).length,
                regions: Array.from(scene?.regions ?? []).filter((region: any) =>
                    matches(region, region.flags?.Ilaris?.zone?.concentration),
                ).length,
            }
        },
        { actorName: ACTOR_NAME, concentration },
    )
}

test.describe('E2E-048 · Konzentrationslebenszyklus', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let snapshot: ActorDefaultSnapshot | undefined
    let initialEffectIds: string[] | undefined
    let targetSelectionSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let concentrationSpellName: string

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        snapshot = undefined
        initialEffectIds = undefined
        targetSelectionSetting = undefined
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page)
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        snapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        initialEffectIds = await page.evaluate(
            (name) =>
                Array.from((game.actors?.getName(name) as any)?.effects ?? []).map(
                    (e: any) => e.id,
                ),
            ACTOR_NAME,
        )
        concentrationSpellName = await prepareConcentrationSpell(page)
        await clearChatLog(page)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'remove concentration artifacts',
                run: () =>
                    initialEffectIds
                        ? page.evaluate(
                              async ({ actorName, flagKey, initialEffectIds }) => {
                                  const actor = game.actors?.getName(actorName) as any
                                  const scene = canvas.scene as any
                                  if (!actor || !scene)
                                      throw new Error(
                                          'Missing concentration fixture Actor or Scene',
                                      )
                                  const effectIds = Array.from(actor?.effects ?? [])
                                      .filter(
                                          (effect: any) => !initialEffectIds.includes(effect.id),
                                      )
                                      .map((effect: any) => effect.id)
                                  if (effectIds.length)
                                      await actor.deleteEmbeddedDocuments('ActiveEffect', effectIds)
                                  const tokenIds = Array.from(scene?.tokens ?? [])
                                      .filter((token: any) => token.flags?.Ilaris?.[flagKey])
                                      .map((token: any) => token.id)
                                  if (tokenIds.length)
                                      await scene.deleteEmbeddedDocuments('Token', tokenIds)
                                  const regionIds = Array.from(scene?.regions ?? [])
                                      .filter((region: any) => region.flags?.Ilaris?.[flagKey])
                                      .map((region: any) => region.id)
                                  if (regionIds.length)
                                      await scene.deleteEmbeddedDocuments('Region', regionIds)
                              },
                              { actorName: ACTOR_NAME, flagKey: FLAG_KEY, initialEffectIds },
                          )
                        : Promise.resolve(),
            },
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'restore actor',
                run: () =>
                    snapshot ? restoreActorFromDefaultSnapshot(page, snapshot) : Promise.resolve(),
            },
            {
                name: 'restore target selection',
                run: () =>
                    targetSelectionSetting
                        ? restoreFoundrySetting(page, targetSelectionSetting)
                        : Promise.resolve(),
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
    })

    test.afterAll(() => session?.close())

    test('a visible recast removes every artifact of the previous application', async () => {
        const page = session!.page
        const firstApplication = await castConcentrationSpell(page, concentrationSpellName)
        await createSiblingArtifacts(page, firstApplication)
        expect(await matchingArtifactCount(page, firstApplication)).toEqual({
            effects: 1,
            items: 1,
            tokens: 1,
            regions: 1,
        })

        await closeOpenApplications(page)
        const secondApplication = await castConcentrationSpell(page, concentrationSpellName)
        expect(secondApplication.applicationId).not.toBe(firstApplication.applicationId)
        await expect
            .poll(() => matchingArtifactCount(page, firstApplication), { timeout: 15000 })
            .toEqual({ effects: 0, items: 0, tokens: 0, regions: 0 })
    })

    test('a visible ordinary skill roll interrupts, while damage asks Willenskraft first', async () => {
        const page = session!.page
        const firstApplication = await castConcentrationSpell(page, concentrationSpellName)
        await createSiblingArtifacts(page, firstApplication)

        await closeOpenApplications(page)
        const actorWindow = await openActorSheet(page, ACTOR_NAME)
        await actorWindow.locator('nav [data-tab="fertigkeiten"]').click()
        await actorWindow
            .locator(
                'section.tab.fertigkeiten tbody tr.main-row td[data-action="rollable"][data-rolltype="fertigkeit_diag"]',
            )
            .first()
            .click()
        const ordinarySkillDialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(ordinarySkillDialog).toBeVisible({ timeout: 15000 })
        await ordinarySkillDialog.locator('[data-action="previewClick"]').click()
        await expect
            .poll(() => matchingArtifactCount(page, firstApplication), { timeout: 15000 })
            .toEqual({ effects: 0, items: 0, tokens: 0, regions: 0 })

        await closeOpenApplications(page)
        const damageApplication = await castConcentrationSpell(page, concentrationSpellName)
        const damageCheck = async (
            damage: number,
            expectedDifficulty: number,
            modifier: string,
        ) => {
            await page.evaluate(
                async ({ actorName, damage }) => {
                    const actor = game.actors?.getName(actorName) as any
                    const { _applyDamageDirectly } =
                        await import('/systems/Ilaris/scripts/combat/dialogs/shared-dialog-helpers.js')
                    await _applyDamageDirectly(actor, damage, 'PROFAN', true, {})
                },
                { actorName: ACTOR_NAME, damage },
            )
            const disturbanceDialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
            const visible = await disturbanceDialog
                .waitFor({ state: 'visible', timeout: 15000 })
                .then(() => true)
                .catch(() => false)
            if (!visible) {
                const state = await page.evaluate((actorName) => {
                    const actor = game.actors?.getName(actorName) as any
                    return {
                        wounds: actor?.system?.gesundheit?.wunden,
                        effects: Array.from(actor?.effects ?? []).map(
                            (effect: any) => effect.flags?.ilaris?.concentration,
                        ),
                        profanSkills: Array.from(actor?.profan?.fertigkeiten ?? []).map(
                            (skill: any) => skill?.name,
                        ),
                        systemSkills: Array.from(actor?.system?.profan?.fertigkeiten ?? []).map(
                            (skill: any) => skill?.name,
                        ),
                    }
                }, ACTOR_NAME)
                throw new Error(
                    `Willenskraft-Störung wurde nicht geöffnet: ${JSON.stringify(state)}`,
                )
            }
            await expect(disturbanceDialog).toContainText('Willenskraft')
            await expect(disturbanceDialog).toContainText(String(expectedDifficulty))
            await disturbanceDialog.locator('input[id^="modifikator-"]').fill(modifier)
            await page.evaluate(() => {
                CONFIG.Dice.randomUniform = () => 0.01
            })
            await disturbanceDialog.locator('[data-action="previewClick"]').click()
        }

        const ws = await page.evaluate(
            (actorName) =>
                Number((game.actors?.getName(actorName) as any)?.system?.abgeleitete?.ws),
            ACTOR_NAME,
        )
        await damageCheck(ws + 1, 20, '100')
        expect(await matchingArtifactCount(page, damageApplication)).toEqual({
            effects: 1,
            items: 0,
            tokens: 0,
            regions: 0,
        })

        await closeOpenApplications(page)
        const failingDamageApplication = await castConcentrationSpell(page, concentrationSpellName)
        await damageCheck(ws * 2 + 1, 24, '-100')
        await expect
            .poll(() => matchingArtifactCount(page, failingDamageApplication), { timeout: 15000 })
            .toEqual({ effects: 0, items: 0, tokens: 0, regions: 0 })
    })
})
