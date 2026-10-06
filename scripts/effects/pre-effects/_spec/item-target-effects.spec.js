import {
    getEligibleItemOptions,
    createItemTargetEffects,
    prepareItemTargetEffects,
    releaseItemEffect,
} from '../item-target-effects.js'

function makeItem(type = 'ruestung', system = { rs: 1, haerte: 3, gewicht: 4 }) {
    const source = structuredClone(system)
    const item = {
        id: 'owned-item',
        name: 'Kettenhemd',
        type,
        system: structuredClone(source),
        effects: [],
        toObject: () => ({ system: structuredClone(source) }),
        createEmbeddedDocuments: jest.fn(async (_type, data) => {
            data.forEach((entry, index) => {
                item.effects.push({
                    ...entry,
                    id: `effect-${item.effects.length + index}`,
                    parent: item,
                    constructor: { applyChange: applyChange },
                })
            })
            return item.effects
        }),
        deleteEmbeddedDocuments: jest.fn(async (_type, ids) => {
            item.effects = item.effects.filter((effect) => !ids.includes(effect.id))
        }),
        resetPrepared: () => {
            item.system = structuredClone(source)
        },
    }
    return item
}

function applyChange(item, change) {
    const field = change.key.split('.').at(-1)
    if (change.mode === 2) item.system[field] += Number(change.value)
    else if (change.mode === 1) item.system[field] *= Number(change.value)
    else if (change.mode === 5)
        item.system[field] =
            typeof item.system[field] === 'number' ? Number(change.value) : change.value
}

const source = { id: 'caster', uuid: 'Actor.caster' }
const spell = { uuid: 'Item.spell', name: 'Prüfzauber' }

beforeEach(() => {
    game.settings.get = jest.fn(() => 'ilaris')
})

