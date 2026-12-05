/** E2E: concentration check settings persist and reset through the real settings dialog. */
import { expect, test, type Page } from '@playwright/test'
import { DIALOG_EDITABLE_SETTINGS } from '../../../scripts/settings/dialog-editable-settings.js'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    closeOpenApplications,
    createE2ESession,
    foundryConfig,
    loginAndJoinWorld,
} from '../../shared/fixtures/foundry'

async function openGeneral(page: Page) {
    await page.locator('#sidebar-tabs [data-tab="settings"]').click()
    await page.locator('#settings button[data-action="openApp"][data-app="configure"]').click()
    const core = page.locator('#settings-config')
    await expect(core).toBeVisible()
    await core.locator('nav [data-tab="system"]').click()
    await core
        .locator('button[data-action="openSubmenu"][data-key="Ilaris.ilarisSettingsMenu"]')
        .click()
    const dialog = page.locator('.settings-dialog').last()
    await expect(dialog).toBeVisible()
    await dialog.locator('nav [data-tab="GENERAL"]').click()
    return dialog
}

async function save(page: Page) {
    await page
        .locator('.settings-dialog')
        .last()
        .locator('button[data-action="saveSettings"]')
        .click()
    const reload = page.locator('#reload-world-confirm')
    await expect(reload).toBeVisible()
    await reload.locator('button[data-action="no"]').click()
    await closeOpenApplications(page)
}

