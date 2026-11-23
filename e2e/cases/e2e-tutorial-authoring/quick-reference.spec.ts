import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { closeOpenApplications, createE2ESession } from '../../shared/fixtures/foundry'

test('packed quick reference renders the German tutorial link', async ({ browser }) => {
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
        const entry = page.locator('.application [data-entry-id="kurzpreffect001"]')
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
        const link = journal.getByRole('link', {
            name: 'bebilderte Tutorial zur Pre-Effect-Erstellung',
        })
        await expect(link).toBeVisible()
        await expect(link).toHaveAttribute(
            'href',
            'https://ilaris-tools.github.io/IlarisFoundryVTT/pre-effect-authoring-tutorials/',
        )
    } finally {
        await closeOpenApplications(page)
        await session.close()
    }
})
