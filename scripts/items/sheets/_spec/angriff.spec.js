jest.mock('../item.js', () => ({
    IlarisItemSheet: class MockIlarisItemSheet {
        static DEFAULT_OPTIONS = {}
        static PARTS = {}
    },
}))

jest.mock('../../data/manoever-packs.js', () => ({
    loadConfiguredManoevers: jest.fn(async () => []),
}))

const { AngriffSheet } = require('../angriff.js')
const { loadConfiguredManoevers } = require('../../data/manoever-packs.js')

describe('AngriffSheet', () => {
    beforeEach(() => loadConfiguredManoevers.mockClear())

    // The actor decides which house-rule packs are read (see manoever-packs.js).
    it('offers the manoeuvres of the actor that owns the attack', async () => {
        const sheet = new AngriffSheet()
        sheet.document = { actor: { id: 'actor-1', type: 'held' } }
        loadConfiguredManoevers.mockResolvedValueOnce([
            { id: 'm1', name: 'Finte', type: 'manoever', pack: 'world.eins-manoever' },
            { id: 'x1', name: 'Kein Manöver', type: 'talent', pack: 'world.eins-talente' },
        ])

        const maneuvers = await sheet._getAvailableManeuvers()

        expect(loadConfiguredManoevers).toHaveBeenCalledWith(sheet.document.actor)
        expect(maneuvers.map((entry) => entry.name)).toEqual(['Finte'])
    })

    it('reads every configured pack for an attack without an actor', async () => {
        const sheet = new AngriffSheet()
        sheet.document = { actor: null }

        await sheet._getAvailableManeuvers()

        expect(loadConfiguredManoevers).toHaveBeenCalledWith(null)
    })
})
