/**
 * E2E-031 – Damage Type Settings
 *
 * @spec openspec/changes/healing-damage-types/specs/configurable-damage-types/spec.md
 * @scenario Edit button opens DialogV2 popup
 * @scenario DialogV2 saves edited type
 */

import { expect, test, type Page } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { serializeDefaultDamageTypes } from '../../../scripts/settings/damage-types.js'
import { serializeDefaultSideEffectDefinitions } from '../../../scripts/settings/side-effect-definitions.js'
import {
    closeOpenApplications,
    createE2ESession,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

async function dismissReloadDialog(page: Page) {
    // The reload dialog can appear asynchronously after a settings save;
    // wait for it instead of racing an immediate visibility check.
    const dialog = page.locator('#reload-world-confirm')
    try {
        await dialog.waitFor({ state: 'visible', timeout: 5000 })
        await dialog.locator('button[data-action="no"]').click()
    } catch {
        // No reload dialog appeared — nothing to dismiss.
    }
}

const damageTypesSetting = { namespace: 'Ilaris', key: 'damageTypes' }
const sideEffectSetting = { namespace: 'Ilaris', key: 'sideEffectDefinitions' }
const weaponDamageRollSetting = { namespace: 'Ilaris', key: 'expandWeaponDamageMultipliers' }

test.describe('E2E-031 · Damage Type Settings', () => {
    let originalSetting: import('../../shared/fixtures/foundry').FoundrySettingSnapshot | undefined
    let originalSideEffects:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let runtimeDiagnostics: string[] = []
    let originalWeaponDamageRollSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                runtimeDiagnostics.push(`console: ${message.text()}`)
        })
        session.page.on('pageerror', (error) =>
            runtimeDiagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        runtimeDiagnostics = []
        originalSetting = undefined
        originalSideEffects = undefined
        originalWeaponDamageRollSetting = undefined
        await closeOpenApplications(page).catch(() => {})
        await dismissReloadDialog(page).catch(() => {})
        originalSetting = await page.evaluate(({ namespace, key }) => {
            return { namespace, key, value: game.settings.get(namespace, key) }
        }, damageTypesSetting)
        originalSideEffects = await page.evaluate(({ namespace, key }) => {
            return { namespace, key, value: game.settings.get(namespace, key) }
        }, sideEffectSetting)
        await setFoundrySettingForTest(
            page,
            sideEffectSetting.namespace,
            sideEffectSetting.key,
            serializeDefaultSideEffectDefinitions(),
        )
        originalWeaponDamageRollSetting = await page.evaluate(({ namespace, key }) => {
            return { namespace, key, value: game.settings.get(namespace, key) }
        }, weaponDamageRollSetting)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'restore damage types',
                run: () =>
                    originalSetting
                        ? restoreFoundrySetting(page, originalSetting)
                        : Promise.resolve(),
            },
            {
                name: 'restore side effect definitions',
                run: () =>
                    originalSideEffects
                        ? restoreFoundrySetting(page, originalSideEffects)
                        : Promise.resolve(),
            },
            {
                name: 'restore weapon damage roll',
                run: () =>
                    originalWeaponDamageRollSetting
                        ? restoreFoundrySetting(page, originalWeaponDamageRollSetting)
                        : Promise.resolve(),
            },
            { name: 'runtime diagnostics', run: () => expect(runtimeDiagnostics).toEqual([]) },
        ])
    })

    test('shows all default damage types, elemental names and three settings tabs', async ({}, testInfo) => {
        const page = session!.page
        // The published world can retain an older, house-ruled 14-entry registry.
        // This case verifies the current system defaults and restores the exact world value.
        const defaults = serializeDefaultDamageTypes()
        await setFoundrySettingForTest(
            page,
            damageTypesSetting.namespace,
            damageTypesSetting.key,
            defaults,
        )
        expect(await page.evaluate(() => game.settings.get('Ilaris', 'damageTypes'))).toBe(defaults)
        await page.locator('#sidebar-tabs [data-tab="settings"]').click()
        await page.locator('#settings button[data-action="openApp"][data-app="configure"]').click()
        const coreSettings = page.locator('#settings-config')
        await expect(coreSettings).toBeVisible()
        await coreSettings.locator('nav [data-tab="system"]').click()
        await coreSettings
            .locator('button[data-action="openSubmenu"][data-key="Ilaris.ilarisSettingsMenu"]')
            .click()

        const dialog = page.locator('.settings-dialog').last()
        await expect(dialog).toBeVisible({ timeout: 15000 })
        const navigation = dialog.locator('nav[data-group="primary"] [data-tab]')
        await expect(navigation).toHaveCount(3)
        await expect(navigation).toHaveText(['Benutzte Kompendien', 'Automatisierung', 'Allgemein'])
        await navigation.filter({ hasText: 'Automatisierung' }).click()
        await expect(dialog.locator('.automation-settings-group .setting-row')).toHaveCount(2)
        await expect(dialog.locator('.automation .setting-group-hint')).toBeVisible()

        await navigation.filter({ hasText: 'Allgemein' }).click()
        const table = dialog.locator('.damage-type-list .damage-type-table')
        await expect(table.locator('thead th')).toHaveText([
            'Anzeigename',
            'Wirkung',
            'Nebeneffekt',
            'Schlüssel',
            'Aktionen',
        ])
        await expect(table.locator('tbody tr')).toHaveCount(14)
        for (const [key, name, attribute] of [
            ['FEUER', 'Nachbrennen', 'KO'],
            ['EIS', 'Erfrieren', 'KO'],
            ['ERZ', 'Niederschmettern', 'KK'],
            ['HUMUS', 'Fesseln', 'GE'],
            ['LUFT', 'Zurückstoßen', 'KK'],
            ['WASSER', 'Ertränken', 'GE'],
        ]) {
            const row = table
                .locator('tbody tr')
                .filter({ has: page.locator(`td:text-is("${key}")`) })
            await expect(row.locator('.damage-type-side-effect')).toContainText(
                `${name} (${attribute})`,
            )
            await expect(row.locator('.damage-type-behavior .damage-type-chip')).toHaveCount(2)
        }
        await expect(table.locator('.damage-type-row').first().locator('td').first()).toHaveText(
            'Profan (Wunden)',
        )
        await expect(table.locator('.damage-type-row').first().locator('td').nth(3)).toHaveText(
            'PROFAN',
        )
        await expect(table.locator('.edit-damage-type').first()).toHaveAttribute(
            'data-tooltip',
            'Bearbeiten',
        )
        const alignment = await table.evaluate((element) => {
            const headers = Array.from(element.querySelectorAll('thead th'))
            const rows = Array.from(element.querySelectorAll('tbody tr'))
            return rows.every((row) =>
                Array.from(row.querySelectorAll('td')).every(
                    (cell, index) =>
                        Math.abs(
                            cell.getBoundingClientRect().left -
                                headers[index].getBoundingClientRect().left,
                        ) < 2,
                ),
            )
        })
        expect(alignment).toBe(true)
        const header = table.locator('thead')
        await header.scrollIntoViewIfNeeded()
        await expect(header).toBeInViewport()
        const readability = await header
            .locator('th')
            .first()
            .evaluate((cell) => {
                const parseColor = (value: string) => {
                    const channels = value.match(/[\d.]+/g)?.map(Number)
                    if (!channels || channels.length < 3)
                        throw new Error(`Invalid CSS color: ${value}`)
                    return channels
                }
                const backgrounds = [cell, cell.parentElement!, cell.closest('thead')!]
                const backgroundColor = backgrounds
                    .map((element) => getComputedStyle(element).backgroundColor)
                    .find((color) => (parseColor(color)[3] ?? 1) > 0)
                if (!backgroundColor)
                    throw new Error('No painted damage-type table header background')
                const textColor = getComputedStyle(cell).color
                const luminance = (color: string) => {
                    const channels = parseColor(color)
                        .slice(0, 3)
                        .map((channel) => {
                            const value = channel / 255
                            return value <= 0.04045
                                ? value / 12.92
                                : ((value + 0.055) / 1.055) ** 2.4
                        })
                    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
                }
                const [lighter, darker] = [luminance(textColor), luminance(backgroundColor)].sort(
                    (a, b) => b - a,
                )
                return { contrast: (lighter + 0.05) / (darker + 0.05), textColor, backgroundColor }
            })
        expect(readability.contrast, JSON.stringify(readability)).toBeGreaterThanOrEqual(4.5)
        await dialog.screenshot({ path: testInfo.outputPath('settings-damage-types.png') })
    })

    test('supports edit, add, delete, behavior persistence, and reopening', async () => {
        const page = session!.page
        await page.evaluate(() => {
            const menu = game.settings.menus.get('Ilaris.ilarisSettingsMenu')
            if (!menu?.type) throw new Error('Ilaris settings menu is not registered')
            new menu.type().render({ force: true })
        })

        const settingsDialog = page.locator('.settings-dialog').last()
        await expect(settingsDialog).toBeVisible({ timeout: 15000 })
        await settingsDialog.locator('nav [data-tab="GENERAL"]').click()

        const damageTypeRow = settingsDialog.locator('.damage-type-row').first()
        await expect(damageTypeRow).toBeVisible({ timeout: 10000 })
        await expect(damageTypeRow.locator('.damage-type-behavior')).toContainText('Schaden')

        await damageTypeRow.locator('.edit-damage-type').click()
        const editDialog = page
            .locator('.application, .window-app')
            .filter({ hasText: 'Schadenstyp bearbeiten' })
            .last()
        await expect(editDialog).toBeVisible({ timeout: 10000 })
        await editDialog.locator('input[name="label"]').fill('Profan (bearbeitet)')
        await editDialog.locator('input[name="elementalSideEffect"]').fill('Nicht definiert')
        await editDialog.locator('button:has-text("Übernehmen")').click()
        const rejectedSideEffectDiagnostic =
            'console: Unbekannter Nebeneffekt. Bitte einen Vorschlag aus der Liste auswählen.'
        await expect
            .poll(() =>
                runtimeDiagnostics.some((entry) => entry.startsWith(rejectedSideEffectDiagnostic)),
            )
            .toBe(true)
        runtimeDiagnostics = runtimeDiagnostics.filter(
            (entry) => !entry.startsWith(rejectedSideEffectDiagnostic),
        )
        await expect(settingsDialog.locator('.damage-type-row').first()).toContainText(
            'Profan (Wunden)',
        )
        await damageTypeRow.locator('.edit-damage-type').click()
        const validEditDialog = page
            .locator('.application, .window-app')
            .filter({ hasText: 'Schadenstyp bearbeiten' })
            .last()
        await validEditDialog.locator('input[name="label"]').fill('Profan (bearbeitet)')
        await validEditDialog.locator('input[name="elementalSideEffect"]').fill('Nachbrennen')
        await expect(
            validEditDialog.locator('select[name="elementalSideEffectAttribute"]'),
        ).toBeVisible()
        await validEditDialog
            .locator('select[name="elementalSideEffectAttribute"]')
            .selectOption('GE')
        expect(
            await validEditDialog.evaluate((dialog) => {
                const sideEffect = dialog.querySelector('input[name="elementalSideEffect"]')
                const attribute = dialog.querySelector(
                    'select[name="elementalSideEffectAttribute"]',
                )
                return Boolean(
                    sideEffect?.compareDocumentPosition(attribute!) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
                )
            }),
        ).toBe(true)
        await validEditDialog.screenshot({
            path: 'test-results/elemental-damage-type-attribute.png',
        })
        await validEditDialog.locator('button:has-text("Übernehmen")').click()

        await expect(settingsDialog.locator('.damage-type-row').first()).toContainText(
            'Profan (bearbeitet)',
        )

        await settingsDialog.locator('.add-damage-type').click()
        const addDialog = page
            .locator('.application, .window-app')
            .filter({ hasText: 'Neuer Schadenstyp' })
            .last()
        await expect(addDialog).toBeVisible({ timeout: 10000 })
        await addDialog.locator('input[name="value"]').fill('TEST_HEALING')
        await addDialog.locator('input[name="label"]').fill('Testheilung')
        await addDialog.locator('input[name="healing"]').check()
        await addDialog.locator('input[name="targetsErschoepfung"]').check()
        await addDialog.locator('button:has-text("Übernehmen")').click()
        await expect(
            settingsDialog.locator('.damage-type-row').filter({ hasText: 'Testheilung' }),
        ).toHaveCount(1)

        await settingsDialog.locator('button[data-action="saveSettings"]').click()
        await dismissReloadDialog(page)

        await page.waitForFunction(
            ({ namespace, key }) => {
                return JSON.parse(game.settings.get(namespace, key)).some(
                    (type: any) =>
                        type.label === 'Profan (bearbeitet)' &&
                        type.behavior?.elementalSideEffect === 'nachbrennen' &&
                        type.behavior?.elementalSideEffectAttribute === 'GE',
                )
            },
            damageTypesSetting,
            { timeout: 10000 },
        )

        await page.evaluate(() => {
            const menu = game.settings.menus.get('Ilaris.ilarisSettingsMenu')
            if (!menu?.type) throw new Error('Ilaris settings menu is not registered')
            new menu.type().render({ force: true })
        })
        const reopenedDialog = page.locator('.settings-dialog').last()
        await expect(reopenedDialog).toBeVisible({ timeout: 15000 })
        await reopenedDialog.locator('nav [data-tab="GENERAL"]').click()
        await expect(reopenedDialog.locator('.damage-type-row').first()).toContainText(
            'Profan (bearbeitet)',
        )
        const reopenedProfanRow = reopenedDialog
            .locator('.damage-type-row')
            .filter({ hasText: 'Profan (bearbeitet)' })
            .first()
        await reopenedProfanRow.locator('.edit-damage-type').click()
        const clearSideEffectDialog = page
            .locator('.application, .window-app')
            .filter({ hasText: 'Schadenstyp bearbeiten' })
            .last()
        await expect(
            clearSideEffectDialog.locator('input[name="elementalSideEffect"]'),
        ).toHaveValue('Nachbrennen')
        await expect(
            clearSideEffectDialog.locator('select[name="elementalSideEffectAttribute"]'),
        ).toHaveValue('GE')
        await clearSideEffectDialog.locator('input[name="elementalSideEffect"]').fill('')
        await clearSideEffectDialog.locator('button:has-text("Übernehmen")').click()
        await reopenedDialog.locator('button[data-action="saveSettings"]').click()
        await dismissReloadDialog(page)
        await page.waitForFunction(
            () =>
                JSON.parse(game.settings.get('Ilaris', 'damageTypes')).find(
                    (type: any) => type.label === 'Profan (bearbeitet)',
                )?.behavior?.elementalSideEffect === null,
            undefined,
            { timeout: 10000 },
        )

        await page.evaluate(() => {
            const menu = game.settings.menus.get('Ilaris.ilarisSettingsMenu')
            if (!menu?.type) throw new Error('Ilaris settings menu is not registered')
            new menu.type().render({ force: true })
        })
        const finalDialog = page.locator('.settings-dialog').last()
        await expect(finalDialog).toBeVisible({ timeout: 15000 })
        await finalDialog.locator('nav [data-tab="GENERAL"]').click()
        const persistedCustom = await page.evaluate(() => {
            return JSON.parse(game.settings.get('Ilaris', 'damageTypes')).find(
                (type: any) => type.value === 'TEST_HEALING',
            )
        })
        expect(persistedCustom).toMatchObject({
            label: 'Testheilung',
            behavior: { healing: true, targetsErschoepfung: true },
        })

        const customRow = finalDialog
            .locator('.damage-type-row')
            .filter({ hasText: 'Testheilung' })
            .first()
        await customRow.locator('.delete-damage-type').click()
        await expect(
            reopenedDialog.locator('.damage-type-row').filter({ hasText: 'Testheilung' }),
        ).toHaveCount(0)
        await finalDialog.locator('button[data-action="saveSettings"]').click()
        await dismissReloadDialog(page)
        await page.waitForFunction(
            () =>
                !JSON.parse(game.settings.get('Ilaris', 'damageTypes')).some(
                    (type: any) => type.value === 'TEST_HEALING',
                ),
            undefined,
            { timeout: 10000 },
        )
    })

    test('describes each side-effect outcome while preserving the chosen behavior kind', async ({}, testInfo) => {
        const page = session!.page
        await page.evaluate(() => {
            const menu = game.settings.menus.get('Ilaris.ilarisSettingsMenu')
            if (!menu?.type) throw new Error('Ilaris settings menu is not registered')
            new menu.type().render({ force: true })
        })
        const settingsDialog = page.locator('.settings-dialog').last()
        await expect(settingsDialog).toBeVisible()
        await settingsDialog.locator('nav [data-tab="GENERAL"]').click()
        const list = settingsDialog.locator('.side-effect-definition-list')
        await expect(list.locator('thead th')).toHaveText([
            'Anzeigename',
            'Regelwirkung',
            'Prüfattribut',
            'Key',
            'Aktionen',
        ])
        await list.screenshot({ path: testInfo.outputPath('side-effect-rule-default-list.png') })

        await settingsDialog.locator('.add-side-effect-definition').click()
        const editor = page
            .locator('.application, .window-app')
            .filter({ has: page.locator('.window-title:text-is("Neuer Nebeneffekt")') })
            .last()
        await expect(editor).toBeVisible()
        await expect(editor.locator('label[for="side-effect-behavior"]')).toHaveText('Regelwirkung')
        const behaviorOptions = editor.locator('select[name="behaviorKind"] option')
        await expect(behaviorOptions).toHaveText([
            '1 Wunde nach 4 eigenen Phasen',
            '1 Punkt Erschöpfung',
            'Handlungsunfähig (2 Phasen; Marker)',
            'Gefesselt (4 Phasen; Marker)',
            'Sehr schlechte Position (Liegend)',
            '4 Schritt zurückstoßen (manuell)',
        ])
        await editor.screenshot({ path: testInfo.outputPath('side-effect-rule-editor.png') })
        await editor.locator('input[name="id"]').fill('e2e_funkenglut')
        await editor.locator('input[name="label"]').fill('Funkenglut')
        await editor
            .locator('select[name="behaviorKind"]')
            .selectOption({ label: '1 Wunde nach 4 eigenen Phasen' })
        await editor.locator('select[name="attribute"]').selectOption('MU')
        await editor.getByRole('button', { name: 'Übernehmen' }).click()
        await expect(editor).toBeHidden()

        const customRow = list
            .locator('.side-effect-definition-row')
            .filter({ has: page.locator('td:text-is("e2e_funkenglut")') })
        await expect(customRow.locator('td').nth(0)).toHaveText('Funkenglut')
        await expect(customRow.locator('td').nth(1)).toHaveText('1 Wunde nach 4 eigenen Phasen')
        await expect(customRow.locator('td').nth(2)).toHaveText('MU')
        await expect(customRow.locator('td').nth(3)).toHaveText('e2e_funkenglut')
        await expect(customRow.locator('.edit-side-effect-definition')).toBeVisible()
        await expect(customRow.locator('.delete-side-effect-definition')).toBeVisible()
        await list.screenshot({ path: testInfo.outputPath('side-effect-rule-list.png') })
        await settingsDialog.locator('button[data-action="saveSettings"]').click()
        await dismissReloadDialog(page)
        await expect
            .poll(() =>
                page.evaluate(() =>
                    JSON.parse(game.settings.get('Ilaris', 'sideEffectDefinitions')).find(
                        (definition: any) => definition.id === 'e2e_funkenglut',
                    ),
                ),
            )
            .toEqual({
                id: 'e2e_funkenglut',
                label: 'Funkenglut',
                attribute: 'MU',
                behaviorKind: 'nachbrennen',
            })

        await page.evaluate(() => {
            const menu = game.settings.menus.get('Ilaris.ilarisSettingsMenu')
            if (!menu?.type) throw new Error('Ilaris settings menu is not registered')
            new menu.type().render({ force: true })
        })
        await expect(settingsDialog).toBeVisible()
        await settingsDialog.locator('nav [data-tab="GENERAL"]').click()
        const reopenedRow = settingsDialog
            .locator('.side-effect-definition-row')
            .filter({ has: page.locator('td:text-is("e2e_funkenglut")') })
        await expect(reopenedRow).toContainText('1 Wunde nach 4 eigenen Phasen')
        await reopenedRow.locator('.edit-side-effect-definition').click()
        const editDialog = page
            .locator('.application, .window-app')
            .filter({ has: page.locator('.window-title:text-is("Nebeneffekt bearbeiten")') })
            .last()
        await expect(editDialog).toBeVisible()
        await expect(editDialog.locator('select[name="behaviorKind"]')).toHaveValue('nachbrennen')
        await expect(editDialog.locator('select[name="behaviorKind"] option:checked')).toHaveText(
            '1 Wunde nach 4 eigenen Phasen',
        )
    })

    test('repairs an unmapped legacy type and stores a configured side effect by key', async () => {
        const page = session!.page
        const defaults = JSON.parse(serializeDefaultDamageTypes())
        defaults.find((type: any) => type.value === 'FEUER').behavior.elementalSideEffect = null
        await setFoundrySettingForTest(page, 'Ilaris', 'damageTypes', JSON.stringify(defaults))

        await page.evaluate(() => {
            const menu = game.settings.menus.get('Ilaris.ilarisSettingsMenu')
            if (!menu?.type) throw new Error('Ilaris settings menu is not registered')
            new menu.type().render({ force: true })
        })
        const settingsDialog = page.locator('.settings-dialog').last()
        await expect(settingsDialog).toBeVisible()
        await settingsDialog.locator('nav [data-tab="GENERAL"]').click()
        const fireRow = settingsDialog.locator('.damage-type-row').filter({ hasText: 'FEUER' })
        await expect(fireRow.locator('.damage-type-side-effect')).toHaveText('—')
        await settingsDialog.locator('.restore-default-side-effects').click()
        await expect(fireRow.locator('.damage-type-side-effect')).toContainText('Nachbrennen (KO)')
        const referencedEffect = settingsDialog
            .locator('.side-effect-definition-row')
            .filter({ hasText: 'nachbrennen' })
        await referencedEffect.locator('.delete-side-effect-definition').click()
        const referencedEffectDiagnostic =
            'console: Nebeneffekt nachbrennen wird bereits verwendet und kann nicht gelöscht werden.'
        await expect
            .poll(() =>
                runtimeDiagnostics.some((entry) => entry.startsWith(referencedEffectDiagnostic)),
            )
            .toBe(true)
        runtimeDiagnostics = runtimeDiagnostics.filter(
            (entry) => !entry.startsWith(referencedEffectDiagnostic),
        )
        await expect(referencedEffect).toHaveCount(1)

        await settingsDialog.locator('.add-side-effect-definition').click()
        const sideEffectDialog = page
            .locator('.application, .window-app')
            .filter({ hasText: 'Neuer Nebeneffekt' })
            .last()
        await expect(sideEffectDialog).toBeVisible()
        await sideEffectDialog.locator('input[name="id"]').fill('glut')
        await sideEffectDialog.locator('input[name="label"]').fill('Glut')
        await sideEffectDialog.locator('select[name="behaviorKind"]').selectOption('nachbrennen')
        await sideEffectDialog.locator('select[name="attribute"]').selectOption('MU')
        await sideEffectDialog.getByRole('button', { name: 'Übernehmen' }).click()
        await expect(
            settingsDialog.locator('.side-effect-definition-row').filter({ hasText: 'Glut' }),
        ).toHaveCount(1)

        await settingsDialog.locator('.add-damage-type').click()
        const addDamageTypeDialog = page
            .locator('.application, .window-app')
            .filter({ hasText: 'Neuer Schadenstyp' })
            .last()
        await expect(addDamageTypeDialog).toBeVisible()
        await addDamageTypeDialog.locator('input[name="value"]').fill('TEST_GLUT')
        await addDamageTypeDialog.locator('input[name="label"]').fill('Testglut')
        await addDamageTypeDialog.locator('input[name="elementalSideEffect"]').fill('Glut')
        await addDamageTypeDialog.getByRole('button', { name: 'Übernehmen' }).click()
        await expect(
            settingsDialog.locator('.damage-type-row').filter({ hasText: 'Testglut' }),
        ).toContainText('Glut (MU)')
        await settingsDialog.screenshot({ path: 'test-results/configured-side-effects.png' })
        await settingsDialog.locator('button[data-action="saveSettings"]').click()
        await dismissReloadDialog(page)

        await expect
            .poll(() =>
                page.evaluate(() => ({
                    types: JSON.parse(game.settings.get('Ilaris', 'damageTypes')),
                    definitions: JSON.parse(game.settings.get('Ilaris', 'sideEffectDefinitions')),
                })),
            )
            .toEqual(
                expect.objectContaining({
                    types: expect.arrayContaining([
                        expect.objectContaining({
                            value: 'FEUER',
                            behavior: expect.objectContaining({
                                elementalSideEffect: 'nachbrennen',
                            }),
                        }),
                        expect.objectContaining({
                            value: 'TEST_GLUT',
                            behavior: expect.objectContaining({ elementalSideEffect: 'glut' }),
                        }),
                    ]),
                    definitions: expect.arrayContaining([
                        expect.objectContaining({
                            id: 'glut',
                            behaviorKind: 'nachbrennen',
                            attribute: 'MU',
                        }),
                    ]),
                }),
            )
    })

    test('confirms a scoped default reset and stages it until Save', async ({}, testInfo) => {
        const page = session!.page
        const definitions = JSON.parse(serializeDefaultSideEffectDefinitions()) as any[]
        definitions[0] = { ...definitions[0], label: 'Brennend', attribute: 'MU' }
        definitions.push({
            id: 'glut',
            label: 'Glut',
            attribute: 'MU',
            behaviorKind: 'nachbrennen',
        })
        const types = (JSON.parse(serializeDefaultDamageTypes()) as any[]).filter(
            (type) => type.value !== 'WASSER',
        )
        types.find((type) => type.value === 'FEUER').behavior.elementalSideEffect = null
        types.find((type) => type.value === 'FEUER').behavior.elementalSideEffectAttribute = 'MU'
        types.find((type) => type.value === 'EIS').behavior.elementalSideEffect = 'glut'
        types.find((type) => type.value === 'ERZ').behavior.bypassesArmor = true
        types.push({
            value: 'TEST_GLUT',
            label: 'Testglut',
            behavior: { elementalSideEffect: 'glut', elementalSideEffectAttribute: null },
        })
        const seededDefinitions = JSON.stringify(definitions)
        const seededTypes = JSON.stringify(types)
        await setFoundrySettingForTest(page, 'Ilaris', 'sideEffectDefinitions', seededDefinitions)
        await setFoundrySettingForTest(page, 'Ilaris', 'damageTypes', seededTypes)

        await page.locator('#sidebar-tabs [data-tab="settings"]').click()
        await page.locator('#settings button[data-action="openApp"][data-app="configure"]').click()
        const coreSettings = page.locator('#settings-config')
        await expect(coreSettings).toBeVisible()
        await coreSettings.locator('nav [data-tab="system"]').click()
        const openSystemSettings = () =>
            coreSettings
                .locator('button[data-action="openSubmenu"][data-key="Ilaris.ilarisSettingsMenu"]')
                .click()
        await openSystemSettings()

        const settingsDialog = page.locator('.settings-dialog').last()
        await expect(settingsDialog).toBeVisible()
        await settingsDialog.locator('nav [data-tab="GENERAL"]').click()
        const fireRow = settingsDialog.locator('.damage-type-row').filter({ hasText: 'FEUER' })
        const iceRow = settingsDialog.locator('.damage-type-row').filter({ hasText: 'EIS' })
        await expect(fireRow.locator('.damage-type-side-effect')).toHaveText('—')
        await expect(iceRow.locator('.damage-type-side-effect')).toContainText('Glut')
        await expect(settingsDialog.locator('.restore-default-side-effects')).toBeVisible()
        await expect(settingsDialog.locator('.reset-default-side-effects')).toBeVisible()
        await settingsDialog.locator('.reset-default-side-effects').click()

        const confirmation = page
            .locator('.application')
            .filter({
                has: page.locator('.window-title:text-is("Standard-Nebeneffekte zurücksetzen")'),
            })
            .last()
        await expect(confirmation).toBeVisible()
        await expect(confirmation).toContainText('Eigene Nebeneffekte und Schadensarten')
        await expect(confirmation).toContainText('Entfernte Standard-Schadensarten')
        await expect(confirmation).toContainText('Einstellungen speichern')
        await expect(confirmation).toContainText('Feuer: Nachbrennen (KO)')
        await expect(confirmation).not.toContainText('Wasser: Ertränken')
        await confirmation.screenshot({
            path: testInfo.outputPath('side-effect-reset-confirmation.png'),
        })
        await confirmation.getByRole('button', { name: 'Abbrechen' }).click()
        await expect(confirmation).toBeHidden()
        await expect(fireRow.locator('.damage-type-side-effect')).toHaveText('—')
        expect(await page.evaluate(() => game.settings.get('Ilaris', 'damageTypes'))).toBe(
            seededTypes,
        )

        await settingsDialog.locator('.reset-default-side-effects').click()
        await expect(confirmation).toBeVisible()
        await confirmation.getByRole('button', { name: 'Standards zurücksetzen' }).click()
        await expect(confirmation).toBeHidden()
        await expect(fireRow.locator('.damage-type-side-effect')).toContainText('Nachbrennen (KO)')
        await expect(iceRow.locator('.damage-type-side-effect')).toContainText('Erfrieren (KO)')
        await expect(
            settingsDialog
                .locator('.side-effect-definition-row')
                .filter({ has: page.locator('td:text-is("nachbrennen")') }),
        ).toHaveCount(1)
        await expect(
            settingsDialog.locator('.side-effect-definition-row').filter({ hasText: 'Glut' }),
        ).toHaveCount(1)
        await expect(
            settingsDialog.locator('.damage-type-row').filter({ hasText: 'TEST_GLUT' }),
        ).toHaveCount(1)
        await expect(
            settingsDialog.locator('.damage-type-row').filter({ hasText: 'WASSER' }),
        ).toHaveCount(0)
        await fireRow.scrollIntoViewIfNeeded()
        await settingsDialog.screenshot({
            path: testInfo.outputPath('side-effect-reset-preview.png'),
        })
        await settingsDialog.locator('.reset-default-side-effects').scrollIntoViewIfNeeded()
        await settingsDialog.screenshot({
            path: testInfo.outputPath('side-effect-reset-actions.png'),
        })
        expect(await page.evaluate(() => game.settings.get('Ilaris', 'damageTypes'))).toBe(
            seededTypes,
        )
        expect(
            await page.evaluate(() => game.settings.get('Ilaris', 'sideEffectDefinitions')),
        ).toBe(seededDefinitions)

        await settingsDialog.locator('button[data-action="close"]').click()
        await expect(settingsDialog).toHaveCount(0)
        expect(await page.evaluate(() => game.settings.get('Ilaris', 'damageTypes'))).toBe(
            seededTypes,
        )
        await openSystemSettings()
        await expect(settingsDialog).toBeVisible()
        await settingsDialog.locator('nav [data-tab="GENERAL"]').click()
        await expect(
            settingsDialog
                .locator('.damage-type-row')
                .filter({ hasText: 'FEUER' })
                .locator('.damage-type-side-effect'),
        ).toHaveText('—')
        await settingsDialog.locator('.reset-default-side-effects').click()
        await expect(confirmation).toBeVisible()
        await confirmation.getByRole('button', { name: 'Standards zurücksetzen' }).click()
        await expect(confirmation).toBeHidden()
        await settingsDialog.locator('button[data-action="saveSettings"]').click()
        await dismissReloadDialog(page)

        await expect
            .poll(() =>
                page.evaluate(() => ({
                    definitions: JSON.parse(game.settings.get('Ilaris', 'sideEffectDefinitions')),
                    types: JSON.parse(game.settings.get('Ilaris', 'damageTypes')),
                })),
            )
            .toEqual(
                expect.objectContaining({
                    definitions: expect.arrayContaining([
                        expect.objectContaining({
                            id: 'nachbrennen',
                            label: 'Nachbrennen',
                            attribute: 'KO',
                        }),
                        expect.objectContaining({ id: 'glut', label: 'Glut' }),
                    ]),
                    types: expect.arrayContaining([
                        expect.objectContaining({
                            value: 'FEUER',
                            behavior: expect.objectContaining({
                                elementalSideEffect: 'nachbrennen',
                                elementalSideEffectAttribute: 'KO',
                            }),
                        }),
                        expect.objectContaining({
                            value: 'EIS',
                            behavior: expect.objectContaining({ elementalSideEffect: 'erfrieren' }),
                        }),
                        expect.objectContaining({
                            value: 'ERZ',
                            behavior: expect.objectContaining({ bypassesArmor: true }),
                        }),
                        expect.objectContaining({
                            value: 'TEST_GLUT',
                            behavior: expect.objectContaining({ elementalSideEffect: 'glut' }),
                        }),
                    ]),
                }),
            )
        const storedTypes = await page.evaluate(() =>
            JSON.parse(game.settings.get('Ilaris', 'damageTypes')),
        )
        expect(storedTypes.some((type: any) => type.value === 'WASSER')).toBe(false)

        await openSystemSettings()
        await expect(settingsDialog).toBeVisible()
        await settingsDialog.locator('nav [data-tab="GENERAL"]').click()
        await expect(
            settingsDialog
                .locator('.damage-type-row')
                .filter({ hasText: 'FEUER' })
                .locator('.damage-type-side-effect'),
        ).toContainText('Nachbrennen (KO)')
    })

    test('GM enables and persists weapon damage roll expansion', async () => {
        const page = session!.page
        await page.evaluate(() => {
            const menu = game.settings.menus.get('Ilaris.ilarisSettingsMenu')
            if (!menu?.type) throw new Error('Ilaris settings menu is not registered')
            new menu.type().render({ force: true })
        })

        const settingsDialog = page.locator('.settings-dialog').last()
        await expect(settingsDialog).toBeVisible({ timeout: 15000 })
        await settingsDialog.locator('nav [data-tab="GENERAL"]').click()

        const settingInput = settingsDialog.locator(
            'input[name="general.expandWeaponDamageMultipliers"]',
        )
        await expect(settingInput).toBeVisible({ timeout: 10000 })
        await settingInput.check()
        await settingsDialog.locator('button[data-action="saveSettings"]').click()
        await dismissReloadDialog(page)

        await page.waitForFunction(
            ({ namespace, key }) => game.settings.get(namespace, key) === true,
            weaponDamageRollSetting,
            { timeout: 10000 },
        )
    })
})