test('GM saves skill and talent choices, sees unavailable value, and resets the default', async ({
    browser,
}, testInfo) => {
    const session = await createE2ESession(browser)
    const page = session.page
    const diagnostics: string[] = []
    let playerContext: Awaited<ReturnType<typeof browser.newContext>> | undefined
    let playerPage: Page | undefined
    let playerSnapshots: Array<{ namespace: string; key: string; value: unknown }> = []
    let lastSavedAlternative = ''
    page.on('console', (message) => {
        if (['warning', 'error'].includes(message.type()))
            diagnostics.push(`${message.type()}: ${message.text()}`)
    })
    page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.stack || error.message}`))
    const snapshots = await page.evaluate(
        (keys) =>
            keys.map((key) => ({
                namespace: 'Ilaris',
                key,
                value: game.settings.get('Ilaris', key),
            })),
        DIALOG_EDITABLE_SETTINGS.map(({ name }) => name),
    )
    try {
        await assertE2EBaseline(page)
        let dialog = await openGeneral(page)
        let select = dialog.locator('select[name="general.defaultConcentrationCheck"]')
        await expect(select).toBeVisible()
        const row = select.locator('xpath=..')
        await expect(row).toContainText('Konzentrationsprobe')
        await expect(row).toContainText('Selbstbeherrschung')
        await expect(row).toContainText('Willenskraft')
        await expect(row.locator('xpath=preceding-sibling::*[1]')).toContainText(
            'Fernkampf-Ausweichen',
        )
        await select.scrollIntoViewIfNeeded()
        await dialog.screenshot({ path: testInfo.outputPath('concentration-settings.png') })
        for (const kind of ['Fertigkeit:', 'Talent:']) {
            const option = select.locator('option').filter({ hasText: kind }).first()
            await expect(option).toHaveCount(1)
            const value = await option.getAttribute('value')
            expect(value).toMatch(/^Compendium\./)
            await select.selectOption(value!)
            await save(page)
            lastSavedAlternative = value!
            expect(
                await page.evaluate(() => game.settings.get('Ilaris', 'defaultConcentrationCheck')),
            ).toBe(value)
            dialog = await openGeneral(page)
            select = dialog.locator('select[name="general.defaultConcentrationCheck"]')
            await expect(select).toHaveValue(value!)
        }
        await closeOpenApplications(page)

        playerContext = await browser.newContext()
        playerPage = await playerContext.newPage()
        playerPage.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`player ${message.type()}: ${message.text()}`)
        })
        playerPage.on('pageerror', (error) =>
            diagnostics.push(`player pageerror: ${error.stack || error.message}`),
        )
        await loginAndJoinWorld(playerPage, { ...foundryConfig, username: 'e2e-player' })
        playerSnapshots = await playerPage.evaluate(
            (fields) =>
                fields.map(({ name }) => ({
                    namespace: 'Ilaris',
                    key: name,
                    value: game.settings.get('Ilaris', name),
                })),
            DIALOG_EDITABLE_SETTINGS.filter(({ gmOnly }) => !gmOnly),
        )
        expect(
            await playerPage.evaluate(() =>
                game.settings.get('Ilaris', 'defaultConcentrationCheck'),
            ),
        ).toBe(lastSavedAlternative)
        const playerDialog = await openGeneral(playerPage)
        await expect(
            playerDialog.locator('select[name="general.defaultConcentrationCheck"]'),
        ).toHaveCount(0)
        await expect(playerDialog.locator('button[data-action="resetSettings"]')).toContainText(
            'Meine Ilaris-Einstellungen zurücksetzen',
        )
        await playerDialog.screenshot({
            path: testInfo.outputPath('concentration-settings-player.png'),
        })
        await playerDialog.locator('button[data-action="resetSettings"]').click()
        const playerReset = playerPage
            .locator('dialog.application')
            .filter({ hasText: 'Meine Ilaris-Einstellungen zurücksetzen' })
            .last()
        await expect(playerReset).toBeVisible()
        await playerReset.getByRole('button', { name: 'Zurücksetzen' }).click()
        await expect(
            playerPage
                .locator('.settings-dialog')
                .last()
                .locator('select[name="general.defaultConcentrationCheck"]'),
        ).toHaveCount(0)
        await playerPage
            .locator('.settings-dialog')
            .last()
            .locator('button[data-action="saveSettings"]')
            .click()
        const playerReload = playerPage.locator('#reload-world-confirm')
        await playerReload.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
        if (await playerReload.isVisible().catch(() => false)) {
            await playerReload.locator('button[data-action="no"]').click()
        }
        await closeOpenApplications(playerPage)
        expect(
            await playerPage.evaluate(() =>
                game.settings.get('Ilaris', 'defaultConcentrationCheck'),
            ),
        ).toBe(lastSavedAlternative)

        const stale = 'Compendium.Ilaris.missing.invalid'
        await page.evaluate(
            (value) => game.settings.set('Ilaris', 'defaultConcentrationCheck', value),
            stale,
        )
        dialog = await openGeneral(page)
        select = dialog.locator('select[name="general.defaultConcentrationCheck"]')
        await expect(select).toHaveValue(stale)
        await expect(select.locator('option:checked')).toContainText('Nicht verfügbar')
        await dialog.locator('button[data-action="resetSettings"]').click()
        const confirm = page
            .locator('dialog.application')
            .filter({ hasText: 'Alle Ilaris-Einstellungen zurücksetzen' })
            .last()
        await expect(confirm).toBeVisible()
        await confirm.getByRole('button', { name: 'Zurücksetzen' }).click()
        await expect(select).toHaveValue('')
        await save(page)
        expect(
            await page.evaluate(() => game.settings.get('Ilaris', 'defaultConcentrationCheck')),
        ).toBe('')
        dialog = await openGeneral(page)
        await expect(
            dialog.locator('select[name="general.defaultConcentrationCheck"]'),
        ).toHaveValue('')
        expect(diagnostics).toEqual([])
    } finally {
        await runE2ECleanups([
            { name: 'close settings', run: () => closeOpenApplications(page) },
            {
                name: 'player settings and session',
                run: async () => {
                    if (playerPage) await closeOpenApplications(playerPage)
                    if (playerPage && playerSnapshots.length)
                        await playerPage.evaluate(async (values) => {
                            for (const { namespace, key, value } of values)
                                await game.settings.set(namespace, key, value)
                        }, playerSnapshots)
                    if (playerContext) await playerContext.close()
                },
            },
            {
                name: 'restore settings',
                run: () =>
                    page.evaluate(async (values) => {
                        for (const { namespace, key, value } of values)
                            await game.settings.set(namespace, key, value)
                    }, snapshots),
            },
            { name: 'baseline', run: () => assertE2EBaseline(page) },
            { name: 'session', run: () => session.close() },
        ])
    }
})
