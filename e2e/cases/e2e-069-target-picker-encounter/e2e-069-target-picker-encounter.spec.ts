import { expect, test, type Page } from '@playwright/test'
import { E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openMeleeAttackDialogForWeapon,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

const marker = 'e2eTargetPickerEncounter'

async function viewEncounter(page: Page, combatId: string) {
    await page.evaluate(() => ui.combat.render({ force: true }))
    if ((await page.evaluate(() => ui.combat.viewed?.id ?? null)) === combatId) return
    await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
    const combatButton = page
        .locator(`#combat [data-action="cycleCombat"][data-combat-id="${combatId}"]`)
        .first()
    await expect(combatButton).toBeVisible()
    await combatButton.click()
    await page.waitForFunction((id) => ui.combat.viewed?.id === id, combatId)
}

async function openPicker(page: Page, actorName: string) {
    const weapon = await page.evaluate((name) => {
        const actor = game.actors?.getName(name)
        return actor?.items.find((item: any) => item.type === 'nahkampfwaffe')?.name ?? null
    }, actorName)
    expect(weapon, `${actorName} needs a melee weapon`).toBeTruthy()
    const sheet = await openActorSheet(page, actorName)
    await openMeleeAttackDialogForWeapon(sheet, weapon!)
    const attack = page.locator('.application.angriff-dialog').last()
    await attack.locator('[data-action="showNearby"]').first().click()
    const picker = page.locator('.target-selection-dialog').last()
    await expect(picker).toBeVisible()
    return picker
}

test('encounter filter preserves token identity and hides secret membership from players', async ({
    browser,
}) => {
    const gmContext = await browser.newContext()
    const playerContext = await browser.newContext()
    const gm = await gmContext.newPage()
    const player = await playerContext.newPage()
    let setting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
    let fixture:
        | { sceneId: string; combatId: string; otherCombatId: string; tokenIds: string[] }
        | undefined
    let gmViewed: string | null = null
    let playerViewed: string | null = null
    let priorTargets: string[] = []
    let playerTargets: string[] = []
    let gmJoined = false
    let playerJoined = false
    const browserErrors: string[] = []

    try {
        await loginAndJoinWorld(gm, foundryConfig)
        gmJoined = true
        await loginAndJoinWorld(player, {
            ...foundryConfig,
            username: process.env.E2E_PLAYER_USER ?? E2E_BASELINE.users.player,
        })
        playerJoined = true
        for (const [label, page] of [
            ['GM', gm],
            ['player', player],
        ] as const) {
            page.on('pageerror', (error) => browserErrors.push(`${label}: ${error.message}`))
            page.on('console', (message) => {
                if (message.type() === 'error') browserErrors.push(`${label}: ${message.text()}`)
            })
        }
        expect(await player.evaluate(() => game.actors?.getName('Testlauf-Held')?.isOwner)).toBe(
            true,
        )
        setting = await enableTargetSelectionForTest(gm)
        gmViewed = await gm.evaluate(() => ui.combat.viewed?.id ?? null)
        playerViewed = await player.evaluate(() => ui.combat.viewed?.id ?? null)
        priorTargets = await gm.evaluate(() =>
            Array.from(game.user.targets, (token: any) => token.id),
        )
        playerTargets = await player.evaluate(() =>
            Array.from(game.user.targets, (token: any) => token.id),
        )

        fixture = await gm.evaluate(async (caseFlag) => {
            const scene = canvas.scene!
            const actor = game.actors!.getName('Testlauf-Npc')!
            if (!actor) throw new Error('Testlauf-Npc missing')
            const grid = canvas.grid.size
            const tokens = await scene.createEmbeddedDocuments(
                'Token',
                ['Picker Alpha', 'Picker Beta', 'Picker Secret', 'Picker Outside'].map(
                    (name, i) => ({
                        name,
                        actorId: actor.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + (i + 1) * grid,
                        y: canvas.dimensions.sceneY + grid,
                        flags: { Ilaris: { [caseFlag]: true } },
                    }),
                ),
            )
            const byName = (name: string) => tokens.find((token: any) => token.name === name)!
            const combat = await Combat.create({
                scene: scene.id,
                active: false,
                flags: { Ilaris: { [caseFlag]: true } },
            })
            if (!combat) throw new Error('Could not create combat')
            await combat.createEmbeddedDocuments('Combatant', [
                { tokenId: byName('Picker Alpha').id, sceneId: scene.id, hidden: false },
                { tokenId: byName('Picker Secret').id, sceneId: scene.id, hidden: true },
            ])
            const otherCombat = await Combat.create({
                scene: scene.id,
                active: false,
                flags: { Ilaris: { [caseFlag]: true } },
            })
            if (!otherCombat) throw new Error('Could not create second combat')
            await otherCombat.createEmbeddedDocuments('Combatant', [
                { tokenId: byName('Picker Beta').id, sceneId: scene.id, hidden: false },
            ])
            return {
                sceneId: scene.id,
                combatId: combat.id!,
                otherCombatId: otherCombat.id!,
                tokenIds: tokens.map((t: any) => t.id),
            }
        }, marker)

        for (const page of [gm, player]) {
            await page.waitForFunction((id) => Boolean(game.combats?.get(id)), fixture.combatId)
            await viewEncounter(page, fixture.combatId)
        }

        const gmPicker = await openPicker(gm, 'HatAlles')
        await gmPicker.locator('[name="encounter-filter"]').selectOption('encounter')
        await expect(gmPicker.locator('.target-sel-current')).toBeVisible()
        await expect(
            gmPicker.locator('.target-sel-row').filter({ hasText: 'Picker Alpha' }),
        ).toBeVisible()
        await expect(
            gmPicker.locator('.target-sel-row').filter({ hasText: 'Picker Secret' }),
        ).toBeVisible()
        await expect(
            gmPicker.locator('.target-sel-row').filter({ hasText: 'Picker Beta' }),
        ).toBeHidden()
        await gmPicker.locator('[name="encounter-filter"]').selectOption('all')
        await gmPicker.locator('.target-sel-row').filter({ hasText: 'Picker Alpha' }).click()
        await gmPicker.locator('.target-sel-row').filter({ hasText: 'Picker Beta' }).click()
        await gmPicker.locator('[name="encounter-filter"]').selectOption('encounter')
        await gmPicker.locator('button.submit').click()
        const targets = await gm.evaluate(() =>
            Array.from(game.user.targets, (token: any) => token.name),
        )
        expect(targets).toEqual(expect.arrayContaining(['Picker Alpha', 'Picker Beta']))
        expect(targets).toHaveLength(2)

        const playerPicker = await openPicker(player, 'Testlauf-Held')
        await playerPicker.locator('[name="encounter-filter"]').selectOption('encounter')
        await expect(playerPicker.locator('.target-sel-current')).toBeVisible()
        await expect(
            playerPicker.locator('.target-sel-row').filter({ hasText: 'Picker Alpha' }),
        ).toBeVisible()
        await expect(
            playerPicker.locator('.target-sel-row').filter({ hasText: 'Picker Secret' }),
        ).toBeHidden()
        await expect(
            playerPicker.locator('.target-sel-row').filter({ hasText: 'Picker Beta' }),
        ).toBeHidden()
        await playerPicker.locator('button.close').click()
        expect(
            await player.evaluate(() => Array.from(game.user.targets, (token: any) => token.id)),
        ).toEqual(playerTargets)
        await gm
            .locator('.application.angriff-dialog .window-header [data-action="close"]')
            .last()
            .click()
        await gm
            .locator(
                '.application.sheet.actor .window-header [data-action="close"], .application.sheet.actor .window-header .close',
            )
            .last()
            .click()
        await viewEncounter(gm, fixture.otherCombatId)
        const secondPicker = await openPicker(gm, 'HatAlles')
        await secondPicker.locator('[name="encounter-filter"]').selectOption('encounter')
        await expect(
            secondPicker.locator('.target-sel-row').filter({ hasText: 'Picker Beta' }),
        ).toBeVisible()
        await expect(
            secondPicker.locator('.target-sel-row').filter({ hasText: 'Picker Alpha' }),
        ).toBeHidden()
        await secondPicker.locator('button.close').click()
        expect(browserErrors).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'GM targets',
                run: async () => {
                    if (!gmJoined) return
                    await gm.evaluate((ids) => {
                        game.user.targets.clear()
                        for (const id of ids)
                            canvas.tokens.get(id)?.setTarget(true, { releaseOthers: false })
                    }, priorTargets)
                },
            },
            {
                name: 'case documents',
                run: async () => {
                    if (!gmJoined) return
                    await gm.evaluate(
                        async ({ fixture, marker }) => {
                            const combats =
                                game.combats?.filter(
                                    (combat: any) => combat.flags?.Ilaris?.[marker],
                                ) ?? []
                            for (const combat of combats) await combat.delete()
                            const scene = fixture ? game.scenes?.get(fixture.sceneId) : canvas.scene
                            const ids =
                                fixture?.tokenIds ??
                                scene?.tokens
                                    .filter((token: any) => token.flags?.Ilaris?.[marker])
                                    .map((token: any) => token.id) ??
                                []
                            if (ids.length && scene)
                                await scene.deleteEmbeddedDocuments('Token', ids)
                            if (ids.some((id: string) => scene?.tokens.get(id)))
                                throw new Error('Token cleanup failed')
                            if (fixture && game.combats?.get(fixture.combatId))
                                throw new Error('Combat cleanup failed')
                        },
                        { fixture, marker },
                    )
                },
            },
            {
                name: 'GM viewed encounter',
                run: async () => {
                    if (gmJoined && gmViewed) await viewEncounter(gm, gmViewed)
                },
            },
            {
                name: 'player viewed encounter',
                run: async () => {
                    if (playerJoined && playerViewed) await viewEncounter(player, playerViewed)
                },
            },
            {
                name: 'setting',
                run: async () => {
                    if (setting) await restoreFoundrySetting(gm, setting)
                },
            },
            { name: 'player context', run: () => playerContext.close() },
            { name: 'GM context', run: () => gmContext.close() },
        ])
    }
})
