import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { closeOpenApplications, createE2ESession } from '../../shared/fixtures/foundry'

test('packed quick reference renders the illustrated German tutorial in game', async ({
    browser,
}, testInfo) => {
    const session = await createE2ESession(browser)
    const page = session.page
    try {
        await assertE2EBaseline(page)
        await closeOpenApplications(page)
        await page.locator('[data-tab="compendium"]').first().click()
        const pack = page.locator('li.compendium[data-pack="Ilaris.kurzuebersichten"]')
        await expect(pack).toHaveCount(1)
        // Foundry remembers folder expansion per client. Open any collapsed ancestors
        // from outside to inside without changing world documents.
        const collapsed = pack.locator(
            'xpath=ancestor::li[contains(concat(" ", normalize-space(@class), " "), " folder ") and not(contains(concat(" ", normalize-space(@class), " "), " expanded "))]',
        )
        let collapsedCount = await collapsed.count()
        while (collapsedCount > 0) {
            await collapsed.first().locator(':scope > .folder-header').click()
            await expect.poll(() => collapsed.count()).toBeLessThan(collapsedCount)
            collapsedCount = await collapsed.count()
        }
        await expect(pack).toBeVisible()
        await pack.locator('[data-action="activateEntry"]').click()
        const entry = page.locator('.application [data-entry-id="kurzpreffect0001"]')
        await expect(entry).toBeVisible()
        await entry.locator('[data-action="activateEntry"]').click()

        const journal = page
            .locator('.journal-entry')
            .filter({
                hasText: 'Übersicht: Zauber, Liturgien & Pre-Effects',
            })
            .last()
        await expect(journal).toBeVisible()
        await expect(journal.getByRole('heading', { name: 'Vom Wirken zum Effekt' })).toBeVisible()
        await expect(
            journal.getByText(/Nicht jede Regelwirkung ist automatisch umsetzbar/),
        ).toBeVisible()

        const openPage = async (name: string) => {
            const heading = journal.locator('.page-heading').filter({ hasText: name })
            await expect(heading).toBeVisible()
            await heading.click()
            const article = journal.locator('.journal-entry-page').filter({ hasText: name })
            await expect(article).toBeVisible()
            return article
        }
        const illustratedPages = [
            { name: 'Zauber, Liturgien & Pre-Effects - Übersicht', imageCount: 1 },
            { name: 'Übung 1: Sofortiger Schaden', imageCount: 6 },
            { name: 'Übung 2: Zeitlich begrenzter Actor-Bonus', imageCount: 4 },
            {
                name: 'Übung 3: Widerstandsprobe mit zwei unterschiedlichen Ausgängen',
                imageCount: 7,
            },
            { name: 'Übung 4: Bleibende Zone mit Pandämonium', imageCount: 5 },
            { name: 'Übung 5: Eine Kreatur beschwören', imageCount: 3 },
            { name: 'Übung 6: Einen Gegenstand beschwören', imageCount: 2 },
            { name: 'Übung 7: Einen Gegenstand verzaubern', imageCount: 2 },
            { name: 'Widerstands-Proben', imageCount: 2 },
            { name: 'Kreaturen beschwören', imageCount: 2 },
        ]
        for (const { name, imageCount } of illustratedPages) {
            const tutorialPage = await openPage(name)
            const images = tutorialPage.locator(
                'img[src*="systems/Ilaris/docs/assets/pre-effect-tutorials/"]',
            )
            await expect(images).toHaveCount(imageCount)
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
            if (name.startsWith('Übung 4')) {
                await journal.screenshot({ path: testInfo.outputPath('journal-zone-tutorial.png') })
            }
            if (name === 'Kreaturen beschwören') {
                await journal.screenshot({
                    path: testInfo.outputPath('journal-creature-picker.png'),
                })
            }
        }
    } finally {
        await closeOpenApplications(page)
        await session.close()
    }
})
