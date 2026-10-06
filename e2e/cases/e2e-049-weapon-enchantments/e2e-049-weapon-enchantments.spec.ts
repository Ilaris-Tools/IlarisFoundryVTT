/**
 * E2E-049 – Bannschwert creates Item Active Effects and uses visible release controls.
 *
 * @spec openspec/changes/add-item-target-pre-effects/specs/weapon-enchantments/spec.md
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
const SPELL_NAME = 'E2E Bannschwert'
const SPELL_UUID = 'Compendium.Ilaris.zauberspruche-und-rituale.Item.YjKGD5RL5gfkTgy5'

type WeaponSetup = { id: string; name: string; type: string }
type Setup = { weapons: WeaponSetup[] }

async function removeTestOwnedEnchantments(page: import('@playwright/test').Page) {
    await page.evaluate(
        async ({ actorName, spellName }) => {
            const actor = game.actors?.getName(actorName) as any
            if (!actor) throw new Error('E2E-Bannschwert-Actor fehlt.')
            for (const item of actor.items as any[]) {
                const ids = Array.from(item.effects ?? [])
                    .filter(
                        (effect: any) =>
                            effect.flags?.ilaris?.spellName === spellName &&
                            effect.flags?.ilaris?.sourceActorUuid === actor.uuid &&
                            effect.flags?.ilaris?.itemEffectKind,
                    )
                    .map((effect: any) => effect.id)
                if (ids.length) await item.deleteEmbeddedDocuments('ActiveEffect', ids)
            }
        },
        { actorName: ACTOR_NAME, spellName: SPELL_NAME },
    )
}

async function castBannschwert(
    page: import('@playwright/test').Page,
    weapon: WeaponSetup,
    screenshotPath?: string,
) {
    const actorSheet = await openActorSheet(page, ACTOR_NAME)
    await openSpellDialog(actorSheet, SPELL_NAME)
    const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(spellDialog).toBeVisible({ timeout: 15000 })

    const selector = spellDialog.locator('.item-target-selector select.item-target-source')
    await expect(selector).toBeVisible({ timeout: 15000 })
    await expect(spellDialog.locator('.item-target-selector')).toContainText('Waffe verzaubern')
    if (screenshotPath) await spellDialog.screenshot({ path: screenshotPath })
    await selector.selectOption(weapon.id)
    await expect(selector).toHaveValue(
        await selector.locator('option:checked').getAttribute('value'),
    )

    const modifier = spellDialog.locator('input[id^="modifikator-"]')
    await modifier.fill('100')
    await modifier.dispatchEvent('change')
    await page.evaluate(() => {
        ;(CONFIG.Dice as any).randomUniform = () => 0.01
    })
    const chatCount = await page.evaluate(() => game.messages?.contents?.length ?? 0)
    await spellDialog
        .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
        .click()
    await page.waitForFunction(
        (baseline) => (game.messages?.contents?.length ?? 0) > baseline,
        chatCount,
    )
    await page.waitForFunction(
        ({ actorName, weaponId, spellName }) => {
            const actor = game.actors?.getName(actorName) as any
            const selectedWeapon = actor?.items.get(weaponId) as any
            return Array.from(selectedWeapon?.effects ?? []).some(
                (effect: any) => effect.flags?.ilaris?.spellName === spellName,
            )
        },
        { actorName: ACTOR_NAME, weaponId: weapon.id, spellName: SPELL_NAME },
        { timeout: 20000 },
    )
}

test.describe('E2E-049 · weapon enchantments', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let snapshot: ActorDefaultSnapshot | undefined
    let setup: Setup
    let diagnostics: string[] = []

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('pageerror', (error) => diagnostics.push(error.stack || error.message))
        session.page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(message.text())
        })
    })

    test.beforeEach(async () => {
        const page = session!.page
        await removeTestOwnedEnchantments(page)
        await assertE2EBaseline(page)
        diagnostics = []
        snapshot = undefined
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page)
        snapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        setup = await page.evaluate(
            async ({ actorName, spellUuid, spellName }) => {
                const actor = game.actors?.getName(actorName) as any
                const source = (await foundry.utils.fromUuid(spellUuid)) as any
                if (!actor || !source) throw new Error('HatAlles oder Bannschwert fehlt.')
                const staleSpellIds = Array.from(actor.items)
                    .filter((item: any) => item.name === spellName)
                    .map((item: any) => item.id)
                if (staleSpellIds.length) await actor.deleteEmbeddedDocuments('Item', staleSpellIds)

                const weapons = Array.from(actor.items).filter((item: any) =>
                    ['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type),
                ) as any[]
                const first = weapons.find((item) => item.type === 'nahkampfwaffe')
                const second = weapons.find((item) => item.id !== first?.id)
                if (!first || !second)
                    throw new Error('E2E benötigt zwei eigene Waffen, davon eine Nahkampfwaffe.')
                const data = source.toObject()
                delete data._id
                data.name = spellName
                const firstData = first.toObject()
                delete firstData._id
                firstData.name = 'E2E Bannschwert Waffe 1'
                firstData.effects = []
                firstData.flags = {
                    ...firstData.flags,
                    ilaris: { ...firstData.flags?.ilaris, weaponEnchantments: [] },
                }
                const secondData = second.toObject()
                delete secondData._id
                secondData.name = 'E2E Bannschwert Waffe 2'
                secondData.effects = []
                secondData.flags = {
                    ...secondData.flags,
                    ilaris: { ...secondData.flags?.ilaris, weaponEnchantments: [] },
                }
                const created = await actor.createEmbeddedDocuments('Item', [
                    data,
                    firstData,
                    secondData,
                ])
                await actor.update({ 'system.abgeleitete.asp_stern': 100 })
                const firstClone = created.find((item: any) => item.name === firstData.name)
                const secondClone = created.find((item: any) => item.name === secondData.name)
                if (!firstClone || !secondClone)
                    throw new Error('E2E-Waffen wurden nicht erstellt.')
                return {
                    weapons: [firstClone, secondClone].map((weapon) => ({
                        id: weapon.id,
                        name: weapon.name,
                        type: weapon.type,
                    })),
                }
            },
            { actorName: ACTOR_NAME, spellUuid: SPELL_UUID, spellName: SPELL_NAME },
        )
        await clearChatLog(page)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'remove test-owned enchantments',
                run: () => removeTestOwnedEnchantments(page),
            },
            {
                name: 'restore actor',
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

    test('selects one weapon, grants +2 only in explicit banishment context, and releases only that binding', async ({}, testInfo) => {
        const page = session!.page
        const [firstWeapon, secondWeapon] = setup.weapons

        await castBannschwert(page, firstWeapon, testInfo.outputPath('bannschwert-selector.png'))
        await closeOpenApplications(page)
        await castBannschwert(page, secondWeapon)
        await closeOpenApplications(page)

        const actorSheet = await openActorSheet(page, ACTOR_NAME)
        await actorSheet.locator('nav [data-tab="kampf"]').click()
        await actorSheet
            .locator(
                `section.tab.kampf [data-action="rollable"][data-rolltype="angriff_diag"][data-itemid="${firstWeapon.id}"]`,
            )
            .click()
        const attackDialog = page.locator('.application.angriff-dialog').last()
        const banishmentCheckbox = attackDialog.locator('input[id^="banishment-"]')
        await expect(banishmentCheckbox).toBeVisible({ timeout: 15000 })
        const attackSummary = attackDialog.locator('.modifier-summary.attack-summary')
        await expect(attackSummary).not.toContainText('Bannschwert')
        await banishmentCheckbox.check()
        await expect(attackSummary).toContainText(`Ilaris: ${SPELL_NAME}`)
        await attackDialog.screenshot({
            path: testInfo.outputPath('bannschwert-attack-dialog.png'),
        })
        const attackChatCount = await page.evaluate(() => game.messages?.contents?.length ?? 0)
        await attackSummary.click()
        await page.waitForFunction(
            (baseline) => (game.messages?.contents?.length ?? 0) > baseline,
            attackChatCount,
        )
        const routedDamageType = await page.evaluate((weaponId) => {
            const dialogs = Array.from((foundry.applications as any).instances?.values() ?? [])
            const dialog = dialogs.find(
                (app: any) =>
                    app.constructor?.name === 'AngriffDialog' && app.item?.id === weaponId,
            ) as any
            return dialog?.damageType ?? null
        }, firstWeapon.id)
        expect(routedDamageType).toBe('MAGISCH')

        await closeOpenApplications(page)
        const releaseActorSheet = await openActorSheet(page, ACTOR_NAME)
        await releaseActorSheet.locator('nav [data-tab="kampf"]').click()
        await releaseActorSheet
            .locator(`section.tab.kampf [data-action="itemEdit"][data-itemid="${firstWeapon.id}"]`)
            .click()
        const weaponSheet = page.locator('.application.waffe').last()
        const enchantments = weaponSheet.locator('section.item-effect-applications')
        await expect(enchantments).toBeVisible({ timeout: 15000 })
        await expect(enchantments).toContainText('Aktive Verzauberungen')
        await expect(enchantments).toContainText(SPELL_NAME)
        const releaseControls = enchantments
            .locator('.item-effect-entry')
            .filter({ hasText: SPELL_NAME })
            .locator('[data-action="releaseItemEffect"][data-application-id]')
        await expect(releaseControls).toHaveCount(1)
        await expect(releaseControls).toBeVisible()
        await weaponSheet.screenshot({ path: testInfo.outputPath('bannschwert-weapon-sheet.png') })

        const combat = await page.evaluate(
            ({ actorName, firstWeapon, secondWeapon }) => {
                const actor = game.actors?.getName(actorName) as any
                const first = actor?.items.get(firstWeapon)
                const second = actor?.items.get(secondWeapon)
                const effects = Array.from((first as any)?.effects ?? []) as any[]
                const secondEffects = Array.from((second as any)?.effects ?? []) as any[]
                return {
                    damageType: (first as any)?.system?.schadenstyp,
                    itemEffect: effects
                        .find((effect) =>
                            effect.changes?.some(
                                (change: any) => change.key === 'system.schadenstyp',
                            ),
                        )
                        ?.toObject(),
                    transferEffect: effects
                        .find((effect) => effect.flags?.ilaris?.itemEffectKind === 'transfer')
                        ?.toObject(),
                    firstLegacyApplications: Array.from(
                        (first as any)?.flags?.ilaris?.weaponEnchantments ?? [],
                    ).length,
                    secondApplications: secondEffects.filter(
                        (effect) => effect.flags?.ilaris?.spellName === 'E2E Bannschwert',
                    ).length,
                }
            },
            {
                actorName: ACTOR_NAME,
                firstWeapon: firstWeapon.id,
                secondWeapon: secondWeapon.id,
            },
        )
        expect(combat.damageType).toBe('MAGISCH')
        expect(combat.itemEffect).toMatchObject({
            transfer: false,
            system: {
                changes: [expect.objectContaining({ key: 'system.schadenstyp', value: 'MAGISCH' })],
            },
        })
        expect(combat.transferEffect).toMatchObject({ transfer: true })
        expect(combat.firstLegacyApplications).toBe(0)
        expect(combat.secondApplications).toBe(2)

        await releaseControls.click()
        await page.waitForFunction(
            ({ actorName, firstWeapon, secondWeapon }) => {
                const actor = game.actors?.getName(actorName) as any
                const items = Array.from(actor?.items ?? []) as any[]
                const first = items.find((item) => item.id === firstWeapon)
                const second = items.find((item) => item.id === secondWeapon)
                return (
                    Array.from(first?.effects ?? []).filter(
                        (effect: any) => effect.flags?.ilaris?.spellName === 'E2E Bannschwert',
                    ).length === 0 &&
                    Array.from(second?.effects ?? []).filter(
                        (effect: any) => effect.flags?.ilaris?.spellName === 'E2E Bannschwert',
                    ).length === 2 &&
                    first?.system?.schadenstyp === 'PROFAN' &&
                    second?.system?.schadenstyp === 'MAGISCH'
                )
            },
            {
                actorName: ACTOR_NAME,
                firstWeapon: firstWeapon.id,
                secondWeapon: secondWeapon.id,
            },
            { timeout: 15000 },
        )
        expect(diagnostics).toEqual([])
    })
})
