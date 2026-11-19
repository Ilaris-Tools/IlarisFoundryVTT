import {
    acceptMagicResistanceResult,
    createMagicResistanceChallenge,
    getActorMagicResistance,
    resolveMagicResistanceTarget,
} from '../magic-resistance.js'
import {
    resolveDamageExecutorUserId,
    resolveTargetActorForDamage,
    routeDamageToOwner,
} from '../dialogs/shared-dialog-helpers.js'

describe('target Magieresistenz challenge', () => {
    test('accepts exactly one Actor target and snapshots its derived MR', () => {
        const actor = {
            id: 'target',
            uuid: 'Actor.target',
            type: 'held',
            system: { abgeleitete: { mr: 7 } },
        }
        const target = resolveMagicResistanceTarget([{ actorId: 'target', tokenId: 'token' }], {
            resolveActor: (selected) => (selected.actorId === 'target' ? actor : null),
        })

        expect(target).toMatchObject({ actor, magicResistance: 7 })
        expect(
            createMagicResistanceChallenge({
                dialogId: 'dialog',
                target,
                executorUserId: 'owner',
                requestId: 'request',
            }),
        ).toMatchObject({
            id: 'request',
            dialogId: 'dialog',
            targetActorUuid: 'Actor.target',
            targetActorId: 'target',
            magicResistance: 7,
            executorUserId: 'owner',
            d20: null,
            difficulty: null,
        })
    })

    test('rejects missing, multiple, and non-Actor targets', () => {
        const resolveActor = () => null
        expect(resolveMagicResistanceTarget([], { resolveActor })).toBeNull()
        expect(
            resolveMagicResistanceTarget([{ actorId: 'one' }, { actorId: 'two' }], {
                resolveActor,
            }),
        ).toBeNull()
        expect(resolveMagicResistanceTarget([{ actorId: 'one' }], { resolveActor })).toBeNull()
    })

    test('uses a creature MR and accepts only one current D20 result', () => {
        expect(
            getActorMagicResistance({ type: 'kreatur', system: { kampfwerte: { mr: 11 } } }),
        ).toBe(11)
        const challenge = {
            id: 'request',
            dialogId: 'dialog',
            targetActorUuid: 'Actor.target',
            targetActorId: 'target',
            magicResistance: 11,
            d20: null,
            difficulty: null,
        }
        const result = acceptMagicResistanceResult(challenge, {
            requestId: 'request',
            dialogId: 'dialog',
            targetActorUuid: 'Actor.target',
            d20: 16,
        })
        expect(result).toMatchObject({ d20: 16, difficulty: 27 })
        expect(acceptMagicResistanceResult(result, { requestId: 'request', d20: 5 })).toBeNull()
        expect(acceptMagicResistanceResult(challenge, { requestId: 'stale', d20: 5 })).toBeNull()
    })

    test('uses the active target owner before the deterministic GM fallback', () => {
        global.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } }
        const owner = { id: 'player-owner', active: true, isGM: false }
        const gm = { id: 'gm-user', active: true, isGM: true }
        global.game = { users: [gm, owner], user: gm }
        const actor = {
            testUserPermission: (user) => user.id === owner.id,
            canUserModify: () => false,
        }

        expect(resolveDamageExecutorUserId(actor)).toBe(owner.id)
        actor.testUserPermission = () => false
        expect(resolveDamageExecutorUserId(actor)).toBe(gm.id)
    })

    test('routes two distinct hits to the synthetic token owner with side-effect settings intact', async () => {
        global.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } }
        const attacker = { id: 'attacker', active: true, isGM: false }
        const owner = { id: 'owner', active: true, isGM: false }
        const actor = {
            id: 'base',
            name: 'Target',
            testUserPermission: (user) => user.id === owner.id,
        }
        const token = { actor, document: { actorLink: false } }
        global.canvas = { tokens: { get: () => token } }
        global.game = {
            users: [attacker, owner],
            user: attacker,
            actors: new Map(),
            socket: { emit: jest.fn() },
        }
        global.ui = { notifications: { info: jest.fn(), error: jest.fn() } }
        global.foundry = {
            utils: { randomID: jest.fn().mockReturnValueOnce('hit1').mockReturnValueOnce('hit2') },
        }
        const target = { actorId: 'base', tokenId: 'token', actorLink: false, sceneId: null }
        await routeDamageToOwner(
            target,
            3,
            'FEUER',
            false,
            {},
            { suppressElementalSideEffect: true, sourceName: 'Wand aus Dornen' },
        )
        await routeDamageToOwner(
            target,
            3,
            'FEUER',
            false,
            {},
            { suppressElementalSideEffect: true },
        )
        expect(game.socket.emit).toHaveBeenCalledTimes(2)
        expect(game.socket.emit).toHaveBeenNthCalledWith(
            1,
            'system.Ilaris',
            expect.objectContaining({
                data: expect.objectContaining({
                    eventId: 'hit1',
                    executorUserId: 'owner',
                    target,
                    damage: 3,
                    suppressElementalSideEffect: true,
                    sourceName: 'Wand aus Dornen',
                }),
            }),
        )
        expect(game.socket.emit).toHaveBeenNthCalledWith(
            2,
            'system.Ilaris',
            expect.objectContaining({
                data: expect.objectContaining({
                    eventId: 'hit2',
                    executorUserId: 'owner',
                    target,
                    damage: 3,
                    suppressElementalSideEffect: true,
                }),
            }),
        )
    })

    test('resolves an unlinked token from its scene rather than the currently viewed scene or base actor', () => {
        const synthetic = { id: 'base', name: 'Synthetic' }
        const base = { id: 'base', name: 'Base' }
        global.canvas = { scene: { id: 'other' }, tokens: { get: jest.fn() } }
        global.game = {
            actors: new Map([['base', base]]),
            scenes: new Map([
                [
                    'source',
                    {
                        tokens: new Map([
                            ['token', { id: 'token', actorLink: false, actor: synthetic }],
                        ]),
                    },
                ],
            ]),
        }
        const target = { actorId: 'base', tokenId: 'token', sceneId: 'source', actorLink: false }
        expect(resolveTargetActorForDamage(target).targetActor).toBe(synthetic)
        expect(
            resolveTargetActorForDamage({ ...target, tokenId: 'missing' }).targetActor,
        ).toBeNull()
        expect(canvas.tokens.get).not.toHaveBeenCalled()
    })
})
