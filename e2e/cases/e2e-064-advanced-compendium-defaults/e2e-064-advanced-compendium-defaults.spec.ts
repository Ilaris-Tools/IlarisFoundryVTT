import { expect, test, type Page } from '@playwright/test'
import { closeOpenApplications, createE2ESession } from '../../shared/fixtures/foundry'

async function openCompendiums(page: Page) {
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
    await dialog.locator('nav [data-tab="USED_COMPENDIEN"]').click()
    return dialog
}

async function save(page: Page, dialog: ReturnType<Page['locator']>) {
    await dialog.locator('button[data-action="saveSettings"]').click()
    const confirmation = page.locator('#reload-world-confirm')
    if (await confirmation.isVisible().catch(() => false))
        await confirmation.locator('button[data-action="no"]').click()
    await closeOpenApplications(page)
}

test('Advanced compendiums use opt-in defaults and retain saved world selections', async ({
    browser,
}, testInfo) => {
    const session = await createE2ESession(browser)
    const page = session.page
    const keys = ['fertigkeitenPacks', 'talentePacks']
    const originals = await page.evaluate(
        (names) =>
            names.map((key) => {
                const document = game.settings.get('Ilaris', key, { document: true })
                return { key, value: game.settings.get('Ilaris', key), id: document?.id ?? null }
            }),
        keys,
    )
    try {
        const defaults = await page.evaluate(
            (names) => names.map((key) => game.settings.settings.get(`Ilaris.${key}`).default),
            keys,
        )
        for (let i = 0; i < keys.length; i++)
            await page.evaluate(async ({ key, value }) => game.settings.set('Ilaris', key, value), {
                key: keys[i],
                value: defaults[i],
            })
        let dialog = await openCompendiums(page)
        const skill = dialog.locator(
            'input[name="compendien.fertigkeiten.Ilaris.fertigkeiten-und-talente-advanced"]',
        )
        const talent = dialog.locator(
            'input[name="compendien.talente.Ilaris.fertigkeiten-und-talente-advanced"]',
        )
        const tricks = dialog.locator(
            'input[name="compendien.talente.Ilaris.zaubertricks-advanced"]',
        )
        await expect(skill).not.toBeChecked()
        await expect(talent).not.toBeChecked()
        await expect(tricks).not.toBeChecked()
        await skill.check()
        await talent.check()
        await tricks.check()
        await save(page, dialog)
        await expect
            .poll(() =>
                page.evaluate(() => JSON.parse(game.settings.get('Ilaris', 'talentePacks'))),
            )
            .toContain('Ilaris.zaubertricks-advanced')
        await page.reload({ waitUntil: 'domcontentloaded' })
        await page.waitForFunction(() => game.ready)
        dialog = await openCompendiums(page)
        await expect(
            dialog.locator(
                'input[name="compendien.fertigkeiten.Ilaris.fertigkeiten-und-talente-advanced"]',
            ),
        ).toBeChecked()
        await expect(
            dialog.locator(
                'input[name="compendien.talente.Ilaris.fertigkeiten-und-talente-advanced"]',
            ),
        ).toBeChecked()
        await expect(
            dialog.locator('input[name="compendien.talente.Ilaris.zaubertricks-advanced"]'),
        ).toBeChecked()
        await dialog.screenshot({ path: testInfo.outputPath('advanced-saved.png') })
        await dialog
            .locator(
                'input[name="compendien.fertigkeiten.Ilaris.fertigkeiten-und-talente-advanced"]',
            )
            .uncheck()
        await dialog
            .locator('input[name="compendien.talente.Ilaris.fertigkeiten-und-talente-advanced"]')
            .uncheck()
        await dialog
            .locator('input[name="compendien.talente.Ilaris.zaubertricks-advanced"]')
            .uncheck()
        await save(page, dialog)
        const saved = await page.evaluate(() => ({
            skills: JSON.parse(game.settings.get('Ilaris', 'fertigkeitenPacks')),
            talents: JSON.parse(game.settings.get('Ilaris', 'talentePacks')),
        }))
        expect(saved.skills).toContain('Ilaris.fertigkeiten-und-talente')
        expect(saved.skills).toContain('Ilaris.ubernaturliche-fertigkeiten')
        expect(saved.skills).not.toContain('Ilaris.fertigkeiten-und-talente-advanced')
        expect(saved.talents).toContain('Ilaris.zauberspruche-und-rituale')
        expect(saved.talents).not.toContain('Ilaris.fertigkeiten-und-talente-advanced')
        expect(saved.talents).not.toContain('Ilaris.zaubertricks-advanced')
    } finally {
        await page.evaluate(async (originals) => {
            for (const original of originals) {
                const current = game.settings.get('Ilaris', original.key, { document: true })
                if (original.id) await game.settings.set('Ilaris', original.key, original.value)
                else if (current) await current.delete()
            }
        }, originals)
        await closeOpenApplications(page)
        await session.close()
    }
})

test('14.3 release notice explains Advanced opt-in and saved worlds', async ({
    browser,
}, testInfo) => {
    const session = await createE2ESession(browser)
    const page = session.page
    await page.removeLocatorHandler(page.locator('.ilaris-changelog-notification'))
    const previous = await page.evaluate(() =>
        game.settings.get('Ilaris', 'lastSeenBreakingChangesVersion'),
    )
    try {
        await page.evaluate(() =>
            game.settings.set('Ilaris', 'lastSeenBreakingChangesVersion', '14.2'),
        )
        await page.reload({ waitUntil: 'domcontentloaded' })
        await page.waitForFunction(() => game.ready)
        const notice = page.locator('.ilaris-changelog-notification')
        await expect(notice).toBeVisible({ timeout: 15000 })
        await expect(notice).toContainText('Advanced-Kompendien bewusst auswählen')
        await expect(notice).toContainText(
            'Bereits gespeicherte Kompendiumsauswahlen bestehender Welten bleiben erhalten',
        )
        await expect(notice).toContainText('Fertigkeiten und Talente (ADVANCED)')
        await expect(notice).toContainText('Zaubertricks (ADVANCED)')
        await expect(notice).not.toContainText(
            'Charaktere müssen nach diesem Update neu importiert werden',
        )
        await notice.screenshot({ path: testInfo.outputPath('release-notice.png') })
    } finally {
        await page.evaluate(
            (original) => game.settings.set('Ilaris', 'lastSeenBreakingChangesVersion', original),
            previous,
        )
        await closeOpenApplications(page)
        await session.close()
    }
})
