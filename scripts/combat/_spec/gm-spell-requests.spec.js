import {
    authorizeSpellSource,
    authorizeCastEvidence,
    handleGMSpellRequest,
    submitGMSpellRequest,
    waitForGMZoneCastResult,
} from '../gm-spell-requests.js'

describe('GM spell request authorization', () => {
    const owner = { id: 'owner', isGM: false }
    const other = { id: 'other', isGM: false }
    const gm = { id: 'gm', isGM: true, active: true }
    const caster = {
        uuid: 'Actor.caster',
        testUserPermission: jest.fn((user) => user.id === owner.id),
        update: jest.fn(),
        getFlag: jest.fn(),
        unsetFlag: jest.fn(),
    }
    const spell = { uuid: 'Actor.caster.Item.spell', parent: caster }

    beforeEach(() => {
        global.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } }
        global.game = {
            users: new Map([
                [owner.id, owner],
                [other.id, other],
                [gm.id, gm],
            ]),
            messages: new Map(),
            user: gm,
        }
        global.foundry ??= {}
        global.foundry.utils ??= {}
        global.foundry.utils.fromUuid = jest.fn(async (uuid) =>
            uuid === spell.uuid ? spell : null,
        )
        global.foundry.utils.getProperty = (object, path) =>
            path.split('.').reduce((value, key) => value?.[key], object)
        global.foundry.utils.randomID = () => 'request-id'
        caster.update.mockClear()
        caster.getFlag.mockReset()
        caster.unsetFlag.mockClear()
    })

    it('clears a previous request before submitting another complete request', async () => {
        caster.getFlag.mockReturnValue({ requestId: 'old-request' })
        await submitGMSpellRequest(caster, 'createSpellSphere', { spellUuid: spell.uuid })
        expect(caster.unsetFlag).toHaveBeenCalledWith('Ilaris', 'gmSpellRequest')
        expect(caster.unsetFlag.mock.invocationCallOrder[0]).toBeLessThan(
            caster.update.mock.invocationCallOrder[0],
        )
    })

    it('submits through the owned Actor update and ignores an impersonated requester', async () => {
        await submitGMSpellRequest(caster, 'createPersistentZone', { spellUuid: spell.uuid })
        expect(caster.update).toHaveBeenCalledWith({
            'flags.Ilaris.gmSpellRequest': {
                requestId: 'request-id',
                type: 'createPersistentZone',
                data: { spellUuid: spell.uuid },
            },
        })
        const changed = {
            'flags.Ilaris.gmSpellRequest': {
                requestId: 'forged',
                type: 'createPersistentZone',
                data: { spellUuid: spell.uuid, userId: owner.id, castMessageId: 'cast' },
            },
        }
        expect(await handleGMSpellRequest(caster, changed, other.id)).toBeNull()
        expect(await handleGMSpellRequest(caster, changed, owner.id)).toBeNull()
    })

    it('accepts only the authenticated owner of the source Item parent', async () => {
        expect(await authorizeSpellSource(caster, spell.uuid, owner.id)).toEqual({ owner, spell })
        expect(await authorizeSpellSource(caster, spell.uuid, other.id)).toBeNull()
        expect(await authorizeSpellSource(caster, 'Item.foreign', owner.id)).toBeNull()
    })

    it('rejects failed, foreign, mismatched, and consumed cast messages', () => {
        const message = {
            id: 'cast',
            author: owner,
            flags: {
                Ilaris: {
                    spellCast: { success: true, casterUuid: caster.uuid, spellUuid: spell.uuid },
                },
            },
        }
        game.messages.set(message.id, message)
        expect(authorizeCastEvidence('cast', caster, spell, owner.id)).toBe(message)
        message.author = other
        expect(authorizeCastEvidence('cast', caster, spell, owner.id)).toBeNull()
        message.author = owner
        message.flags.Ilaris.spellCast.success = false
        expect(authorizeCastEvidence('cast', caster, spell, owner.id)).toBeNull()
        message.flags.Ilaris.spellCast.success = true
        message.flags.Ilaris.spellCast.spellUuid = 'Item.foreign'
        expect(authorizeCastEvidence('cast', caster, spell, owner.id)).toBeNull()
        message.flags.Ilaris.spellCast.spellUuid = spell.uuid
        message.flags.Ilaris.gmSpellRequestConsumed = true
        expect(authorizeCastEvidence('cast', caster, spell, owner.id)).toBeNull()
    })

    it('records rejection on the matching cast so the requesting dialog can report it', async () => {
        game.users.find = (predicate) => Array.from(game.users.values()).find(predicate)
        const message = {
            id: 'cast',
            author: owner,
            flags: {
                Ilaris: {
                    spellCast: { success: true, casterUuid: caster.uuid, spellUuid: spell.uuid },
                },
            },
            setFlag: jest.fn((_scope, key, value) => {
                message.flags.Ilaris[key] = value
            }),
        }
        game.messages.set(message.id, message)
        const result = await handleGMSpellRequest(
            caster,
            {
                'flags.Ilaris.gmSpellRequest': {
                    type: 'createPersistentZone',
                    requestId: 'request-id',
                    data: { spellUuid: spell.uuid, castMessageId: message.id },
                },
            },
            owner.id,
        )
        expect(result).toBeNull()
        expect(message.flags.Ilaris.gmSpellRequestConsumed).toBeUndefined()
        await expect(waitForGMZoneCastResult(message.id, 'request-id')).resolves.toBe(false)
    })
})
