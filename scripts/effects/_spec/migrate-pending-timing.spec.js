import { inventoryPendingTiming, migratePendingTiming } from '../migrate-pending-timing.js'

function makeEffect(uuid, timing) {
    const source = { _id: uuid, name: 'Effect', system: { ilarisTiming: timing, other: 'keep' } }
    return {
        uuid,
        toObject: () => structuredClone(source),
        removeSchemaFields: () => {
            delete source.system.ilarisTiming._pendingExpiry
            delete source.system.ilarisTiming._pendingDurationChange
        },
        update: jest.fn(async (update) => {
            source.system.ilarisTiming = structuredClone(update['system.ilarisTiming'].value)
        }),
    }
}

describe('pending timing migration', () => {
    beforeEach(() => {
        global._replace = (value) => ({ value })
    })
    afterEach(() => {
        delete global._replace
    })

    test('uses the old-schema backup to replace only recorded timing objects under the new schema', async () => {
        const first = makeEffect('Actor.a.ActiveEffect.a', {
            remaining: 2,
            _pendingExpiry: false,
            _pendingDurationChange: true,
        })
        const second = makeEffect('Actor.a.Item.b.ActiveEffect.b', {
            remaining: 3,
            _pendingExpiry: false,
        })
        const clean = makeEffect('Item.c.ActiveEffect.c', { remaining: 1 })
        const effects = [first, second, clean]
        const backup = inventoryPendingTiming(effects)
        expect(backup).toHaveLength(2)
        effects.forEach((effect) => effect.removeSchemaFields())
        expect(await migratePendingTiming(effects, backup)).toBe(2)
        expect(first.update).toHaveBeenCalledWith(
            { 'system.ilarisTiming': { value: { remaining: 2 } } },
            { diff: false },
        )
        expect(first.toObject().system).toEqual({ ilarisTiming: { remaining: 2 }, other: 'keep' })
        expect(clean.update).not.toHaveBeenCalled()
    })

    test('rejects old schema before any write', async () => {
        const effect = makeEffect('Actor.a.ActiveEffect.a', { remaining: 2, _pendingExpiry: false })
        await expect(
            migratePendingTiming([effect], inventoryPendingTiming([effect])),
        ).rejects.toThrow('Old timing schema')
        expect(effect.update).not.toHaveBeenCalled()
    })

    test('preflights all backup targets and refuses every write when one has changed or is missing', async () => {
        const first = makeEffect('Actor.a.ActiveEffect.a', { remaining: 2, _pendingExpiry: false })
        const second = makeEffect('Actor.a.ActiveEffect.b', { remaining: 3, _pendingExpiry: false })
        const backup = inventoryPendingTiming([first, second])
        first.removeSchemaFields()
        second.removeSchemaFields()
        backup[1].source.system.ilarisTiming.remaining = 1
        await expect(migratePendingTiming([first, second], backup)).rejects.toThrow(
            'inventory changed',
        )
        await expect(migratePendingTiming([first], backup)).rejects.toThrow('inventory changed')
        expect(first.update).not.toHaveBeenCalled()
    })

    test('stops when an update changes unrelated data', async () => {
        const effect = makeEffect('Actor.a.ActiveEffect.a', { remaining: 2, _pendingExpiry: false })
        const backup = inventoryPendingTiming([effect])
        effect.removeSchemaFields()
        const read = effect.toObject
        const update = effect.update.getMockImplementation()
        let changed = false
        effect.toObject = () => {
            const source = read()
            if (changed) source.system.ilarisTiming.remaining = 99
            return source
        }
        effect.update.mockImplementation(async (data) => {
            await update(data)
            changed = true
        })
        await expect(migratePendingTiming([effect], backup)).rejects.toThrow('verification failed')
    })

    test('allows Foundry audit metadata to change during an update', async () => {
        const effect = makeEffect('Actor.a.ActiveEffect.a', { remaining: 2, _pendingExpiry: false })
        const read = effect.toObject
        let changed = false
        effect.toObject = () => ({
            ...read(),
            _stats: {
                modifiedTime: changed ? 2 : 1,
                lastModifiedBy: changed ? 'gm' : 'user',
                systemVersion: changed ? '14.1.0' : '14.0.0',
            },
        })
        const backup = inventoryPendingTiming([effect])
        effect.removeSchemaFields()
        const update = effect.update.getMockImplementation()
        effect.update.mockImplementation(async (data) => {
            await update(data)
            changed = true
        })
        await expect(migratePendingTiming([effect], backup)).resolves.toBe(1)
    })

    test('accepts a Foundry system version update between backup and migration', async () => {
        const effect = makeEffect('Item.a.ActiveEffect.a', { remaining: 2, _pendingExpiry: false })
        const read = effect.toObject
        let version = '14.0.0'
        effect.toObject = () => ({ ...read(), _stats: { systemVersion: version } })
        const backup = inventoryPendingTiming([effect])
        effect.removeSchemaFields()
        version = '14.1.0'
        await expect(migratePendingTiming([effect], backup)).resolves.toBe(1)
    })
})
