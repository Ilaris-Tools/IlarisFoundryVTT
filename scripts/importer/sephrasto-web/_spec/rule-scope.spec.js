import { packOwners, ruleSetKeyOf, scopePackIds, scopePackIdsFor } from '../rule-scope.js'
import { BASE_RULES_KEY } from '../manifest.js'

const REGISTRY = {
    'ref-eins': { packIds: { manoever: 'world.eins-manoever', vorteile: 'world.eins-vorteile' } },
    'ref-zwei': { packIds: { manoever: 'world.zwei-manoever' } },
}
const held = (sephrasto) => ({ type: 'held', flags: { ilaris: { sephrasto } } })

describe('ruleSetKeyOf', () => {
    it('is the house-rule set of a character of a group import', () => {
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: 'ref-eins', version: 3 } })

        expect(ruleSetKeyOf(actor)).toBe('ref-eins')
    })

    it.each([
        [
            'a group character on the base rules',
            held({ quelle: 'gruppe', regelwerk: { ref: null } }),
        ],
        [
            'a group character adopted without its values',
            held({ quelle: 'gruppe', regelwerk: null }),
        ],
        ['a character with an individual link', held({ quelle: 'selbst', xmlUrl: 'x' })],
        ['an actor that is not linked', { type: 'held', flags: {} }],
        [
            'a creature of a group import',
            {
                type: 'kreatur',
                flags: {
                    ilaris: { sephrasto: { quelle: 'gruppe', regelwerk: { ref: 'ref-eins' } } },
                },
            },
        ],
        ['no actor', null],
    ])('is the base rules for %s', (label, actor) => {
        expect(ruleSetKeyOf(actor)).toBe(BASE_RULES_KEY)
    })
})

describe('scopePackIds', () => {
    const CONFIGURED = [
        'world.zwei-manoever',
        'Ilaris.manover',
        'world.hand',
        'world.eins-manoever',
    ]

    it('splits the packs by owner whatever their position in the list', () => {
        expect(scopePackIds(CONFIGURED, REGISTRY, 'ref-eins')).toEqual({
            shared: ['Ilaris.manover', 'world.hand'],
            own: ['world.eins-manoever'],
            foreign: ['world.zwei-manoever'],
        })
    })

    it('counts every house-rule pack as foreign for the base rules', () => {
        expect(scopePackIds(CONFIGURED, REGISTRY)).toEqual({
            shared: ['Ilaris.manover', 'world.hand'],
            own: [],
            foreign: ['world.zwei-manoever', 'world.eins-manoever'],
        })
    })

    it('survives a missing or broken registry', () => {
        const all = { shared: CONFIGURED, own: [], foreign: [] }

        expect(scopePackIds(CONFIGURED, null, 'ref-eins')).toEqual(all)
        expect(scopePackIds(CONFIGURED, { 'ref-eins': null, x: { packIds: 'kaputt' } })).toEqual(
            all,
        )
        expect(scopePackIds(null, REGISTRY)).toEqual({ shared: [], own: [], foreign: [] })
    })

    it('names the first rule set for a pack id two entries claim', () => {
        const owners = packOwners({
            a: { packIds: { m: 'world.x' } },
            b: { packIds: { m: 'world.x' } },
        })

        expect(owners.get('world.x')).toBe('a')
    })
})

describe('scopePackIdsFor', () => {
    afterEach(() => {
        delete global.game
    })

    it('reads the registry of the world', () => {
        global.game = { settings: { get: () => REGISTRY } }
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: 'ref-zwei' } })

        expect(scopePackIdsFor(['Ilaris.manover', 'world.zwei-manoever'], actor).own).toEqual([
            'world.zwei-manoever',
        ])
    })

    it('treats every pack as shared while the setting is not registered', () => {
        global.game = {
            settings: {
                get: () => {
                    throw new Error('not registered')
                },
            },
        }

        expect(scopePackIdsFor(['world.eins-manoever']).shared).toEqual(['world.eins-manoever'])
    })
})
