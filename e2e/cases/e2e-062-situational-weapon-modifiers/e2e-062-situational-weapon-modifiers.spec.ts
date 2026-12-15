import { expect, test } from '@playwright/test'
import { E2E_BASELINE } from '../../shared/baseline'
import {
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openMeleeAttackDialogForWeapon,
    openRangedAttackDialogForWeapon,
} from '../../shared/fixtures/foundry'

test('situational AT, VT and TP apply to melee and ranged rolls', async ({ browser }, testInfo) => {
    const gmContext = await browser.newContext()
    const playerContext = await browser.newContext()
    const gm = await gmContext.newPage()
    const player = await playerContext.newPage()
    const errors: string[] = []
    let actorId = ''
    const messageIds: string[] = []
    try {
        await loginAndJoinWorld(gm, foundryConfig)
        const fixture = await gm.evaluate(
            async ({ sourceName, playerName }) => {
                const source = game.actors.getName(sourceName)
                const owner = game.users.getName(playerName)
                if (!source || !owner) throw new Error('Baseline actor or player missing')
                const data = source.toObject()
                delete data._id
                data.name = `Situativer Kampf ${foundry.utils.randomID(8)}`
                data.ownership = { default: 0, [owner.id]: 3 }
                data.effects = [
                    {
                        name: 'Kampfbedingung E2E',
                        disabled: false,
                        system: {
                            ilarisSource: 'ordinary',
                            ilarisModifiers: [
                                {
                                    phase: 'roll',
                                    target: 'at',
                                    value: '3',
                                    selector: { situation: ['sozialesDuell'] },
                                },
                                {
                                    phase: 'roll',
                                    target: 'vt',
                                    value: '2',
                                    selector: { situation: ['sozialesDuell'] },
                                },
                                {
                                    phase: 'roll',
                                    target: 'damage',
                                    value: '1W6',
                                    selector: { situation: ['sozialesDuell'] },
                                },
                            ],
                        },
                    },
                ]
                const [actor] = await Actor.createDocuments([data])
                return { id: actor.id, name: actor.name }
            },
            { sourceName: E2E_BASELINE.actors.hero, playerName: E2E_BASELINE.users.player },
        )
        actorId = fixture.id
        await loginAndJoinWorld(player, { ...foundryConfig, username: E2E_BASELINE.users.player })
        player.on('pageerror', (error) => errors.push(error.message))
        const sheet = await openActorSheet(player, fixture.name)
        await openMeleeAttackDialogForWeapon(sheet, 'Kurzschwert')
        const melee = player.locator('.application.angriff-dialog').last()
        await expect(melee).toBeVisible()
        const condition = melee.locator('[data-combat-situation][value="sozialesDuell"]')
        await expect(condition).toBeVisible()
        await expect(melee.locator('.attack-summary')).not.toContainText('Kampfbedingung E2E')
        await condition.check()
        await expect(melee.locator('.attack-summary')).toContainText('Kampfbedingung E2E')
        await expect(melee.locator('.attack-summary')).toContainText('+3')
        await expect(melee.locator('.defense-summary')).toContainText('Kampfbedingung E2E')
        await expect(melee.locator('.defense-summary')).toContainText('+2')
        await expect(melee.locator('.damage-summary')).toContainText('1W6')
        await melee.screenshot({ path: testInfo.outputPath('situational-melee.png') })
        const before = await player.evaluate(() =>
            game.messages.contents.map((message) => message.id),
        )
        await melee.locator('[data-action="angreifen"]').click()
        await player.waitForFunction(
            (ids) => game.messages.contents.some((message) => !ids.includes(message.id)),
            before,
        )
        const attack = await player.evaluate((ids) => {
            const message = game.messages.contents.find((entry) => !ids.includes(entry.id))
            return { id: message.id, flavor: message.flavor, formula: message.rolls?.[0]?.formula }
        }, before)
        messageIds.push(attack.id)
        expect(attack.formula).toContain('+ 3')
        const beforeDamage = await player.evaluate(() =>
            game.messages.contents.map((message) => message.id),
        )
        await melee.locator('[data-action="schaden"]').click()
        await player.waitForFunction(
            (ids) => game.messages.contents.some((message) => !ids.includes(message.id)),
            beforeDamage,
        )
        const damage = await player.evaluate((ids) => {
            const message = game.messages.contents.find((entry) => !ids.includes(entry.id))
            return { id: message.id, formula: message.rolls?.[0]?.formula }
        }, beforeDamage)
        messageIds.push(damage.id)
        expect(damage.formula?.toLowerCase()).toContain('1d6')
        const beforeDefense = await player.evaluate(() =>
            game.messages.contents.map((message) => message.id),
        )
        await melee.locator('[data-action="verteidigen"]').click()
        await player.waitForFunction(
            (ids) => game.messages.contents.some((message) => !ids.includes(message.id)),
            beforeDefense,
        )
        const defense = await player.evaluate((ids) => {
            const message = game.messages.contents.find((entry) => !ids.includes(entry.id))
            return { id: message.id, formula: message.rolls?.[0]?.formula }
        }, beforeDefense)
        messageIds.push(defense.id)
        expect(defense.formula).toContain('+ 2')
        await melee.locator('.window-header [data-action="close"]').click()
        await openRangedAttackDialogForWeapon(sheet)
        const ranged = player.locator('.application.fernkampf-dialog').last()
        await expect(ranged).toBeVisible()
        const rangedCondition = ranged.locator('[data-combat-situation][value="sozialesDuell"]')
        await rangedCondition.check()
        await expect(ranged.locator('.attack-summary')).toContainText('Kampfbedingung E2E')
        await expect(ranged.locator('.damage-summary')).toContainText('1W6')
        await ranged.screenshot({ path: testInfo.outputPath('situational-ranged.png') })
        const beforeRanged = await player.evaluate(() =>
            game.messages.contents.map((message) => message.id),
        )
        await ranged.locator('[data-action="angreifen"]').click()
        await player.waitForFunction(
            (ids) => game.messages.contents.some((message) => !ids.includes(message.id)),
            beforeRanged,
        )
        const rangedAttack = await player.evaluate((ids) => {
            const message = game.messages.contents.find((entry) => !ids.includes(entry.id))
            return { id: message.id, formula: message.rolls?.[0]?.formula }
        }, beforeRanged)
        messageIds.push(rangedAttack.id)
        expect(rangedAttack.formula).toContain('+ 3')
        const beforeRangedDamage = await player.evaluate(() =>
            game.messages.contents.map((message) => message.id),
        )
        await ranged.locator('[data-action="schaden"]').click()
        await player.waitForFunction(
            (ids) => game.messages.contents.some((message) => !ids.includes(message.id)),
            beforeRangedDamage,
        )
        const rangedDamage = await player.evaluate((ids) => {
            const message = game.messages.contents.find((entry) => !ids.includes(entry.id))
            return { id: message.id, formula: message.rolls?.[0]?.formula }
        }, beforeRangedDamage)
        messageIds.push(rangedDamage.id)
        expect(rangedDamage.formula?.toLowerCase()).toContain('1d6')
        await rangedCondition.uncheck()
        await expect(ranged.locator('.attack-summary')).not.toContainText('Kampfbedingung E2E')
        expect(errors).toEqual([])
    } finally {
        if (actorId) await gm.evaluate((id) => Actor.deleteDocuments([id]), actorId)
        if (messageIds.length)
            await gm.evaluate((ids) => ChatMessage.deleteDocuments(ids), messageIds)
        await playerContext.close()
        await gmContext.close()
    }
})
