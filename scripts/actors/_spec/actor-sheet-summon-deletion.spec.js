import { jest } from '@jest/globals'
import { expireEffect, registerSummonedItemEnding } from '../../effects/combat-turn-hooks.js'

let IlarisActorSheet

beforeAll(async () => {
    foundry.applications.sheets = { ActorSheetV2: class {} }
    foundry.applications.ux = { TextEditor: { implementation: class {} } }
    ;({ IlarisActorSheet } = await import('../sheets/actor.js'))
})

function fixture() {
    const actor = {
        items: new Map(),
        effects: new Map(),
        isOwner: true,
        documentName: 'Actor',
        uuid: 'Actor.test',
        testUserPermission: jest.fn(() => true),
    }
    actor.appliedEffects = []
    actor.deleteEmbeddedDocuments = jest.fn(async (type, ids) => {
        const collection = type === 'Item' ? actor.items : actor.effects
        for (const id of ids) collection.delete(id)
        return ids
    })
    const add = (id) => {
        const flags = {
            applicationId: `app-${id}`,
            sourceItemUuid: 'Compendium.test.Item.sword',
            spellUuid: 'Actor.a.Item.spell',
        }
        const item = {
            id: `item-${id}`,
            parent: actor,
            flags: { ilaris: { ...flags, summon: true, casterUuid: 'Actor.a' } },
        }
        const marker = {
            id: `marker-${id}`,
            parent: actor,
            origin: 'Actor.a',
            flags: {
                ilaris: { ...flags, sourceType: 'summonItemMarker', summonedItemId: item.id },
            },
        }
        marker.delete = jest.fn(async () =>
            actor.deleteEmbeddedDocuments('ActiveEffect', [marker.id]),
        )
        actor.items.set(item.id, item)
        actor.effects.set(marker.id, marker)
        actor.appliedEffects.push(marker)
        return { item, marker }
    }
    return { actor, add }
}

beforeEach(() => {
    global.ui = { notifications: { error: jest.fn() } }
    global.CONFIG = { queries: {} }
    delete game.users
    delete game.user
})

it('deletes exactly the linked summon and marker using the sheet action', async () => {
    const { actor, add } = fixture()
    const first = add('first')
    const second = add('second')
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: first.marker.id, itemclass: 'effect' },
    })
    expect(actor.items.has(first.item.id)).toBe(false)
    expect(actor.effects.has(first.marker.id)).toBe(false)
    expect(actor.items.has(second.item.id)).toBe(true)
    expect(actor.effects.has(second.marker.id)).toBe(true)
})

it('retains the marker and unrelated item if provenance does not match', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    item.flags.ilaris.applicationId = 'different'
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    expect(actor.items.has(item.id)).toBe(true)
    expect(actor.effects.has(marker.id)).toBe(true)
    expect(ui.notifications.error).toHaveBeenCalled()
})

it('keeps a marker when Foundry vetoes deleting its item and allows a retry', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    const deleteNormal = actor.deleteEmbeddedDocuments.getMockImplementation()
    actor.deleteEmbeddedDocuments.mockImplementationOnce(async () => [])
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    expect(actor.items.has(item.id)).toBe(true)
    expect(actor.effects.has(marker.id)).toBe(true)
    expect(ui.notifications.error).toHaveBeenCalled()
    actor.deleteEmbeddedDocuments.mockImplementation(deleteNormal)
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    expect(actor.items.has(item.id)).toBe(false)
    expect(actor.effects.has(marker.id)).toBe(false)
})

it('allows deleting a marker whose item was already deleted', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    actor.items.delete(item.id)
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    expect(actor.effects.has(marker.id)).toBe(false)
    expect(ui.notifications.error).not.toHaveBeenCalled()
})

it('retains an undeletable marker and retries safely after the item is gone', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    const remove = marker.delete.getMockImplementation()
    marker.delete.mockResolvedValueOnce(undefined)
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    expect(actor.items.has(item.id)).toBe(false)
    expect(actor.effects.has(marker.id)).toBe(true)
    expect(ui.notifications.error).toHaveBeenCalled()
    marker.delete.mockImplementation(remove)
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    expect(actor.effects.has(marker.id)).toBe(false)
})

it('does not delete any documents when the user does not own the actor', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    actor.isOwner = false
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    expect(actor.items.has(item.id)).toBe(true)
    expect(actor.effects.has(marker.id)).toBe(true)
    expect(ui.notifications.error).toHaveBeenCalled()
})

