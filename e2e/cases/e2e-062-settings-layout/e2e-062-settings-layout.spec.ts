/**
 * E2E-062 – Automation and General settings descriptions use available width.
 * @spec openspec/changes/improve-effect-modifier-authoring-ui/specs/settings/spec.md
 */

import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import { closeOpenApplications, createE2ESession } from '../../shared/fixtures/foundry'

test('settings hints fill rows and controls remain visible at wide and narrow widths', async ({
    browser,
}, testInfo) => {
    const session = await createE2ESession(browser)
    const page = session.page
    const diagnostics: string[] = []
    page.on('console', (message) => {
        if (['warning', 'error'].includes(message.type()))
            diagnostics.push(`${message.type()}: ${message.text()}`)
    })
    page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.stack || error.message}`))
    try {
        await assertE2EBaseline(page)
        await page.locator('#sidebar-tabs [data-tab="settings"]').click()
        await page.locator('#settings button[data-action="openApp"][data-app="configure"]').click()
        const coreSettings = page.locator('#settings-config')
        await expect(coreSettings).toBeVisible()
        await coreSettings.locator('nav [data-tab="system"]').click()
        await coreSettings
            .locator('button[data-action="openSubmenu"][data-key="Ilaris.ilarisSettingsMenu"]')
            .click()
        const dialog = page.locator('.settings-dialog').last()
        await expect(dialog).toBeVisible()

        for (const [tabName, rowSelector] of [
            ['AUTOMATION', '.automation-settings-group .setting-row:first-child'],
            ['GENERAL', '.general > .setting-row:first-child'],
        ] as const) {
            await dialog.locator(`nav[data-group="primary"] [data-tab="${tabName}"]`).click()
            const row = dialog.locator(rowSelector)
            await expect(row).toBeVisible()
            const wide = await row.evaluate((element) => {
                const label = element.querySelector('.setting-label-block')!.getBoundingClientRect()
                const control = element.querySelector('input')!.getBoundingClientRect()
                const own = element.getBoundingClientRect()
                return {
                    rowWidth: own.width,
                    labelWidth: label.width,
                    labelRight: label.right,
                    controlLeft: control.left,
                    controlRight: control.right,
                    rowRight: own.right,
                    overflow: element.scrollWidth > element.clientWidth + 1,
                }
            })
            expect(wide.labelWidth).toBeGreaterThan(wide.rowWidth * 0.7)
            expect(wide.controlRight).toBeLessThanOrEqual(wide.rowRight + 1)
            expect(wide.overflow).toBe(false)
            await dialog.screenshot({
                path: testInfo.outputPath(`settings-${tabName.toLowerCase()}-wide.png`),
            })

            await page.setViewportSize({ width: 800, height: 768 })
            const narrow = await row.evaluate((element) => {
                const label = element.querySelector('.setting-label-block')!.getBoundingClientRect()
                const control = element.querySelector('input')!.getBoundingClientRect()
                return {
                    labelBottom: label.bottom,
                    controlTop: control.top,
                    overflow: element.scrollWidth > element.clientWidth + 1,
                }
            })
            expect(narrow.controlTop).toBeGreaterThanOrEqual(narrow.labelBottom - 1)
            expect(narrow.overflow).toBe(false)
            await dialog.screenshot({
                path: testInfo.outputPath(`settings-${tabName.toLowerCase()}-narrow.png`),
            })
            await page.setViewportSize({ width: 1366, height: 768 })
        }
        await closeOpenApplications(page)
        await assertE2EBaseline(page)
        const warnings = diagnostics
            .filter((entry) => entry.startsWith('warning: '))
            .map((entry) => entry.replace(/^warning: /, ''))
        const classified = classifyUIRuntimeDiagnostics(warnings)
        expect([
            ...diagnostics.filter((entry) => !entry.startsWith('warning: ')),
            ...classified.unexpected,
        ]).toEqual([])
    } finally {
        await closeOpenApplications(page)
        await session.close()
    }
})
