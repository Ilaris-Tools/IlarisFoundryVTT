/** E2E-047 - Type-filtered protection circles, including Held Actor matching. */
import { expect, test } from '@playwright/test'
import { clearChatLog, foundryConfig, loginAndJoinWorld } from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'

const FLAG_KEY = 'e2eZoneTargetFilters'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'
const CREATURE_PACK = 'Ilaris.kreaturen'

async function cleanup(page: import('@playwright/test').Page) {
    await page.evaluate(async (flagKey) => {
        const scene = canvas.scene as any
        const regionIds = Array.from(scene?.regions ?? [])
            .filter((region: any) => region.flags?.Ilaris?.[flagKey] === true)
            .map((region: any) => region.id)
        if (regionIds.length) await scene.deleteEmbeddedDocuments('Region', regionIds)
        const tokenIds = Array.from(scene?.tokens ?? [])
            .filter((token: any) => token.flags?.Ilaris?.[flagKey] === true)
            .map((token: any) => token.id)
        if (tokenIds.length) await scene.deleteEmbeddedDocuments('Token', tokenIds)
        const actorIds = Array.from(game.actors ?? [])
            .filter((actor: any) => actor.flags?.Ilaris?.[flagKey] === true)
            .map((actor: any) => actor.id)
        if (actorIds.length) await Actor.deleteDocuments(actorIds)
    }, FLAG_KEY)
}

