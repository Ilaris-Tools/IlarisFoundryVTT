import { expect, test } from '@playwright/test'
import { closeOpenApplications, createE2ESession } from '../../shared/fixtures/foundry'

test('situative and AI Vorteil exercises display their packaged screenshots', async ({
    browser,
}, testInfo) => {
    const session = await createE2ESession(browser)
    const page = session.page
    try {
        await closeOpenApplications(page)
        await page.locator('[data-tab="compendium"]').first().click()
        const pack = page.locator('li.compendium[data-pack="Ilaris.kurzuebersichten"]')
        const collapsed = pack.locator(
            'xpath=ancestor::li[contains(concat(" ", normalize-space(@class), " "), " folder ") and not(contains(concat(" ", normalize-space(@class), " "), " expanded "))]',
        )
        while (await collapsed.count()) {
            const count = await collapsed.count()
            await collapsed.first().locator(':scope > .folder-header').click()
            await expect.poll(() => collapsed.count()).toBeLessThan(count)
        }
        await pack.locator('[data-action="activateEntry"]').click()
        const entry = page.locator('.application [data-entry-id="kurzcontext001"]')
        await expect(entry).toBeVisible()
        await entry.locator('[data-action="activateEntry"]').click()
        const journal = page
            .locator('.journal-entry')
            .filter({ hasText: 'Übersicht: Situative Vorteile' })
            .last()
        await expect(journal).toBeVisible()
        for (const [name, count] of [
            ['Übung: Eigene situative Boni', 4],
            ['Übung: Vorteil mit KI-Unterstützung', 3],
        ] as const) {
            await journal.locator('.page-heading').filter({ hasText: name }).click()
            const article = journal.locator('.journal-entry-page').filter({ hasText: name })
            await expect(article).toBeVisible()
            const images = article.locator(
                'img[src*="systems/Ilaris/docs/assets/situative-tutorials/"]',
            )
            await expect(images).toHaveCount(count)
            await expect(article.locator('.ilaris-tutorial-callout')).toHaveCount(
                name.includes('Eigene') ? 8 : 5,
            )
            for (const image of await images.all()) {
                await image.scrollIntoViewIfNeeded()
                await expect(image).toHaveAttribute('alt', /\S+/)
                await expect
                    .poll(() =>
                        image.evaluate(
                            (element: HTMLImageElement) =>
                                element.complete && element.naturalWidth > 0,
                        ),
                    )
                    .toBe(true)
            }
        }
        await journal.screenshot({ path: testInfo.outputPath('situative-journal.png') })
    } finally {
        await closeOpenApplications(page)
        await session.close()
    }
})
