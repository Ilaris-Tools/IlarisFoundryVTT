import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    clickResistButton,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openChatSidebar,
    openMeleeAttackDialogForWeapon,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const SOURCE_ACTOR_NAME = 'Testlauf-Npc'

async function completeOwnerTurnThroughCombatUI(
    page: import('@playwright/test').Page,
    actorName: string,
    effectId: string,
) {
    const fixture = await page.evaluate(
        async ({ actorName, sourceActorName }) => {
            const previousViewedCombatId = ui.combat.viewed?.id ?? ''
            const scene = canvas.scene as any
            const actor = game.actors?.getName(actorName) as any
            const source = game.actors?.getName(sourceActorName) as any
            if (!scene || !actor || !source) throw new Error('Kampfablauf-Fixture fehlt.')
            const grid = canvas.grid.size
            const tokens = await scene.createEmbeddedDocuments('Token', [
                { actorId: actor.id, actorLink: true, x: grid * 20, y: grid * 20 },
                { actorId: source.id, actorLink: true, x: grid * 22, y: grid * 20 },
            ])
            const owners = tokens.filter((token: any) => token.actorId === actor.id)
            const others = tokens.filter((token: any) => token.actorId === source.id)
            if (owners.length !== 1 || others.length !== 1)
                throw new Error('Kampfablauf-Fixture: Token-Zuordnung ist nicht eindeutig.')
            const [ownerToken] = owners
            const [otherToken] = others
            const combat = await Combat.create({
                name: 'E2E Manöver Ablauf',
                scene: scene.id,
                combatants: [
                    { tokenId: ownerToken.id, initiative: 20 },
                    { tokenId: otherToken.id, initiative: 10 },
                ],
            })
            ui.combat.viewed = combat
            ui.combat.render(true)
            return {
                combatId: combat.id,
                tokenIds: [ownerToken.id, otherToken.id],
                previousViewedCombatId,
            }
        },
        { actorName, sourceActorName: SOURCE_ACTOR_NAME },
    )
    try {
        await closeOpenApplications(page)
        const attackDialog = page.locator('.application.ilaris.combat-dialog.angriff-dialog')
        const attackDialogCount = await attackDialog.count()
        if (attackDialogCount) {
            const openAttackDialog = attackDialog.last()
            await expect(openAttackDialog).toBeVisible()
            const closeButton = openAttackDialog.locator('button[data-action="close"]')
            await expect(closeButton).toBeVisible()
            await closeButton.click()
            await expect(openAttackDialog).toBeHidden()
        }
        await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
        const controls = page.locator('#sidebar .combat-controls').last()
        const startCombat = controls.locator('button[data-action="startCombat"]').last()
        await expect(startCombat).toBeVisible()
        await startCombat.click()
        await expect
            .poll(() => page.evaluate((id) => game.combats?.get(id)?.round, fixture.combatId))
            .toBe(1)
        const nextTurn = controls.locator('button[data-action="nextTurn"]').last()
        await expect(nextTurn).toBeVisible()
        await nextTurn.click()
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorName, effectId }) =>
                        !game.actors?.getName(actorName)?.effects.get(effectId),
                    { actorName, effectId },
                ),
            )
            .toBe(true)
    } finally {
        await page.evaluate(async ({ combatId, tokenIds, previousViewedCombatId }) => {
            await game.combats?.get(combatId)?.delete()
            const scene = canvas.scene as any
            const present = tokenIds.filter((id: string) => scene?.tokens.get(id))
            if (present.length) await scene.deleteEmbeddedDocuments('Token', present)
            ui.combat.viewed = game.combats?.get(previousViewedCombatId) ?? null
            ui.combat.render(true)
        }, fixture)
    }
}

