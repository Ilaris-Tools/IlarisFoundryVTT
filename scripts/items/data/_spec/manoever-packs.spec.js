import { loadConfiguredManoevers, manoeverPackIdsFor, uniqueManoevers } from '../manoever-packs.js'
import { BASE_RULES_KEY } from '../../../importer/sephrasto-web/manifest.js'

const manoever = (name, pack) => ({ name, type: 'manoever', pack })

describe('uniqueManoevers', () => {
    it('keeps one entry per name, from the pack configured last', () => {
        const result = uniqueManoevers([
            manoever('Sturmangriff', 'Ilaris.manover'),
            manoever('Finte', 'Ilaris.manover'),
            manoever('Sturmangriff', 'world.haus-manoever'),
            manoever('Rammen', 'world.haus-manoever'),
        ])

        expect(result.map((item) => [item.name, item.pack])).toEqual([
            ['Sturmangriff', 'world.haus-manoever'],
            ['Finte', 'Ilaris.manover'],
            ['Rammen', 'world.haus-manoever'],
        ])
    })

    it('leaves items of other types alone', () => {
        const items = [
            { name: 'Gleich', type: 'vorteil' },
            { name: 'Gleich', type: 'vorteil' },
        ]

        expect(uniqueManoevers(items)).toHaveLength(2)
    })
})

describe('loadConfiguredManoevers', () => {
    afterEach(() => {
        delete global.game
    })

    it('reads the configured packs in order and skips one that is gone', async () => {
        const packs = {
            'Ilaris.manover': [manoever('Finte', 'Ilaris.manover')],
            'world.haus-manoever': [manoever('Finte', 'world.haus-manoever')],
        }
        global.game = {
            settings: {
                get: jest.fn(() => '["Ilaris.manover","world.weg","world.haus-manoever"]'),
            },
            packs: {
                get: (id) => (packs[id] ? { getDocuments: async () => packs[id] } : undefined),
            },
        }

        const result = await loadConfiguredManoevers()

        expect(result).toEqual([manoever('Finte', 'world.haus-manoever')])
    })
})

describe('manoeverPackIdsFor', () => {
    const CONFIGURED = [
        'Ilaris.manover',
        'world.eins-manoever',
        'world.zwei-manoever',
        'world.hand',
    ]
    const REGISTRY = {
        'ref-eins': {
            packIds: { manoever: 'world.eins-manoever', vorteile: 'world.eins-vorteile' },
        },
        'ref-zwei': { packIds: { manoever: 'world.zwei-manoever' } },
    }
    const held = (sephrasto) => ({ type: 'held', flags: { ilaris: { sephrasto } } })

    it('leaves the packs of other house-rule sets out for a character of one rule set', () => {
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: 'ref-eins', version: 2 } })

        // 'world.hand' belongs to no synchronised rule set: it applies to everyone.
        expect(manoeverPackIdsFor(actor, CONFIGURED, REGISTRY)).toEqual([
            'Ilaris.manover',
            'world.eins-manoever',
            'world.hand',
        ])
    })

    it('gives a character on the base rules no house-rule manoeuvres of a rule set', () => {
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: null, version: null } })

        expect(manoeverPackIdsFor(actor, CONFIGURED, REGISTRY)).toEqual([
            'Ilaris.manover',
            'world.hand',
        ])
    })

    it('keeps base rules that an earlier version imported as compendiums for a base-rule character', () => {
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: null, version: null } })
        const registry = { ...REGISTRY, [BASE_RULES_KEY]: { packIds: { manoever: 'world.hand' } } }

        expect(manoeverPackIdsFor(actor, CONFIGURED, registry)).toEqual([
            'Ilaris.manover',
            'world.hand',
        ])
        expect(
            manoeverPackIdsFor(
                held({ quelle: 'gruppe', regelwerk: { ref: 'ref-eins' } }),
                CONFIGURED,
                registry,
            ),
        ).toEqual(['Ilaris.manover', 'world.eins-manoever'])
    })

    it.each([
        ['an actor that is not linked', { type: 'held', flags: {} }],
        ['a character with an individual link', held({ quelle: 'selbst', xmlUrl: 'x' })],
        [
            'a creature, whose file names no rule set',
            {
                type: 'kreatur',
                flags: {
                    ilaris: {
                        sephrasto: {
                            quelle: 'gruppe',
                            // As the group import records it for a creature.
                            regelwerk: { ref: null, version: null },
                        },
                    },
                },
            },
        ],
        ['no actor at all', null],
    ])('keeps every configured pack for %s', (label, actor) => {
        expect(manoeverPackIdsFor(actor, CONFIGURED, REGISTRY)).toEqual(CONFIGURED)
    })

    it('reads the registry by own keys and survives a broken one', () => {
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: 'ref-eins' } })

        expect(manoeverPackIdsFor(actor, CONFIGURED, null)).toEqual(CONFIGURED)
        expect(manoeverPackIdsFor(actor, CONFIGURED, { 'ref-zwei': null })).toEqual(CONFIGURED)
    })
})

describe('loadConfiguredManoevers for an actor', () => {
    afterEach(() => {
        delete global.game
    })

    it('lists the manoeuvre of the own rule set, not that of another rule set', async () => {
        const packs = {
            'Ilaris.manover': [manoever('Hammerschlag', 'Ilaris.manover')],
            'world.eins-manoever': [manoever('Hammerschlag', 'world.eins-manoever')],
            'world.zwei-manoever': [manoever('Hammerschlag', 'world.zwei-manoever')],
        }
        const settings = {
            manoeverPacks: '["Ilaris.manover","world.eins-manoever","world.zwei-manoever"]',
            sephrastoRegelwerke: {
                'ref-eins': { packIds: { manoever: 'world.eins-manoever' } },
                'ref-zwei': { packIds: { manoever: 'world.zwei-manoever' } },
            },
        }
        global.game = {
            settings: { get: jest.fn((scope, name) => settings[name]) },
            packs: {
                get: (id) => (packs[id] ? { getDocuments: async () => packs[id] } : undefined),
            },
        }
        const actorOf = (ref) => ({
            type: 'held',
            flags: { ilaris: { sephrasto: { quelle: 'gruppe', regelwerk: { ref } } } },
        })

        expect(await loadConfiguredManoevers(actorOf('ref-eins'))).toEqual([
            manoever('Hammerschlag', 'world.eins-manoever'),
        ])
        expect(await loadConfiguredManoevers(actorOf('ref-zwei'))).toEqual([
            manoever('Hammerschlag', 'world.zwei-manoever'),
        ])
        expect(await loadConfiguredManoevers(actorOf(null))).toEqual([
            manoever('Hammerschlag', 'Ilaris.manover'),
        ])
    })
})
