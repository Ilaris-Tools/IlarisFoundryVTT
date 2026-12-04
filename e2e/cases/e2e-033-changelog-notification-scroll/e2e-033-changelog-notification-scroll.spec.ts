/**
 * E2E-033 – Changelog Notification Scroll
 *
 * @spec openspec/changes/fix-changelog-dialog-scrolling/specs/release/spec.md
 * @scenario Long generated changelog is scrollable
 */

import { expect, test } from '@playwright/test'

import { E2E_BASELINE } from '../../shared/baseline'
import { foundryConfig, loginAndJoinWorld } from '../../shared/fixtures/foundry'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

test.describe('E2E-033 · Changelog notification scrolling', () => {
    test('keeps the acknowledgement action visible while generated content scrolls', async ({
        page,
    }) => {
        await loginAndJoinWorld(page, foundryConfig)

        await page.evaluate(async () => {
            const notification = await import(
                `/systems/${game.system.id}/scripts/changelog/changelog-notification.js`
            )
            const longGeneratedContent = Array.from(
                { length: 80 },
                (_, index) => `<p>Generated breaking change ${index + 1}</p>`,
            ).join('')
            notification.showChangelogNotification(
                '14.1',
                `<div class="ilaris-changelog-content">
                    <p class="ilaris-changelog-intro">Generated breaking changes</p>
                    <div class="ilaris-changelog-body">${longGeneratedContent}</div>
                </div>`,
            )
        })

        // loginAndJoinWorld registers an overlay handler for the regular
        // changelog. Inspect this deliberately-created dialog in page context
        // so that handler cannot acknowledge it before the assertions run.
        const layout = await page.evaluate(() => {
            const dialog = document.querySelector<HTMLElement>('.ilaris-changelog-notification')
            const content = dialog?.querySelector<HTMLElement>('.ilaris-changelog-window-content')
            const body = dialog?.querySelector<HTMLElement>('.ilaris-changelog-body')
            const footer = dialog?.querySelector<HTMLElement>('.form-footer')
            const acknowledge = dialog?.querySelector<HTMLButtonElement>(
                'button[data-action="acknowledge"]',
            )
            if (!dialog || !content || !body || !footer || !acknowledge) {
                throw new Error(
                    'Expected changelog window content, body, footer, and acknowledgement action',
                )
            }

            const dialogBounds = dialog.getBoundingClientRect()
            const footerBounds = footer.getBoundingClientRect()
            return {
                contentVisible: content.checkVisibility(),
                bodyVisible: body.checkVisibility(),
                acknowledgeVisible: acknowledge.checkVisibility(),
                overflowY: getComputedStyle(body).overflowY,
                scrollHeight: body.scrollHeight,
                clientHeight: body.clientHeight,
                footerTop: footerBounds.top,
                footerBottom: footerBounds.bottom,
                dialogTop: dialogBounds.top,
                dialogBottom: dialogBounds.bottom,
            }
        })

        expect(layout.contentVisible).toBe(true)
        expect(layout.bodyVisible).toBe(true)
        expect(layout.acknowledgeVisible).toBe(true)
        expect(layout.overflowY).toBe('auto')
        expect(layout.scrollHeight).toBeGreaterThan(layout.clientHeight)
        expect(layout.footerTop).toBeGreaterThanOrEqual(layout.dialogTop)
        expect(layout.footerBottom).toBeLessThanOrEqual(layout.dialogBottom)

        await page.evaluate(() => {
            const acknowledge = document.querySelector<HTMLButtonElement>(
                '.ilaris-changelog-notification button[data-action="acknowledge"]',
            )
            if (!acknowledge) throw new Error('Expected acknowledgement action')
            acknowledge.click()
        })
        await page.waitForFunction(() => !document.querySelector('.ilaris-changelog-notification'))
    })
})

if (process.env.E2E_PRE_EFFECT_RELEASE === '14.2') {
    test('opens the bundled journal from the real v14.2 upgrade dialog', async ({
        page,
    }, testInfo) => {
        const diagnostics: string[] = []
        page.on('pageerror', (error) => diagnostics.push(error.message))
        page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
        })
        await loginAndJoinWorld(page, { ...foundryConfig, username: E2E_BASELINE.users.player })
        const dialog = page.locator('.ilaris-changelog-notification')
        await page.removeLocatorHandler(dialog)
        const previous = await page.evaluate(async () => {
            const key = 'lastSeenBreakingChangesVersion'
            const previous = game.settings.get('Ilaris', key)
            await game.settings.set('Ilaris', key, '14.1')
            return previous
        })
        try {
            await page.reload({ waitUntil: 'domcontentloaded' })
            await expect(dialog).toBeVisible()
            const heading = dialog.getByRole('heading', { name: 'v14.2' })
            await expect(heading).toBeVisible()
            const title = 'Übersicht: Zauber, Liturgien & Pre-Effects'
            const link = dialog.locator('a.content-link[data-link]')
            await expect(link).toBeVisible()
            await expect(link).toHaveText(title)
            await expect(link).toHaveAttribute('data-uuid', /\.kurzpreffect0001$/)
            const linkFollowsAdvice = await link.evaluate((element) => {
                const advice = Array.from(
                    element.closest('.ilaris-changelog-body')!.querySelectorAll('li'),
                ).find((item) => item.textContent?.includes('Pre-Effekte sind eine Beta.'))
                return Boolean(
                    advice?.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
                )
            })
            expect(linkFollowsAdvice).toBe(true)
            const acknowledge = dialog.getByRole('button', { name: 'Verstanden' })
            await expect(acknowledge).toBeVisible()
            await link.scrollIntoViewIfNeeded()
            await dialog.screenshot({ path: testInfo.outputPath('beta-upgrade-journal-link.png') })
            await link.click()
            const journal = page.locator('.journal-entry').filter({ hasText: title })
            await expect(journal).toBeVisible()
            await expect(journal.getByText('Übung 1: Sofortiger Schaden').first()).toBeVisible()
            await journal.locator('.window-header [data-action="close"]').click()
            await acknowledge.click()
            await expect(dialog).toBeHidden()
            expect(
                await page.evaluate(() =>
                    game.settings.get('Ilaris', 'lastSeenBreakingChangesVersion'),
                ),
            ).toBe('14.2')
            expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
        } finally {
            await page.evaluate(
                (value) => game.settings.set('Ilaris', 'lastSeenBreakingChangesVersion', value),
                previous,
            )
        }
    })
}
