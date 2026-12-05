import { buildSupernaturalSyncUpdate, selectCompendiumSource } from '../supernatural-item-sync.js'

const source = {
    id: 'source',
    uuid: 'Compendium.Ilaris.zauber.Item.source',
    name: 'Adlerauge',
    type: 'zauber',
    system: {
        text: 'Regel und Automatisierung',
        fertigkeiten: 'Wahrnehmung',
        preEffects: [{ effect: 'skill', value: 4 }],
        zone: { radius: 4 },
        spellModifications: [{ id: 'a' }],
        spellModificationGroups: [{ id: 'b' }],
        magicResistance: { enabled: true },
        ballistic: { enabled: false },
        requiresConcentration: true,
        fertigkeit_ausgewaehlt: 'auto',
        pw: 0,
        gruppe: 0,
    },
}

describe('supernatural compendium synchronization', () => {
    beforeAll(() => {
        foundry.utils.equals = (left, right) => JSON.stringify(left) === JSON.stringify(right)
    })

    const actorItem = () => ({
        id: 'owned',
        name: source.name,
        type: source.type,
        system: {
            ...structuredClone(source.system),
            preEffects: [],
            zone: null,
            fertigkeit_ausgewaehlt: 'Sinnesschärfe',
            pw: 12,
            gruppe: 3,
        },
    })

    it('restores changed automation without writing actor-local fields', () => {
        const update = buildSupernaturalSyncUpdate(actorItem(), source)
        expect(update).toMatchObject({
            _id: 'owned',
            'system.preEffects': source.system.preEffects,
            'system.zone': source.system.zone,
        })
        expect(update).not.toHaveProperty('system.fertigkeit_ausgewaehlt')
        expect(update).not.toHaveProperty('system.pw')
        expect(update).not.toHaveProperty('system.gruppe')
    })

    it('compares nested values instead of object identity', () => {
        const actor = actorItem()
        actor.system = { ...structuredClone(source.system), pw: 12 }
        expect(buildSupernaturalSyncUpdate(actor, source)).toBeNull()
    })

    it('copies empty arrays and null zones from the source', () => {
        const actor = actorItem()
        const emptySource = structuredClone(source)
        emptySource.system.preEffects = []
        emptySource.system.zone = null
        actor.system.preEffects = [{ stale: true }]
        actor.system.zone = { radius: 9 }
        expect(buildSupernaturalSyncUpdate(actor, emptySource)).toMatchObject({
            'system.preEffects': [],
            'system.zone': null,
        })
    })

    it('uses provenance and rejects ambiguous name matches', () => {
        const actor = actorItem()
        const other = { ...source, uuid: 'Compendium.world.house.Item.other', id: 'other' }
        expect(selectCompendiumSource(actor, [source, other])).toBeNull()
        actor._stats = { compendiumSource: source.uuid }
        expect(selectCompendiumSource(actor, [other, source])).toBe(source)
        actor._stats.compendiumSource = 'Compendium.world.missing.Item.x'
        expect(selectCompendiumSource(actor, [source])).toBeNull()
    })
})
