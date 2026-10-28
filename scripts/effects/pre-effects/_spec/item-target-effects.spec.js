import {
    getEligibleItemOptions,
    createItemTargetEffects,
    getItemEffectApplications,
    materializeItemChanges,
    prepareItemTargetEffects,
    releaseItemEffect,
} from '../item-target-effects.js'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

function readCompendiumItem(pack, filename) {
    return JSON.parse(
        readFileSync(join(process.cwd(), 'comp_packs', pack, '_source', filename), 'utf8'),
    )
}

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
    if (change.type === 'add') item.system[field] += Number(change.value)
    else if (change.type === 'multiply') item.system[field] *= Number(change.value)
    else if (change.type === 'override')
        item.system[field] =
            typeof item.system[field] === 'number' ? Number(change.value) : change.value
}

const source = { id: 'caster', uuid: 'Actor.caster' }
const spell = { uuid: 'Item.spell', name: 'Prüfzauber' }

beforeEach(() => {
    game.settings.get = jest.fn(() => 'ilaris')
    globalThis.CONST = { ACTIVE_EFFECT_CHANGE_TYPES: { add: 20, multiply: 10, override: 50 } }
})

describe('Item-target Pre-Effects', () => {
    it('applies Waffenweihe only to the selected owned weapon as geweiht damage', async () => {
        const liturgy = readCompendiumItem(
            'liturgien-und-mirakel',
            'Waffenweihe_cwneDxOPjSQh5Ul1.json',
        )
        const weapon = makeItem('nahkampfwaffe', {
            gewicht: 2,
            schadenstyp: 'PROFAN',
        })
        const otherWeapon = makeItem('nahkampfwaffe', {
            gewicht: 2,
            schadenstyp: 'PROFAN',
        })
        otherWeapon.id = 'other-weapon'
        const actor = {
            id: 'target',
            uuid: 'Actor.target',
            items: new Map([
                [weapon.id, weapon],
                [otherWeapon.id, otherWeapon],
            ]),
        }
        const profile = liturgy.system.preEffects[0].itemTarget
        await createItemTargetEffects({
            targetActor: actor,
            caster: source,
            spellItem: liturgy,
            itemTarget: { ...profile, selectedItemId: weapon.id },
            applicationId: 'waffenweihe-cast',
        })

        expect(weapon.effects).toHaveLength(1)
        expect(weapon.effects[0].transfer).toBe(false)
        expect(otherWeapon.effects).toHaveLength(0)
        weapon.resetPrepared()
        prepareItemTargetEffects(weapon)
        expect(weapon.system.schadenstyp).toBe('GEWEIHT')
        expect(otherWeapon.system.schadenstyp).toBe('PROFAN')
        expect(liturgy.system.text).toMatch(/Automatisierung:.*fremden Waffe/)
    })

    it('materializes v14 change types and accepts text only with an override', () => {
        const sword = makeItem('nahkampfwaffe', {
            gewicht: 2,
            haerte: 3,
            schadenstyp: 'PROFAN',
            schadenBonus: 0,
        })
        expect(
            materializeItemChanges(sword, {
                changes: [
                    { key: 'system.schadenBonus', type: 'add', value: 2 },
                    { key: 'system.schadenstyp', type: 'override', value: 'MAGISCH' },
                ],
            }),
        ).toEqual([
            { key: 'system.schadenBonus', type: 'add', value: '2', priority: null },
            { key: 'system.schadenstyp', type: 'override', value: 'MAGISCH', priority: null },
        ])
        expect(() =>
            materializeItemChanges(sword, {
                changes: [{ key: 'system.schadenstyp', type: 'add', value: 'MAGISCH' }],
            }),
        ).toThrow(/Text-Override/)
    })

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
        expect(item.effects[0].changes).toEqual([
            { key: 'system.schadenstyp', type: 'override', value: 'MAGISCH', priority: null },
        ])
        expect(item.effects[0].changes[0]).not.toHaveProperty('mode')
    })

    it('explains both Bannschwert changes on the enchanted weapon', async () => {
        const spellSource = readCompendiumItem(
            'zauberspruche-und-rituale',
            'Bannschwert_YjKGD5RL5gfkTgy5.json',
        )
        const sword = makeItem('nahkampfwaffe', { gewicht: 2, schadenstyp: 'PROFAN' })
        const actor = { id: 'target', uuid: 'Actor.target', items: new Map([[sword.id, sword]]) }
        await createItemTargetEffects({
            targetActor: actor,
            caster: source,
            spellItem: { ...spell, name: spellSource.name },
            itemTarget: {
                ...spellSource.system.preEffects[0].itemTarget,
                selectedItemId: sword.id,
            },
            applicationId: 'cast-bannschwert',
        })
        expect(getItemEffectApplications(sword)[0].tooltip).toContain('Schadenstyp Magisch')
        expect(getItemEffectApplications(sword)[0].tooltip).toContain(
            'AT +2 gegen beschworene Wesen',
        )
    })

    it('applies positive and negative ADD, MULTIPLY, and OVERRIDE from source-backed preparation', async () => {
        const armor = makeItem()
        armor.effects = [
            {
                flags: { ilaris: { itemEffectKind: 'item' } },
                disabled: false,
                transfer: false,
                changes: [{ key: 'system.rs', type: 'add', value: '2' }],
                constructor: { applyChange },
            },
            {
                flags: { ilaris: { itemEffectKind: 'item' } },
                disabled: false,
                transfer: false,
                changes: [{ key: 'system.rs', type: 'add', value: '-1' }],
                constructor: { applyChange },
            },
            {
                flags: { ilaris: { itemEffectKind: 'item' } },
                disabled: false,
                transfer: false,
                changes: [{ key: 'system.haerte', type: 'multiply', value: '2' }],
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
                changes: [{ key: 'system.rs', type: 'add', value: '-1' }],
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
                changes: [{ key: 'system.rs', type: 'override', value: '7' }],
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
            effect({ key: 'system.rs', type: 'override', value: '4', priority: 50 }),
            effect({ key: 'system.rs', type: 'add', value: '2', priority: 60 }),
        ]
        armor.resetPrepared()
        prepareItemTargetEffects(armor)
        expect(armor.system.rs).toBe(6)
        armor.effects = [effect({ key: 'system.missing', type: 'add', value: '1' })]
        armor.resetPrepared()
        expect(() => prepareItemTargetEffects(armor)).toThrow(/Nicht unterstützter Item-Effektpfad/)
        armor.effects = [effect({ key: 'system.rs', type: 'add', value: '2W6' })]
        expect(() => prepareItemTargetEffects(armor)).toThrow(/numerischen Wert/)
    })

    it('uses v14 type priorities when unset and never reads the deprecated numeric mode', () => {
        const armor = makeItem()
        const change = (type, value) => ({
            key: 'system.rs',
            type,
            value,
            get mode() {
                throw new Error('numeric ActiveEffect mode was read')
            },
        })
        const effect = (entry) => ({
            flags: { ilaris: { itemEffectKind: 'item' } },
            transfer: false,
            changes: [entry],
            constructor: { applyChange },
        })
        armor.effects = [effect(change('override', '4')), effect(change('add', '2'))]
        prepareItemTargetEffects(armor)
        expect(armor.system.rs).toBe(4)

        const sword = makeItem('nahkampfwaffe', { schadenstyp: 'PROFAN', gewicht: 2 })
        sword.effects = [
            {
                flags: { ilaris: { itemEffectKind: 'item' } },
                transfer: false,
                changes: [
                    {
                        key: 'system.schadenstyp',
                        type: 'override',
                        value: 'MAGISCH',
                        get mode() {
                            throw new Error('numeric ActiveEffect mode was read')
                        },
                    },
                ],
                constructor: { applyChange },
            },
        ]
        prepareItemTargetEffects(sword)
        expect(sword.system.schadenstyp).toBe('MAGISCH')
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
