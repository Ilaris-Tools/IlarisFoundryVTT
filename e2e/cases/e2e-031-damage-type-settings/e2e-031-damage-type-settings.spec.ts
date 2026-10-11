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
const weaponDamageRollSetting = { namespace: 'Ilaris', key: 'expandWeaponDamageMultipliers' }

test.describe('E2E-031 · Damage Type Settings', () => {
    let originalSetting: import('../../shared/fixtures/foundry').FoundrySettingSnapshot | undefined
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
        originalWeaponDamageRollSetting = undefined
        await closeOpenApplications(page).catch(() => {})
        await dismissReloadDialog(page).catch(() => {})
        originalSetting = await page.evaluate(({ namespace, key }) => {
            return { namespace, key, value: game.settings.get(namespace, key) }
        }, damageTypesSetting)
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
        const table = dialog.locator('.damage-type-table')
        await expect(table.locator('thead th')).toHaveText([
            'Anzeigename',
            'Wirkung',
            'Elementarer Nebeneffekt',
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
        await editDialog.locator('input[name="elementalSideEffect"]').fill('nachbrennen')
        await expect(
            editDialog.locator('select[name="elementalSideEffectAttribute"]'),
        ).toBeVisible()
        await editDialog.locator('select[name="elementalSideEffectAttribute"]').selectOption('GE')
        expect(
            await editDialog.evaluate((dialog) => {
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
        await editDialog.screenshot({ path: 'test-results/elemental-damage-type-attribute.png' })
        await editDialog.locator('button:has-text("Übernehmen")').click()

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
        ).toHaveValue('nachbrennen')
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
