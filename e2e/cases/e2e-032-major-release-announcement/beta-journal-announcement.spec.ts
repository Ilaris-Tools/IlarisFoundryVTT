import { expect, test } from '@playwright/test'
import { E2E_BASELINE } from '../../shared/baseline'
import {
    foundryConfig,
    loginAndJoinWorld,
    openChatSidebar,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

const release = process.env.E2E_PRE_EFFECT_RELEASE
const journalUuid = 'Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzpreffect0001'
const journalTitle = 'Übersicht: Zauber, Liturgien & Pre-Effects'
const announcementSetting = 'lastAnnouncedPreEffectBeta'

// The release matrix runs against dedicated installations with real versioned artifacts.
if (release === '14.2' || release === '14.3') {
    test(`posts a single beta journal announcement on upgrade from 14.1 to ${release}`, async ({
        browser,
        page,
    }, testInfo) => {
        const diagnostics: string[] = []
        const listen = (client: typeof page) => {
            client.on('pageerror', (error) => diagnostics.push(error.message))
            client.on('console', (message) => {
                if (
                    release === '14.3' &&
                    message.location().url.endsWith('/breaking-changes-14.3.hbs') &&
                    message.text().includes('404')
                )
                    return
                if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
            })
        }
        listen(page)

        // Defer the automatic beta post during fixture setup. The actual reload
        // reads the real generated descriptor through the normal ready hook.
        const descriptorRoute = '**/release-tutorial-pre-effect-beta.json'
        await page.route(descriptorRoute, (route) =>
            route.fulfill({
                json: {
                    introducedIn: '999.0.0',
                    tutorial: `@UUID[${journalUuid}]{${journalTitle}}`,
                },
            }),
        )
        await loginAndJoinWorld(page, foundryConfig)
        const readMessages = () =>
            page.evaluate(() =>
                game.messages.contents
                    .filter((message: any) => message.flags.Ilaris?.preEffectBetaAnnouncement)
                    .map((message: any) => ({
                        id: message.id,
                        whisper: Array.from(message.whisper),
                    })),
            )
        const before = await readMessages()
        expect(before).toEqual([])
        const previous = await setFoundrySettingForTest(page, 'Ilaris', announcementSetting, '')
        await page.unroute(descriptorRoute)
        const playerContext = await browser.newContext()
        const player = await playerContext.newPage()
        listen(player)
        try {
            await page.evaluate(() =>
                game.settings.set('Ilaris', 'lastSeenBreakingChangesVersion', '14.1'),
            )
            await page.reload({ waitUntil: 'domcontentloaded' })
            await page.waitForFunction(() => game.ready)
            expect(await page.evaluate(() => game.system.version)).toMatch(
                new RegExp(`^${release.replace('.', '\\.')}\\.`),
            )
            await expect
                .poll(() =>
                    page.evaluate((key) => game.settings.get('Ilaris', key), announcementSetting),
                )
                .toBe('14.2.0')
            const posted = await readMessages()
            expect(posted).toEqual([{ id: expect.any(String), whisper: [] }])

            await loginAndJoinWorld(player, {
                ...foundryConfig,
                username: E2E_BASELINE.users.player,
            })
            await openChatSidebar(player)
            const link = player
                .locator('.ilaris-pre-effect-beta-announcement')
                .locator('a.content-link[data-link]')
            await expect(link).toBeVisible()
            await expect(link).toHaveText(journalTitle)
            await expect(link).toHaveAttribute('data-uuid', /\.kurzpreffect0001$/)
            await link.click()
            const journal = player.locator('.journal-entry').filter({ hasText: journalTitle })
            await expect(journal).toBeVisible()
            await expect(journal.getByText('Übung 1: Sofortiger Schaden').first()).toBeVisible()
            await player.screenshot({ path: testInfo.outputPath('beta-journal-from-chat.png') })

            await page.reload({ waitUntil: 'domcontentloaded' })
            await page.waitForFunction(() => game.ready)
            await openChatSidebar(page)
            await expect(page.locator('.ilaris-pre-effect-beta-announcement')).toHaveCount(1)
            expect(await readMessages()).toEqual(posted)
            expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
        } finally {
            await playerContext.close()
            const created = (await readMessages()).map(({ id }) => id)
            if (created.length)
                await page.evaluate((ids) => ChatMessage.deleteDocuments(ids), created)
            await restoreFoundrySetting(page, previous)
        }
    })
}
