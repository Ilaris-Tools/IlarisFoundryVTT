import { loadConfiguredManoevers, uniqueManoevers } from '../manoever-packs.js'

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
