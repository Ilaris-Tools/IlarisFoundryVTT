/**
 * E2E-048 – an Item-only concentrated application participates in the normal
 * caster interruption paths without deleting its owning Item or other effects.
 *
 * @spec openspec/changes/complete-concentrated-item-effect-cleanup/specs/concentration-lifecycle/spec.md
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
    openActorSheet,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const SPELL_NAME = 'E2E Konzentriertes Adamantium'
const SPELL_UUID = 'Compendium.Ilaris.zauberspruche-und-rituale.Item.QWvcmxbDxTgNnA33'
const FIRST_WEAPON_NAME = 'E2E Konzentrationswaffe 1'
const SECOND_WEAPON_NAME = 'E2E Konzentrationswaffe 2'
const FLAG_KEY = 'e2eConcentratedItemEffect'

function unexpectedDiagnostics(messages: string[]) {
    // Existing Item preparation still reads Foundry's deprecated numeric mode.
    // Keep the exception tied to that exact call site; fail on every other warning.
    return messages.filter(
        (message) =>
            !(
                message.startsWith(
                    'Error: You are accessing the numeric #mode of an ActiveEffect change.',
                ) && message.includes('/scripts/effects/pre-effects/item-target-effects.js:')
            ),
    )
}

type Setup = { firstWeaponId: string; secondWeaponId: string }
type Provenance = { casterUuid: string; applicationId: string }
type CastEffect = { id: string; concentration: Provenance }

async function castOnWeapon(
    page: import('@playwright/test').Page,
    weaponId: string,
    weaponName: string,
): Promise<CastEffect> {
    const actorSheet = await openActorSheet(page, ACTOR_NAME)
    await openSpellDialog(actorSheet, SPELL_NAME)
    const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(spellDialog).toBeVisible({ timeout: 15000 })
    const selector = spellDialog.locator('.item-target-selector select.item-target-source')
    await expect(selector).toBeVisible()
    await selector.selectOption(weaponId)
    await expect(selector).toHaveValue(weaponId)

    const modifier = spellDialog.locator('input[id^="modifikator-"]')
    await modifier.fill('100')
    await modifier.dispatchEvent('change')
    await page.evaluate(() => {
        ;(CONFIG.Dice as any).randomUniform = () => 0.01
    })
    const messageCount = await page.evaluate(() => game.messages?.contents?.length ?? 0)
    const rollControl = spellDialog.locator(
        '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
    )
    await expect(rollControl).toBeVisible()
    await rollControl.click()
    await page.waitForFunction(
        (before) => (game.messages?.contents?.length ?? 0) > before,
        messageCount,
    )
    await page.waitForFunction(
        ({ actorName, itemId, spellName }) => {
            const actor = game.actors?.getName(actorName) as any
            const item = actor?.items.get(itemId) as any
            return Array.from(item?.effects ?? []).some(
                (effect: any) =>
                    effect.flags?.ilaris?.spellName === spellName &&
                    effect.flags?.ilaris?.concentration?.applicationId,
            )
        },
        { actorName: ACTOR_NAME, itemId: weaponId, spellName: SPELL_NAME },
        { timeout: 20000 },
    )

    await closeOpenApplications(page)
    const itemActorSheet = await openActorSheet(page, ACTOR_NAME)
    await itemActorSheet.locator('nav [data-tab="kampf"]').click()
    await itemActorSheet
        .locator(`section.tab.kampf [data-action="itemEdit"][data-itemid="${weaponId}"]`)
        .click()
    const weaponSheet = page.locator('.application.waffe').last()
    await expect(weaponSheet).toBeVisible()
    await expect(weaponSheet.locator('.item-effect-applications')).toContainText(SPELL_NAME)
    await expect(weaponSheet).toContainText(weaponName)

    return page.evaluate(
        ({ actorName, itemId, spellName }) => {
            const actor = game.actors?.getName(actorName) as any
            const item = actor?.items.get(itemId) as any
            const effect = Array.from(item?.effects ?? []).find(
                (candidate: any) =>
                    candidate.flags?.ilaris?.spellName === spellName &&
                    candidate.flags?.ilaris?.concentration?.applicationId,
            ) as any
            if (!effect) throw new Error('Der konzentrierte Item-Effekt fehlt.')
            return { id: effect.id, concentration: effect.flags.ilaris.concentration }
        },
        { actorName: ACTOR_NAME, itemId: weaponId, spellName: SPELL_NAME },
    )
}

async function weaponState(page: import('@playwright/test').Page, weaponId: string) {
    return page.evaluate(
        ({ actorName, itemId }) => {
            const actor = game.actors?.getName(actorName) as any
            const item = actor?.items.get(itemId) as any
            if (!item) return null
            return {
                id: item.id,
                haerte: item.system.haerte,
                schadenBonus: item.system.schadenBonus,
                sourceHaerte: item.toObject().system.haerte,
                sourceSchadenBonus: item.toObject().system.schadenBonus,
                effects: Array.from(item.effects).map((effect: any) => ({
                    id: effect.id,
                    concentration: effect.flags?.ilaris?.concentration ?? null,
                })),
            }
        },
        { actorName: ACTOR_NAME, itemId: weaponId },
    )
}

test.describe('E2E-048 · concentrated Item effects', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let snapshot: ActorDefaultSnapshot | undefined
    let initialActorEffectIds: string[] | undefined
    let setup: Setup | undefined
    let diagnostics: string[] = []

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('pageerror', (error) => diagnostics.push(error.stack || error.message))
        session.page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
        })
    })

    test.beforeEach(async () => {
        const page = session!.page
        await assertE2EBaseline(page)
        diagnostics = []
        snapshot = undefined
        initialActorEffectIds = undefined
        setup = undefined
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page)
        snapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        initialActorEffectIds = await page.evaluate(
            (actorName) =>
                Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).map(
                    (effect: any) => effect.id,
                ),
            ACTOR_NAME,
        )
        setup = await page.evaluate(
            async ({ actorName, spellUuid, spellName, firstName, secondName, flagKey }) => {
                const actor = game.actors?.getName(actorName) as any
                const spellSource = (await foundry.utils.fromUuid(spellUuid)) as any
                const weaponSource = Array.from(actor?.items ?? []).find(
                    (item: any) => item.type === 'nahkampfwaffe',
                ) as any
                if (!actor || !spellSource || !weaponSource)
                    throw new Error('E2E-Grundlage für konzentriertes Adamantium fehlt.')

                // The published HatAlles fixture has a placeholder "Test" weapon
                // property. Remove it only during this case; the Actor snapshot
                // restores every original Item source in afterEach.
                for (const item of Array.from(actor.items) as any[]) {
                    if (
                        ['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type) &&
                        JSON.stringify(item.toObject().system.eigenschaften).includes('"Test"')
                    )
                        await item.update({ 'system.eigenschaften': [] })
                }

                const spellData = spellSource.toObject()
                delete spellData._id
                spellData.name = spellName
                spellData.system.requiresConcentration = true
                spellData.flags = {
                    ...spellData.flags,
                    Ilaris: { ...spellData.flags?.Ilaris, [flagKey]: true },
                }
                const weaponData = (name: string) => {
                    const data = weaponSource.toObject()
                    delete data._id
                    data.name = name
                    data.system.haerte = 3
                    data.system.gewicht = 1
                    data.system.schadenBonus = 0
                    data.system.eigenschaften = []
                    data.effects = []
                    data.flags = {
                        ...data.flags,
                        Ilaris: { ...data.flags?.Ilaris, [flagKey]: true },
                        ilaris: { ...data.flags?.ilaris, weaponEnchantments: [] },
                    }
                    return data
                }
                const created = (await actor.createEmbeddedDocuments('Item', [
                    spellData,
                    weaponData(firstName),
                    weaponData(secondName),
                ])) as any[]
                const first = created.find((item) => item.name === firstName)
                const second = created.find((item) => item.name === secondName)
                if (!first || !second) throw new Error('E2E-Testwaffen wurden nicht angelegt.')
                await actor.update({
                    'system.abgeleitete.asp_stern': 100,
                    'system.gesundheit.wunden': 0,
                    'system.gesundheit.erschoepfung': 0,
                })
                const skillPack = game.packs?.get('Ilaris.fertigkeiten-und-talente') as any
                const willenskraftSource = (await skillPack?.getDocuments())?.find(
                    (item: any) => item.type === 'talent' && item.name === 'Willenskraft',
                ) as any
                if (!willenskraftSource) throw new Error('E2E-Willenskraft-Grundlage fehlt.')
                const talentData = willenskraftSource.toObject()
                delete talentData._id
                talentData.flags = {
                    ...talentData.flags,
                    Ilaris: { ...talentData.flags?.Ilaris, [flagKey]: true },
                }
                await actor.createEmbeddedDocuments('Item', [talentData])
                return { firstWeaponId: first.id, secondWeaponId: second.id }
            },
            {
                actorName: ACTOR_NAME,
                spellUuid: SPELL_UUID,
                spellName: SPELL_NAME,
                firstName: FIRST_WEAPON_NAME,
                secondName: SECOND_WEAPON_NAME,
                flagKey: FLAG_KEY,
            },
        )
        await clearChatLog(page)
        diagnostics = []
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'remove test-owned Actor effects',
                run: () =>
                    initialActorEffectIds
                        ? page.evaluate(
                              async ({ actorName, initialIds }) => {
                                  const actor = game.actors?.getName(actorName) as any
                                  const ids = Array.from(actor?.effects ?? [])
                                      .filter((effect: any) => !initialIds.includes(effect.id))
                                      .map((effect: any) => effect.id)
                                  if (ids.length)
                                      await actor.deleteEmbeddedDocuments('ActiveEffect', ids)
                              },
                              { actorName: ACTOR_NAME, initialIds: initialActorEffectIds },
                          )
                        : Promise.resolve(),
            },
            {
                name: 'restore Actor source and owned Items',
                run: () =>
                    snapshot ? restoreActorFromDefaultSnapshot(page, snapshot) : Promise.resolve(),
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test('another visible cast removes only the old Item effect and keeps the weapon', async () => {
        const page = session!.page
        const { firstWeaponId, secondWeaponId } = setup!
        const first = await castOnWeapon(page, firstWeaponId, FIRST_WEAPON_NAME)
        expect(first.concentration.casterUuid).toBeTruthy()
        const firstState = await weaponState(page, firstWeaponId)
        expect(firstState).toMatchObject({
            haerte: 6,
            schadenBonus: 2,
            sourceHaerte: 3,
            sourceSchadenBonus: 0,
        })
        expect(
            await page.evaluate(
                (actorName) =>
                    Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).filter(
                        (effect: any) => effect.flags?.ilaris?.concentration?.applicationId,
                    ).length,
                ACTOR_NAME,
            ),
        ).toBe(0)

        const independentId = await page.evaluate(
            async ({ actorName, itemId, flagKey }) => {
                const actor = game.actors?.getName(actorName) as any
                const item = actor.items.get(itemId)
                const [effect] = await item.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: 'E2E unabhängiger Waffenbonus',
                        transfer: false,
                        changes: [{ key: 'system.schadenBonus', type: 'add', value: '1' }],
                        flags: {
                            Ilaris: { [flagKey]: true },
                            ilaris: {
                                itemEffectKind: 'item',
                                applicationId: 'e2e-independent-item-bonus',
                            },
                        },
                    },
                ])
                return effect.id
            },
            { actorName: ACTOR_NAME, itemId: firstWeaponId, flagKey: FLAG_KEY },
        )
        await expect
            .poll(() => weaponState(page, firstWeaponId))
            .toMatchObject({ haerte: 6, schadenBonus: 3 })

        await closeOpenApplications(page)
        const second = await castOnWeapon(page, secondWeaponId, SECOND_WEAPON_NAME)
        expect(second.concentration.applicationId).not.toBe(first.concentration.applicationId)
        await expect
            .poll(() => weaponState(page, firstWeaponId))
            .toMatchObject({
                id: firstWeaponId,
                haerte: 3,
                schadenBonus: 1,
                sourceHaerte: 3,
                sourceSchadenBonus: 0,
                effects: [{ id: independentId, concentration: null }],
            })
        expect(await weaponState(page, secondWeaponId)).toMatchObject({
            id: secondWeaponId,
            haerte: 6,
            schadenBonus: 2,
            effects: [{ id: second.id, concentration: second.concentration }],
        })
        await closeOpenApplications(page)
        const actorSheet = await openActorSheet(page, ACTOR_NAME)
        await actorSheet.locator('nav [data-tab="kampf"]').click()
        await actorSheet
            .locator(`section.tab.kampf [data-action="itemEdit"][data-itemid="${firstWeaponId}"]`)
            .click()
        const firstWeaponSheet = page.locator('.application.waffe').last()
        const applications = firstWeaponSheet.locator('.item-effect-applications')
        await expect(applications.locator('.item-effect-entry')).toHaveCount(1)
        await expect(applications).toContainText('E2E unabhängiger Waffenbonus')
        await expect(applications).not.toContainText(SPELL_NAME)
        expect(unexpectedDiagnostics(diagnostics)).toEqual([])
    })

    test('a visible failed Willenskraft check removes an Item-only application', async () => {
        const page = session!.page
        const { firstWeaponId } = setup!
        const cast = await castOnWeapon(page, firstWeaponId, FIRST_WEAPON_NAME)
        expect(await weaponState(page, firstWeaponId)).toMatchObject({ haerte: 6, schadenBonus: 2 })
        await closeOpenApplications(page)

        // The sheet has no direct damage control. Feed the established damage
        // helper a deterministic injury; the disturbance roll remains a visible
        // player action, as in the existing E2E-048 concentration case.
        const woundThreshold = await page.evaluate(
            (actorName) =>
                Number((game.actors?.getName(actorName) as any)?.system?.abgeleitete?.ws),
            ACTOR_NAME,
        )
        await page.evaluate(
            async ({ actorName, damage }) => {
                const actor = game.actors?.getName(actorName) as any
                const { _applyDamageDirectly } =
                    await import('/systems/Ilaris/scripts/combat/dialogs/shared-dialog-helpers.js')
                await _applyDamageDirectly(actor, damage, 'PROFAN', true, {})
            },
            { actorName: ACTOR_NAME, damage: woundThreshold * 2 + 1 },
        )
        const disturbance = page.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(disturbance).toBeVisible({ timeout: 15000 })
        await expect(disturbance).toContainText('Willenskraft')
        await expect(disturbance).toContainText('24')
        await disturbance.locator('input[id^="modifikator-"]').fill('-100')
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await disturbance.locator('[data-action="previewClick"]').click()
        await expect
            .poll(() => weaponState(page, firstWeaponId))
            .toMatchObject({
                id: firstWeaponId,
                haerte: 3,
                schadenBonus: 0,
                sourceHaerte: 3,
                sourceSchadenBonus: 0,
                effects: [],
            })
        expect(cast.concentration.applicationId).toBeTruthy()
        expect(unexpectedDiagnostics(diagnostics)).toEqual([])
    })
})
