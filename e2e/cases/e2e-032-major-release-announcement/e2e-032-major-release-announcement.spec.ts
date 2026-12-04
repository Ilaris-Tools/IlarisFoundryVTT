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

test.describe('E2E-032 Major release announcement', () => {
    test('shows the existing tutorial links once per major release and opens them for players', async ({
        page,
        browser,
    }) => {
        await loginAndJoinWorld(page, foundryConfig)
        await page.waitForFunction(
            () =>
                game.settings.get('Ilaris', 'lastAnnouncedMajorRelease') ===
                game.system.version.split('.')[0],
        )
        const previousAnnouncement = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'lastAnnouncedMajorRelease',
            '',
        )
        const existingMessageIds = await page.evaluate(() =>
            (game.messages?.contents ?? []).map((message: any) => message.id),
        )
        const playerContext = await browser.newContext()
        const player = await playerContext.newPage()
        const diagnostics: string[] = []
        player.on('pageerror', (error) => diagnostics.push(error.message))
        player.on('console', (message) => {
            if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
        })

        try {
            await page.reload({ waitUntil: 'domcontentloaded' })
            await page.waitForFunction(() => typeof game !== 'undefined' && game.ready)
            await page.waitForFunction(
                (knownIds) =>
                    (game.messages?.contents ?? []).some(
                        (message: any) =>
                            !knownIds.includes(message.id) &&
                            message.content?.includes('Major-Release'),
                    ),
                existingMessageIds,
                { timeout: 30000 },
            )

            const firstCount = await page.evaluate(
                (knownIds) =>
                    (game.messages?.contents ?? []).filter(
                        (message: any) =>
                            !knownIds.includes(message.id) &&
                            message.content?.includes('Major-Release'),
                    ).length,
                existingMessageIds,
            )
            expect(firstCount).toBe(1)
            const announcementId = await page.evaluate(
                (knownIds) =>
                    (game.messages?.contents ?? []).find(
                        (message: any) =>
                            !knownIds.includes(message.id) &&
                            message.content?.includes('Major-Release'),
                    )?.id,
                existingMessageIds,
            )
            expect(announcementId).toBeTruthy()

            await loginAndJoinWorld(player, {
                ...foundryConfig,
                username: E2E_BASELINE.users.player,
            })
            await openChatSidebar(player)
            const announcement = player.locator(
                `.chat-message[data-message-id="${announcementId}"]`,
            )
            await expect(announcement).toContainText('Major-Release')
            const tutorialLinks = announcement.locator('a.content-link[data-link]')
            await expect(tutorialLinks).toHaveCount(2)
            const expectedLinks = [
                {
                    id: 'kurzimport000001',
                    label: 'Charakter-Import',
                    heading: /Option 1: Import Charakter XML/,
                },
                {
                    id: 'hausregel0000001',
                    label: 'Hausregel-Import',
                    heading: 'Du und deine Hausregeln',
                },
            ]
            for (const { id, label, heading } of expectedLinks) {
                const link = tutorialLinks.filter({ hasText: label })
                await expect(link).toBeVisible()
                await expect(link).toHaveAttribute(
                    'data-uuid',
                    `Compendium.Ilaris.kurzuebersichten.JournalEntry.${id}`,
                )
                await link.click()
                const journal = player
                    .locator('.journal-entry')
                    .filter({ has: player.getByRole('heading', { name: heading }) })
                await expect(journal).toBeVisible()
                await expect(journal.getByRole('heading', { name: heading })).toBeVisible()
                await journal.locator('.window-header [data-action="close"]').click()
                await expect(journal).toBeHidden()
            }

            await page.reload({ waitUntil: 'domcontentloaded' })
            await page.waitForFunction(() => typeof game !== 'undefined' && game.ready)
            const secondCount = await page.evaluate(
                (knownIds) =>
                    (game.messages?.contents ?? []).filter(
                        (message: any) =>
                            !knownIds.includes(message.id) &&
                            message.content?.includes('Major-Release'),
                    ).length,
                existingMessageIds,
            )
            expect(secondCount).toBe(1)
            expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
        } finally {
            await playerContext.close()
            const createdMessageIds = await page.evaluate(
                (knownIds) =>
                    (game.messages?.contents ?? [])
                        .filter(
                            (message: any) =>
                                !knownIds.includes(message.id) &&
                                message.content?.includes('Major-Release'),
                        )
                        .map((message: any) => message.id),
                existingMessageIds,
            )
            if (createdMessageIds.length)
                await page.evaluate((ids) => ChatMessage.deleteDocuments(ids), createdMessageIds)
            await restoreFoundrySetting(page, previousAnnouncement)
        }
    })
})
