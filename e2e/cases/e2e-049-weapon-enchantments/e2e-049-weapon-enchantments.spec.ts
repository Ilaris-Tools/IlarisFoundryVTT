/**
 * E2E-049 – Bannschwert creates Item Active Effects and uses visible release controls.
 *
 * @spec openspec/changes/add-item-target-pre-effects/specs/weapon-enchantments/spec.md
 */

import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    openActorSheet,
    openPreEffectsTab,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
    setFoundrySettingForTest,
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
    await expect(spellDialog.locator('.item-target-selector')).toContainText('4 gAsP')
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
        session.page.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
        session.page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`${message.type()}: ${message.text()}`)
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
                // HatAlles has Mühelose Magie. Remove it for this case so the
                // ordinary listed cost is observable; the snapshot restores it.
                const costAdvantages = actor.items
                    .filter((item: any) => item.name === 'Mühelose Magie')
                    .map((item: any) => item.id)
                if (costAdvantages.length)
                    await actor.deleteEmbeddedDocuments('Item', costAdvantages)
                const staleSpellIds = Array.from(actor.items)
                    .filter((item: any) => item.name === spellName)
                    .map((item: any) => item.id)
                if (staleSpellIds.length) await actor.deleteEmbeddedDocuments('Item', staleSpellIds)

                const weapons = Array.from(actor.items).filter((item: any) =>
                    ['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type),
                ) as any[]
                const first = weapons.find((item) => item.type === 'nahkampfwaffe')
                const second = weapons.find((item) => item.type === 'fernkampfwaffe')
                if (!first || !second)
                    throw new Error('E2E benötigt eine eigene Nahkampf- und Fernkampfwaffe.')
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

    test.afterEach(async ({}, testInfo) => {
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
            {
                name: 'runtime diagnostics',
                run: async () => {
                    const warnings = diagnostics
                        .filter((diagnostic) => diagnostic.startsWith('warning: '))
                        .map((diagnostic) => diagnostic.replace(/^warning: /, ''))
                    const classified = classifyUIRuntimeDiagnostics(warnings)
                    if (classified.accepted.length)
                        await testInfo.attach('known-v14-baseline-diagnostics', {
                            body: JSON.stringify(classified.accepted, null, 2),
                            contentType: 'application/json',
                        })
                    expect([
                        ...diagnostics.filter((diagnostic) => !diagnostic.startsWith('warning: ')),
                        ...classified.unexpected,
                    ]).toEqual([])
                },
            },
        ])
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test('selects one weapon, grants +2 only in explicit banishment context, and releases only that binding', async ({}, testInfo) => {
        const page = session!.page
        const [firstWeapon, secondWeapon] = setup.weapons

        await page.evaluate(
            ({ actorName, spellName }) => {
                const actor = game.actors?.getName(actorName) as any
                actor.items.find((item: any) => item.name === spellName)?.sheet.render(true)
            },
            { actorName: ACTOR_NAME, spellName: SPELL_NAME },
        )
        const spellSheet = page
            .locator('.application.sheet.item')
            .filter({ hasText: SPELL_NAME })
            .last()
        await expect(spellSheet).toBeVisible()
        await openPreEffectsTab(spellSheet)
        await expect(spellSheet.locator('.item-target-editor')).toContainText(
            'Gegenstand verändern',
        )
        await expect(spellSheet.locator('.item-target-editor')).toContainText('Schadenstyp')
        await expect(spellSheet.locator('.item-target-editor')).toContainText('Energie binden')
        await expect(
            spellSheet.locator('input[name$=".itemTarget.boundResourceCost.amount"]'),
        ).toHaveValue('4')
        await expect(spellSheet.locator('.item-target-editor select[name$=".value"]')).toHaveValue(
            'MAGISCH',
        )
        await spellSheet.screenshot({ path: testInfo.outputPath('bannschwert-source-editor.png') })
        await closeOpenApplications(page)

        const initialEnergy = await page.evaluate((actorName) => {
            const energy = (game.actors?.getName(actorName) as any).system.abgeleitete
            return { bound: energy.gasp, current: energy.asp_stern, maximum: energy.asp }
        }, ACTOR_NAME)
        await castBannschwert(page, firstWeapon, testInfo.outputPath('bannschwert-selector.png'))
        await closeOpenApplications(page)
        await castBannschwert(page, secondWeapon)
        await expect
            .poll(() =>
                page.evaluate(
                    (actorName) => (game.actors?.getName(actorName) as any).system.abgeleitete.gasp,
                    ACTOR_NAME,
                ),
            )
            .toBe(initialEnergy.bound + 8)
        const afterCasts = await page.evaluate((actorName) => {
            const energy = (game.actors?.getName(actorName) as any).system.abgeleitete
            return { current: energy.asp_stern, maximum: energy.asp }
        }, ACTOR_NAME)
        expect(afterCasts.current).toBe(initialEnergy.current - 32)
        expect(afterCasts.maximum).toBe(initialEnergy.maximum - 8)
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
        await expect(weaponSheet.locator('.weapon-damage-type')).toContainText('Magisch')
        const enchantmentRow = enchantments
            .locator('.item-effect-entry')
            .filter({ hasText: SPELL_NAME })
        await expect(enchantmentRow).toHaveAttribute('data-tooltip', /Schadenstyp Magisch/)
        await expect(enchantmentRow).toContainText('4 gAsP')
        await expect(enchantmentRow).toContainText(ACTOR_NAME)
        await expect(enchantmentRow).toHaveAttribute(
            'data-tooltip',
            /AT \+2 gegen beschworene Wesen/,
        )
        await enchantmentRow.hover()
        await expect(page.locator('#tooltip')).toContainText('Schadenstyp Magisch')
        await page.screenshot({ path: testInfo.outputPath('bannschwert-weapon-tooltip.png') })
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
        await expect
            .poll(() =>
                page.evaluate(
                    (actorName) => (game.actors?.getName(actorName) as any).system.abgeleitete.gasp,
                    ACTOR_NAME,
                ),
            )
            .toBe(initialEnergy.bound + 4)
        const afterRelease = await page.evaluate((actorName) => {
            const energy = (game.actors?.getName(actorName) as any).system.abgeleitete
            return { current: energy.asp_stern, maximum: energy.asp }
        }, ACTOR_NAME)
        expect(afterRelease.current).toBe(afterCasts.current)
        expect(afterRelease.maximum).toBe(initialEnergy.maximum - 4)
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
    })

    test('recasting a weapon in Foundry stacking mode replaces its single reservation', async () => {
        const page = session!.page
        const setting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'supernaturalEffectStacking',
            'foundry',
        )
        try {
            const weapon = setup.weapons[0]
            const before = await page.evaluate((actorName) => {
                const energy = (game.actors?.getName(actorName) as any).system.abgeleitete
                return { bound: energy.gasp, current: energy.asp_stern }
            }, ACTOR_NAME)
            await castBannschwert(page, weapon)
            const firstIds = await page.evaluate(
                ({ actorName, id }) =>
                    Array.from((game.actors?.getName(actorName) as any).items.get(id).effects).map(
                        (effect: any) => effect.id,
                    ),
                { actorName: ACTOR_NAME, id: weapon.id },
            )
            expect(firstIds).toHaveLength(2)
            await closeOpenApplications(page)
            await castBannschwert(page, weapon)
            await expect
                .poll(() =>
                    page.evaluate(
                        ({ actorName, id, previous }) => {
                            const actor = game.actors?.getName(actorName) as any
                            const effects = Array.from(actor.items.get(id).effects) as any[]
                            return (
                                effects.length === 2 &&
                                effects.every((effect) => !previous.includes(effect.id)) &&
                                actor.system.abgeleitete.gasp
                            )
                        },
                        { actorName: ACTOR_NAME, id: weapon.id, previous: firstIds },
                    ),
                )
                .toBe(before.bound + 4)
            const current = await page.evaluate(
                (actorName) =>
                    (game.actors?.getName(actorName) as any).system.abgeleitete.asp_stern,
                ACTOR_NAME,
            )
            expect(current).toBe(before.current - 32)
        } finally {
            await restoreFoundrySetting(page, setting)
        }
    })

    test('melee and ranged sheets group legacy and Item enchantments once', async ({}, testInfo) => {
        const page = session!.page
        await page.evaluate(
            async ({ actorName, weapons }) => {
                const actor = game.actors?.getName(actorName) as any
                for (const weaponData of weapons) {
                    const weapon = actor?.items.get(weaponData.id) as any
                    if (!weapon) throw new Error(`E2E weapon ${weaponData.id} missing`)
                    await weapon.update({
                        'system.eigenschaften': [],
                        'flags.ilaris.weaponEnchantments': [
                            {
                                applicationId: `e2e-legacy-${weapon.id}`,
                                source: { spellName: 'Alte Bindung' },
                                magisch: true,
                                lifecycle: { type: 'persistent' },
                            },
                        ],
                    })
                    await weapon.createEmbeddedDocuments('ActiveEffect', [
                        {
                            name: 'Neue Bindung',
                            transfer: false,
                            changes: [],
                            flags: {
                                ilaris: {
                                    applicationId: `e2e-item-${weapon.id}`,
                                    itemEffectKind: 'override',
                                    spellName: 'Neue Bindung',
                                },
                            },
                            system: { ilarisTiming: { durationType: 'infinite' } },
                        },
                    ])
                }
            },
            { actorName: ACTOR_NAME, weapons: setup.weapons },
        )

        for (const weapon of setup.weapons) {
            await closeOpenApplications(page)
            const actorSheet = await openActorSheet(page, ACTOR_NAME)
            await actorSheet.locator('nav [data-tab="kampf"]').click()
            await actorSheet
                .locator(`section.tab.kampf [data-action="itemEdit"][data-itemid="${weapon.id}"]`)
                .click()
            const weaponSheet = page.locator('.application.waffe').last()
            await expect(weaponSheet).toBeVisible()
            const enchantments = weaponSheet.locator('section.item-effect-applications')
            await expect(enchantments).toHaveCount(1)
            await expect(enchantments.locator('h3')).toHaveText('Aktive Verzauberungen')
            await expect(enchantments.locator('.weapon-enchantment-entry')).toContainText(
                'Alte Bindung',
            )
            await expect(enchantments.locator('.item-effect-entry')).toContainText('Neue Bindung')
            await expect(
                enchantments.locator('[data-action="releaseWeaponEnchantment"]'),
            ).toHaveCount(1)
            await expect(enchantments.locator('[data-action="releaseItemEffect"]')).toHaveCount(1)
            await expect(weaponSheet.locator('.weapon-properties-empty')).toBeVisible()
            const readGeometry = () =>
                weaponSheet.evaluate((sheet) => {
                    const content = sheet.querySelector('.window-content') as HTMLElement
                    const viewport = content.getBoundingClientRect()
                    const left = viewport.left + content.clientLeft
                    const right = left + content.clientWidth
                    const selectors = [
                        '.sheet-header',
                        '.sheet-header input[name="name"]',
                        '.weapon-properties-empty',
                        '.add-eigenschaft',
                        '.item-effect-applications h3',
                        '[data-action="releaseWeaponEnchantment"]',
                        '[data-action="releaseItemEffect"]',
                    ]
                    return {
                        scrollWidth: content.scrollWidth,
                        clientWidth: content.clientWidth,
                        scrollLeft: content.scrollLeft,
                        left,
                        right,
                        bounds: selectors.map((selector) => {
                            const element = sheet.querySelector(selector) as HTMLElement
                            const rect = element.getBoundingClientRect()
                            const text = document.createRange()
                            text.selectNodeContents(element)
                            const textRect = text.getBoundingClientRect()
                            return {
                                selector,
                                left: rect.left,
                                right: rect.right,
                                textLeft: textRect.width ? textRect.left : rect.left,
                                textRight: textRect.width ? textRect.right : rect.right,
                                ancestors: Array.from(
                                    (function* () {
                                        let ancestor = element.parentElement
                                        while (ancestor && ancestor !== sheet) {
                                            yield ancestor
                                            ancestor = ancestor.parentElement
                                        }
                                    })(),
                                ).map((ancestor) => {
                                    const bounds = ancestor.getBoundingClientRect()
                                    return {
                                        tag: ancestor.tagName,
                                        classes: ancestor.className,
                                        scrollLeft: ancestor.scrollLeft,
                                        left: bounds.left + ancestor.clientLeft,
                                        right:
                                            bounds.left +
                                            ancestor.clientLeft +
                                            ancestor.clientWidth,
                                        overflowX: getComputedStyle(ancestor).overflowX,
                                    }
                                }),
                            }
                        }),
                    }
                })
            const geometry = await readGeometry()
            await testInfo.attach(`${weapon.type}-sheet-geometry`, {
                body: JSON.stringify(geometry, null, 2),
                contentType: 'application/json',
            })
            expect(geometry.scrollLeft).toBe(0)
            expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth + 1)
            for (const bounds of geometry.bounds) {
                expect(
                    bounds.left,
                    `${weapon.type}: ${bounds.selector} left edge`,
                ).toBeGreaterThanOrEqual(geometry.left - 1)
                expect(
                    bounds.right,
                    `${weapon.type}: ${bounds.selector} right edge`,
                ).toBeLessThanOrEqual(geometry.right + 1)
            }
            await expect(
                page.locator('#notifications .notification.info').filter({
                    hasText: /Bindung wurde gelöst/,
                }),
            ).toHaveCount(0)
            await weaponSheet.screenshot({
                path: testInfo.outputPath(`${weapon.type}-mixed-enchantments.png`),
            })
            const afterCapture = await readGeometry()
            await testInfo.attach(`${weapon.type}-sheet-geometry-after-capture`, {
                body: JSON.stringify(afterCapture, null, 2),
                contentType: 'application/json',
            })
            expect(afterCapture.scrollLeft).toBe(0)
            expect(afterCapture.scrollWidth).toBeLessThanOrEqual(afterCapture.clientWidth + 1)
            for (const bounds of afterCapture.bounds) {
                expect(
                    bounds.textLeft,
                    `${weapon.type}: ${bounds.selector} visible text left`,
                ).toBeGreaterThanOrEqual(afterCapture.left - 1)
                expect(
                    bounds.textRight,
                    `${weapon.type}: ${bounds.selector} visible text right`,
                ).toBeLessThanOrEqual(afterCapture.right + 1)
                for (const ancestor of bounds.ancestors) {
                    expect(
                        ancestor.scrollLeft,
                        `${weapon.type}: ${bounds.selector} ancestor ${ancestor.classes}`,
                    ).toBe(0)
                    if (['auto', 'scroll', 'hidden', 'clip'].includes(ancestor.overflowX)) {
                        expect(
                            bounds.textLeft,
                            `${weapon.type}: ${bounds.selector} ancestor clip left`,
                        ).toBeGreaterThanOrEqual(ancestor.left - 1)
                        expect(
                            bounds.textRight,
                            `${weapon.type}: ${bounds.selector} ancestor clip right`,
                        ).toBeLessThanOrEqual(ancestor.right + 1)
                    }
                }
            }
        }
    })
})