describe('Item-target Pre-Effects', () => {
    it('sorts eligible owned Items and rejects foreign, wrong type, and overweight selections', async () => {
        const armor = makeItem()
        const heavy = makeItem()
        heavy.id = 'heavy'
        heavy.system.gewicht = 17
        const sword = makeItem('nahkampfwaffe', { gewicht: 3, haerte: 2, schadenBonus: 0 })
        sword.id = 'sword'
        sword.name = 'Axt'
        const actor = {
            items: new Map([
                [armor.id, armor],
                [heavy.id, heavy],
                [sword.id, sword],
            ]),
        }
        const profile = { enabled: true, types: ['ruestung', 'nahkampfwaffe'], maxWeight: 16 }
        expect(getEligibleItemOptions(actor, profile).map((item) => item.id)).toEqual([
            'sword',
            'owned-item',
        ])
        await expect(
            createItemTargetEffects({
                targetActor: actor,
                caster: source,
                spellItem: spell,
                itemTarget: { ...profile, selectedItemId: 'foreign' },
            }),
        ).rejects.toThrow(/eigenen Gegenstand/)
        await expect(
            createItemTargetEffects({
                targetActor: actor,
                caster: source,
                spellItem: spell,
                itemTarget: { ...profile, selectedItemId: 'heavy' },
            }),
        ).rejects.toThrow(/16/)
        expect(armor.createEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it('creates separate item-only and transferred effects with one application provenance', async () => {
        const item = makeItem('nahkampfwaffe', {
            gewicht: 2,
            haerte: 3,
            schadenstyp: 'PROFAN',
            schadenBonus: 0,
        })
        const actor = { id: 'target', uuid: 'Actor.target', items: new Map([[item.id, item]]) }
        await createItemTargetEffects({
            targetActor: actor,
            caster: source,
            spellItem: spell,
            itemTarget: {
                enabled: true,
                types: ['nahkampfwaffe'],
                selectedItemId: item.id,
                changes: [{ key: 'system.schadenstyp', type: 'override', value: 'MAGISCH' }],
                ilarisModifiers: [
                    {
                        target: 'probe',
                        phase: 'roll',
                        value: '2',
                        selector: { situation: 'banishmentAgainstSummoned' },
                    },
                ],
            },
            applicationId: 'cast-1',
        })
        expect(item.effects).toHaveLength(2)
        expect(item.effects.map((effect) => effect.transfer)).toEqual([false, true])
        expect(item.effects[0].flags.ilaris).toMatchObject({
            applicationId: 'cast-1',
            spellUuid: spell.uuid,
            targetItemId: item.id,
        })
        expect(item.effects[1].system.ilarisModifiers[0].selector).toMatchObject({
            itemId: item.id,
            situation: 'banishmentAgainstSummoned',
        })
        expect(item.effects[1].changes).toEqual([])
    })

    it('applies positive and negative ADD, MULTIPLY, and OVERRIDE from source-backed preparation', async () => {
        const armor = makeItem()
        armor.effects = [
            {
                flags: { ilaris: { itemEffectKind: 'item' } },
                disabled: false,
                transfer: false,
                changes: [{ key: 'system.rs', mode: 2, value: '2' }],
                constructor: { applyChange },
            },
            {
                flags: { ilaris: { itemEffectKind: 'item' } },
                disabled: false,
                transfer: false,
                changes: [{ key: 'system.rs', mode: 2, value: '-1' }],
                constructor: { applyChange },
            },
            {
                flags: { ilaris: { itemEffectKind: 'item' } },
                disabled: false,
                transfer: false,
                changes: [{ key: 'system.haerte', mode: 1, value: '2' }],
                constructor: { applyChange },
            },
        ]
        armor.resetPrepared()
        prepareItemTargetEffects(armor)
        expect(armor.system).toMatchObject({ rs: 2, haerte: 6 })
        expect(armor.toObject().system).toMatchObject({ rs: 1, haerte: 3 })
        armor.resetPrepared()
        prepareItemTargetEffects(armor)
        expect(armor.system).toMatchObject({ rs: 2, haerte: 6 })
        armor.effects = [
            {
                flags: { ilaris: { itemEffectKind: 'item' } },
                disabled: false,
                transfer: false,
                changes: [{ key: 'system.rs', mode: 2, value: '-1' }],
                constructor: { applyChange },
            },
        ]
        armor.resetPrepared()
        prepareItemTargetEffects(armor)
        expect(armor.system.rs).toBe(0)
        expect(armor.toObject().system.rs).toBe(1)
        armor.effects = [
            {
                flags: { ilaris: { itemEffectKind: 'item' } },
                disabled: false,
                transfer: false,
                changes: [{ key: 'system.rs', mode: 5, value: '7' }],
                constructor: { applyChange },
            },
        ]
        armor.resetPrepared()
        prepareItemTargetEffects(armor)
        expect(armor.system.rs).toBe(7)
        armor.effects = []
        armor.resetPrepared()
        prepareItemTargetEffects(armor)
        expect(armor.system.rs).toBe(1)
    })

    it('releases only the selected application including its linked transfer effect', async () => {
        const item = makeItem()
        item.effects = [
            { id: 'a', flags: { ilaris: { applicationId: 'one', itemEffectKind: 'item' } } },
            { id: 'b', flags: { ilaris: { applicationId: 'one', itemEffectKind: 'transfer' } } },
            { id: 'c', flags: { ilaris: { applicationId: 'two', itemEffectKind: 'item' } } },
        ]
        expect(await releaseItemEffect(item, 'one')).toBe(true)
        expect(item.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['a', 'b'])
        expect(item.effects.map((effect) => effect.id)).toEqual(['c'])
    })

    it('orders Item changes by native priority and rejects invalid paths or operands', async () => {
        const armor = makeItem()
        const effect = (change) => ({
            flags: { ilaris: { itemEffectKind: 'item' } },
            transfer: false,
            changes: [change],
            constructor: { applyChange },
        })
        armor.effects = [
            effect({ key: 'system.rs', mode: 5, value: '4', priority: 50 }),
            effect({ key: 'system.rs', mode: 2, value: '2', priority: 20 }),
        ]
        armor.resetPrepared()
        prepareItemTargetEffects(armor)
        expect(armor.system.rs).toBe(4)
        armor.effects = [effect({ key: 'system.missing', mode: 2, value: '1' })]
        armor.resetPrepared()
        expect(() => prepareItemTargetEffects(armor)).toThrow(/Nicht unterstützter Item-Effektpfad/)
        armor.effects = [effect({ key: 'system.rs', mode: 2, value: '2W6' })]
        expect(() => prepareItemTargetEffects(armor)).toThrow(/numerischen Wert/)
    })

    it('replaces an earlier application only on the same Item in Foundry stacking mode', async () => {
        game.settings.get = jest.fn(() => 'foundry')
        const item = makeItem()
        item.effects = [
            {
                id: 'previous',
                flags: {
                    ilaris: {
                        spellUuid: spell.uuid,
                        itemEffectKind: 'item',
                        applicationId: 'previous',
                    },
                },
            },
            {
                id: 'other-spell',
                flags: {
                    ilaris: {
                        spellUuid: 'Item.other',
                        itemEffectKind: 'item',
                        applicationId: 'other',
                    },
                },
            },
        ]
        const actor = { items: new Map([[item.id, item]]) }
        await createItemTargetEffects({
            targetActor: actor,
            caster: source,
            spellItem: spell,
            itemTarget: {
                enabled: true,
                types: ['ruestung'],
                selectedItemId: item.id,
                changes: [{ key: 'system.rs', type: 'add', value: '1' }],
            },
            applicationId: 'new',
        })
        expect(item.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['previous'])
        expect(item.effects.some((effect) => effect.id === 'other-spell')).toBe(true)
    })
})