test.describe('E2E-047 · Gefilterte Schutzkreise', () => {
    let diagnostics: string[] = []

    test.beforeEach(async ({ page }) => {
        diagnostics = []
        page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
        page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(`console: ${message.text()}`)
        })
        await loginAndJoinWorld(page, foundryConfig)
        await cleanup(page)
        await clearChatLog(page)
    })

    test.afterEach(async ({ page }) => {
        await runE2ECleanups([
            { name: 'Schutzkreis documents', run: () => cleanup(page) },
            { name: 'chat', run: () => clearChatLog(page) },
        ])
        expect(diagnostics).toEqual([])
    })

    test('marks only the matching creature type and a Held Actor for an explicit humanoid filter', async ({
        page,
    }) => {
        const result = await page.evaluate(
            async ({ flagKey, spellPackId, creaturePackId }) => {
                const caster = game.actors?.getName('HatAlles') as any
                const heldSource = game.actors?.getName('Testlauf-Held') as any
                const scene = canvas.scene as any
                const spellPack = game.packs?.get(spellPackId) as any
                const creaturePack = game.packs?.get(creaturePackId) as any
                const spell = (await spellPack?.getDocuments())?.find(
                    (entry: any) => entry.name === 'Schutzkreis gegen Daimonide',
                ) as any
                const creatures = (await creaturePack?.getDocuments()) || []
                const matchingSource = creatures.find(
                    (entry: any) =>
                        entry.type === 'kreatur' && entry.system?.kreaturentyp === 'daimonid',
                ) as any
                const nonmatchingSource = creatures.find(
                    (entry: any) =>
                        entry.type === 'kreatur' && entry.system?.kreaturentyp === 'daemon',
                ) as any
                if (
                    !caster ||
                    !heldSource ||
                    !scene ||
                    !spell ||
                    !matchingSource ||
                    !nonmatchingSource
                )
                    throw new Error('Schutzkreis-E2E-Grundlage fehlt.')

                const actorData = [matchingSource, nonmatchingSource].map((source: any, index) => {
                    const data = source.toObject()
                    delete data._id
                    data.name = `E2E Schutzkreis ${index === 0 ? 'Daimonid' : 'Dämon'}`
                    data.flags ??= {}
                    data.flags.Ilaris = { ...(data.flags.Ilaris || {}), [flagKey]: true }
                    return data
                })
                const heldData = heldSource.toObject()
                delete heldData._id
                heldData.name = 'E2E Schutzkreis Held'
                heldData.items = []
                heldData.effects = []
                heldData.flags ??= {}
                heldData.flags.Ilaris = { ...(heldData.flags.Ilaris || {}), [flagKey]: true }
                actorData.push(heldData)
                const createdActors = await Actor.createDocuments(actorData)
                const matchingActor = createdActors.find(
                    (actor: any) => actor.name === 'E2E Schutzkreis Daimonid',
                )
                const nonmatchingActor = createdActors.find(
                    (actor: any) => actor.name === 'E2E Schutzkreis Dämon',
                )
                const heldActor = createdActors.find(
                    (actor: any) => actor.name === 'E2E Schutzkreis Held',
                )
                if (!matchingActor || !nonmatchingActor || !heldActor)
                    throw new Error('Schutzkreis-Ziel-Actors wurden nicht erzeugt.')
                const origin = {
                    x: canvas.dimensions.sceneX + canvas.grid.size * 12,
                    y: canvas.dimensions.sceneY + canvas.grid.size * 12,
                }
                const createdTokens = await scene.createEmbeddedDocuments(
                    'Token',
                    [matchingActor, nonmatchingActor, heldActor].map((actor: any) => ({
                        name: actor.name,
                        actorId: actor.id,
                        x: origin.x,
                        y: origin.y,
                        flags: { Ilaris: { [flagKey]: true } },
                    })),
                )
                const matchingToken = createdTokens.find(
                    (token: any) => token.name === matchingActor.name,
                )
                const nonmatchingToken = createdTokens.find(
                    (token: any) => token.name === nonmatchingActor.name,
                )
                const heldToken = createdTokens.find((token: any) => token.name === heldActor.name)
                if (!matchingToken || !nonmatchingToken || !heldToken)
                    throw new Error('Schutzkreis-Ziel-Token wurden nicht erzeugt.')
                await new Promise((resolve) => setTimeout(resolve, 250))
                const matchingCanvasToken = canvas.tokens?.get(matchingToken.id) as any
                if (!matchingCanvasToken?.actor)
                    throw new Error('Schutzkreis-Ziele sind nicht bereit.')
                const { createZoneRegionData } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                const { createPersistentZone } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
                const createCircle = async (zone: any) =>
                    createPersistentZone({
                        scene,
                        regionData: createZoneRegionData(
                            zone,
                            { ...matchingCanvasToken.center, direction: 0 },
                            {
                                flags: { Ilaris: { [flagKey]: true } },
                            },
                        ),
                        dialog: {
                            item: spell,
                            actor: caster,
                            zoneCasterTokenId: '',
                            armedInputValues: {},
                            maneuverDurationBonus: 0,
                            maechtigeMagieQs: 0,
                            getSelectedSpellModificationId: () => '',
                        },
                        zone,
                        preEffects: spell.system.preEffects,
                    })
                const typeRegion = (await createCircle(
                    foundry.utils.deepClone(spell.system.zone),
                )) as any
                const humanoidZone = foundry.utils.deepClone(spell.system.zone)
                humanoidZone.targetFilter = { includeCreatureTypes: ['humanoid'] }
                const humanoidRegion = (await createCircle(humanoidZone)) as any
                if (!typeRegion || !humanoidRegion)
                    throw new Error('Schutzkreis-Region wurde nicht erzeugt.')

                const hasMarker = (actor: any, regionId: string) =>
                    Array.from(actor.effects ?? []).some(
                        (effect: any) =>
                            effect.flags?.ilaris?.zoneRegionId === regionId &&
                            effect.flags?.ilaris?.markerId === 'schutzkreis',
                    )
                return {
                    typeRegionId: typeRegion.id,
                    humanoidRegionId: humanoidRegion.id,
                    matching: hasMarker(matchingToken.actor, typeRegion.id),
                    nonmatching: hasMarker(nonmatchingToken.actor, typeRegion.id),
                    heldAgainstType: hasMarker(heldToken.actor, typeRegion.id),
                    heldAsHumanoid: hasMarker(heldToken.actor, humanoidRegion.id),
                    tokenIds: [matchingToken.id, nonmatchingToken.id, heldToken.id],
                    diagnostics: {
                        actorTypes: [matchingToken, nonmatchingToken, heldToken].map(
                            (token: any) => ({
                                tokenId: token.id,
                                actorLink: token.actorLink,
                                actorId: token.actor?.id,
                                name: token.actor?.name,
                                type: token.actor?.type,
                                kreaturentyp: token.actor?.system?.kreaturentyp,
                                effects: Array.from(token.actor?.effects ?? []).map(
                                    (effect: any) => ({
                                        name: effect.name,
                                        regionId: effect.flags?.ilaris?.zoneRegionId,
                                        markerId: effect.flags?.ilaris?.markerId,
                                    }),
                                ),
                            }),
                        ),
                        sourceActorTypes: [matchingActor, nonmatchingActor, heldActor].map(
                            (actor: any) => ({
                                name: actor.name,
                                type: actor.type,
                                kreaturentyp: actor.system?.kreaturentyp,
                                effects: Array.from(actor.effects ?? []).map((effect: any) => ({
                                    name: effect.name,
                                    regionId: effect.flags?.ilaris?.zoneRegionId,
                                    markerId: effect.flags?.ilaris?.markerId,
                                })),
                            }),
                        ),
                        regionFilters: [typeRegion, humanoidRegion].map((region: any) => ({
                            id: region.id,
                            filter: region.flags?.Ilaris?.zone?.profile?.targetFilter,
                            members: Array.from(region.tokens ?? []).map((token: any) => token.id),
                        })),
                    },
                }
            },
            { flagKey: FLAG_KEY, spellPackId: SPELL_PACK, creaturePackId: CREATURE_PACK },
        )

        expect(result.matching, JSON.stringify(result.diagnostics)).toBe(true)
        expect(result.nonmatching).toBe(false)
        expect(result.heldAgainstType).toBe(false)
        expect(result.heldAsHumanoid).toBe(true)
    })
})
