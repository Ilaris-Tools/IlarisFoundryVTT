import { expect, test } from '@playwright/test'
import { runE2ECleanups } from '../../shared/isolation.js'

import {
    clearChatLog,
    captureDiceRandomUniform,
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openSpellDialog,
    restoreFoundrySetting,
    restoreDiceRandomUniform,
} from '../../shared/fixtures/foundry'
import { E2E_BASELINE, assertE2EBaseline } from '../../shared/baseline'

const CASTER_NAME = E2E_BASELINE.actors.allCapabilities
const TARGET_NAME = E2E_BASELINE.actors.hero
const PLAYER_USERNAME = process.env.E2E_PLAYER_USER ?? E2E_BASELINE.users.player
const SPELL_NAME = 'Blitz dich find'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'

test.describe('E2E-039 · Target Magieresistenz', () => {
    test('the target owner rolls 1W20 and the caster receives MR + W20 as casting difficulty', async ({
        browser,
    }) => {
        const gmContext = await browser.newContext()
        const playerContext = await browser.newContext()
        const gmPage = await gmContext.newPage()
        const playerPage = await playerContext.newPage()
        const playerConfig = { ...foundryConfig, username: PLAYER_USERNAME }
        let targetSelectionSetting: Awaited<
            ReturnType<typeof enableTargetSelectionForTest>
        > | null = null
        let createdItemId = ''
        let createdEffectId = ''
        let casterAspBefore: number | null = null

        try {
            await loginAndJoinWorld(gmPage, foundryConfig)
            await loginAndJoinWorld(playerPage, playerConfig)
            await captureDiceRandomUniform(gmPage)
            casterAspBefore = await gmPage.evaluate(async (actorName) => {
                const actor = game.actors?.getName(actorName) as any
                if (!actor) throw new Error(`Missing caster ${actorName}`)
                const current = Number(actor.system?.abgeleitete?.asp_stern ?? 0)
                await actor.update({ 'system.abgeleitete.asp_stern': 50 })
                return current
            }, CASTER_NAME)
            targetSelectionSetting = await enableTargetSelectionForTest(gmPage)
            await clearChatLog(gmPage)
            await playerPage.waitForFunction(() => game.messages.contents.length === 0)

            createdItemId = await gmPage.evaluate(
                async ({ actorName, packId, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    const source = (await game.packs?.get(packId)?.getDocuments())?.find(
                        (entry: any) => entry.name === spellName,
                    ) as any
                    if (!actor || !source) throw new Error('Blitz dich find oder HatAlles fehlt.')
                    const [item] = await actor.createEmbeddedDocuments('Item', [source.toObject()])
                    return item.id as string
                },
                { actorName: CASTER_NAME, packId: SPELL_PACK, spellName: SPELL_NAME },
            )

            const actorSheet = await openActorSheet(gmPage, CASTER_NAME)
            await openSpellDialog(actorSheet, SPELL_NAME)
            const spellDialog = gmPage.locator('.application.uebernatuerlich-dialog').last()
            await expect(spellDialog).toBeVisible({ timeout: 15000 })

            await spellDialog.locator('[data-action="showNearby"]').click()
            const targetDialog = gmPage
                .locator('.target-selection-dialog, .window-app.target-sel, .dialog.target-sel')
                .last()
            await expect(targetDialog).toBeVisible({ timeout: 10000 })
            const targetRow = targetDialog
                .locator('.target-sel-row')
                .filter({ hasText: TARGET_NAME })
                .first()
            await targetRow.click()
            await targetDialog.locator('button.submit').click()
            await expect(spellDialog.locator('.selected-actors-list')).toContainText(TARGET_NAME)

            const requestButton = spellDialog.getByRole('button', { name: 'MR würfeln anfragen' })
            await expect(requestButton).toBeVisible()
            await requestButton.click()

            const remoteRollButton = playerPage.locator('.magic-resistance-roll-button').last()
            await expect(remoteRollButton).toBeVisible({ timeout: 20000 })
            // Foundry can render whispered chat below the collapsed sidebar viewport.
            // Invoke the visible card's native control without relying on the sidebar scroll position.
            await remoteRollButton.evaluate((button: HTMLButtonElement) => button.click())
            await expect(
                playerPage.locator('.ilaris-magic-resistance-result').last(),
            ).toContainText('Magieresistenz:')

            const resolvedMrSection = spellDialog.locator('.magic-resistance-section')
            await expect(resolvedMrSection).toContainText('Magieresistenz des Ziels:', {
                timeout: 20000,
            })
            const challenge = await gmPage.evaluate(() => {
                const dialog = Array.from(
                    (foundry.applications as any).instances?.values() ?? [],
                ).find((app: any) => app.constructor?.name === 'UebernatuerlichDialog') as any
                return dialog?.magicResistanceChallenge
            })
            const targetMr = await gmPage.evaluate((actorName) => {
                const actor = game.actors?.getName(actorName) as any
                return Number(actor?.system?.abgeleitete?.mr)
            }, TARGET_NAME)
            expect(challenge).toMatchObject({
                magicResistance: targetMr,
                difficulty: targetMr + challenge.d20,
            })
            await expect(resolvedMrSection).toContainText(
                `Magieresistenz des Ziels: ${challenge.difficulty}`,
            )
            await expect(resolvedMrSection).not.toContainText(`${targetMr} + ${challenge.d20}`)

            const firstDifficulty = challenge.difficulty
            await gmPage.evaluate(
                (result) => {
                    game.socket.emit('system.Ilaris', {
                        type: 'resolveMagicResistance',
                        data: result,
                    })
                },
                {
                    requestId: challenge.id,
                    dialogId: challenge.dialogId,
                    targetActorUuid: challenge.targetActorUuid,
                    d20: 1,
                },
            )
            await expect
                .poll(
                    () =>
                        gmPage.evaluate(() => {
                            const dialog = Array.from(
                                (foundry.applications as any).instances?.values() ?? [],
                            ).find(
                                (app: any) => app.constructor?.name === 'UebernatuerlichDialog',
                            ) as any
                            return dialog?.magicResistanceChallenge?.difficulty ?? null
                        }),
                    { timeout: 10000 },
                )
                .toBe(firstDifficulty)
            const afterDuplicate = await gmPage.evaluate(() => {
                const dialog = Array.from(
                    (foundry.applications as any).instances?.values() ?? [],
                ).find((app: any) => app.constructor?.name === 'UebernatuerlichDialog') as any
                return dialog?.magicResistanceChallenge?.difficulty
            })
            expect(afterDuplicate).toBe(firstDifficulty)

            const effectsBefore = await gmPage.evaluate(
                ({ actorName, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    return Array.from(actor?.effects ?? []).filter(
                        (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                    ).length
                },
                { actorName: TARGET_NAME, spellName: SPELL_NAME },
            )
            const messagesBefore = await gmPage.evaluate(() => game.messages.contents.length)
            await gmPage.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.99
                const dialog = Array.from(
                    (foundry.applications as any).instances?.values() ?? [],
                ).find((app: any) => app.constructor?.name === 'UebernatuerlichDialog') as any
                return dialog?._angreifenKlick?.()
            })
            await gmPage.waitForFunction(
                (messageCount) => game.messages.contents.length > messageCount,
                messagesBefore,
            )
            await gmPage.waitForFunction(
                ({ actorName, before, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    return (
                        Array.from(actor?.effects ?? []).filter(
                            (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                        ).length > before
                    )
                },
                { actorName: TARGET_NAME, before: effectsBefore, spellName: SPELL_NAME },
                { timeout: 20000 },
            )
            const blitzEffect = await gmPage.evaluate(
                ({ actorName, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    const effect = Array.from(actor?.effects ?? [])
                        .filter((entry: any) => entry.flags?.ilaris?.spellName === spellName)
                        .at(-1) as any
                    return effect
                        ? {
                              id: effect.id,
                              durationType: effect.system?.ilarisTiming?.durationType,
                              remaining: effect.system?.ilarisTiming?.remaining,
                              value: effect.system?.ilarisModifiers?.[0]?.value,
                              hasLocalStacking: Object.hasOwn(
                                  effect.system?.ilarisModifiers?.[0] || {},
                                  'stacking',
                              ),
                          }
                        : null
                },
                { actorName: TARGET_NAME, spellName: SPELL_NAME },
            )
            expect(blitzEffect).toEqual({
                id: expect.any(String),
                durationType: 'ownerTurns',
                remaining: 4,
                value: '-2',
                hasLocalStacking: false,
            })
            createdEffectId = blitzEffect!.id

            const savedUiConfig = await gmPage.evaluate(() =>
                foundry.utils.deepClone(game.settings.get('core', 'uiConfig')),
            )
            try {
                for (const theme of ['light', 'dark']) {
                    await gmPage.evaluate(
                        async ({ config, colorScheme }) => {
                            await game.settings.set('core', 'uiConfig', {
                                ...config,
                                colorScheme: {
                                    ...(config.colorScheme ?? {}),
                                    applications: colorScheme,
                                },
                            })
                        },
                        { config: savedUiConfig, colorScheme: theme },
                    )
                    await expect(gmPage.locator(`body.theme-${theme}`)).toBeVisible()
                    await expect(spellDialog.locator('.magic-resistance-section')).toBeVisible()
                    await spellDialog.screenshot({
                        path: `test-results/e2e-039-target-magic-resistance-${theme}.png`,
                    })
                }
            } finally {
                await gmPage.evaluate(
                    (config) => game.settings.set('core', 'uiConfig', config),
                    savedUiConfig,
                )
            }
        } finally {
            await runE2ECleanups([
                {
                    name: 'restore caster energy',
                    run: () =>
                        casterAspBefore === null
                            ? Promise.resolve()
                            : gmPage.evaluate(
                                  ({ actorName, asp }) => {
                                      const actor = game.actors?.getName(actorName) as any
                                      if (!actor) throw new Error(`Missing caster ${actorName}`)
                                      return actor.update({ 'system.abgeleitete.asp_stern': asp })
                                  },
                                  { actorName: CASTER_NAME, asp: casterAspBefore },
                              ),
                },
                {
                    name: 'remove MR test effect',
                    run: () =>
                        createdEffectId
                            ? gmPage.evaluate(
                                  async ({ actorName, effectId }) => {
                                      const actor = game.actors?.getName(actorName) as any
                                      if (!actor) throw new Error(`Missing actor ${actorName}`)
                                      if (actor.effects.get(effectId))
                                          await actor.deleteEmbeddedDocuments('ActiveEffect', [
                                              effectId,
                                          ])
                                  },
                                  { actorName: TARGET_NAME, effectId: createdEffectId },
                              )
                            : Promise.resolve(),
                },
                {
                    name: 'remove MR test item',
                    run: () =>
                        createdItemId
                            ? gmPage.evaluate(
                                  async ({ actorName, itemId }) => {
                                      const actor = game.actors?.getName(actorName) as any
                                      if (!actor) throw new Error(`Missing actor ${actorName}`)
                                      if (actor.items.get(itemId))
                                          await actor.deleteEmbeddedDocuments('Item', [itemId])
                                  },
                                  { actorName: CASTER_NAME, itemId: createdItemId },
                              )
                            : Promise.resolve(),
                },
                { name: 'restore dice source', run: () => restoreDiceRandomUniform(gmPage) },
                {
                    name: 'restore target selection',
                    run: () =>
                        targetSelectionSetting
                            ? restoreFoundrySetting(gmPage, targetSelectionSetting)
                            : Promise.resolve(),
                },
                { name: 'clear chat', run: () => clearChatLog(gmPage) },
                { name: 'verify published baseline', run: () => assertE2EBaseline(gmPage) },
                { name: 'close player context', run: () => playerContext.close() },
                { name: 'close GM context', run: () => gmContext.close() },
            ])
        }
    })

    test('an unmarked Magieresistenz spell remains a manual cast', async ({ page }) => {
        let createdItemId = ''
        await loginAndJoinWorld(page, foundryConfig)
        try {
            createdItemId = await page.evaluate(
                async ({ actorName, packId, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    const source = (await game.packs?.get(packId)?.getDocuments())?.find(
                        (entry: any) => entry.name === spellName,
                    ) as any
                    if (!actor || !source) throw new Error('Manuelles Blitz-Setup fehlt.')
                    const itemSource = source.toObject()
                    delete itemSource._id
                    itemSource.name = 'E2E manueller Blitz'
                    delete itemSource.system.magicResistance
                    const [item] = await actor.createEmbeddedDocuments('Item', [itemSource])
                    return item.id as string
                },
                { actorName: CASTER_NAME, packId: SPELL_PACK, spellName: SPELL_NAME },
            )

            const actorSheet = await openActorSheet(page, CASTER_NAME)
            await openSpellDialog(actorSheet, 'E2E manueller Blitz')
            const dialog = page.locator('.application.uebernatuerlich-dialog').last()
            await expect(dialog).toBeVisible({ timeout: 15000 })
            await expect(dialog.locator('.magic-resistance-section')).toHaveCount(0)
            await expect(dialog.locator('.clickable-summary.energie-erfolg')).toBeVisible()
        } finally {
            if (createdItemId) {
                await page.evaluate(
                    async ({ actorName, itemId }) => {
                        const actor = game.actors?.getName(actorName) as any
                        if (!actor) throw new Error(`Missing actor ${actorName}`)
                        if (actor.items.get(itemId))
                            await actor.deleteEmbeddedDocuments('Item', [itemId])
                    },
                    { actorName: CASTER_NAME, itemId: createdItemId },
                )
            }
        }
    })

    test('a failed MR-gated Plumbumbarum cast creates no Pre-Effect', async ({ browser }) => {
        const gmContext = await browser.newContext()
        const playerContext = await browser.newContext()
        const gmPage = await gmContext.newPage()
        const playerPage = await playerContext.newPage()
        const playerConfig = { ...foundryConfig, username: PLAYER_USERNAME }
        let targetSelectionSetting: Awaited<
            ReturnType<typeof enableTargetSelectionForTest>
        > | null = null
        let createdItemId = ''

        try {
            await loginAndJoinWorld(gmPage, foundryConfig)
            await loginAndJoinWorld(playerPage, playerConfig)
            await captureDiceRandomUniform(gmPage)
            targetSelectionSetting = await enableTargetSelectionForTest(gmPage)
            await clearChatLog(gmPage)
            await playerPage.waitForFunction(() => game.messages.contents.length === 0)
            await gmPage.evaluate((actorName) => {
                const actor = game.actors?.getName(actorName) as any
                // A prepared-data override makes the controlled failure deterministic
                // without mutating the shared E2E actor document.
                actor.system.abgeleitete.mr = 99
            }, TARGET_NAME)
            createdItemId = await gmPage.evaluate(async (packId) => {
                const actor = game.actors?.getName('HatAlles') as any
                const source = (await game.packs?.get(packId)?.getDocuments())?.find(
                    (entry: any) => entry.name === 'Plumbumbarum schwerer Arm',
                ) as any
                if (!actor || !source) throw new Error('Plumbumbarum-Setup fehlt.')
                const [item] = await actor.createEmbeddedDocuments('Item', [source.toObject()])
                return item.id as string
            }, SPELL_PACK)

            const actorSheet = await openActorSheet(gmPage, CASTER_NAME)
            await openSpellDialog(actorSheet, 'Plumbumbarum schwerer Arm')
            const dialog = gmPage.locator('.application.uebernatuerlich-dialog').last()
            await dialog.locator('[data-action="showNearby"]').click()
            const targetDialog = gmPage
                .locator('.target-selection-dialog, .window-app.target-sel, .dialog.target-sel')
                .last()
            const targetRow = targetDialog
                .locator('.target-sel-row')
                .filter({ hasText: TARGET_NAME })
                .first()
            await targetRow.click()
            await targetDialog.locator('button.submit').click()
            await dialog.getByRole('button', { name: 'MR würfeln anfragen' }).click()
            const remoteRollButton = playerPage.locator('.magic-resistance-roll-button').last()
            await expect(remoteRollButton).toBeVisible({ timeout: 20000 })
            await remoteRollButton.evaluate((button: HTMLButtonElement) => button.click())
            const resistanceSection = dialog.locator('.magic-resistance-section')
            await expect(resistanceSection).toContainText(/Magieresistenz des Ziels:\s*\d+/)
            const resistanceText = await resistanceSection.textContent()
            const resistanceTotal = Number(
                resistanceText?.match(/Magieresistenz des Ziels:\s*(\d+)/)?.[1],
            )
            expect(resistanceTotal).toBeGreaterThanOrEqual(100)
            expect(resistanceTotal).toBeLessThanOrEqual(119)
            expect(resistanceText).not.toContain('99 +')

            const before = await gmPage.evaluate((actorName) => {
                const actor = game.actors?.getName(actorName) as any
                return { effects: actor.effects.size, messages: game.messages.contents.length }
            }, TARGET_NAME)
            await gmPage.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.99
                const app = Array.from(
                    (foundry.applications as any).instances?.values() ?? [],
                ).find((entry: any) => entry.constructor?.name === 'UebernatuerlichDialog') as any
                return app?._angreifenKlick?.()
            })
            await gmPage.waitForFunction(
                (messageCount) => game.messages.contents.length > messageCount,
                before.messages,
            )
            const afterEffects = await gmPage.evaluate((actorName) => {
                const actor = game.actors?.getName(actorName) as any
                return actor.effects.size
            }, TARGET_NAME)
            expect(afterEffects).toBe(before.effects)
        } finally {
            await runE2ECleanups([
                {
                    name: 'remove failed-cast test item',
                    run: () =>
                        createdItemId
                            ? gmPage.evaluate(
                                  async ({ actorName, itemId }) => {
                                      const caster = game.actors?.getName(actorName) as any
                                      if (!caster) throw new Error(`Missing caster ${actorName}`)
                                      if (caster.items.get(itemId))
                                          await caster.deleteEmbeddedDocuments('Item', [itemId])
                                  },
                                  { actorName: CASTER_NAME, itemId: createdItemId },
                              )
                            : Promise.resolve(),
                },
                { name: 'restore dice source', run: () => restoreDiceRandomUniform(gmPage) },
                {
                    name: 'restore target selection',
                    run: () =>
                        targetSelectionSetting
                            ? restoreFoundrySetting(gmPage, targetSelectionSetting)
                            : Promise.resolve(),
                },
                { name: 'clear chat', run: () => clearChatLog(gmPage) },
                { name: 'verify published baseline', run: () => assertE2EBaseline(gmPage) },
                { name: 'close player context', run: () => playerContext.close() },
                { name: 'close GM context', run: () => gmContext.close() },
            ])
        }
    })
})
