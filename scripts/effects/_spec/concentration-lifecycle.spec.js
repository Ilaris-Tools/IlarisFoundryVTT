import * as skillsApi from '../../skills/skills-api.js'
import * as damageHelpers from '../../combat/dialogs/shared-dialog-helpers.js'
import { detonateSpellSphere } from '../pre-effects/spell-spheres.js'
import {
    createConcentrationProvenance,
    interruptCasterConcentration,
    interruptConcentration,
    registerConcentrationLifecycle,
    requestConcentrationDisturbance,
} from '../concentration-lifecycle.js'

function collection(entries) {
    return new Map(entries.map((entry) => [entry.id, entry]))
}

function actor({ id, uuid, effects = [], items = [], ...overrides } = {}) {
    return {
        id,
        uuid,
        name: id,
        effects: collection(effects),
        items: collection(items),
        deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        profan: {
            fertigkeiten: [{ id: 'willenskraft-id', name: 'Willenskraft', system: { pw: 13 } }],
        },
        system: { attribute: { MU: { pw: 12 }, KL: { pw: 11 }, IN: { pw: 10 } } },
        ...overrides,
    }
}

function concentratedArtifact(id, casterUuid, applicationId) {
    return { id, flags: { ilaris: { concentration: { casterUuid, applicationId } } } }
}

function ownedItem(id, effects) {
    const item = {
        id,
        system: { damageType: 'PROFAN' },
        effects: collection(effects),
    }
    item.deleteEmbeddedDocuments = jest.fn(async (type, ids) => {
        if (type !== 'ActiveEffect') throw new Error(`Unexpected embedded type: ${type}`)
        ids.forEach((effectId) => item.effects.delete(effectId))
        return []
    })
    return item
}

function spellSphereInterruptionFixture() {
    const casterUuid = 'Actor.caster'
    const applicationId = 'concentration-cast'
    const concentration = { casterUuid, applicationId }
    const marker = {
        ...concentratedArtifact('sphere-marker', casterUuid, applicationId),
        flags: {
            ilaris: {
                concentration,
                sourceType: 'spellSphereMarker',
                summonedTokenId: 'sphere-token',
                summonedSceneUuid: 'Scene.scene',
            },
        },
    }
    const extraEffect = concentratedArtifact('extra-effect', casterUuid, applicationId)
    const extraItem = concentratedArtifact('extra-item', casterUuid, applicationId)
    const caster = actor({
        id: 'caster',
        uuid: casterUuid,
        effects: [marker, extraEffect],
        items: [extraItem],
        testUserPermission: (user) => user.id === 'owner',
    })
    caster.deleteEmbeddedDocuments.mockImplementation(async (type, ids) => {
        const documents = type === 'ActiveEffect' ? caster.effects : caster.items
        ids.forEach((id) => documents.delete(id))
        return []
    })
    const state = {
        casterUuid,
        applicationId: 'sphere-internal-id',
        sceneId: 'scene',
        tokenId: 'sphere-token',
        profile: { baseDice: 4, dicePerQs: 0, stepDistance: 1, damageType: 'FEUER' },
        diceCount: 4,
        spent: false,
    }
    const sphere = actor({
        id: 'sphere',
        uuid: 'Actor.sphere',
        flags: { ilaris: { spellSphere: state, concentration } },
        update: jest.fn(async () => {
            state.spent = true
        }),
        delete: jest.fn(async () => game.actors.delete('sphere')),
    })
    const sphereToken = {
        ...concentratedArtifact('sphere-token', casterUuid, applicationId),
        actorId: sphere.id,
        actor: sphere,
        getCenterPoint: () => ({ x: 0, y: 0 }),
        elevation: 0,
        flags: {
            ilaris: {
                concentration,
                spellSphere: { actorId: sphere.id, applicationId: state.applicationId },
            },
        },
    }
    const target = {
        id: 'target-token',
        actorId: 'target',
        actor: actor({ id: 'target', uuid: 'Actor.target' }),
        getCenterPoint: () => ({ x: 0, y: 0 }),
        elevation: 0,
    }
    const region = {
        id: 'region',
        flags: { Ilaris: { zone: { concentration } } },
        delete: jest.fn(async () => scene.regions.delete('region')),
    }
    const scene = {
        id: 'scene',
        uuid: 'Scene.scene',
        tokens: collection([sphereToken, target]),
        regions: collection([region]),
        deleteEmbeddedDocuments: jest.fn(async (_type, ids) => {
            ids.forEach((id) => scene.tokens.delete(id))
            return []
        }),
    }
    const gm = { id: 'gm', isGM: true, active: true, color: '#ff0000' }
    const owner = { id: 'owner', isGM: false, active: true }
    const other = { id: 'other', isGM: false, active: true }
    global.game = {
        user: gm,
        users: collection([gm, owner, other]),
        actors: collection([caster, sphere]),
        scenes: collection([scene]),
    }
    global.canvas = { dimensions: { distancePixels: 100 } }
    global.CONST = { REGION_VISIBILITY: { ALWAYS: 1 } }
    global.CONFIG = {
        Region: { documentClass: jest.fn(() => ({ testPoint: () => true })) },
    }
    global.ChatMessage = { getSpeaker: jest.fn(() => ({})) }
    global.Roll = jest.fn(() => ({
        evaluate: async () => ({
            dice: [{ results: [6, 2, 5, 1].map((result) => ({ active: true, result })) }],
        }),
    }))
    global.fromUuid = jest.fn(async (uuid) => (uuid === casterUuid ? caster : null))
    const damage = jest
        .spyOn(damageHelpers, '_applyDamageDirectly')
        .mockImplementation(async () => {
            expect(scene.tokens.has(sphereToken.id)).toBe(true)
        })
    return {
        caster,
        sphere,
        sphereToken,
        target,
        region,
        scene,
        damage,
        concentration,
        gm,
        owner,
        other,
    }
}