test.describe('E2E-035 · maneuver pre-effects', () => {
    let actorSnapshot: import('../../shared/fixtures/foundry').ActorDefaultSnapshot | undefined
    let defenderSnapshot: ActorDefaultSnapshot | undefined
    let createdEffectIds: string[] = []
    let additionalCreatedEffects: Array<{ actorName: string; effectIds: string[] }> = []
    let createdAdvantageItemId = ''
    let generatedPackId = ''
    let originalManeuverPacks: string | undefined
    let createdEffectActorName = ACTOR_NAME
    let defenderEffectIdsBefore: string[] = []
    let createdChatMessageIds: string[] = []
    let chatMessageIdsBefore: string[] = []
    let targetSelectionSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let playerContext: import('@playwright/test').BrowserContext | undefined
    let playerPage: import('@playwright/test').Page | undefined
    let playerDiceCaptured = false
    let gmDiceCaptured = false
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(() => {
        session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        createdEffectIds = []
        additionalCreatedEffects = []
        createdAdvantageItemId = ''
        generatedPackId = ''
        originalManeuverPacks = undefined
        createdEffectActorName = ACTOR_NAME
        defenderEffectIdsBefore = []
        createdChatMessageIds = []
        chatMessageIdsBefore = []
        actorSnapshot = undefined
        defenderSnapshot = undefined
        targetSelectionSetting = undefined
        playerContext = undefined
        playerPage = undefined
        playerDiceCaptured = false
        gmDiceCaptured = false
        await closeOpenApplications(page).catch(() => {})
        actorSnapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        await clearChatLog(page)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'restore maneuver packs and remove generated fixture',
                run: async () => {
                    if (originalManeuverPacks !== undefined)
                        await page.evaluate(
                            (value) => game.settings.set('Ilaris', 'manoeverPacks', value),
                            originalManeuverPacks,
                        )
                    if (generatedPackId)
                        await page.evaluate(
                            (id) => game.packs.get(id)?.deleteCompendium(),
                            generatedPackId,
                        )
                },
            },
            {
                name: 'remove test advantage',
                run: () =>
                    createdAdvantageItemId
                        ? page.evaluate(
                              async ({ actorName, itemId }) => {
                                  const actor = game.actors?.getName(actorName) as any
                                  if (actor?.items.get(itemId))
                                      await actor.deleteEmbeddedDocuments('Item', [itemId])
                              },
                              { actorName: ACTOR_NAME, itemId: createdAdvantageItemId },
                          )
                        : Promise.resolve(),
            },
            {
                name: 'remove created effects',
                run: () =>
                    page.evaluate(
                        async ({ actorName, effectIds, baselineEffectIds }) => {
                            const actor = game.actors?.getName(actorName)
                            if (!actor) throw new Error(`Missing actor ${actorName}`)
                            const baselineIds = new Set(baselineEffectIds)
                            const testCreatedIds = actor.effects
                                .filter(
                                    (effect: any) =>
                                        !baselineIds.has(effect.id) &&
                                        effect.statuses?.has('Position4'),
                                )
                                .map((effect: any) => effect.id)
                            const presentIds = [
                                ...new Set([...effectIds, ...testCreatedIds]),
                            ].filter((id) => actor.effects.get(id))
                            if (presentIds.length)
                                await actor.deleteEmbeddedDocuments('ActiveEffect', presentIds)
                        },
                        {
                            actorName: createdEffectActorName,
                            effectIds: createdEffectIds,
                            baselineEffectIds: defenderEffectIdsBefore,
                        },
                    ),
            },
            {
                name: 'remove any Binden effect from the other actor',
                run: () =>
                    Promise.all(
                        additionalCreatedEffects.map(({ actorName, effectIds }) =>
                            page.evaluate(
                                async ({ actorName, effectIds }) => {
                                    const actor = game.actors?.getName(actorName)
                                    if (!actor) throw new Error(`Missing actor ${actorName}`)
                                    const presentIds = effectIds.filter((id) =>
                                        actor.effects.get(id),
                                    )
                                    if (presentIds.length)
                                        await actor.deleteEmbeddedDocuments(
                                            'ActiveEffect',
                                            presentIds,
                                        )
                                },
                                { actorName, effectIds },
                            ),
                        ),
                    ),
            },
            {
                name: 'remove created chat messages',
                run: () =>
                    page.evaluate(
                        async ({ messageIds, previousIds }) => {
                            const exactIds = new Set([
                                ...messageIds,
                                ...game.messages.contents
                                    .filter((message: any) => !previousIds.includes(message.id))
                                    .map((message: any) => message.id),
                            ])
                            const presentIds = [...exactIds].filter((id) => game.messages?.get(id))
                            if (presentIds.length) await ChatMessage.deleteDocuments(presentIds)
                        },
                        { messageIds: createdChatMessageIds, previousIds: chatMessageIdsBefore },
                    ),
            },
            {
                name: 'restore actor',
                run: () =>
                    actorSnapshot
                        ? restoreActorFromDefaultSnapshot(page, actorSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'restore defender actor',
                run: () =>
                    defenderSnapshot
                        ? restoreActorFromDefaultSnapshot(page, defenderSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'restore target selection setting',
                run: () =>
                    targetSelectionSetting
                        ? restoreFoundrySetting(page, targetSelectionSetting)
                        : Promise.resolve(),
            },
            {
                name: 'restore GM dice source',
                run: () => (gmDiceCaptured ? restoreDiceRandomUniform(page) : Promise.resolve()),
            },
            {
                name: 'restore player dice source',
                run: () =>
                    playerPage && playerDiceCaptured
                        ? restoreDiceRandomUniform(playerPage)
                        : Promise.resolve(),
            },
            {
                name: 'close player session',
                run: async () => {
                    await playerContext?.close()
                    playerContext = undefined
                    playerPage = undefined
                },
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
    })

    test('Binden penalizes the attacker and expires at the end of that actor’s phase', async () => {
        const page = session!.page
        const result = await page.evaluate(
            async ({ actorName, sourceActorName }) => {
                const actor = game.actors?.getName(actorName) as any
                const sourceActor = game.actors?.getName(sourceActorName) as any
                const maneuver = (await game.packs?.get('Ilaris.manover')?.getDocuments())?.find(
                    (item: any) => item.name === 'Binden',
                ) as any
                if (!actor || !sourceActor || !maneuver) throw new Error('Binden-Testdaten fehlen.')

                const processor =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                await processor.createActiveEffectFromPreEffect(
                    actor,
                    maneuver.system.preEffects[0],
                    sourceActor,
                    maneuver,
                    1,
                    0,
                    0,
                    foundry.utils.randomID(),
                    { inputValue: 2 },
                    'maneuver',
                )
                const effect = actor.effects.find(
                    (entry: any) =>
                        entry.name === 'Binden' && entry.flags?.ilaris?.sourceType === 'maneuver',
                ) as any
                if (!effect) throw new Error('Binden-Effekt wurde nicht erstellt.')

                return {
                    effectId: effect.id,
                    penalty: effect.system.ilarisModifiers?.[0]?.value,
                    durationType: effect.system.ilarisTiming?.durationType,
                    expiresOn: effect.system.ilarisTiming?.expiresOn,
                }
            },
            { actorName: ACTOR_NAME, sourceActorName: SOURCE_ACTOR_NAME },
        )
        createdEffectIds.push(result.effectId)
        await completeOwnerTurnThroughCombatUI(page, ACTOR_NAME, result.effectId)

        expect(result).toMatchObject({
            penalty: '-2',
            durationType: 'ownerTurns',
            expiresOn: 'turnEnd',
        })
        await page.waitForFunction(
            ({ actorName, effectId }) => !game.actors?.getName(actorName)?.effects.get(effectId),
            { actorName: ACTOR_NAME, effectId: result.effectId },
        )
    })

    test('a Binden defense keeps its immediate VT cost and applies one effect to the attacker', async ({
        browser,
    }) => {
        const page = session!.page
        const defenderName = 'Testlauf-Held'
        playerContext = await browser.newContext()
        playerPage = await playerContext.newPage()
        await loginAndJoinWorld(playerPage, { ...foundryConfig, username: 'e2e-player' })
        await assertE2EBaseline(playerPage)
        // Duplicate only into the isolated E2E world; defense resolution re-reads
        // trusted compendium Items rather than accepting a client-authored payload.
        originalManeuverPacks = await page.evaluate(() =>
            game.settings.get('Ilaris', 'manoeverPacks'),
        )
        generatedPackId = await page.evaluate(async () => {
            const original = game.packs.get('Ilaris.manover')
            const copy = await original.duplicateCompendium(
                `E2E generated ${foundry.utils.randomID(8)}`,
            )
            return copy.collection
        })
        await page.evaluate(async (packId) => {
            const pack = game.packs.get(packId)
            const entry = (await pack.getIndex()).find((candidate) => candidate.name === 'Binden')
            const item = await pack.getDocument(entry._id)
            const { parseManeuverPreEffectProposal } =
                await import('/systems/Ilaris/scripts/effects/utils/llm-maneuver-pre-effect.js')
            const response = {
                classification: 'complete',
                ruleAssessment: [
                    {
                        source: 'Erfolgreiche Verteidigung',
                        status: 'automated',
                        explanation: 'Angreifer erhält einen Malus',
                        updateFields: ['preEffects'],
                    },
                ],
                updates: {
                    preEffects: [
                        {
                            activation: 'onSuccessfulDefense',
                            targetDirection: 'attacker',
                            baseDuration: 1,
                            ilarisModifiers: [{ phase: 'roll', target: 'at', value: '-2' }],
                        },
                    ],
                },
            }
            const proposal = parseManeuverPreEffectProposal(JSON.stringify(response), {
                systemKeys: [],
            })
            await item.update({ 'system.preEffects': proposal.updates.preEffects })
            await game.settings.set('Ilaris', 'manoeverPacks', JSON.stringify([packId]))
        }, generatedPackId)
        await playerPage.waitForFunction(
            (packId) =>
                game.packs.has(packId) &&
                JSON.parse(game.settings.get('Ilaris', 'manoeverPacks')).includes(packId),
            generatedPackId,
        )
        defenderSnapshot = await captureActorDefaultSnapshot(page, defenderName)
        const defenderBaselineEffectIds = await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            return actor?.effects.map((effect: any) => effect.id) ?? []
        }, defenderName)
        createdEffectActorName = ACTOR_NAME
        defenderEffectIdsBefore = await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            return actor?.effects.map((effect: any) => effect.id) ?? []
        }, ACTOR_NAME)
        const attackerBaselineEffectIds = [...defenderEffectIdsBefore]
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        await captureDiceRandomUniform(page)
        gmDiceCaptured = true
        await captureDiceRandomUniform(playerPage)
        playerDiceCaptured = true

        const weaponName = await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            return actor?.items.find((item: any) => item.type === 'nahkampfwaffe')?.name
        }, ACTOR_NAME)
        if (!weaponName) throw new Error(`${ACTOR_NAME} has no melee weapon for the test.`)
        const actorSheet = await openActorSheet(page, ACTOR_NAME)
        await openMeleeAttackDialogForWeapon(actorSheet, weaponName)
        const attackDialog = page.locator('.application.angriff-dialog').last()
        await expect(attackDialog).toBeVisible({ timeout: 15000 })
        await attackDialog.locator('[data-action="showNearby"]').click()
        const targetDialog = page
            .locator('.target-selection-dialog, .window-app.target-sel, .dialog.target-sel')
            .last()
        await expect(targetDialog).toBeVisible({ timeout: 10000 })
        const targetRow = targetDialog
            .locator('.target-sel-row')
            .filter({ hasText: defenderName })
            .first()
        await expect(targetRow).toBeVisible({ timeout: 10000 })
        await targetRow.click()
        await targetDialog.locator('button.submit').click()
        await expect(attackDialog.locator('.selected-actors-list')).toContainText(defenderName)
        // Avoid a critical hit, which wins regardless of the defender's VT.
        await page.evaluate(() => (CONFIG.Dice.randomUniform = () => 0.5))
        const playerMessageBaseline = await playerPage.evaluate(() => game.messages.contents.length)
        await attackDialog
            .locator('.modifier-summary.attack-summary.clickable-summary[data-action="angreifen"]')
            .click()
        await playerPage.waitForFunction(
            ({ actorName, baseline }) => {
                const actor = game.actors?.getName(actorName)
                return game.messages.contents
                    .slice(baseline)
                    .some(
                        (message: any) =>
                            message.flags?.Ilaris?.defensePrompt &&
                            message.flags?.Ilaris?.targetActorId === actor?.id,
                    )
            },
            { actorName: defenderName, baseline: playerMessageBaseline },
            { timeout: 20000 },
        )
        await openChatSidebar(playerPage)
        const defenseButton = playerPage
            .locator('.chat-message .defend-button[data-attack-type="melee"]')
            .last()
        await expect(defenseButton).toBeVisible({ timeout: 10000 })
        await defenseButton.click()
        const defenseDialog = playerPage
            .locator('.application.angriff-dialog')
            .filter({ hasText: `Verteidigung gegen ${ACTOR_NAME}` })
            .last()
        await expect(defenseDialog).toBeVisible({ timeout: 15000 })
        await defenseDialog.locator('.maneuver-header').click()
        const binden = defenseDialog.locator('.maneuver-item').filter({ hasText: 'Binden' })
        await expect(binden).toBeVisible()
        await binden.locator('input[type="number"]').fill('2')
        await expect(defenseDialog.locator('.modifier-summary.defense-summary')).toContainText(
            'Binden: -2',
        )
        const selectedManeuvers = await playerPage.evaluate(() => {
            const app = Array.from(foundry.applications.instances.values()).find(
                (candidate: any) =>
                    candidate.constructor?.name === 'AngriffDialog' && candidate.isDefenseMode,
            ) as any
            return app?._selectedManeuverPreEffects().map((maneuver: any) => ({
                name: maneuver.name,
                activations: maneuver.system.preEffects.map((effect: any) => effect.activation),
            }))
        })
        expect(selectedManeuvers).toContainEqual({
            name: 'Binden',
            activations: ['onSuccessfulDefense'],
        })
        // The published actor has far less VT than the attacker's AT. Make the
        // defended outcome deterministic through the visible dialog modifier.
        const defenseModifier = defenseDialog.locator('input[id^="modifikator-"]')
        await defenseModifier.fill('100')
        await defenseModifier.dispatchEvent('change')
        await playerPage.evaluate(() => (CONFIG.Dice.randomUniform = () => 0.5))
        const resolutionBaseline = await page.evaluate(() => game.messages.contents.length)
        await defenseDialog
            .locator(
                '.modifier-summary.defense-summary.clickable-summary[data-action="verteidigen"]',
            )
            .click()
        await page.waitForFunction(
            (baseline) =>
                game.messages.contents
                    .slice(baseline)
                    .some((message: any) => message.content?.includes('attack-resolution')),
            resolutionBaseline,
            { timeout: 15000 },
        )
        await page
            .waitForFunction(
                ({ attackerName, baselineIds }) => {
                    const attacker = game.actors?.getName(attackerName) as any
                    return attacker?.effects.some(
                        (effect: any) =>
                            effect.name === 'Binden' && !baselineIds.includes(effect.id),
                    )
                },
                { attackerName: ACTOR_NAME, baselineIds: attackerBaselineEffectIds },
                { timeout: 15000 },
            )
            .catch(async () => {
                const state = await page.evaluate(
                    ({ attackerName, defenderName }) => ({
                        attackerEffects: game.actors
                            ?.getName(attackerName)
                            ?.effects.map((effect: any) => ({ id: effect.id, name: effect.name })),
                        defenderEffects: game.actors
                            ?.getName(defenderName)
                            ?.effects.map((effect: any) => ({ id: effect.id, name: effect.name })),
                        tokenEffects: canvas.tokens?.placeables
                            ?.filter((token: any) =>
                                [attackerName, defenderName].includes(token.actor?.name),
                            )
                            .map((token: any) => ({
                                name: token.actor?.name,
                                effects: token.actor?.effects.map((effect: any) => effect.name),
                            })),
                        resolution: game.messages.contents
                            .filter((message: any) =>
                                message.content?.includes('attack-resolution'),
                            )
                            .at(-1)
                            ?.content?.slice(0, 700),
                        rollMessages: game.messages.contents
                            .filter((message: any) => message.rolls?.length)
                            .slice(-4)
                            .map((message: any) => ({
                                id: message.id,
                                author: message.author?.id,
                                speaker: message.speaker,
                                flags: message.flags?.Ilaris,
                                total: message.rolls?.[0]?.total,
                                dice: message.rolls?.[0]?.dice?.[0]?.results,
                            })),
                    }),
                    { attackerName: ACTOR_NAME, defenderName },
                )
                const playerMessages = await playerPage.evaluate(() =>
                    game.messages.contents
                        .filter((message: any) => message.rolls?.length)
                        .slice(-4)
                        .map((message: any) => ({
                            id: message.id,
                            author: message.author?.id,
                            flags: message.flags?.Ilaris,
                        })),
                )
                throw new Error(
                    `Binden effect missing after won defense: ${JSON.stringify({ ...state, playerMessages })}`,
                )
            })

        const effects = await page.evaluate(
            ({ attackerName, defenderName, attackerBaselineIds, defenderBaselineIds }) => {
                const attacker = game.actors?.getName(attackerName) as any
                const defender = game.actors?.getName(defenderName) as any
                const effect = attacker?.effects.find(
                    (entry: any) =>
                        !attackerBaselineIds.includes(entry.id) && entry.name === 'Binden',
                ) as any
                return {
                    attackerEffectCount: attacker?.effects.filter(
                        (entry: any) =>
                            entry.name === 'Binden' && !attackerBaselineIds.includes(entry.id),
                    ).length,
                    defenderEffectCount: defender?.effects.filter(
                        (entry: any) =>
                            entry.name === 'Binden' && !defenderBaselineIds.includes(entry.id),
                    ).length,
                    newDefenderEffectIds:
                        defender?.effects
                            .filter((entry: any) => !defenderBaselineIds.includes(entry.id))
                            .map((entry: any) => entry.id) ?? [],
                    effectId: effect?.id,
                    sourceActorUuid: effect?.flags?.ilaris?.sourceActorUuid,
                    penalty: effect?.system?.ilarisModifiers?.[0]?.value,
                }
            },
            {
                attackerName: ACTOR_NAME,
                defenderName,
                attackerBaselineIds: attackerBaselineEffectIds,
                defenderBaselineIds: defenderBaselineEffectIds,
            },
        )
        additionalCreatedEffects.push({
            actorName: defenderName,
            effectIds: effects.newDefenderEffectIds,
        })
        const defenderUuid = await page.evaluate(
            (actorName) => game.actors?.getName(actorName)?.uuid,
            defenderName,
        )
        expect(effects).toMatchObject({
            attackerEffectCount: 1,
            defenderEffectCount: 0,
            effectId: expect.any(String),
            sourceActorUuid: defenderUuid,
            penalty: '-2',
        })
        createdEffectIds.push(effects.effectId!)

        const expiry = await page.evaluate(
            async ({ actorName, effectId }) => {
                const actor = game.actors?.getName(actorName) as any
                const effect = actor?.effects.get(effectId)
                return { effectId: effect?.id }
            },
            { actorName: ACTOR_NAME, effectId: effects.effectId! },
        )
        await completeOwnerTurnThroughCombatUI(page, ACTOR_NAME, expiry.effectId)
        await page.waitForFunction(
            ({ actorName, effectId }) => !game.actors?.getName(actorName)?.effects.get(effectId),
            { actorName: ACTOR_NAME, effectId: expiry.effectId },
        )
    })

    test('Niederwerfen uses the activating roll total as resistance difficulty', async () => {
        const page = session!.page
        const result = await page.evaluate(
            async ({ actorName, sourceActorName }) => {
                const actor = game.actors?.getName(actorName) as any
                const sourceActor = game.actors?.getName(sourceActorName) as any
                const maneuver = (await game.packs?.get('Ilaris.manover')?.getDocuments())?.find(
                    (item: any) => item.name === 'Niederwerfen',
                ) as any
                if (!actor || !sourceActor || !maneuver)
                    throw new Error('Niederwerfen-Testdaten fehlen.')

                const processor =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                const resistHandler =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/resist-handler.js')
                await processor.applyPreEffects(
                    { success: true, roll: { total: 19 } },
                    {
                        item: maneuver,
                        actor: sourceActor,
                        speaker: ChatMessage.getSpeaker({ actor: sourceActor }),
                        selectedActors: [{ actorId: actor.id }],
                        maneuverDurationBonus: 0,
                        maechtigeMagieQs: 0,
                    },
                    {},
                    { sourceType: 'maneuver' },
                )
                const message = game.messages?.contents.at(-1) as any
                const encodedPayload = message?.content.match(/data-pre-effect-data="([^"]+)"/)?.[1]
                if (!encodedPayload) throw new Error('Widerstandsaufforderung fehlt.')
                const payload = JSON.parse(decodeURIComponent(encodedPayload))

                return {
                    source: payload.avoidTest.resistDifficultySource,
                    triggeringRollTotal: payload.triggeringRollTotal,
                    displayedDifficulty: resistHandler.resolveResistDifficulty(payload).difficulty,
                }
            },
            { actorName: ACTOR_NAME, sourceActorName: SOURCE_ACTOR_NAME },
        )

        expect(result).toEqual({
            source: 'triggeringRoll',
            triggeringRollTotal: 19,
            displayedDifficulty: 19,
        })
    })

    test('visible attack and resistance flow dispatches Niederwerfen only after a confirmed hit', async ({
        browser,
    }, testInfo) => {
        const page = session!.page
        const defenderName = 'Testlauf-Held'
        playerContext = await browser.newContext()
        playerPage = await playerContext.newPage()
        await loginAndJoinWorld(playerPage, { ...foundryConfig, username: 'e2e-player' })
        await assertE2EBaseline(playerPage)
        await openChatSidebar(page)
        async function showPlayerChat() {
            await openChatSidebar(playerPage!)
            const expand = playerPage!.getByRole('button', { name: 'Expand', exact: true })
            if (await expand.isVisible().catch(() => false)) {
                await expand.click()
                await openChatSidebar(playerPage!)
            }
        }
        await showPlayerChat()
        chatMessageIdsBefore = await page.evaluate(() =>
            game.messages.contents.map((message: any) => message.id),
        )
        defenderSnapshot = await captureActorDefaultSnapshot(page, defenderName)
        defenderEffectIdsBefore = await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            return actor.effects.map((effect: any) => effect.id)
        }, defenderName)
        createdEffectActorName = defenderName
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        await captureDiceRandomUniform(page)
        gmDiceCaptured = true
        await captureDiceRandomUniform(playerPage)
        playerDiceCaptured = true

        createdAdvantageItemId = await page.evaluate(async (attackerName) => {
            const attacker = game.actors?.getName(attackerName) as any
            const source = (await game.packs?.get('Ilaris.vorteile')?.getDocuments())?.find(
                (item: any) => item.name === 'Niederwerfen',
            ) as any
            if (!attacker || !source) throw new Error('Niederwerfen-Vorteil fehlt.')
            const [item] = await attacker.createEmbeddedDocuments('Item', [source.toObject()])
            return item.id as string
        }, ACTOR_NAME)

        const weaponName = await page.evaluate((attackerName) => {
            const attacker = game.actors?.getName(attackerName) as any
            return attacker?.items.find((item: any) => item.type === 'nahkampfwaffe')?.name
        }, ACTOR_NAME)
        if (!weaponName) throw new Error(`${ACTOR_NAME} has no melee weapon for the test.`)
        const attackerSheet = await openActorSheet(page, ACTOR_NAME)
        await openMeleeAttackDialogForWeapon(attackerSheet, weaponName)
        const attackDialog = page.locator('.application.angriff-dialog').last()
        await expect(attackDialog).toBeVisible({ timeout: 15000 })
        await attackDialog.locator('.maneuver-header').click()
        const niederwerfen = attackDialog
            .locator('.maneuver-item')
            .filter({ hasText: 'Niederwerfen' })
        await expect(niederwerfen).toBeVisible()
        await niederwerfen.locator('input[type="checkbox"]').check()

        async function selectDefender() {
            await attackDialog.locator('[data-action="showNearby"]').click()
            const targetDialog = page
                .locator('.target-selection-dialog, .window-app.target-sel, .dialog.target-sel')
                .last()
            await expect(targetDialog).toBeVisible({ timeout: 10000 })
            const targetRow = targetDialog
                .locator('.target-sel-row')
                .filter({ hasText: defenderName })
                .first()
            await expect(targetRow).toBeVisible({ timeout: 10000 })
            await targetRow.click()
            await targetDialog.locator('button.submit').click()
            await expect(attackDialog.locator('.selected-actors-list')).toContainText(defenderName)
        }

        async function rollAttackAndDefend(
            attackDie: number,
            defenseDie: number,
            selectTarget = true,
            attackModifier = 0,
        ) {
            if (selectTarget) await selectDefender()
            await attackDialog.locator('input[id^="modifikator-"]').fill(String(attackModifier))
            await page.evaluate((die) => {
                CONFIG.Dice.randomUniform = () => die
            }, attackDie)
            const playerMessageBaseline = await playerPage!.evaluate(
                () => game.messages.contents.length,
            )
            const attackButton = attackDialog.locator(
                '.modifier-summary.attack-summary.clickable-summary[data-action="angreifen"]',
            )
            await expect(attackButton).toBeVisible()
            await attackButton.click()
            await playerPage!.waitForFunction(
                ({ actorName, baseline }) => {
                    const actor = game.actors?.getName(actorName)
                    return game.messages.contents
                        .slice(baseline)
                        .some(
                            (message: any) =>
                                message.flags?.Ilaris?.defensePrompt &&
                                message.flags?.Ilaris?.targetActorId === actor?.id,
                        )
                },
                { actorName: defenderName, baseline: playerMessageBaseline },
                { timeout: 20000 },
            )
            await showPlayerChat()
            const defenseButton = playerPage!
                .locator('.chat-message .defend-button[data-attack-type="melee"]')
                .last()
            await expect(defenseButton).toBeVisible({ timeout: 10000 })
            await defenseButton.click()
            const defenseDialog = playerPage!
                .locator('.application.angriff-dialog')
                .filter({ hasText: `Verteidigung gegen ${ACTOR_NAME}` })
                .last()
            await expect(defenseDialog).toBeVisible({ timeout: 15000 })
            await playerPage!.evaluate((die) => {
                CONFIG.Dice.randomUniform = () => die
            }, defenseDie)
            const resolutionBaseline = await page.evaluate(() => game.messages.contents.length)
            await defenseDialog
                .locator(
                    '.modifier-summary.defense-summary.clickable-summary[data-action="verteidigen"]',
                )
                .click()
            await page.waitForFunction(
                (baseline) =>
                    game.messages.contents
                        .slice(baseline)
                        .some((message: any) => message.content?.includes('attack-resolution')),
                resolutionBaseline,
                { timeout: 15000 },
            )
            const resolution = await page.evaluate(
                (baseline) =>
                    game.messages.contents
                        .slice(baseline)
                        .find((message: any) => message.content?.includes('attack-resolution'))
                        ?.content ?? '',
                resolutionBaseline,
            )
            return resolution
        }

        const successfulPromptBaseline = await playerPage.evaluate(
            () =>
                game.messages.contents.filter((message: any) => message.flags?.ilaris?.resistPrompt)
                    .length,
        )
        const successfulDefenseResolution = await rollAttackAndDefend(0.99, 0.01, true, -25)
        expect(successfulDefenseResolution).toContain('wehrt den Angriff erfolgreich ab')
        await expect
            .poll(() =>
                playerPage!.evaluate(
                    () =>
                        game.messages.contents.filter(
                            (message: any) => message.flags?.ilaris?.resistPrompt,
                        ).length,
                ),
            )
            .toBe(successfulPromptBaseline)

        const firstPromptBaseline = await playerPage.evaluate(() => game.messages.contents.length)
        const failedDefenseResolution = await rollAttackAndDefend(0.01, 0.99, false)
        expect(failedDefenseResolution).toContain('durchbricht die Verteidigung')
        await playerPage.waitForFunction(
            (baseline) =>
                game.messages.contents
                    .slice(baseline)
                    .some((message: any) => message.flags?.ilaris?.resistPrompt),
            firstPromptBaseline,
            { timeout: 15000 },
        )
        await showPlayerChat()
        const resistancePrompt = playerPage.locator('.chat-message .resist-button').last()
        await expect(resistancePrompt).toBeVisible()
        await clickResistButton(playerPage)
        const resistanceDialog = playerPage.locator('.application.fertigkeit-dialog').last()
        await expect(resistanceDialog).toBeVisible({ timeout: 15000 })
        await expect(resistanceDialog).toContainText('Widerstandsprobe')
        await resistanceDialog.screenshot({
            path: testInfo.outputPath('e2e-035-niederwerfen-resistance-dialog.png'),
        })
        const initialEffectIds = await playerPage.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            return actor.effects.map((effect: any) => effect.id)
        }, defenderName)
        await playerPage.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.99
        })
        await resistanceDialog.locator('.probe-summary.clickable-summary').click()
        await playerPage.waitForFunction(
            ({ actorName, initialIds }) => {
                const actor = game.actors?.getName(actorName) as any
                return actor?.effects.some(
                    (effect: any) =>
                        !initialIds.includes(effect.id) && effect.statuses?.has('Position4'),
                )
            },
            { actorName: defenderName, initialIds: initialEffectIds },
        )
        const resultingEffects = await playerPage.evaluate(
            ({ actorName, initialIds }) => {
                const actor = game.actors?.getName(actorName) as any
                return actor.effects
                    .filter(
                        (effect: any) =>
                            !initialIds.includes(effect.id) && effect.statuses?.has('Position4'),
                    )
                    .map((effect: any) => ({ id: effect.id, name: effect.name }))
            },
            { actorName: defenderName, initialIds: initialEffectIds },
        )
        createdEffectIds.push(...resultingEffects.map((effect: { id: string }) => effect.id))
        expect(resultingEffects.length).toBeGreaterThan(0)
        expect(
            resultingEffects.some((effect: { name: string }) => effect.name.includes('Liegend')),
        ).toBe(true)
        createdChatMessageIds.push(
            ...(await page.evaluate(
                (priorIds) =>
                    game.messages.contents
                        .filter((message: any) => !priorIds.includes(message.id))
                        .map((message: any) => message.id),
                chatMessageIdsBefore,
            )),
        )
    })

    test('Niederwerfen and Umreißen materialize Liegend after their resistance gate fails', async () => {
        const page = session!.page
        const result = await page.evaluate(
            async ({ actorName, sourceActorName }) => {
                const actor = game.actors?.getName(actorName) as any
                const sourceActor = game.actors?.getName(sourceActorName) as any
                const maneuvers = await game.packs?.get('Ilaris.manover')?.getDocuments()
                const niederwerfen = maneuvers?.find(
                    (item: any) => item.name === 'Niederwerfen',
                ) as any
                const umreissen = maneuvers?.find((item: any) => item.name === 'Umreißen') as any
                if (!actor || !sourceActor || !niederwerfen || !umreissen)
                    throw new Error('Niederwerfen- oder Umreißen-Testdaten fehlen.')

                const processor =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                const before = new Set(actor.effects.map((entry: any) => entry.id))
                // The shared resistance suite covers successful and failed roll-dialog
                // resolution. This maneuver case verifies the persisted effect emitted
                // after that shared handler receives a failed resistance result.
                await processor.createActiveEffectFromPreEffect(
                    actor,
                    niederwerfen.system.preEffects[0],
                    sourceActor,
                    niederwerfen,
                    0,
                    0,
                    0,
                    foundry.utils.randomID(),
                    {},
                    'maneuver',
                )
                await processor.createActiveEffectFromPreEffect(
                    actor,
                    umreissen.system.preEffects[0],
                    sourceActor,
                    umreissen,
                    0,
                    0,
                    0,
                    foundry.utils.randomID(),
                    {},
                    'maneuver',
                )
                const created = actor.effects.filter((entry: any) => !before.has(entry.id)) as any[]
                const condition = actor.effects.find((entry: any) =>
                    entry.statuses?.has('Position4'),
                ) as any
                return {
                    effectIds: created.map((entry) => entry.id),
                    createdNames: created.map((entry) => entry.name).sort(),
                    statusIds: Array.from(condition?.statuses ?? []),
                    changes: condition?.changes.map((change: any) => change.value),
                    sourceTypes: condition?.system.ilarisCondition.sources.map(
                        (source: any) => source.type,
                    ),
                    niederwerfenResistance: niederwerfen.system.preEffects[0].avoidTest.attribut,
                    umreissenChoices: umreissen.system.preEffects[0].avoidTest.attributChoices,
                }
            },
            { actorName: ACTOR_NAME, sourceActorName: SOURCE_ACTOR_NAME },
        )
        createdEffectIds.push(...result.effectIds)

        expect(result).toMatchObject({
            createdNames: ['Sehr schlechte Position (Liegend)'],
            statusIds: ['Position4'],
            changes: [-4, -4],
            sourceTypes: ['preEffect', 'preEffect'],
            niederwerfenResistance: 'KK',
            umreissenChoices: ['GE', 'KO'],
        })
    })

    test('manual and automated Liegend sources protect one another in the status picker', async () => {
        const page = session!.page
        const result = await page.evaluate(
            async ({ actorName }) => {
                const actor = game.actors?.getName(actorName) as any
                if (!actor) throw new Error('Liegend-Testactor fehlt.')

                const conditions =
                    await import('/systems/Ilaris/scripts/effects/status-conditions.js')
                const warnings: string[] = []
                const originalWarn = ui.notifications.warn
                ui.notifications.warn = ((message: string) =>
                    warnings.push(message)) as typeof ui.notifications.warn
                try {
                    await conditions.addConditionSource(actor, 'Position4', {
                        id: 'automated-prone',
                        type: 'preEffect',
                    })
                    await actor.toggleStatusEffect('Position4', { active: false })

                    const automatedOnly = actor.effects.find((effect: any) =>
                        effect.statuses?.has('Position4'),
                    ) as any
                    await actor.toggleStatusEffect('Position4', { active: true })
                    await actor.toggleStatusEffect('Position4', { active: false })

                    const afterManualRemoval = actor.effects.find((effect: any) =>
                        effect.statuses?.has('Position4'),
                    ) as any
                    await conditions.removeConditionSource(
                        actor,
                        afterManualRemoval,
                        'automated-prone',
                    )

                    return {
                        warning: warnings[0],
                        automatedOnlySources: automatedOnly?.system.ilarisCondition.sources.map(
                            (source: any) => source.type,
                        ),
                        sourcesAfterManualRemoval:
                            afterManualRemoval?.system.ilarisCondition.sources.map(
                                (source: any) => source.type,
                            ),
                        removedAfterFinalSource: !actor.effects.find((effect: any) =>
                            effect.statuses?.has('Position4'),
                        ),
                    }
                } finally {
                    ui.notifications.warn = originalWarn
                }
            },
            { actorName: ACTOR_NAME },
        )

        expect(result).toEqual({
            warning: 'Liegend bleibt durch einen automatischen Effekt aktiv.',
            automatedOnlySources: ['preEffect'],
            sourcesAfterManualRemoval: ['preEffect'],
            removedAfterFinalSource: true,
        })
    })

    test('Entwaffnen clears only the selected weapon slot after a failed KK resistance', async () => {
        const page = session!.page
        const result = await page.evaluate(
            async ({ actorName, sourceActorName }) => {
                const actor = game.actors?.getName(actorName) as any
                const sourceActor = game.actors?.getName(sourceActorName) as any
                const maneuver = (await game.packs?.get('Ilaris.manover')?.getDocuments())?.find(
                    (item: any) => item.name === 'Entwaffnen',
                ) as any
                const weapon = actor?.items.find(
                    (item: any) => item.type === 'nahkampfwaffe',
                ) as any
                if (!actor || !sourceActor || !maneuver || !weapon)
                    throw new Error('Entwaffnen-Testdaten fehlen.')

                await weapon.update({ 'system.hauptwaffe': true, 'system.nebenwaffe': true })
                const processor =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                await processor.createActiveEffectFromPreEffect(
                    actor,
                    maneuver.system.preEffects[0],
                    sourceActor,
                    maneuver,
                    0,
                    0,
                    0,
                    foundry.utils.randomID(),
                    { selector: 'Hauptwaffe' },
                    'maneuver',
                )
                return {
                    choices: maneuver.system.input.choices,
                    resistance: maneuver.system.preEffects[0].avoidTest.attribut,
                    hauptwaffe: weapon.system.hauptwaffe,
                    nebenwaffe: weapon.system.nebenwaffe,
                }
            },
            { actorName: ACTOR_NAME, sourceActorName: SOURCE_ACTOR_NAME },
        )

        expect(result).toEqual({
            choices: ['Hauptwaffe', 'Nebenwaffe'],
            resistance: 'KK',
            hauptwaffe: false,
            nebenwaffe: true,
        })
    })

    test('Umklammern retains or deletes exactly its linked effect after the opposed escape', async () => {
        const page = session!.page
        const result = await page.evaluate(
            async ({ actorName, sourceActorName }) => {
                const actor = game.actors?.getName(actorName) as any
                const sourceActor = game.actors?.getName(sourceActorName) as any
                const maneuver = (await game.packs?.get('Ilaris.manover')?.getDocuments())?.find(
                    (item: any) => item.name === 'Umklammern',
                ) as any
                if (!actor || !sourceActor || !maneuver)
                    throw new Error('Umklammern-Testdaten fehlen.')

                const processor =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                const escape = await import('/systems/Ilaris/scripts/effects/opposed-escape.js')
                await processor.createActiveEffectFromPreEffect(
                    actor,
                    maneuver.system.preEffects[0],
                    sourceActor,
                    maneuver,
                    0,
                    0,
                    0,
                    foundry.utils.randomID(),
                    { inputValue: 1 },
                    'maneuver',
                )
                const effect = actor.effects.find(
                    (entry: any) =>
                        entry.name === 'Umklammern' &&
                        entry.flags?.ilaris?.sourceType === 'maneuver',
                ) as any
                if (!effect) throw new Error('Umklammern-Effekt wurde nicht erstellt.')

                const firstNonce = foundry.utils.randomID(16)
                const firstContext = {
                    nonce: firstNonce,
                    effectId: effect.id,
                    effectName: effect.name,
                    targetActorUuid: actor.uuid,
                    sourceActorUuid: sourceActor.uuid,
                }
                await effect.update({
                    'flags.ilaris.opposedEscapeAttempt': {
                        ...firstContext,
                        state: 'pending',
                    },
                })
                await escape.sendOpposedEscapeCounterPrompt(firstContext, { roll: { total: 8 } })
                const prompt = game.messages?.contents.at(-1) as any
                await escape.resolveOpposedEscapeCounterCheck(firstContext, { roll: { total: 12 } })
                const retained = !!actor.effects.get(effect.id)

                const secondNonce = foundry.utils.randomID(16)
                const secondContext = {
                    ...firstContext,
                    nonce: secondNonce,
                    escapeRoll: { roll: { total: 8 } },
                }
                await effect.update({
                    'flags.ilaris.opposedEscapeAttempt': {
                        ...secondContext,
                        state: 'pending',
                    },
                })
                await escape.resolveOpposedEscapeCounterCheck(secondContext, { roll: { total: 4 } })

                return {
                    effectId: effect.id,
                    choices: escape
                        .getOpposedEscapeAttributeOptions(actor)
                        .map((option: any) => option.key),
                    promptWhispered: (prompt?.whisper?.length || 0) > 0,
                    promptHasCounterButton: prompt?.content.includes(
                        'ilaris-opposed-escape-button',
                    ),
                    retainedAfterFailedEscape: retained,
                    deletedAfterSuccessfulEscape: !actor.effects.get(effect.id),
                }
            },
            { actorName: ACTOR_NAME, sourceActorName: SOURCE_ACTOR_NAME },
        )
        createdEffectIds.push(result.effectId)

        expect(result).toMatchObject({
            choices: ['GE', 'KK'],
            promptWhispered: true,
            promptHasCounterButton: true,
            retainedAfterFailedEscape: true,
            deletedAfterSuccessfulEscape: true,
        })
    })
})
