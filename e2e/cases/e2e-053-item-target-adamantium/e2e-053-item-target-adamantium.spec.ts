/**
 * E2E-053 – Adamantium selects one owned Item, changes prepared values, and releases cleanly.
 *
 * @spec openspec/changes/add-item-target-pre-effects/specs/spell-pre-effect-data/spec.md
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
const SPELL_NAME = 'E2E Adamantium Erzstruktur'
const SPELL_UUID = 'Compendium.Ilaris.zauberspruche-und-rituale.Item.QWvcmxbDxTgNnA33'
const WEAPON_NAME = 'E2E Adamantium Waffe'
const ARMOR_NAME = 'E2E Adamantium Rüstung'

type Setup = { weaponId: string; armorId: string }

async function castOnItem(page: import('@playwright/test').Page, itemName: string) {
    const actorSheet = await openActorSheet(page, ACTOR_NAME)
    await openSpellDialog(actorSheet, SPELL_NAME)
    const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(spellDialog).toBeVisible({ timeout: 15000 })
    const selectorSection = spellDialog.locator('.item-target-selector')
    await expect(selectorSection).toBeVisible()
    await expect(selectorSection).toContainText('Gegenstand')
    const selector = selectorSection.locator('select.item-target-source')
    await selector.selectOption({ label: itemName })
    await expect(selector).toHaveValue(
        await selector.locator('option:checked').getAttribute('value'),
    )

    const modifier = spellDialog.locator('input[id^="modifikator-"]')
    await modifier.fill('100')
    await modifier.dispatchEvent('change')
    await page.evaluate(() => {
        ;(CONFIG.Dice as any).randomUniform = () => 0.01
    })
    const previousMessages = await page.evaluate(() => game.messages?.contents?.length ?? 0)
    await spellDialog
        .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
        .click()
    await page.waitForFunction(
        (baseline) => (game.messages?.contents?.length ?? 0) > baseline,
        previousMessages,
    )
    await page.waitForFunction(
        ({ actorName, itemName, spellName }) => {
            const actor = game.actors?.getName(actorName) as any
            const item = Array.from(actor?.items ?? []).find(
                (entry: any) => entry.name === itemName,
            )
            return Array.from((item as any)?.effects ?? []).some(
                (effect: any) => effect.flags?.ilaris?.spellName === spellName,
            )
        },
        { actorName: ACTOR_NAME, itemName, spellName: SPELL_NAME },
        { timeout: 20000 },
    )
}

test.describe('E2E-053 · Adamantium Item effects', () => {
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
            async ({ actorName, spellUuid, spellName, weaponName, armorName }) => {
                const actor = game.actors?.getName(actorName) as any
                const source = (await foundry.utils.fromUuid(spellUuid)) as any
                if (!actor || !source) throw new Error('HatAlles oder Adamantium fehlt.')
                const sourceWeapon = Array.from(actor.items).find(
                    (item: any) => item.type === 'nahkampfwaffe',
                ) as any
                const sourceArmor = Array.from(actor.items).find(
                    (item: any) => item.type === 'ruestung',
                ) as any
                if (!sourceWeapon || !sourceArmor)
                    throw new Error('E2E benötigt eine Waffe und eine Rüstung als Vorlage.')

                const spellData = source.toObject()
                delete spellData._id
                spellData.name = spellName
                const weaponData = sourceWeapon.toObject()
                delete weaponData._id
                weaponData.name = weaponName
                weaponData.system.haerte = 3
                weaponData.system.gewicht = 1
                weaponData.system.schadenBonus = 0
                weaponData.effects = []
                weaponData.flags = {
                    ...weaponData.flags,
                    ilaris: { ...weaponData.flags?.ilaris, weaponEnchantments: [] },
                }
                const armorData = sourceArmor.toObject()
                delete armorData._id
                armorData.name = armorName
                armorData.system.haerte = 3
                armorData.system.gewicht = 1
                armorData.system.rs = 2
                armorData.effects = []
                const created = (await actor.createEmbeddedDocuments('Item', [
                    spellData,
                    weaponData,
                    armorData,
                ])) as any[]
                await actor.update({ 'system.abgeleitete.asp_stern': 100 })
                const weapon = created.find((item) => item.name === weaponName)
                const armor = created.find((item) => item.name === armorName)
                if (!weapon || !armor) throw new Error('E2E-Gegenstände wurden nicht erstellt.')
                return { weaponId: weapon.id, armorId: armor.id }
            },
            {
                actorName: ACTOR_NAME,
                spellUuid: SPELL_UUID,
                spellName: SPELL_NAME,
                weaponName: WEAPON_NAME,
                armorName: ARMOR_NAME,
            },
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

    test('buffs a weapon and armor independently, then restores both through visible release', async ({}, testInfo) => {
        const page = session!.page
        await castOnItem(page, WEAPON_NAME)
        await closeOpenApplications(page)
        await castOnItem(page, ARMOR_NAME)
        await closeOpenApplications(page)

        const buffed = await page.evaluate(
            ({ actorName, weaponId, armorId }) => {
                const actor = game.actors?.getName(actorName) as any
                const weapon = actor.items.get(weaponId)
                const armor = actor.items.get(armorId)
                return {
                    weapon: {
                        haerte: weapon.system.haerte,
                        schadenBonus: weapon.system.schadenBonus,
                        sourceHaerte: weapon.toObject().system.haerte,
                        sourceSchadenBonus: weapon.toObject().system.schadenBonus,
                        effects: Array.from(weapon.effects).map((effect: any) => ({
                            kind: effect.flags?.ilaris?.itemEffectKind,
                            duration: effect.flags?.ilaris?.itemEffectDuration,
                        })),
                    },
                    armor: {
                        haerte: armor.system.haerte,
                        rs: armor.system.rs,
                        sourceHaerte: armor.toObject().system.haerte,
                        sourceRs: armor.toObject().system.rs,
                        effectCount: armor.effects.size,
                    },
                }
            },
            { actorName: ACTOR_NAME, ...setup },
        )
        expect(buffed.weapon).toMatchObject({
            haerte: 6,
            schadenBonus: 2,
            sourceHaerte: 3,
            sourceSchadenBonus: 0,
        })
        expect(buffed.armor).toMatchObject({
            haerte: 6,
            rs: 3,
            sourceHaerte: 3,
            sourceRs: 2,
            effectCount: 1,
        })

        const actorSheet = await openActorSheet(page, ACTOR_NAME)
        await actorSheet.locator('nav [data-tab="kampf"]').click()
        await actorSheet
            .locator(`section.tab.kampf [data-action="itemEdit"][data-itemid="${setup.weaponId}"]`)
            .click()
        const weaponSheet = page.locator('.application.waffe').last()
        const weaponRelease = weaponSheet.locator(
            '.item-effect-entry [data-action="releaseItemEffect"][data-application-id]',
        )
        await expect(weaponRelease).toBeVisible()
        await expect(weaponSheet).toContainText('Adamantium')
        await weaponSheet.screenshot({ path: testInfo.outputPath('adamantium-weapon-sheet.png') })
        await weaponRelease.click()
        await page.waitForFunction(
            ({ actorName, itemId }) => {
                const item = (game.actors?.getName(actorName) as any)?.items.get(itemId)
                return item?.system.haerte === 3 && item?.system.schadenBonus === 0
            },
            { actorName: ACTOR_NAME, itemId: setup.weaponId },
        )

        await closeOpenApplications(page)
        const armorActorSheet = await openActorSheet(page, ACTOR_NAME)
        await armorActorSheet.locator('nav [data-tab="kampf"]').click()
        await armorActorSheet
            .locator(`section.tab.kampf [data-action="itemEdit"][data-itemid="${setup.armorId}"]`)
            .click()
        const armorSheet = page.locator('.application.ruestung').last()
        const armorRelease = armorSheet.locator(
            '.item-effect-entry [data-action="releaseItemEffect"][data-application-id]',
        )
        await expect(armorRelease).toBeVisible()
        await expect(armorSheet).toContainText('Adamantium')
        await armorSheet.screenshot({ path: testInfo.outputPath('adamantium-armor-sheet.png') })
        await armorRelease.click()
        await page.waitForFunction(
            ({ actorName, weaponId, armorId }) => {
                const actor = game.actors?.getName(actorName) as any
                const weapon = actor?.items.get(weaponId)
                const armor = actor?.items.get(armorId)
                return (
                    weapon?.system.haerte === 3 &&
                    weapon?.system.schadenBonus === 0 &&
                    armor?.system.haerte === 3 &&
                    armor?.system.rs === 2 &&
                    weapon?.effects.size === 0 &&
                    armor?.effects.size === 0
                )
            },
            { actorName: ACTOR_NAME, ...setup },
        )
        expect(diagnostics).toEqual([])
    })

    test('rejects an Item removed after selection with a visible German message', async ({}, testInfo) => {
        const page = session!.page
        const actorSheet = await openActorSheet(page, ACTOR_NAME)
        await openSpellDialog(actorSheet, SPELL_NAME)
        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(spellDialog).toBeVisible({ timeout: 15000 })
        const selector = spellDialog.locator('.item-target-selector select.item-target-source')
        await selector.selectOption(setup.weaponId)
        await page.evaluate(
            async ({ actorName, weaponId }) => {
                const actor = game.actors?.getName(actorName) as any
                await actor.deleteEmbeddedDocuments('Item', [weaponId])
            },
            { actorName: ACTOR_NAME, weaponId: setup.weaponId },
        )

        await spellDialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        await expect(page.getByText('Wähle einen eigenen passenden Gegenstand aus.')).toBeVisible()
        await spellDialog.screenshot({ path: testInfo.outputPath('adamantium-stale-item.png') })
        expect(
            await page.evaluate(
                ({ actorName, armorId }) =>
                    (game.actors?.getName(actorName) as any)?.items.get(armorId)?.effects.size,
                { actorName: ACTOR_NAME, armorId: setup.armorId },
            ),
        ).toBe(0)
        expect(diagnostics).toEqual([
            expect.stringContaining('Wähle einen eigenen passenden Gegenstand aus.'),
        ])
    })
})
