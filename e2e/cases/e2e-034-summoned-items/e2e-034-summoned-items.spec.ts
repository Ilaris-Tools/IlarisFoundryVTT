import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'

test.describe('E2E-034 · summoned items', () => {
    let createdItemIds: string[] = []
    let createdEffectIds: string[] = []
    let createdCombatId = ''
    let createdCombatTokenIds: string[] = []
    let previousViewedCombatId = ''
    let handFlags: { _id: string; 'system.hauptwaffe': boolean; 'system.nebenwaffe': boolean }[] =
        []
    let stackingSetting: import('../../shared/fixtures/foundry').FoundrySettingSnapshot | undefined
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
        createdItemIds = []
        createdEffectIds = []
        createdCombatId = ''
        createdCombatTokenIds = []
        previousViewedCombatId = ''
        stackingSetting = undefined
        handFlags = await page.evaluate((name) => {
            const actor = game.actors.getName(name)
            return actor.items
                .filter((item: any) => ['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type))
                .map((item: any) => ({
                    _id: item.id,
                    'system.hauptwaffe': item._source.system.hauptwaffe,
                    'system.nebenwaffe': item._source.system.nebenwaffe,
                }))
        }, ACTOR_NAME)
        await closeOpenApplications(page).catch(() => {})
        await clearChatLog(page)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'remove summoned documents',
                run: () =>
                    page.evaluate(
                        async ({
                            actorName,
                            itemIds,
                            effectIds,
                            combatId,
                            tokenIds,
                            previousViewedCombatId,
                        }) => {
                            const actor = game.actors?.getName(actorName)
                            if (!actor) throw new Error(`Missing actor ${actorName}`)
                            const presentEffects = effectIds.filter((id: string) =>
                                actor.effects.get(id),
                            )
                            const presentItems = itemIds.filter((id: string) => actor.items.get(id))
                            if (combatId) await game.combats?.get(combatId)?.delete()
                            ui.combat.viewed = game.combats?.get(previousViewedCombatId) ?? null
                            ui.combat.render(true)
                            const scene = canvas.scene as any
                            const presentTokens = tokenIds.filter((id: string) =>
                                scene?.tokens.get(id),
                            )
                            if (presentTokens.length)
                                await scene.deleteEmbeddedDocuments('Token', presentTokens)
                            if (presentEffects.length)
                                await actor.deleteEmbeddedDocuments('ActiveEffect', presentEffects)
                            if (presentItems.length)
                                await actor.deleteEmbeddedDocuments('Item', presentItems)
                        },
                        {
                            actorName: ACTOR_NAME,
                            itemIds: createdItemIds,
                            effectIds: createdEffectIds,
                            combatId: createdCombatId,
                            tokenIds: createdCombatTokenIds,
                            previousViewedCombatId: previousViewedCombatId,
                        },
                    ),
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
            {
                name: 'restore previously equipped weapons',
                run: () =>
                    page.evaluate(
                        async ({ name, flags }) => {
                            await game.actors.getName(name).updateEmbeddedDocuments('Item', flags)
                        },
                        { name: ACTOR_NAME, flags: handFlags },
                    ),
            },
            {
                name: 'restore stacking setting',
                run: () =>
                    stackingSetting
                        ? restoreFoundrySetting(page, stackingSetting)
                        : Promise.resolve(),
            },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
    })

    test('Segen der Heiligen Ardare summons Armalion into the selected target inventory', async () => {
        const page = session!.page
        const result = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            const pack = game.packs?.get('Ilaris.liturgien-und-mirakel')
            const spellSource = (await pack?.getDocuments())?.find(
                (item: any) => item.name === 'Segen der Heiligen Ardare',
            )
            if (!actor || !spellSource) throw new Error('Ardare oder HatAlles fehlt.')

            const itemIdsBefore = new Set(actor.items.map((item: any) => item.id))
            const effectIdsBefore = new Set(actor.effects.map((effect: any) => effect.id))
            const [spell] = await actor.createEmbeddedDocuments('Item', [spellSource.toObject()])
            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            await processor.applyPreEffects(
                { success: true },
                {
                    item: spell,
                    actor,
                    speaker: {},
                    selectedActors: [{ actorId: actor.id }],
                    maneuverDurationBonus: 0,
                    maechtigeMagieQs: 0,
                },
            )

            const summoned = actor.items.find(
                (item: any) =>
                    item.flags?.ilaris?.summon &&
                    item.flags.ilaris.spellUuid === spell.uuid &&
                    item.name === 'Armalion',
            ) as any
            const marker = actor.effects.find(
                (effect: any) => effect.flags?.ilaris?.summonedItemId === summoned?.id,
            ) as any
            return {
                createdItemIds: actor.items
                    .filter((item: any) => !itemIdsBefore.has(item.id))
                    .map((item: any) => item.id),
                createdEffectIds: actor.effects
                    .filter((effect: any) => !effectIdsBefore.has(effect.id))
                    .map((effect: any) => effect.id),
                summoned: {
                    exists: !!summoned,
                    hauptwaffe: summoned?.system?.hauptwaffe,
                    type: summoned?.type,
                    duration: marker?.system?.ilarisTiming?.remaining,
                    applicationMatches:
                        summoned?.flags?.ilaris?.applicationId ===
                        marker?.flags?.ilaris?.applicationId,
                },
            }
        }, ACTOR_NAME)
        createdItemIds.push(...result.createdItemIds)
        createdEffectIds.push(...result.createdEffectIds)

        expect(result.summoned).toEqual({
            exists: true,
            hauptwaffe: true,
            type: 'nahkampfwaffe',
            duration: 17,
            applicationMatches: true,
        })
    })

    test('Firuns Einsicht summons its configured Gegenstände-pack Item', async () => {
        const page = session!.page
        const result = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            const pack = game.packs?.get('Ilaris.liturgien-und-mirakel')
            const spellSource = (await pack?.getDocuments())?.find(
                (item: any) => item.name === 'Firuns Einsicht',
            )
            if (!actor || !spellSource) throw new Error('Firuns Einsicht oder HatAlles fehlt.')

            const itemIdsBefore = new Set(actor.items.map((item: any) => item.id))
            const effectIdsBefore = new Set(actor.effects.map((effect: any) => effect.id))
            const [spell] = await actor.createEmbeddedDocuments('Item', [spellSource.toObject()])
            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            await processor.applyPreEffects(
                { success: true },
                {
                    item: spell,
                    actor,
                    speaker: {},
                    selectedActors: [{ actorId: actor.id }],
                    maneuverDurationBonus: 0,
                    maechtigeMagieQs: 0,
                },
            )

            const sourceUuid = 'Compendium.Ilaris.gegenstande.Item.nzMDgayAm0lz5QZP'
            const summoned = actor.items.find(
                (item: any) =>
                    item.flags?.ilaris?.summon &&
                    item.flags.ilaris.spellUuid === spell.uuid &&
                    item.flags.ilaris.sourceItemUuid === sourceUuid,
            ) as any
            const marker = actor.effects.find(
                (effect: any) => effect.flags?.ilaris?.summonedItemId === summoned?.id,
            ) as any
            const configuredPacks = game.settings.get('Ilaris', 'gegenstandPacks') as string[]
            return {
                createdItemIds: actor.items
                    .filter((item: any) => !itemIdsBefore.has(item.id))
                    .map((item: any) => item.id),
                createdEffectIds: actor.effects
                    .filter((effect: any) => !effectIdsBefore.has(effect.id))
                    .map((effect: any) => effect.id),
                gegenstandeConfigured: configuredPacks.includes('Ilaris.gegenstande'),
                type: summoned?.type,
                sourceUuid: summoned?.flags?.ilaris?.sourceItemUuid,
                duration: marker?.system?.ilarisTiming?.remaining,
            }
        }, ACTOR_NAME)
        createdItemIds.push(...result.createdItemIds)
        createdEffectIds.push(...result.createdEffectIds)

        expect(result).toEqual({
            createdItemIds: expect.any(Array),
            createdEffectIds: expect.any(Array),
            gegenstandeConfigured: true,
            type: 'gegenstand',
            sourceUuid: 'Compendium.Ilaris.gegenstande.Item.nzMDgayAm0lz5QZP',
            duration: 961,
        })
    })

    test('Phexens Wurfstern ignores another weapon and vanishes after its own missed throw', async () => {
        const page = session!.page
        const result = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            const pack = game.packs?.get('Ilaris.liturgien-und-mirakel')
            const spellSources = await pack?.getDocuments()
            const spellSource = spellSources?.find(
                (item: any) => item.name === 'Phexens Sternenwurf',
            )
            const ardareSource = spellSources?.find(
                (item: any) => item.name === 'Segen der Heiligen Ardare',
            )
            if (!actor || !spellSource || !ardareSource)
                throw new Error('Phexens Sternenwurf, Ardare oder HatAlles fehlt.')

            const itemIdsBefore = new Set(actor.items.map((item: any) => item.id))
            const effectIdsBefore = new Set(actor.effects.map((effect: any) => effect.id))
            const [spell] = await actor.createEmbeddedDocuments('Item', [spellSource.toObject()])
            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            const armed =
                await import('/systems/Ilaris/scripts/effects/pre-effects/armed-combat-effects.js')
            await processor.applyPreEffects(
                { success: true },
                {
                    item: spell,
                    actor,
                    speaker: {},
                    selectedActors: [{ actorId: actor.id }],
                    maneuverDurationBonus: 0,
                    maechtigeMagieQs: 2,
                },
            )

            const [ardare] = await actor.createEmbeddedDocuments('Item', [ardareSource.toObject()])
            await processor.applyPreEffects(
                { success: true },
                {
                    item: ardare,
                    actor,
                    speaker: {},
                    selectedActors: [{ actorId: actor.id }],
                    maneuverDurationBonus: 0,
                    maechtigeMagieQs: 0,
                },
            )

            const summoned = actor.items.find(
                (item: any) =>
                    item.flags?.ilaris?.summon &&
                    item.flags.ilaris.spellUuid === spell.uuid &&
                    item.name === 'Phexens Wurfstern',
            ) as any
            const marker = actor.effects.find(
                (effect: any) => effect.flags?.ilaris?.summonedItemId === summoned?.id,
            ) as any
            const companion = actor.items.find(
                (item: any) =>
                    item.flags?.ilaris?.summon &&
                    item.flags.ilaris.spellUuid === ardare.uuid &&
                    item.name === 'Armalion',
            ) as any
            const companionMarker = actor.effects.find(
                (effect: any) => effect.flags?.ilaris?.summonedItemId === companion?.id,
            ) as any
            const otherWeapon = actor.items.find(
                (item: any) => item.type === 'fernkampfwaffe' && item.id !== summoned?.id,
            ) as any
            const wrongContext = armed.getArmedAttackContext(actor, 'ranged', otherWeapon?.id)
            const ownContext = armed.getArmedAttackContext(actor, 'ranged', summoned?.id)
            await armed.resolveArmedAttack(actor, ownContext, { confirmedHit: false })

            return {
                createdItemIds: actor.items
                    .filter((item: any) => !itemIdsBefore.has(item.id))
                    .map((item: any) => item.id),
                createdEffectIds: actor.effects
                    .filter((effect: any) => !effectIdsBefore.has(effect.id))
                    .map((effect: any) => effect.id),
                wrongContextEffects: wrongContext.effects.length,
                ownContextEffects: ownContext.effects.length,
                tp: summoned?.system?.tp,
                itemRemoved: !actor.items.get(summoned?.id),
                markerRemoved: !actor.effects.get(marker?.id),
                companionRetained: !!actor.items.get(companion?.id),
                companionMarkerRetained: !!actor.effects.get(companionMarker?.id),
            }
        }, ACTOR_NAME)
        createdItemIds.push(...result.createdItemIds)
        createdEffectIds.push(...result.createdEffectIds)

        expect(result.wrongContextEffects).toBe(0)
        expect(result.ownContextEffects).toBe(1)
        expect(result.tp).toBe('2W20+1W20+1W20')
        expect(result.itemRemoved).toBe(true)
        expect(result.markerRemoved).toBe(true)
        expect(result.companionRetained).toBe(true)
        expect(result.companionMarkerRetained).toBe(true)
    })

    for (const stackingMode of ['ilaris', 'foundry']) {
        test(`owner-turn expiry removes only its linked recast in ${stackingMode} stacking mode`, async () => {
            const page = session!.page
            stackingSetting = await setFoundrySettingForTest(
                page,
                'Ilaris',
                'supernaturalEffectStacking',
                stackingMode,
            )
            const result = await page.evaluate(async (actorName) => {
                const actor = game.actors?.getName(actorName) as any
                const pack = game.packs?.get('Ilaris.liturgien-und-mirakel')
                const spellSource = (await pack?.getDocuments())?.find(
                    (item: any) => item.name === 'Phexens Sternenwurf',
                )
                if (!actor || !spellSource)
                    throw new Error('Phexens Sternenwurf oder HatAlles fehlt.')

                const itemIdsBefore = new Set(actor.items.map((item: any) => item.id))
                const effectIdsBefore = new Set(actor.effects.map((effect: any) => effect.id))
                const [spell] = await actor.createEmbeddedDocuments('Item', [
                    spellSource.toObject(),
                ])
                const processor =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                const dialog = {
                    item: spell,
                    actor,
                    speaker: {},
                    selectedActors: [{ actorId: actor.id }],
                    maneuverDurationBonus: 0,
                    maechtigeMagieQs: 0,
                }
                await processor.applyPreEffects({ success: true }, dialog)
                await processor.applyPreEffects({ success: true }, dialog)

                const summons = actor.items.filter(
                    (item: any) =>
                        item.flags?.ilaris?.summon &&
                        item.flags.ilaris.spellUuid === spell.uuid &&
                        item.name === 'Phexens Wurfstern',
                ) as any[]
                const markers = summons.map((item) =>
                    actor.effects.find(
                        (effect: any) => effect.flags?.ilaris?.summonedItemId === item.id,
                    ),
                ) as any[]
                if (summons.length !== 2 || markers.some((marker) => !marker)) {
                    throw new Error('Beschworene Kopien oder ihre Marker fehlen.')
                }
                await markers[0].update({
                    'system.ilarisTiming.remaining': 1,
                    'system.ilarisTiming.expiresOn': 'turnStart',
                })
                return {
                    createdItemIds: actor.items
                        .filter((item: any) => !itemIdsBefore.has(item.id))
                        .map((item: any) => item.id),
                    createdEffectIds: actor.effects
                        .filter((effect: any) => !effectIdsBefore.has(effect.id))
                        .map((effect: any) => effect.id),
                    expiredItemId: summons[0].id,
                    retainedItemId: summons[1].id,
                    expiredMarkerId: markers[0].id,
                    retainedMarkerId: markers[1].id,
                }
            }, ACTOR_NAME)
            createdItemIds.push(...result.createdItemIds)
            createdEffectIds.push(...result.createdEffectIds)

            const combatFixture = await page.evaluate(async (actorName) => {
                const previousViewedCombatId = ui.combat.viewed?.id ?? ''
                const scene = canvas.scene as any
                const actor = game.actors?.getName(actorName) as any
                const npc = game.actors?.getName('Testlauf-Npc') as any
                if (!scene || !actor || !npc) throw new Error('Kampfablauf-Fixture fehlt.')
                const grid = canvas.grid.size
                const [actorToken, npcToken] = await scene.createEmbeddedDocuments('Token', [
                    { actorId: actor.id, actorLink: true, x: grid * 20, y: grid * 20 },
                    { actorId: npc.id, actorLink: true, x: grid * 22, y: grid * 20 },
                ])
                const combat = await Combat.create({
                    name: 'E2E beschworene Gegenstände Ablauf',
                    scene: scene.id,
                    combatants: [
                        { tokenId: npcToken.id, initiative: 20 },
                        { tokenId: actorToken.id, initiative: 10 },
                    ],
                })
                ui.combat.viewed = combat
                ui.combat.render(true)
                return {
                    combatId: combat.id,
                    tokenIds: [actorToken.id, npcToken.id],
                    previousViewedCombatId,
                }
            }, ACTOR_NAME)
            createdCombatId = combatFixture.combatId
            createdCombatTokenIds = combatFixture.tokenIds
            previousViewedCombatId = combatFixture.previousViewedCombatId
            await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
            const controls = page.locator('#sidebar .combat-controls').last()
            const startCombat = controls.locator('button[data-action="startCombat"]').last()
            await expect(startCombat).toBeVisible()
            await startCombat.click()
            await expect
                .poll(() => page.evaluate((id) => game.combats?.get(id)?.round, createdCombatId))
                .toBe(1)
            const nextTurn = controls.locator('button[data-action="nextTurn"]').last()
            await expect(nextTurn).toBeVisible()
            await nextTurn.click()

            await page.waitForFunction(
                ({
                    actorName,
                    expiredItemId,
                    retainedItemId,
                    expiredMarkerId,
                    retainedMarkerId,
                }) => {
                    const actor = game.actors?.getName(actorName)
                    return (
                        !actor?.items.get(expiredItemId) &&
                        !!actor?.items.get(retainedItemId) &&
                        !actor?.effects.get(expiredMarkerId) &&
                        !!actor?.effects.get(retainedMarkerId)
                    )
                },
                { actorName: ACTOR_NAME, ...result },
                { timeout: 15000 },
            )
        })
    }
})
