/** E2E-047 - Type-filtered protection circles, including Held Actor matching. */
import { expect, test } from '@playwright/test'
import { clearChatLog, foundryConfig, loginAndJoinWorld } from '../../shared/fixtures/foundry'

const FLAG_KEY = 'e2eZoneTargetFilters'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'
const CREATURE_PACK = 'Ilaris.kreaturen'

async function cleanup(page: import('@playwright/test').Page) {
    await page
        .evaluate(async (flagKey) => {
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
        .catch(() => {})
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
        await cleanup(page)
        await clearChatLog(page).catch(() => {})
        expect(diagnostics).toEqual([])
    })

    test('marks only the matching creature type and a Held Actor for an explicit humanoid filter', async ({
        page,
    }) => {
        const result = await page.evaluate(
            async ({ flagKey, spellPackId, creaturePackId }) => {
                const caster = game.actors?.getName('HatAlles') as any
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
                if (!caster || !scene || !spell || !matchingSource || !nonmatchingSource)
                    throw new Error('Schutzkreis-E2E-Grundlage fehlt.')

                const actorData = [matchingSource, nonmatchingSource].map((source: any, index) => {
                    const data = source.toObject()
                    delete data._id
                    data.name = `E2E Schutzkreis ${index === 0 ? 'Daimonid' : 'Dämon'}`
                    data.flags ??= {}
                    data.flags.Ilaris = { ...(data.flags.Ilaris || {}), [flagKey]: true }
                    return data
                })
                actorData.push({
                    name: 'E2E Schutzkreis Held',
                    type: 'held',
                    flags: { Ilaris: { [flagKey]: true } },
                })
                const [matchingActor, nonmatchingActor, heldActor] =
                    await Actor.createDocuments(actorData)
                const origin = {
                    x: canvas.dimensions.sceneX + canvas.grid.size * 12,
                    y: canvas.dimensions.sceneY + canvas.grid.size * 12,
                }
                const [matchingToken, nonmatchingToken, heldToken] =
                    await scene.createEmbeddedDocuments(
                        'Token',
                        [matchingActor, nonmatchingActor, heldActor].map((actor: any) => ({
                            name: actor.name,
                            actorId: actor.id,
                            x: origin.x,
                            y: origin.y,
                            flags: { Ilaris: { [flagKey]: true } },
                        })),
                    )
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
                            effect.system?.ilarisMarker === true,
                    )
                return {
                    typeRegionId: typeRegion.id,
                    humanoidRegionId: humanoidRegion.id,
                    matching: hasMarker(matchingActor, typeRegion.id),
                    nonmatching: hasMarker(nonmatchingActor, typeRegion.id),
                    heldAgainstType: hasMarker(heldActor, typeRegion.id),
                    heldAsHumanoid: hasMarker(heldActor, humanoidRegion.id),
                    tokenIds: [matchingToken.id, nonmatchingToken.id, heldToken.id],
                }
            },
            { flagKey: FLAG_KEY, spellPackId: SPELL_PACK, creaturePackId: CREATURE_PACK },
        )

        expect(result.matching).toBe(true)
        expect(result.nonmatching).toBe(false)
        expect(result.heldAgainstType).toBe(false)
        expect(result.heldAsHumanoid).toBe(true)
    })
})