beforeEach(() => {
    global.foundry = {
        utils: { randomID: jest.fn(() => 'concentration-id'), escapeHTML: (value) => value },
    }
    global.Hooks = { on: jest.fn() }
    global.window = {}
    global.game = { actors: collection([]), scenes: collection([]) }
    global.ui = { notifications: { warn: jest.fn() } }
    jest.restoreAllMocks()
    jest.spyOn(skillsApi, 'openSkillDialog').mockResolvedValue(null)
})

describe('concentration lifecycle', () => {
    it('creates immutable caster/application provenance once for a cast', () => {
        expect(createConcentrationProvenance({ uuid: 'Actor.caster' })).toEqual({
            casterUuid: 'Actor.caster',
            applicationId: 'concentration-id',
        })
    })

    it('cleans only matching effects, items, tokens, and regions', async () => {
        const casterUuid = 'Actor.caster'
        const first = 'first'
        const second = 'second'
        const caster = actor({
            id: 'caster',
            uuid: casterUuid,
            effects: [
                concentratedArtifact('effect-first', casterUuid, first),
                concentratedArtifact('effect-second', casterUuid, second),
            ],
            items: [
                concentratedArtifact('item-first', casterUuid, first),
                concentratedArtifact('item-second', casterUuid, second),
            ],
        })
        const tokenFirst = concentratedArtifact('token-first', casterUuid, first)
        const tokenSecond = concentratedArtifact('token-second', casterUuid, second)
        const regionFirst = {
            id: 'region-first',
            flags: { Ilaris: { zone: { concentration: { casterUuid, applicationId: first } } } },
            delete: jest.fn(),
        }
        const regionSecond = {
            id: 'region-second',
            flags: { Ilaris: { zone: { concentration: { casterUuid, applicationId: second } } } },
            delete: jest.fn(),
        }
        const scene = {
            tokens: collection([tokenFirst, tokenSecond]),
            regions: collection([regionFirst, regionSecond]),
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }
        global.game = { actors: collection([caster]), scenes: collection([scene]) }

        await interruptConcentration({ casterUuid, applicationId: first })

        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            'effect-first',
        ])
        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('Item', ['item-first'])
        expect(scene.deleteEmbeddedDocuments).toHaveBeenCalledWith('Token', ['token-first'])
        expect(regionFirst.delete).toHaveBeenCalledTimes(1)
        expect(regionSecond.delete).not.toHaveBeenCalled()
    })

    it.each([false, true])(
        'discovers an Item-only application on an ordinary skill roll (transfer=%s)',
        async (transfer) => {
            const casterUuid = 'Actor.caster'
            const item = ownedItem('existing-weapon', [
                { ...concentratedArtifact('enchanted', casterUuid, 'cast'), transfer },
                concentratedArtifact('independent', 'Actor.other', 'other-cast'),
                { id: 'non-concentrated' },
            ])
            const caster = actor({ id: 'caster', uuid: casterUuid, items: [item] })
            game.actors = collection([caster])
            registerConcentrationLifecycle()
            const onRoll = Hooks.on.mock.calls.find(
                ([event]) => event === 'Ilaris.postSkillRoll',
            )[1]

            await onRoll({ actor: caster }, { rollResult: { success: true } })

            expect(item.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['enchanted'])
            expect(item.effects.has('enchanted')).toBe(false)
            expect(item.effects.has('independent')).toBe(true)
            expect(item.effects.has('non-concentrated')).toBe(true)
            expect(caster.items.get(item.id)).toBe(item)
            expect(item.system.damageType).toBe('PROFAN')
            expect(caster.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        },
    )

    it('isolates two casts and caster UUIDs on one Item across repeated interruption', async () => {
        const casterUuid = 'Actor.caster'
        const item = ownedItem('existing-weapon', [
            concentratedArtifact('first', casterUuid, 'cast-1'),
            concentratedArtifact('second', casterUuid, 'cast-2'),
            concentratedArtifact('other-caster', 'Actor.other', 'cast-1'),
        ])
        const caster = actor({ id: 'caster', uuid: casterUuid, items: [item] })
        game.actors = collection([caster])

        await interruptConcentration({ casterUuid, applicationId: 'cast-1' })
        await interruptConcentration({ casterUuid, applicationId: 'cast-1' })

        expect(item.deleteEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(item.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['first'])
        expect([...item.effects.keys()]).toEqual(['second', 'other-caster'])
        expect(caster.items.get(item.id)).toBe(item)
        expect(caster.deleteEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it('cleans Item effects on a Scene Token Actor before deleting a summoned Item', async () => {
        const casterUuid = 'Actor.caster'
        const events = []
        const existing = ownedItem('existing-weapon', [
            concentratedArtifact('item-effect', casterUuid, 'cast'),
        ])
        const deleteEffects = existing.deleteEmbeddedDocuments
        existing.deleteEmbeddedDocuments = jest.fn(async (...args) => {
            events.push('item effect')
            return deleteEffects(...args)
        })
        const summoned = concentratedArtifact('summoned-item', casterUuid, 'cast')
        const tokenActor = actor({
            id: 'token-actor',
            uuid: 'Scene.scene.Token.token.Actor.token-actor',
            effects: [concentratedArtifact('actor-effect', casterUuid, 'cast')],
            items: [existing, summoned],
        })
        tokenActor.deleteEmbeddedDocuments.mockImplementation(async (type, ids) => {
            events.push(type)
            const documents = type === 'ActiveEffect' ? tokenActor.effects : tokenActor.items
            ids.forEach((id) => documents.delete(id))
            return []
        })
        game.actors = collection([])
        game.scenes = collection([
            {
                id: 'scene',
                tokens: collection([{ id: 'token', actor: tokenActor }]),
                regions: collection([]),
            },
        ])

        await interruptCasterConcentration({ uuid: casterUuid })

        expect(events).toEqual(['ActiveEffect', 'item effect', 'Item'])
        expect(existing.effects.size).toBe(0)
        expect(tokenActor.effects.size).toBe(0)
        expect(tokenActor.items.get(existing.id)).toBe(existing)
        expect(tokenActor.items.has(summoned.id)).toBe(false)
    })

    it('discovers an Item-only application for a damage disturbance', async () => {
        const casterUuid = 'Actor.caster'
        const item = ownedItem('existing-weapon', [
            concentratedArtifact('enchanted', casterUuid, 'cast'),
        ])
        const caster = actor({ id: 'caster', uuid: casterUuid, items: [item] })
        game.actors = collection([caster])
        skillsApi.openSkillDialog.mockResolvedValue({})

        const dialog = await requestConcentrationDisturbance(caster, 1)

        expect(dialog._concentrationDisturbanceContext.applicationIds).toEqual(['cast'])
        registerConcentrationLifecycle()
        const onRoll = Hooks.on.mock.calls.find(([event]) => event === 'Ilaris.postSkillRoll')[1]
        await onRoll(dialog, { rollResult: { success: false } })
        expect(item.effects.has('enchanted')).toBe(false)
        expect(caster.items.get(item.id)).toBe(item)
    })

    it('detonates an intact sphere once before concentration cleanup removes its Token', async () => {
        const { caster, sphere, sphereToken, target, region, scene, damage, concentration } =
            spellSphereInterruptionFixture()

        await interruptConcentration(concentration)
        await interruptConcentration(concentration)

        expect(Roll).toHaveBeenCalledTimes(1)
        expect(damage).toHaveBeenCalledTimes(1)
        expect(damage).toHaveBeenCalledWith(target.actor, 14, 'FEUER', false, expect.anything(), {
            sourceName: sphere.name,
            damageRoll: { retainedDice: 4, totalDice: 4 },
        })
        expect(sphere.update).toHaveBeenCalledTimes(1)
        expect(sphere.delete).toHaveBeenCalledTimes(1)
        expect(scene.tokens.has(sphereToken.id)).toBe(false)
        expect(game.actors.has(sphere.id)).toBe(false)
        expect(caster.effects.has('sphere-marker')).toBe(false)
        expect(caster.effects.has('extra-effect')).toBe(false)
        expect(caster.items.has('extra-item')).toBe(false)
        expect(region.delete).toHaveBeenCalledTimes(1)
    })

    it.each([false, true])(
        'damages the caster without checking the detonating sphere (another application: %s)',
        async (hasOtherApplication) => {
            const { caster, sphere, sphereToken, target, scene, damage, owner } =
                spellSphereInterruptionFixture()
            damage.mockRestore()
            target.actor = caster
            target.actorId = caster.id
            caster.system.abgeleitete = { ws: 8 }
            caster.system.gesundheit = { wunden: 0 }
            caster.update = jest.fn(async (changes) => {
                caster.system.gesundheit.wunden = changes['system.gesundheit.wunden']
            })
            if (hasOtherApplication)
                caster.effects.set(
                    'other-effect',
                    concentratedArtifact('other-effect', caster.uuid, 'other-cast'),
                )
            game.settings = { get: jest.fn(() => false) }
            CONST.CHAT_MESSAGE_STYLES = { OTHER: 0 }
            ChatMessage.create = jest.fn().mockResolvedValue({})
            const dialog = {}
            skillsApi.openSkillDialog.mockResolvedValue(dialog)

            await expect(
                detonateSpellSphere({ sphereActorId: sphere.id, userId: owner.id }),
            ).resolves.toBe(true)

            expect(caster.system.gesundheit.wunden).toBe(1)
            expect(scene.tokens.has(sphereToken.id)).toBe(false)
            expect(game.actors.has(sphere.id)).toBe(false)
            expect(caster.effects.has('sphere-marker')).toBe(false)
            if (hasOtherApplication) {
                expect(caster.effects.has('other-effect')).toBe(true)
                expect(skillsApi.openSkillDialog).toHaveBeenCalledTimes(1)
                expect(dialog._concentrationDisturbanceContext).toEqual({
                    casterUuid: caster.uuid,
                    applicationIds: ['other-cast'],
                    difficulty: 20,
                })
            } else {
                expect(skillsApi.openSkillDialog).not.toHaveBeenCalled()
            }
        },
    )

    it('cleans a concentrated sphere marker when its linked Token is already missing', async () => {
        const { caster, sphere, sphereToken, region, scene, damage, concentration } =
            spellSphereInterruptionFixture()
        scene.tokens.delete(sphereToken.id)

        await interruptConcentration(concentration)

        expect(Roll).not.toHaveBeenCalled()
        expect(damage).not.toHaveBeenCalled()
        expect(caster.effects.has('sphere-marker')).toBe(false)
        expect(caster.items.has('extra-item')).toBe(false)
        expect(region.delete).toHaveBeenCalledTimes(1)
        expect(scene.deleteEmbeddedDocuments).not.toHaveBeenCalledWith('Token', [sphereToken.id])
        expect(sphere.update).not.toHaveBeenCalled()
    })

    it('removes the rest of the concentrated application when blast damage fails', async () => {
        const { caster, sphere, sphereToken, region, scene, damage, concentration } =
            spellSphereInterruptionFixture()
        damage.mockRejectedValueOnce(new Error('damage failed'))

        await expect(interruptConcentration(concentration)).rejects.toThrow('damage failed')

        expect(Roll).toHaveBeenCalledTimes(1)
        expect(game.actors.has(sphere.id)).toBe(false)
        expect(scene.tokens.has(sphereToken.id)).toBe(false)
        expect(caster.effects.has('sphere-marker')).toBe(false)
        expect(caster.effects.has('extra-effect')).toBe(false)
        expect(caster.items.has('extra-item')).toBe(false)
        expect(region.delete).toHaveBeenCalledTimes(1)
    })

    it('waits for an ongoing manual blast before deleting concentration artifacts', async () => {
        const { sphere, sphereToken, scene, damage, concentration, owner } =
            spellSphereInterruptionFixture()
        let signalDamageStarted
        let releaseDamage
        const damageStarted = new Promise((resolve) => {
            signalDamageStarted = resolve
        })
        const damageMayFinish = new Promise((resolve) => {
            releaseDamage = resolve
        })
        damage.mockImplementation(async () => {
            signalDamageStarted()
            await damageMayFinish
            expect(scene.tokens.has(sphereToken.id)).toBe(true)
        })

        const manual = detonateSpellSphere({ sphereActorId: sphere.id, userId: owner.id })
        await Promise.race([
            damageStarted,
            manual.then(() => {
                throw new Error('Manual detonation finished before damage started')
            }),
        ])
        const interrupted = interruptConcentration(concentration)
        releaseDamage()
        await Promise.all([manual, interrupted])

        expect(Roll).toHaveBeenCalledTimes(1)
        expect(damage).toHaveBeenCalledTimes(1)
        expect(scene.deleteEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(scene.tokens.has(sphereToken.id)).toBe(false)
        expect(game.actors.has(sphere.id)).toBe(false)
    })

    it('delegates a player interruption to the GM using the authenticated Actor update user', async () => {
        const {
            caster,
            sphere,
            sphereToken,
            region,
            scene,
            damage,
            concentration,
            gm,
            owner,
            other,
        } = spellSphereInterruptionFixture()
        caster.flags = { ilaris: {} }
        caster.update = jest.fn(async (change) => {
            if ('flags.ilaris.concentrationInterruptionRequest' in change)
                caster.flags.ilaris.concentrationInterruptionRequest =
                    change['flags.ilaris.concentrationInterruptionRequest']
            return caster
        })
        registerConcentrationLifecycle()
        const onRequest = Hooks.on.mock.calls.find(([event]) => event === 'updateActor')?.[1]

        game.user = owner
        await interruptConcentration(concentration)

        expect(caster.update).toHaveBeenCalledTimes(1)
        expect(caster.update).toHaveBeenCalledWith({
            'flags.ilaris.concentrationInterruptionRequest': {
                applicationId: concentration.applicationId,
                requestId: expect.any(String),
            },
        })
        expect(scene.tokens.has(sphereToken.id)).toBe(true)
        expect(caster.effects.has('sphere-marker')).toBe(true)
        expect(caster.items.has('extra-item')).toBe(true)
        expect(region.delete).not.toHaveBeenCalled()
        expect(Roll).not.toHaveBeenCalled()

        const request = caster.update.mock.calls[0][0]
        game.user = gm
        expect(await onRequest(caster, request, {}, other.id)).toBe(false)
        expect(Roll).not.toHaveBeenCalled()
        expect(scene.tokens.has(sphereToken.id)).toBe(true)

        await Promise.all([
            onRequest(caster, request, {}, owner.id),
            onRequest(caster, request, {}, owner.id),
        ])
        await onRequest(caster, request, {}, owner.id)

        expect(Roll).toHaveBeenCalledTimes(1)
        expect(damage).toHaveBeenCalledTimes(1)
        expect(sphere.delete).toHaveBeenCalledTimes(1)
        expect(scene.tokens.has(sphereToken.id)).toBe(false)
        expect(caster.effects.size).toBe(0)
        expect(caster.items.size).toBe(0)
        expect(region.delete).toHaveBeenCalledTimes(1)
        expect(caster.update).toHaveBeenLastCalledWith({
            'flags.ilaris.concentrationInterruptionRequest': null,
        })
        expect(caster.flags.ilaris.concentrationInterruptionRequest).toBeNull()
    })

    it('is idempotent and keeps another simultaneous application intact', async () => {
        const casterUuid = 'Actor.caster'
        const caster = actor({
            id: 'caster',
            uuid: casterUuid,
            effects: [concentratedArtifact('effect-first', casterUuid, 'first')],
        })
        caster.deleteEmbeddedDocuments.mockImplementation(async (_type, ids) => {
            for (const id of ids) caster.effects.delete(id)
            return []
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }

        await interruptConcentration({ casterUuid, applicationId: 'first' })
        await interruptConcentration({ casterUuid, applicationId: 'first' })

        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledTimes(1)
    })

    it('keeps ordinary player concentration cleanup local when no sphere exists', async () => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            effects: [concentratedArtifact('ordinary-effect', 'Actor.caster', 'ordinary-cast')],
            items: [concentratedArtifact('ordinary-item', 'Actor.caster', 'ordinary-cast')],
            update: jest.fn(),
        })
        game.user = { id: 'owner', isGM: false, active: true }
        game.actors = collection([caster])

        await interruptConcentration({ casterUuid: caster.uuid, applicationId: 'ordinary-cast' })

        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            'ordinary-effect',
        ])
        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('Item', ['ordinary-item'])
        expect(caster.update).not.toHaveBeenCalled()
    })

    it('ends concentration after an ordinary skill roll but exempts its disturbance roll', async () => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }
        registerConcentrationLifecycle()
        const callback = Hooks.on.mock.calls.find(([event]) => event === 'Ilaris.postSkillRoll')[1]

        await callback({ actor: caster }, { rollResult: { success: true } })
        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['effect'])

        caster.deleteEmbeddedDocuments.mockClear()
        await callback(
            { actor: caster, _concentrationDisturbanceContext: { casterUuid: caster.uuid } },
            { rollResult: { success: true } },
        )
        expect(caster.deleteEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it.each([
        [0, 16],
        [1, 20],
        [2, 24],
    ])('uses Willenskraft 16 + 4 per wound for damage events (%s)', async (wounds, difficulty) => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }
        const dialog = {}
        skillsApi.openSkillDialog.mockResolvedValue(dialog)

        await requestConcentrationDisturbance(caster, wounds)

        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({
                probeType: 'fertigkeit',
                fertigkeitName: 'Willenskraft',
                success_val: difficulty,
                resistAgainst: 'Konzentration',
            }),
        )
        expect(dialog._concentrationDisturbanceContext).toEqual(
            expect.objectContaining({ casterUuid: caster.uuid, difficulty }),
        )
    })

    it('uses the Willenskraft talent on its parent skill for the disturbance check', async () => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
            profan: {
                fertigkeiten: [
                    {
                        id: 'selbstbeherrschung-id',
                        name: 'Selbstbeherrschung',
                        system: {
                            pw: 14,
                            attribut_0: 'MU',
                            attribut_1: 'KL',
                            attribut_2: 'IN',
                            talente: [{ name: 'Willenskraft' }],
                        },
                    },
                ],
            },
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }
        skillsApi.openSkillDialog.mockResolvedValue({})

        await requestConcentrationDisturbance(caster, 1)

        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({
                fertigkeitKey: 'selbstbeherrschung-id',
                fertigkeitName: 'Selbstbeherrschung',
                initialTalent: 'Willenskraft',
                success_val: 20,
            }),
        )
    })

    it.each([
        ['fertigkeit', false],
        ['talent', true],
        ['talent', false],
    ])('resolves configured %s with owned=%s', async (type, owned) => {
        const skill = {
            id: 'athletik-id',
            name: 'Athletik',
            system: { pw: 11, pwt: 15, talente: owned ? [{ name: 'Klettern' }] : [] },
        }
        const caster = actor({
            uuid: 'Actor.caster',
            profan: { fertigkeiten: [skill] },
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        const selected = 'Compendium.ilaris.skills.example'
        global.game = {
            actors: collection([caster]),
            scenes: collection([]),
            settings: { get: jest.fn().mockReturnValue(selected) },
        }
        global.fromUuid = jest
            .fn()
            .mockResolvedValue(
                type === 'talent'
                    ? { type, name: 'Klettern', system: { fertigkeit: 'Athletik' } }
                    : { type, name: 'Athletik', system: {} },
            )
        skillsApi.openSkillDialog.mockResolvedValue({})

        await requestConcentrationDisturbance(caster, 1)

        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({
                fertigkeitKey: 'athletik-id',
                fertigkeitName: 'Athletik',
                pw: 11,
                success_val: 20,
                initialTalent: type === 'talent' ? 'Klettern' : '',
                talentOptions: type === 'talent' ? [{ name: 'Klettern', owned }] : [],
                ...(type === 'fertigkeit' ? { initialTalentKey: '-2' } : {}),
            }),
        )
    })

    it.each([
        ['deleted reference', null, [{ name: 'Athletik', system: { pw: 11 } }]],
        ['missing parent', { type: 'talent', name: 'Klettern', system: {} }, []],
        ['missing skill', { type: 'fertigkeit', name: 'Athletik' }, []],
        [
            'ambiguous skill',
            { type: 'fertigkeit', name: 'Athletik' },
            [
                { name: 'Athletik', system: { pw: 11 } },
                { name: 'Athletik', system: { pw: 12 } },
            ],
        ],
    ])('uses the GM fallback for %s', async (_reason, document, skills) => {
        const caster = actor({
            uuid: 'Actor.caster',
            profan: { fertigkeiten: skills },
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        const gm = { id: 'gm', isGM: true, active: true }
        global.game = {
            actors: collection([caster]),
            scenes: collection([]),
            user: gm,
            settings: { get: jest.fn().mockReturnValue('Compendium.ilaris.skills.example') },
        }
        global.fromUuid = jest.fn().mockResolvedValue(document)
        foundry.applications = {
            handlebars: { renderTemplate: jest.fn().mockResolvedValue('form') },
            api: { DialogV2: { input: jest.fn().mockResolvedValue({ pw: 7 }) } },
        }
        skillsApi.openSkillDialog.mockResolvedValue({})

        await requestConcentrationDisturbance(caster, 0)

        const checkName =
            document?.name || 'Nicht verfügbare Auswahl (Compendium.ilaris.skills.example)'
        expect(foundry.applications.handlebars.renderTemplate).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({ checkName }),
        )
        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({
                probeType: 'simple',
                fertigkeitName: checkName,
                pw: 7,
                success_val: 16,
            }),
        )
    })

    it('retains the selection attached to a forwarded disturbance after settings change', async () => {
        const caster = actor({
            uuid: 'Actor.caster',
            profan: { fertigkeiten: [{ id: 'athletik-id', name: 'Athletik', system: { pw: 11 } }] },
        })
        const chosen = 'Compendium.ilaris.skills.chosen'
        global.game = {
            actors: collection([caster]),
            scenes: collection([]),
            settings: { get: jest.fn().mockReturnValue('') },
        }
        global.fromUuid = jest.fn().mockResolvedValue({ type: 'fertigkeit', name: 'Athletik' })
        const dialog = {}
        skillsApi.openSkillDialog.mockResolvedValue(dialog)

        await requestConcentrationDisturbance(caster, 1, ['application'], chosen)

        expect(global.fromUuid).toHaveBeenCalledWith(chosen)
        expect(dialog._concentrationDisturbanceContext).toEqual(
            expect.objectContaining({
                selection: chosen,
                checkName: 'Athletik',
                applicationIds: ['application'],
                difficulty: 20,
            }),
        )
    })

    it('retains a forwarded unavailable check even if its reference later resolves', async () => {
        const caster = actor({ uuid: 'Actor.caster', profan: { fertigkeiten: [] } })
        const chosen = 'Compendium.ilaris.skills.chosen'
        global.game = { actors: collection([caster]), scenes: collection([]), user: { isGM: true } }
        global.fromUuid = jest.fn().mockResolvedValue({ type: 'fertigkeit', name: 'Changed' })
        foundry.applications = {
            handlebars: { renderTemplate: jest.fn().mockResolvedValue('form') },
            api: { DialogV2: { input: jest.fn().mockResolvedValue({ pw: 8 }) } },
        }
        skillsApi.openSkillDialog.mockResolvedValue({})

        await requestConcentrationDisturbance(caster, 0, ['application'], chosen, 'Athletik')

        expect(global.fromUuid).not.toHaveBeenCalled()
        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({
                probeType: 'simple',
                fertigkeitName: 'Athletik',
                pw: 8,
            }),
        )
    })

    it('identifies distinct missing references in warnings and GM requests', async () => {
        const player = { id: 'player', isGM: false, active: true }
        const gm = { id: 'gm', isGM: true, active: true }
        const caster = actor({
            uuid: 'Actor.caster',
            profan: { fertigkeiten: [] },
            update: jest.fn().mockResolvedValue(),
            testUserPermission: jest.fn().mockReturnValue(true),
        })
        const first = 'Compendium.ilaris.skills.first'
        const second = 'Compendium.ilaris.skills.second'
        global.game = {
            actors: collection([caster]),
            scenes: collection([]),
            user: player,
            users: collection([player, gm]),
            settings: { get: jest.fn().mockReturnValueOnce(first).mockReturnValueOnce(second) },
        }
        global.fromUuid = jest.fn().mockResolvedValue(null)
        foundry.utils.randomID.mockReturnValueOnce('first').mockReturnValueOnce('second')

        await requestConcentrationDisturbance(caster, 0, ['application'])
        await requestConcentrationDisturbance(caster, 0, ['application'])

        for (const [index, uuid] of [first, second].entries()) {
            const request = Object.values(caster.update.mock.calls[index][0])[0]
            expect(request.selection).toBe(uuid)
            expect(request.unavailableCheckName).toContain(uuid)
            expect(ui.notifications.warn.mock.calls[index][0]).toContain(uuid)
        }
    })

    it('asks the GM for a missing Willenskraft value and preserves the disturbance context', async () => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            profan: { fertigkeiten: [] },
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        const gm = { id: 'gm', isGM: true, active: true }
        global.game = {
            actors: collection([caster]),
            scenes: collection([]),
            user: gm,
            users: collection([gm]),
        }
        foundry.applications = {
            handlebars: { renderTemplate: jest.fn().mockResolvedValue('form') },
            api: { DialogV2: { input: jest.fn().mockResolvedValue({ pw: 9 }) } },
        }
        const dialog = {}
        skillsApi.openSkillDialog.mockResolvedValue(dialog)

        await requestConcentrationDisturbance(caster, 2)

        expect(foundry.applications.api.DialogV2.input).toHaveBeenCalledTimes(1)
        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({
                pw: 9,
                fertigkeitName: 'Willenskraft',
                success_val: 24,
                resistAgainst: 'Konzentration',
            }),
        )
        expect(dialog._concentrationDisturbanceContext).toEqual({
            casterUuid: caster.uuid,
            applicationIds: ['application'],
            difficulty: 24,
        })
    })

    it('does not resolve a missing-skill check when the GM cancels', async () => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            profan: { fertigkeiten: [] },
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        const gm = { id: 'gm', isGM: true, active: true }
        global.game = {
            actors: collection([caster]),
            scenes: collection([]),
            user: gm,
            users: collection([gm]),
        }
        foundry.applications = {
            handlebars: { renderTemplate: jest.fn().mockResolvedValue('form') },
            api: { DialogV2: { input: jest.fn().mockResolvedValue(null) } },
        }
        await requestConcentrationDisturbance(caster, 0)
        expect(skillsApi.openSkillDialog).not.toHaveBeenCalled()
        expect(caster.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(ui.notifications.warn).toHaveBeenCalled()
    })

    it('sends independent authenticated actor updates and warns without a GM or permission', async () => {
        const player = { id: 'player', isGM: false, active: true }
        const gm = { id: 'gm', isGM: true, active: true }
        const caster = actor({
            id: 'requestCaster',
            uuid: 'Actor.requestCaster',
            profan: { fertigkeiten: [] },
            effects: [concentratedArtifact('effect', 'Actor.requestCaster', 'application')],
            update: jest.fn().mockResolvedValue(),
            testUserPermission: jest.fn().mockReturnValue(true),
        })
        global.game = {
            actors: collection([caster]),
            scenes: collection([]),
            user: player,
            users: collection([player, gm]),
        }
        foundry.utils.randomID.mockReturnValueOnce('eventA').mockReturnValueOnce('eventB')
        await Promise.all([
            requestConcentrationDisturbance(caster, 0),
            requestConcentrationDisturbance(caster, 2),
        ])
        expect(caster.update).toHaveBeenCalledWith({
            'flags.ilaris.concentrationDisturbanceRequests.eventA': {
                wounds: 0,
                applicationIds: ['application'],
                selection: '',
                unavailableCheckName: 'Willenskraft',
            },
        })
        expect(caster.update).toHaveBeenCalledWith({
            'flags.ilaris.concentrationDisturbanceRequests.eventB': {
                wounds: 2,
                applicationIds: ['application'],
                selection: '',
                unavailableCheckName: 'Willenskraft',
            },
        })
        gm.active = false
        await requestConcentrationDisturbance(caster, 1)
        expect(caster.update).toHaveBeenCalledTimes(2)
        expect(ui.notifications.warn).toHaveBeenLastCalledWith(
            expect.stringContaining('Ohne aktive Spielleitung'),
        )
        gm.active = true
        caster.testUserPermission.mockReturnValue(false)
        await requestConcentrationDisturbance(caster, 1)
        expect(caster.update).toHaveBeenCalledTimes(2)
        expect(ui.notifications.warn).toHaveBeenLastCalledWith(
            expect.stringContaining('Berechtigung'),
        )
    })

    it('rejects unauthorized requests and deduplicates authorized concurrent events', async () => {
        const gm = { id: 'gm', isGM: true, active: true }
        const owner = { id: 'owner', isGM: false, active: true }
        const outsider = { id: 'outsider', isGM: false, active: true }
        const caster = actor({
            id: 'securedCaster',
            uuid: 'Actor.securedCaster',
            profan: { fertigkeiten: [] },
            effects: [concentratedArtifact('effect', 'Actor.securedCaster', 'application')],
            update: jest.fn().mockResolvedValue(),
            testUserPermission: jest.fn((user) => user.id === 'owner'),
        })
        global.game = {
            actors: collection([caster]),
            scenes: collection([]),
            user: gm,
            users: collection([gm, owner, outsider]),
        }
        foundry.applications = {
            handlebars: { renderTemplate: jest.fn().mockResolvedValue('form') },
            api: {
                DialogV2: {
                    input: jest
                        .fn()
                        .mockResolvedValueOnce({ pw: 9 })
                        .mockResolvedValueOnce({ pw: 12 }),
                },
            },
        }
        skillsApi.openSkillDialog.mockImplementation(async () => ({}))
        registerConcentrationLifecycle()
        const listener = Hooks.on.mock.calls.filter(([event]) => event === 'updateActor')[1][1]
        const changed = (id, wounds) => ({
            [`flags.ilaris.concentrationDisturbanceRequests.${id}`]: {
                wounds,
                applicationIds: ['application'],
            },
        })
        await listener(caster, changed('eventA', 0), {}, outsider.id)
        expect(caster.update).not.toHaveBeenCalled()
        expect(foundry.applications.api.DialogV2.input).not.toHaveBeenCalled()
        await Promise.all([
            listener(caster, changed('eventA', 0), {}, owner.id),
            listener(caster, changed('eventA', 0), {}, owner.id),
            listener(caster, changed('eventB', 2), {}, owner.id),
        ])
        expect(foundry.applications.api.DialogV2.input).toHaveBeenCalledTimes(2)
        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({ pw: 9, success_val: 16 }),
        )
        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({ pw: 12, success_val: 24 }),
        )
        expect(caster.update).toHaveBeenCalledTimes(2)
    })

    it('preserves concentration on a successful disturbance and removes it on failure', async () => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }
        registerConcentrationLifecycle()
        const callback = Hooks.on.mock.calls.find(([event]) => event === 'Ilaris.postSkillRoll')[1]

        await callback(
            {
                actor: caster,
                _concentrationDisturbanceContext: {
                    casterUuid: caster.uuid,
                    applicationIds: ['application'],
                },
            },
            { rollResult: { success: true } },
        )
        expect(caster.deleteEmbeddedDocuments).not.toHaveBeenCalled()

        await callback(
            {
                actor: caster,
                _concentrationDisturbanceContext: {
                    casterUuid: caster.uuid,
                    applicationIds: ['application'],
                },
            },
            { rollResult: { success: false } },
        )
        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['effect'])
    })

    it('detonates the linked sphere only when its Willenskraft disturbance fails', async () => {
        const { caster, sphere, sphereToken, scene, damage, concentration } =
            spellSphereInterruptionFixture()
        registerConcentrationLifecycle()
        const callback = Hooks.on.mock.calls.find(([event]) => event === 'Ilaris.postSkillRoll')[1]
        const disturbance = () => ({
            actor: caster,
            _concentrationDisturbanceContext: {
                casterUuid: concentration.casterUuid,
                applicationIds: [concentration.applicationId],
            },
        })

        await callback(disturbance(), { rollResult: { success: true } })
        expect(Roll).not.toHaveBeenCalled()
        expect(scene.tokens.has(sphereToken.id)).toBe(true)

        await callback(disturbance(), { rollResult: { success: false } })
        expect(Roll).toHaveBeenCalledTimes(1)
        expect(damage).toHaveBeenCalledTimes(1)
        expect(game.actors.has(sphere.id)).toBe(false)
        expect(scene.tokens.has(sphereToken.id)).toBe(false)
    })
})
