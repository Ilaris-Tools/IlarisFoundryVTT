import { test, expect } from '@playwright/test'
import {
    createE2ESession,
    loginAndJoinWorld,
    foundryConfig,
    openActorSheet,
    openSpellDialog,
    openChatSidebar,
    closeOpenApplications,
} from '../../shared/fixtures/foundry'

test('rolled spell combines cost and preserves restricted chat visibility', async ({ browser }) => {
    const gm = await createE2ESession(browser)
    const player = await browser.newPage()
    const before = await gm.page.evaluate(() => ({
        actor: foundry.utils.deepClone(game.actors.getName('HatAlles').toObject().system),
        messageIds: game.messages.contents.map((message) => message.id),
    }))
    try {
        await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
        await openChatSidebar(player)
        const spell = await gm.page.evaluate(
            () =>
                game.actors
                    .getName('HatAlles')
                    .items.find((item: any) => item.type === 'zauber' && item.system.schwierigkeit)
                    ?.name,
        )
        const actor = await openActorSheet(gm.page, 'HatAlles')
        await openSpellDialog(actor, spell)
        const dialog = gm.page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        await gm.page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        for (const mode of ['public', 'gm', 'blind', 'self']) {
            await dialog.locator('select[id^="rollMode-"]').selectOption(mode)
            const initial = await gm.page.evaluate(() =>
                game.messages.contents.map((message) => message.id),
            )
            await dialog.locator('[data-action="angreifen"]').click()
            await expect
                .poll(
                    () =>
                        gm.page.evaluate(
                            (ids: string[]) =>
                                game.messages.contents.some(
                                    (item) => !ids.includes(item.id) && item.rolls?.length,
                                ),
                            initial,
                        ),
                    { timeout: 20000 },
                )
                .toBe(true)
            const message = await gm.page.evaluate((ids: string[]) => {
                const messages = game.messages.contents.filter((item) => !ids.includes(item.id))
                const roll = messages.find((item) => item.rolls?.length)
                return {
                    id: roll.id,
                    flavor: roll.flavor,
                    count: messages.length,
                    blind: roll.blind,
                }
            }, initial)
            expect(message.count).toBe(1)
            expect(message.flavor).toContain('Das Wirken ist dir gelungen')
            expect(message.flavor).toContain('Energie')
            expect(message.blind).toBe(mode === 'blind')
            await expect
                .poll(() => player.evaluate((id) => Boolean(game.messages.get(id)), message.id))
                .toBe(true)
            await expect
                .poll(() =>
                    player.evaluate((id) => game.messages.get(id)?.isContentVisible, message.id),
                )
                .toBe(mode === 'public')
            const playerCard = player.locator(`.chat-message[data-message-id="${message.id}"]`)
            if (mode === 'public') {
                await expect(playerCard).toContainText('Das Wirken ist dir gelungen')
                await expect(playerCard).toContainText('Energie')
            } else {
                await expect(playerCard).not.toContainText('Das Wirken ist dir gelungen')
                await expect(playerCard).not.toContainText('Energie')
            }
        }
    } finally {
        await gm.page.evaluate(async (original) => {
            await game.actors.getName('HatAlles').update({ system: original.actor })
            const ids = game.messages.contents
                .filter((message) => !original.messageIds.includes(message.id))
                .map((message) => message.id)
            if (ids.length) await ChatMessage.deleteDocuments(ids)
        }, before)
        await closeOpenApplications(gm.page)
        await player.close()
        await gm.close()
    }
})
