import { loadConfiguredManoevers, manoeverPackIdsFor, replaceByOwn } from '../manoever-packs.js'
import { BASE_RULES_KEY } from '../../../importer/sephrasto-web/manifest.js'

const manoever = (name, pack) => ({ name, type: 'manoever', pack })

describe('replaceByOwn', () => {
    it('puts the manoeuvre of the own rule set in the place of the same-named one', () => {
        const result = replaceByOwn(
            [
                manoever('Sturmangriff', 'Ilaris.manover'),
                manoever('Finte', 'Ilaris.manover'),
                manoever('Sturmangriff', 'world.hand'),
            ],
            [
                manoever('Sturmangriff', 'world.haus-manoever'),
                manoever('Rammen', 'world.haus-manoever'),
            ],
        )

        expect(result.map((item) => [item.name, item.pack])).toEqual([
            ['Sturmangriff', 'world.haus-manoever'],
            ['Finte', 'Ilaris.manover'],
            ['Rammen', 'world.haus-manoever'],
        ])
    })

    it('keeps both entries of a manoeuvre that exists for attack and defence', () => {
        // "Entwaffnen" has the probe "AT -4 oder VT -4": one entry per group.
        const entry = (pack, gruppe) => ({ ...manoever('Entwaffnen', pack), system: { gruppe } })
        const result = replaceByOwn(
            [
                entry('Ilaris.manover', 0),
                manoever('Finte', 'Ilaris.manover'),
                entry('Ilaris.manover', 13),
            ],
            [entry('world.haus-manoever', 0), entry('world.haus-manoever', 13)],
        )

        expect(result.map((item) => [item.name, item.pack, item.system?.gruppe])).toEqual([
            ['Entwaffnen', 'world.haus-manoever', 0],
            ['Entwaffnen', 'world.haus-manoever', 13],
            ['Finte', 'Ilaris.manover', undefined],
        ])
    })

    it('leaves the list as it is without manoeuvres of an own rule set', () => {
        // Two compendiums a game master configured by hand both stay listed,
        // as they were before house rules could be synchronised.
        const shared = [manoever('Finte', 'Ilaris.manover'), manoever('Finte', 'world.hand')]

        expect(replaceByOwn(shared, [])).toEqual(shared)
    })

    it('replaces only manoeuvres', () => {
        const shared = [{ name: 'Gleich', type: 'vorteil', pack: 'a' }]
        const own = [{ name: 'Gleich', type: 'vorteil', pack: 'b' }]

        expect(replaceByOwn(shared, own)).toEqual([...shared, ...own])
    })
})

describe('loadConfiguredManoevers', () => {
    afterEach(() => {
        delete global.game
    })

    it('reads the configured packs in order and skips one that is gone', async () => {
        const packs = {
            'Ilaris.manover': [manoever('Finte', 'Ilaris.manover')],
            'world.hand': [manoever('Finte', 'world.hand')],
        }
        const settings = { manoeverPacks: '["Ilaris.manover","world.weg","world.hand"]' }
        global.game = {
            settings: { get: jest.fn((scope, name) => settings[name]) },
            packs: {
                get: (id) => (packs[id] ? { getDocuments: async () => packs[id] } : undefined),
            },
        }

        const result = await loadConfiguredManoevers()

        expect(result).toEqual([
            manoever('Finte', 'Ilaris.manover'),
            manoever('Finte', 'world.hand'),
        ])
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
        expect(manoeverPackIdsFor(actor, CONFIGURED, REGISTRY)).toEqual({
            shared: ['Ilaris.manover', 'world.hand'],
            own: ['world.eins-manoever'],
        })
    })

    it('does not depend on where the settings list the own rule set', () => {
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: 'ref-eins', version: 2 } })
        // The settings dialog saves the lists in Foundry's pack order: world packs first.
        const rewritten = ['world.eins-manoever', 'world.zwei-manoever', 'Ilaris.manover']

        expect(manoeverPackIdsFor(actor, rewritten, REGISTRY)).toEqual({
            shared: ['Ilaris.manover'],
            own: ['world.eins-manoever'],
        })
    })

    it('gives a character on the base rules no house-rule manoeuvres of a rule set', () => {
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: null, version: null } })

        expect(manoeverPackIdsFor(actor, CONFIGURED, REGISTRY)).toEqual({
            shared: ['Ilaris.manover', 'world.hand'],
            own: [],
        })
    })

    it('keeps base rules that an earlier version imported as compendiums for a base-rule character', () => {
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: null, version: null } })
        const registry = { ...REGISTRY, [BASE_RULES_KEY]: { packIds: { manoever: 'world.hand' } } }

        expect(manoeverPackIdsFor(actor, CONFIGURED, registry)).toEqual({
            shared: ['Ilaris.manover'],
            own: ['world.hand'],
        })
        expect(
            manoeverPackIdsFor(
                held({ quelle: 'gruppe', regelwerk: { ref: 'ref-eins' } }),
                CONFIGURED,
                registry,
            ),
        ).toEqual({ shared: ['Ilaris.manover'], own: ['world.eins-manoever'] })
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
    ])('gives no house-rule manoeuvres of a rule set to %s', (label, actor) => {
        expect(manoeverPackIdsFor(actor, CONFIGURED, REGISTRY)).toEqual({
            shared: ['Ilaris.manover', 'world.hand'],
            own: [],
        })
    })

    it('reads the registry by own keys and survives a broken one', () => {
        const actor = held({ quelle: 'gruppe', regelwerk: { ref: 'ref-eins' } })

        const all = { shared: CONFIGURED, own: [] }

        expect(manoeverPackIdsFor(actor, CONFIGURED, null)).toEqual(all)
        expect(manoeverPackIdsFor(actor, CONFIGURED, { 'ref-zwei': null })).toEqual(all)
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
        // An actor outside every group, and a list asked for without an actor.
        expect(await loadConfiguredManoevers({ type: 'held', flags: {} })).toEqual([
            manoever('Hammerschlag', 'Ilaris.manover'),
        ])
        expect(await loadConfiguredManoevers({ type: 'kreatur', flags: {} })).toEqual([
            manoever('Hammerschlag', 'Ilaris.manover'),
        ])
        expect(await loadConfiguredManoevers()).toEqual([
            manoever('Hammerschlag', 'Ilaris.manover'),
        ])
    })
})