it('still deletes an ordinary effect without touching inventory', async () => {
    const { actor, add } = fixture()
    const { item } = add('first')
    const effect = { id: 'ordinary', parent: actor }
    actor.effects.set(effect.id, effect)
    actor.appliedEffects.push(effect)
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: effect.id, itemclass: 'effect' },
    })
    expect(actor.items.has(item.id)).toBe(true)
    expect(actor.effects.has(effect.id)).toBe(false)
})

it('converges when manual ending and natural expiry overlap', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    await Promise.all([
        IlarisActorSheet.onItemDelete.call({ actor }, null, {
            dataset: { itemid: marker.id, itemclass: 'effect' },
        }),
        expireEffect(actor, marker, { naturalExpiry: true }),
    ])
    expect(actor.items.has(item.id)).toBe(false)
    expect(actor.effects.has(marker.id)).toBe(false)
    expect(
        actor.deleteEmbeddedDocuments.mock.calls.filter(([type]) => type === 'Item'),
    ).toHaveLength(1)
    expect(ui.notifications.error).not.toHaveBeenCalled()
})

it('finishes idempotently if another lifecycle removed the item during deletion', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    const remove = actor.deleteEmbeddedDocuments.getMockImplementation()
    actor.deleteEmbeddedDocuments.mockImplementationOnce(async () => {
        actor.items.delete(item.id)
        throw new Error('Item was already deleted')
    })
    actor.deleteEmbeddedDocuments.mockImplementationOnce(remove)
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    expect(actor.items.has(item.id)).toBe(false)
    expect(actor.effects.has(marker.id)).toBe(false)
    expect(ui.notifications.error).not.toHaveBeenCalled()
})

it('serializes player requests and GM expiry at the authenticated writer', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    CONFIG.queries = {}
    registerSummonedItemEnding()
    const gm = { id: 'gm', active: true }
    const player = { id: 'player', active: true }
    global.fromUuid = jest.fn(async () => actor)
    game.users = { activeGM: gm }
    gm.query = jest.fn(async (name, request) => {
        game.user = gm
        return CONFIG.queries[name](request, { user: player })
    })
    game.user = player
    const manual = IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    game.user = gm
    const expiry = expireEffect(actor, marker, { naturalExpiry: true })
    await Promise.all([manual, expiry])
    expect(gm.query).toHaveBeenCalledTimes(1)
    expect(actor.testUserPermission).toHaveBeenCalledWith(player, 'OWNER')
    expect(actor.items.has(item.id)).toBe(false)
    expect(actor.effects.has(marker.id)).toBe(false)
    expect(
        actor.deleteEmbeddedDocuments.mock.calls.filter(([type]) => type === 'Item'),
    ).toHaveLength(1)
})

it('rejects an unauthorised remote request without deleting the summon', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    CONFIG.queries = {}
    registerSummonedItemEnding()
    global.fromUuid = jest.fn(async () => actor)
    actor.testUserPermission.mockReturnValue(false)
    await expect(
        CONFIG.queries['Ilaris.endSummonedItem'](
            {
                actorUuid: actor.uuid,
                effectId: marker.id,
                applicationId: marker.flags.ilaris.applicationId,
            },
            { user: { id: 'intruder' } },
        ),
    ).rejects.toThrow('Besitzberechtigung')
    expect(actor.items.has(item.id)).toBe(true)
    expect(actor.effects.has(marker.id)).toBe(true)
})

it('returns a remote mismatch error to the player and keeps the synthetic actor documents', async () => {
    const { actor, add } = fixture()
    const { item, marker } = add('first')
    actor.uuid = 'Scene.test.Token.test.Actor.synthetic'
    item.flags.ilaris.applicationId = 'different'
    registerSummonedItemEnding()
    const gm = { id: 'gm', active: true }
    const player = { id: 'player', active: true }
    global.fromUuid = jest.fn(async (uuid) => (uuid === actor.uuid ? actor : null))
    game.users = { activeGM: gm }
    gm.query = jest.fn(async (name, request) => {
        game.user = gm
        return CONFIG.queries[name](request, { user: player })
    })
    game.user = player
    await IlarisActorSheet.onItemDelete.call({ actor }, null, {
        dataset: { itemid: marker.id, itemclass: 'effect' },
    })
    expect(gm.query).toHaveBeenCalledWith(
        'Ilaris.endSummonedItem',
        expect.objectContaining({ actorUuid: actor.uuid }),
    )
    expect(ui.notifications.error).toHaveBeenCalledWith(expect.stringContaining('stimmt nicht'))
    expect(actor.items.has(item.id)).toBe(true)
    expect(actor.effects.has(marker.id)).toBe(true)
})
