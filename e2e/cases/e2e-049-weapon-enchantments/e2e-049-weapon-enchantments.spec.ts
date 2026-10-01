/**
 * E2E-049 – Bannschwert uses visible selection and item-sheet release controls.
 *
 * @spec openspec/changes/add-weapon-enchantments/specs/weapon-enchantments/spec.md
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

async function castBannschwert(
    page: import('@playwright/test').Page,
    weaponName: string,
    screenshotPath?: string,
) {
    const actorSheet = await openActorSheet(page, ACTOR_NAME)
    await openSpellDialog(actorSheet, SPELL_NAME)
    const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(spellDialog).toBeVisible({ timeout: 15000 })

    const selector = spellDialog.locator('.weapon-enchantment-selector select')
    await expect(selector).toBeVisible({ timeout: 15000 })
    if (screenshotPath) await spellDialog.screenshot({ path: screenshotPath })
    await selector.selectOption({ label: weaponName })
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
        ({ actorName, weaponName, spellName }) => {
            const actor = game.actors?.getName(actorName) as any
            const weapon = Array.from(actor?.items ?? []).find(
                (item: any) => item.name === weaponName,
            ) as any
            return Array.from(weapon?.flags?.ilaris?.weaponEnchantments ?? []).some(
                (entry: any) => entry.source?.spellName === spellName,
            )
        },
        { actorName: ACTOR_NAME, weaponName, spellName: SPELL_NAME },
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
                await Promise.all(
                    weapons.map((weapon) => {
                        const enchantments = Array.from(
                            weapon.flags?.ilaris?.weaponEnchantments ?? [],
                        ).filter((entry: any) => entry.source?.spellName !== spellName)
                        return weapon.update({ 'flags.ilaris.weaponEnchantments': enchantments })
                    }),
                )
                const first = weapons.find((item) => item.type === 'nahkampfwaffe')
                const second = weapons.find((item) => item.id !== first?.id)
                if (!first || !second)
                    throw new Error('E2E benötigt zwei eigene Waffen, davon eine Nahkampfwaffe.')
                const data = source.toObject()
                delete data._id
                data.name = spellName
                await actor.createEmbeddedDocuments('Item', [data])
                await actor.update({ 'system.abgeleitete.asp_stern': 100 })
                return {
                    weapons: [first, second].map((weapon) => ({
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

        await castBannschwert(
            page,
            firstWeapon.name,
            testInfo.outputPath('bannschwert-selector.png'),
        )
        await closeOpenApplications(page)
        await castBannschwert(page, secondWeapon.name)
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
        await expect(attackSummary).toContainText('Bannschwert: Bannung beschworener Wesenheit')
        await attackDialog.screenshot({
            path: testInfo.outputPath('bannschwert-attack-dialog.png'),
        })
        const attackChatCount = await page.evaluate(() => game.messages?.contents?.length ?? 0)
        await attackSummary.click()
        await page.waitForFunction(
            (baseline) => (game.messages?.contents?.length ?? 0) > baseline,
            attackChatCount,
        )

        await closeOpenApplications(page)
        const releaseActorSheet = await openActorSheet(page, ACTOR_NAME)
        await releaseActorSheet.locator('nav [data-tab="kampf"]').click()
        await releaseActorSheet
            .locator(`section.tab.kampf [data-action="itemEdit"][data-itemid="${firstWeapon.id}"]`)
            .click()
        const weaponSheet = page.locator('.application.waffe').last()
        const enchantments = weaponSheet.locator('section.weapon-enchantments')
        await expect(enchantments).toBeVisible({ timeout: 15000 })
        await expect(enchantments).toContainText('Aktive Verzauberungen')
        await expect(enchantments).toContainText('Magisch')
        const releaseControls = enchantments.locator('[data-action="releaseWeaponEnchantment"]')
        await expect(releaseControls).toHaveCount(1)
        await expect(releaseControls).toBeVisible()
        await weaponSheet.screenshot({ path: testInfo.outputPath('bannschwert-weapon-sheet.png') })

        const combat = await page.evaluate(
            ({ actorName, firstWeapon, secondWeapon }) => {
                const actor = game.actors?.getName(actorName) as any
                const first = Array.from(actor?.items ?? []).find(
                    (item: any) => item.name === firstWeapon,
                )
                const second = Array.from(actor?.items ?? []).find(
                    (item: any) => item.name === secondWeapon,
                )
                return import('/systems/Ilaris/scripts/effects/pre-effects/weapon-enchantments.js').then(
                    (enchantments) => ({
                        ordinary: enchantments.getWeaponEnchantmentCombatContext(first, {
                            banishmentAgainstSummoned: false,
                        }),
                        banishment: enchantments.getWeaponEnchantmentCombatContext(first, {
                            banishmentAgainstSummoned: true,
                        }),
                        secondApplications: Array.from(
                            (second as any)?.flags?.ilaris?.weaponEnchantments ?? [],
                        ).length,
                    }),
                )
            },
            {
                actorName: ACTOR_NAME,
                firstWeapon: firstWeapon.name,
                secondWeapon: secondWeapon.name,
            },
        )
        expect(combat.ordinary).toEqual({ magisch: true, banishmentBonus: 0 })
        expect(combat.banishment).toEqual({ magisch: true, banishmentBonus: 2 })
        expect(combat.secondApplications).toBe(1)

        await releaseControls.click()
        await page.waitForFunction(
            ({ actorName, firstWeapon, secondWeapon }) => {
                const actor = game.actors?.getName(actorName) as any
                const items = Array.from(actor?.items ?? []) as any[]
                const first = items.find((item) => item.name === firstWeapon)
                const second = items.find((item) => item.name === secondWeapon)
                return (
                    Array.from(first?.flags?.ilaris?.weaponEnchantments ?? []).length === 0 &&
                    Array.from(second?.flags?.ilaris?.weaponEnchantments ?? []).length === 1
                )
            },
            {
                actorName: ACTOR_NAME,
                firstWeapon: firstWeapon.name,
                secondWeapon: secondWeapon.name,
            },
            { timeout: 15000 },
        )
        expect(diagnostics).toEqual([])
    })
})
