import {
    cleanupSpellSphereActor,
    createSpellSphereFromPreEffect,
    createSpellSphereFromRequest,
    damageAtDistance,
    retainedDiceAtDistance,
    detonateSpellSphere,
    mayDetonateSphere,
    registerSpellSphereDetonation,
    resolveRequestedCasterToken,
    sphereTargets,
    sphereGridTargets,
} from '../spell-spheres.js'
import * as damageHelpers from '../../../combat/dialogs/shared-dialog-helpers.js'
import { serializeDefaultDamageTypes } from '../../../settings/damage-types.js'

describe('detonatable spell spheres', () => {
    const profile = { baseDice: 4, dicePerQs: 1, stepDistance: 1, damageType: 'FEUER' }

    it('rejects player sphere requests that do not match the authenticated source Item', async () => {
        const caster = { uuid: 'Actor.caster' }
        const spell = {
            uuid: 'Actor.caster.Item.ignisphaero',
            parent: caster,
            system: { preEffects: [{ spellSphere: { enabled: true } }] },
        }
        global.game = {
            user: { id: 'gm' },
            users: [{ id: 'gm', isGM: true, active: true }],
        }
        global.canvas = {
            scene: {
                id: 'scene',
                tokens: new Map([
                    ['caster-token', { id: 'caster-token', actor: caster }],
                    ['foreign-token', { id: 'foreign-token', actor: { uuid: 'Actor.foreign' } }],
                ]),
            },
        }
        const request = {
            sceneId: 'scene',
            casterUuid: caster.uuid,
            spellUuid: spell.uuid,
            applicationId: 'cast',
            preEffectIndex: 0,
            casterTokenId: 'caster-token',
        }
        expect(
            await createSpellSphereFromRequest(
                { ...request, spellUuid: 'Item.foreign' },
                { caster, spell },
            ),
        ).toBeNull()
        expect(
            await createSpellSphereFromRequest(
                { ...request, casterUuid: 'Actor.foreign' },
                { caster, spell },
            ),
        ).toBeNull()
        expect(
            await createSpellSphereFromRequest(
                { ...request, preEffectIndex: 1 },
                { caster, spell },
            ),
        ).toBeNull()
        expect(
            await createSpellSphereFromRequest(
                { ...request, casterTokenId: 'foreign-token' },
                { caster, spell },
            ),
        ).toBeNull()
        expect(resolveRequestedCasterToken(canvas.scene, caster, 'foreign-token')).toBeNull()
        expect(resolveRequestedCasterToken(canvas.scene, caster, 'caster-token')?.id).toBe(
            'caster-token',
        )
    })

    it('removes the lowest die per full Schritt and excludes the outer zero-damage boundary', () => {
        const dice = [6, 2, 5, 1]
        expect(retainedDiceAtDistance(dice, 2, profile)).toEqual([5, 6])
        expect(damageAtDistance(dice, 0, profile)).toBe(14)
        expect(damageAtDistance(dice, 0.99, profile)).toBe(14)
        expect(damageAtDistance(dice, 1, profile)).toBe(13)
        expect(damageAtDistance(dice, 2, profile)).toBe(11)
        expect(damageAtDistance(dice, 3, profile)).toBe(6)
        expect(damageAtDistance(dice, 4, profile)).toBe(0)
        expect(damageAtDistance(dice, 5, profile)).toBe(0)
    })

    it('includes additional dice from Mächtige Magie in the same falloff', () => {
        expect(damageAtDistance([6, 2, 5, 1, 4], 1, profile)).toBe(17)
        expect(damageAtDistance([6, 2, 5, 1, 4], 4, profile)).toBe(6)
    })

    it('formats an escaped German dice detail and omits it for ordinary damage', () => {
        global.foundry = { utils: { escapeHTML: (value) => value.replace('<', '&lt;') } }
        expect(
            damageHelpers.formatDamageRollDetail(
                '<Ignisphaero',
                { retainedDice: 2, totalDice: 4 },
                11,
            ),
        ).toBe('<p>&lt;Ignisphaero · 2 von 4W6 · 11 TP</p>')
        expect(damageHelpers.formatDamageRollDetail('', null, 11)).toBe('')
    })

    it.each([false, true])(
        'reports retained dice below WS* with LeP mode %s',
        async (lepSystem) => {
            global.game = {
                settings: {
                    get: (_scope, key) =>
                        key === 'damageTypes'
                            ? serializeDefaultDamageTypes()
                            : key === 'lepSystem' && lepSystem,
                },
            }
            global.CONST = { CHAT_MESSAGE_STYLES: { OTHER: 0 } }
            global.ChatMessage = { create: jest.fn() }
            global.foundry = { utils: { escapeHTML: (value) => value } }
            const target = {
                name: 'Ziel',
                system: { abgeleitete: { ws: 5, ws_stern: 7 }, gesundheit: { wunden: 0 } },
                update: jest.fn(),
            }

            await damageHelpers._applyDamageDirectly(
                target,
                6,
                'FEUER',
                false,
                {},
                {
                    sourceName: 'Ignisphaero',
                    damageRoll: { retainedDice: 1, totalDice: 4 },
                },
            )

            expect(target.update).not.toHaveBeenCalled()
            expect(ChatMessage.create).toHaveBeenCalledTimes(1)
            expect(ChatMessage.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    content: expect.stringContaining('Ignisphaero · 1 von 4W6 · 6 TP'),
                }),
            )
        },
    )

    it('checks caster provenance and owner permission, including GM', () => {
        const sphere = { flags: { ilaris: { spellSphere: { casterUuid: 'Actor.caster' } } } }
        const caster = {
            uuid: 'Actor.caster',
            testUserPermission: jest.fn((user) => user.id === 'owner'),
        }
        expect(mayDetonateSphere(sphere, caster, { id: 'owner' })).toBe(true)
        expect(mayDetonateSphere(sphere, caster, { id: 'other' })).toBe(false)
        expect(mayDetonateSphere(sphere, caster, { id: 'gm', isGM: true })).toBe(true)
        expect(mayDetonateSphere({ ...sphere, flags: {} }, caster, { id: 'gm', isGM: true })).toBe(
            false,
        )
    })

    it('uses target Token centers and a planar distance, not target order', () => {
        const tokens = [
            { id: 'outside', actor: {}, getCenterPoint: () => ({ x: 450, y: 0 }) },
            { id: 'edge', actor: {}, getCenterPoint: () => ({ x: 300, y: 0 }) },
            { id: 'center', actor: {}, getCenterPoint: () => ({ x: 0, y: 0 }) },
        ]
        expect(
            sphereTargets(tokens, { x: 0, y: 0 }, 100, 4).map((t) => [t.token.id, t.distance]),
        ).toEqual([
            ['edge', 3],
            ['center', 0],
        ])
    })

    it('uses native Region containment and nearest occupied cells for grid damage bands', () => {
        const grid = { measurePath: ([a, b]) => ({ distance: Math.abs(a.j - b.j) * 2 }) }
        const region = {}
        const makeToken = (id, cells, inside = true) => ({
            id,
            actor: { id },
            getOccupiedGridSpaceOffsets: () => cells.map((j) => ({ i: 0, j })),
            testInsideRegion: jest.fn(() => inside),
        })
        const sphere = makeToken('sphere', [0])
        const outer = makeToken('outer', [3])
        const multi = makeToken('multi', [2, 3])
        const outside = makeToken('outside', [1], false)
        const zero = makeToken('zero', [4])
        const targets = sphereGridTargets(
            [sphere, outer, multi, outside, zero],
            sphere,
            region,
            grid,
            8,
        )
        expect(targets.map(({ token, distance }) => [token.id, distance])).toEqual([
            ['outer', 6],
            ['multi', 4],
        ])
        expect(outside.testInsideRegion).toHaveBeenCalledWith(region)
        expect(
            targets.map(({ distance }) =>
                damageAtDistance([1, 2, 5, 6], distance, { stepDistance: 2 }),
            ),
        ).toEqual([6, 11])
    })

    it('rejects another player and delegates one fire hit per in-range target, then cleans up', async () => {
        const owner = { id: 'owner', active: true, isGM: false }
        const other = { id: 'other', active: true, isGM: false }
        const gm = { id: 'gm', active: true, isGM: true, color: '#ff0000' }
        const caster = {
            uuid: 'Actor.caster',
            effects: [],
            testUserPermission: (user) => user.id === owner.id,
        }
        const state = {
            casterUuid: caster.uuid,
            sceneId: 'scene',
            tokenId: 'sphere-token',
            applicationId: 'cast',
            profile,
            diceCount: 4,
            spent: false,
        }
        const sphere = {
            id: 'sphere',
            flags: { ilaris: { spellSphere: state } },
            update: jest.fn(async () => {
                state.spent = true
            }),
            delete: jest.fn(async () => {
                game.actors.delete('sphere')
            }),
        }
        const token = (id, x) => ({
            id,
            actorId: id === 'sphere-token' ? 'sphere' : id,
            actor: { id },
            elevation: 0,
            getCenterPoint: () => ({ x, y: 0 }),
        })
        const tokens = new Map([
            ['sphere-token', token('sphere-token', 0)],
            ['center', token('center', 0)],
            ['edge', token('edge', 300)],
            ['outside', token('outside', 450)],
        ])
        const region = { testPoint: () => true }
        const scene = {
            id: 'scene',
            tokens,
            deleteEmbeddedDocuments: jest.fn(async (_type, ids) =>
                ids.forEach((id) => tokens.delete(id)),
            ),
        }
        global.game = {
            user: gm,
            users: new Map([
                [owner.id, owner],
                [other.id, other],
                [gm.id, gm],
            ]),
            actors: new Map([[sphere.id, sphere]]),
            scenes: new Map([[scene.id, scene]]),
        }
        global.canvas = { dimensions: { distancePixels: 100 }, grid: { size: 100 } }
        global.CONST = { REGION_VISIBILITY: { ALWAYS: 1 }, DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } }
        global.CONFIG = { Region: { documentClass: jest.fn(() => region) } }
        global.foundry = {
            utils: {
                getProperty: (object, path) =>
                    path.split('.').reduce((value, key) => value?.[key], object),
            },
        }
        global.Hooks = { on: jest.fn() }
        global.ChatMessage = { getSpeaker: jest.fn(() => ({})) }
        global.Roll = jest.fn(() => ({
            evaluate: async () => ({
                dice: [{ results: [6, 2, 5, 1].map((result) => ({ active: true, result })) }],
            }),
        }))
        global.fromUuid = jest.fn(async (uuid) => (uuid === caster.uuid ? caster : null))
        const damage = jest.spyOn(damageHelpers, '_applyDamageDirectly').mockResolvedValue()

        registerSpellSphereDetonation()
        const [eventName, onRequest] = Hooks.on.mock.calls[0]
        expect(eventName).toBe('updateActor')
        const request = { flags: { ilaris: { spellSphere: { detonationRequestId: 'nonce' } } } }
        expect(await onRequest(sphere, request, {}, other.id)).toBe(false)
        expect(sphere.update).not.toHaveBeenCalled()
        const linkedToken = tokens.get('sphere-token')
        tokens.delete('sphere-token')
        expect(await detonateSpellSphere({ sphereActorId: sphere.id, userId: gm.id })).toBe(false)
        expect(Roll).not.toHaveBeenCalled()
        tokens.set('sphere-token', linkedToken)
        expect(await onRequest(sphere, request, {}, owner.id)).toBe(true)
        expect(damage.mock.calls.map(([, amount, type]) => [amount, type])).toEqual([
            [14, 'FEUER'],
            [6, 'FEUER'],
        ])
        expect(damage.mock.calls.map(([, , , , , options]) => options.damageRoll)).toEqual([
            { retainedDice: 4, totalDice: 4 },
            { retainedDice: 1, totalDice: 4 },
        ])
        expect(CONFIG.Region.documentClass).toHaveBeenCalledTimes(1)
        expect(sphere.delete).toHaveBeenCalledTimes(1)
        expect(await detonateSpellSphere({ sphereActorId: sphere.id, userId: owner.id })).toBe(
            false,
        )
        damage.mockRestore()
    })

    it.each([
        ['two authorized requests', 'owner', 'gm', true, true],
        ['an unauthorized request followed by the GM timer', 'other', 'gm', false, true],
        ['an unauthorized request followed by its owner', 'other', 'owner', false, true],
        ['an owner request followed by an unauthorized request', 'owner', 'other', true, false],
    ])(
        'resolves %s with one blast and one cleanup',
        async (_case, firstUserId, secondUserId, firstAllowed, secondAllowed) => {
            const gm = { id: 'gm', active: true, isGM: true }
            const owner = { id: 'owner', active: true, isGM: false }
            const other = { id: 'other', active: true, isGM: false }
            const marker = {
                id: 'timer',
                flags: {
                    ilaris: { sourceType: 'spellSphereMarker', summonedTokenId: 'sphere-token' },
                },
            }
            const caster = {
                uuid: 'Actor.caster',
                effects: [marker],
                testUserPermission: (user) => user.id === owner.id,
                deleteEmbeddedDocuments: jest.fn(async () => {
                    caster.effects = []
                }),
            }
            const state = {
                casterUuid: caster.uuid,
                sceneId: 'scene',
                tokenId: 'sphere-token',
                profile,
                diceCount: 4,
                spent: false,
            }
            const sphere = {
                id: 'sphere',
                flags: { ilaris: { spellSphere: state } },
                update: jest.fn(async () => {
                    state.spent = true
                }),
                delete: jest.fn(async () => game.actors.delete('sphere')),
            }
            const tokens = new Map([
                [
                    'sphere-token',
                    {
                        id: 'sphere-token',
                        actorId: sphere.id,
                        actor: sphere,
                        getCenterPoint: () => ({ x: 0, y: 0 }),
                    },
                ],
            ])
            const scene = {
                id: 'scene',
                tokens,
                deleteEmbeddedDocuments: jest.fn(async (_type, ids) => {
                    ids.forEach((id) => tokens.delete(id))
                }),
            }
            global.game = {
                user: gm,
                users: new Map([
                    [gm.id, gm],
                    [owner.id, owner],
                    [other.id, other],
                ]),
                actors: new Map([[sphere.id, sphere]]),
                scenes: new Map([[scene.id, scene]]),
            }
            global.canvas = { dimensions: { distancePixels: 100 } }
            global.CONST = {
                REGION_VISIBILITY: { ALWAYS: 1 },
                DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 },
            }
            global.CONFIG = {
                Region: { documentClass: jest.fn(() => ({ testPoint: () => true })) },
            }
            global.ChatMessage = { getSpeaker: jest.fn(() => ({})) }
            global.Roll = jest.fn(() => ({
                evaluate: async () => ({
                    dice: [{ results: [6, 2, 5, 1].map((result) => ({ active: true, result })) }],
                }),
            }))
            let releaseCaster
            const casterReady = new Promise((resolve) => {
                releaseCaster = resolve
            })
            global.fromUuid = jest.fn(async () => {
                await casterReady
                return caster
            })

            const first = detonateSpellSphere({ sphereActorId: sphere.id, userId: firstUserId })
            const second = detonateSpellSphere({ sphereActorId: sphere.id, userId: secondUserId })
            if (firstAllowed)
                await cleanupSpellSphereActor({
                    id: 'sphere-token',
                    flags: { ilaris: { spellSphere: { actorId: sphere.id } } },
                })
            releaseCaster()
            const results = await Promise.all([first, second])

            expect(results).toEqual([firstAllowed, secondAllowed])
            expect(Roll).toHaveBeenCalledTimes(1)
            expect(sphere.update).toHaveBeenCalledTimes(1)
            expect(scene.deleteEmbeddedDocuments).toHaveBeenCalledTimes(1)
            expect(scene.deleteEmbeddedDocuments).toHaveBeenCalledWith('Token', ['sphere-token'])
            expect(sphere.delete).toHaveBeenCalledTimes(1)
            expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['timer'])
        },
    )

    it('creates an owned Actor, embedded action, linked Token, timer, and matching concentration provenance', async () => {
        const gm = { id: 'gm', active: true, isGM: true }
        const caster = {
            id: 'caster',
            uuid: 'Actor.caster',
            ownership: { default: 0, owner: 3, observer: 2 },
            createEmbeddedDocuments: jest.fn(async () => []),
        }
        const token = { id: 'sphere-token' }
        const casterToken = {
            id: 'caster-token',
            actorId: caster.id,
            x: 500,
            y: 500,
            width: 1,
            height: 1,
        }
        const scene = {
            id: 'scene',
            dimensions: { width: 2000, height: 2000 },
            tokens: new Map([[casterToken.id, casterToken]]),
            createEmbeddedDocuments: jest.fn(async () => [token]),
        }
        const sphere = {
            id: 'sphere',
            flags: null,
            sheet: { render: jest.fn() },
            getTokenDocument: jest.fn(async () => ({
                width: 1,
                height: 1,
                toObject: () => ({ width: 1, height: 1 }),
            })),
            update: jest.fn(async () => {}),
        }
        global.game = {
            user: gm,
            users: new Map([[gm.id, gm]]),
            actors: new Map(),
        }
        global.canvas = {
            scene,
            grid: { size: 100 },
            tokens: { controlled: [{ actor: caster, document: casterToken }] },
        }
        global.foundry = {
            utils: { deepClone: structuredClone, randomID: () => 'new-application' },
        }
        global.Actor = {
            implementation: {
                create: jest.fn(async (data) => {
                    sphere.flags = data.flags
                    game.actors.set(sphere.id, sphere)
                    return sphere
                }),
            },
        }
        const concentration = { casterUuid: caster.uuid, applicationId: 'cast' }
        const created = await createSpellSphereFromPreEffect({
            caster,
            spellItem: {
                uuid: 'Actor.caster.Item.ignisphaero',
                name: 'Ignisphaero',
                img: 'flame.svg',
            },
            preEffect: { spellSphere: { enabled: true, ...profile, durationTurns: 2 } },
            applicationId: 'cast',
            concentration,
        })

        expect(created).toBe(token)
        expect(Actor.implementation.create).toHaveBeenCalledWith(
            expect.objectContaining({
                type: 'kreatur',
                ownership: { default: 0, owner: 3 },
                items: [expect.objectContaining({ name: 'Detonieren', type: 'info' })],
                flags: { ilaris: expect.objectContaining({ concentration }) },
            }),
        )
        expect(scene.createEmbeddedDocuments).toHaveBeenCalledWith('Token', [
            expect.objectContaining({
                actorId: sphere.id,
                actorLink: true,
                flags: { ilaris: expect.objectContaining({ concentration }) },
            }),
        ])
        expect(caster.createEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            expect.objectContaining({
                flags: {
                    ilaris: expect.objectContaining({ summonedTokenId: token.id, concentration }),
                },
            }),
        ])
    })

    it('removes the world Actor and timer when concentration deletes an undetonated Token', async () => {
        const gm = { id: 'gm', active: true, isGM: true }
        const marker = {
            id: 'timer',
            flags: { ilaris: { sourceType: 'spellSphereMarker', summonedTokenId: 'token' } },
        }
        const caster = {
            uuid: 'Actor.caster',
            effects: [marker],
            deleteEmbeddedDocuments: jest.fn(async () => []),
        }
        const sphere = {
            id: 'sphere',
            flags: { ilaris: { spellSphere: { casterUuid: caster.uuid } } },
            delete: jest.fn(async () => {
                game.actors.delete('sphere')
            }),
        }
        global.game = {
            user: gm,
            users: new Map([[gm.id, gm]]),
            actors: new Map([[sphere.id, sphere]]),
        }
        global.fromUuid = jest.fn(async () => caster)
        const token = { id: 'token', flags: { ilaris: { spellSphere: { actorId: sphere.id } } } }
        await cleanupSpellSphereActor(token)
        await cleanupSpellSphereActor(token)
        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['timer'])
        expect(sphere.delete).toHaveBeenCalledTimes(1)
    })
})
