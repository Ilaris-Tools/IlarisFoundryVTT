// Which weapon property applies to whom once house rules of a group import
// from sephrasto.de are in the world.
const handlers = {}
global.Hooks = { on: jest.fn((name, handler) => (handlers[name] = handler)) }

const SYSTEM = 'Ilaris.waffeneigenschaften'
const HOUSE = 'world.krokodil-waffeneigenschaften'
const OTHER = 'world.seefahrt-waffeneigenschaften'

const eigenschaft = (name, pack, extra = {}) => ({
    name,
    type: 'waffeneigenschaft',
    pack,
    system: { kategorie: pack === SYSTEM ? 'wielding' : 'modifier', ...extra },
})
const held = (ref) => ({
    type: 'held',
    flags: { ilaris: { sephrasto: { quelle: 'gruppe', regelwerk: { ref, version: 1 } } } },
})
const OUTSIDE = { type: 'held', flags: {} }
const CREATURE = {
    type: 'kreatur',
    flags: { ilaris: { sephrasto: { quelle: 'gruppe', regelwerk: { ref: null } } } },
}

let contents
let settings
const pack = (id) => ({ metadata: { type: 'Item' }, getDocuments: async () => contents[id] })

global.game = {
    items: [],
    actors: [],
    packs: { get: (id) => (contents[id] ? pack(id) : undefined) },
    settings: { get: (scope, name) => settings[name] },
}

const {
    EigenschaftCache,
    preloadAllEigenschaften,
    resetGlobalCache,
} = require('../eigenschaft-cache.js')

describe('EigenschaftCache with house rules of a group import', () => {
    let cache

    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation()
        jest.spyOn(console, 'warn').mockImplementation()
        resetGlobalCache()
        game.items = []
        game.actors = []
        contents = {
            [SYSTEM]: [eigenschaft('Zweihändig', SYSTEM), eigenschaft('Kopflastig', SYSTEM)],
            [HOUSE]: [eigenschaft('Zweihändig', HOUSE), eigenschaft('Krokodilbiss', HOUSE)],
            [OTHER]: [eigenschaft('Zweihändig', OTHER)],
        }
        settings = {
            // The order the settings dialog saves: the world's packs first.
            waffeneigenschaftenPacks: JSON.stringify([HOUSE, OTHER, SYSTEM]),
            sephrastoRegelwerke: {
                'ref-krokodil': { packIds: { waffeneigenschaften: HOUSE } },
                'ref-seefahrt': { packIds: { waffeneigenschaften: OTHER } },
                'ref-ohne': { packIds: { vorteile: 'world.ohne-vorteile' } },
            },
        }
        cache = new EigenschaftCache()
    })

    afterEach(() => jest.restoreAllMocks())

    const packOf = async (name, actor) => {
        await cache.load([name], actor)
        return cache.get(name, actor)?.pack ?? null
    }

    it.each([
        ['an actor outside every group', OUTSIDE],
        ['a creature of the group', CREATURE],
        ['a group character on the base rules', held(null)],
        ['a character of a rule set without weapon properties', held('ref-ohne')],
        ['no actor', null],
    ])('gives %s the entry it had before the house rules', async (label, actor) => {
        expect(await packOf('Zweihändig', actor)).toBe(SYSTEM)
    })

    it('gives a character the entry of the house rules it was imported with', async () => {
        expect(await packOf('Zweihändig', held('ref-krokodil'))).toBe(HOUSE)
        expect(await packOf('Zweihändig', held('ref-seefahrt'))).toBe(OTHER)
        // What its house rules do not change comes from the base rules.
        expect(await packOf('Kopflastig', held('ref-krokodil'))).toBe(SYSTEM)
        expect(cache.isLoaded(['Kopflastig', 'Zweihändig'], held('ref-krokodil'))).toBe(true)
    })

    it('knows a name only house rules hold for every actor', async () => {
        expect(await packOf('Krokodilbiss', OUTSIDE)).toBe(HOUSE)
        expect(await packOf('Krokodilbiss', held('ref-seefahrt'))).toBe(HOUSE)
    })

    it('is not loaded for a character while only the base rules are cached', async () => {
        await cache.load(['Zweihändig'], OUTSIDE)

        expect(cache.isLoaded(['Zweihändig'], OUTSIDE)).toBe(true)
        expect(cache.isLoaded(['Zweihändig'], held('ref-krokodil'))).toBe(false)
    })

    it('leaves the house rules out once their compendium is no longer configured', async () => {
        settings.waffeneigenschaftenPacks = JSON.stringify([SYSTEM])

        expect(await packOf('Zweihändig', held('ref-krokodil'))).toBe(SYSTEM)
        expect(await packOf('Krokodilbiss', OUTSIDE)).toBeNull()
    })

    it('puts a world item before the house rules for everyone', async () => {
        game.items = [eigenschaft('Zweihändig', null)]

        expect(await packOf('Zweihändig', held('ref-krokodil'))).toBeNull()
        expect(cache.get('Zweihändig', held('ref-krokodil'))).toBe(game.items[0])
    })

    it('preloads the base rules, not the house rules that are configured first', async () => {
        await preloadAllEigenschaften()

        expect(cache.get('Zweihändig')?.pack).toBe(SYSTEM)
        expect(cache.get('Krokodilbiss')?.pack).toBe(HOUSE)
    })

    describe('when a group update writes a house-rule entry', () => {
        const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
        const actorWith = (name, base) => ({
            ...base,
            name,
            items: [{ type: 'nahkampfwaffe', system: { eigenschaften: [{ key: 'Zweihändig' }] } }],
            prepareData: jest.fn(),
        })

        it('keeps the entry of actors outside the rule set in the running session', async () => {
            const outside = actorWith('Außen', OUTSIDE)
            const member = actorWith('Mitglied', held('ref-krokodil'))
            game.actors = [outside, member]
            await cache.load(['Zweihändig'], outside)
            await cache.load(['Zweihändig'], member)
            const updated = eigenschaft('Zweihändig', HOUSE, { text: 'Version 2' })
            contents[HOUSE] = [updated]

            handlers.updateItem(updated, {}, {}, 'user')
            await flush()

            expect(cache.get('Zweihändig', outside).pack).toBe(SYSTEM)
            expect(cache.get('Zweihändig', member)).toBe(updated)
            expect(cache.isLoaded(['Zweihändig'], outside)).toBe(true)
            expect(member.prepareData).toHaveBeenCalled()
        })

        it('does the same for a new entry and when one is removed', async () => {
            const outside = actorWith('Außen', OUTSIDE)
            const member = actorWith('Mitglied', held('ref-seefahrt'))
            game.actors = [outside, member]
            await cache.load(['Zweihändig'], member)
            const created = eigenschaft('Zweihändig', HOUSE)

            handlers.createItem(created, {}, 'user')
            await flush()

            expect(cache.get('Zweihändig', outside).pack).toBe(SYSTEM)
            expect(cache.get('Zweihändig', member).pack).toBe(OTHER)

            contents[OTHER] = []
            handlers.deleteItem(eigenschaft('Zweihändig', OTHER), {}, 'user')
            await flush()

            expect(cache.get('Zweihändig', member).pack).toBe(SYSTEM)
        })

        it('ignores an entry of a compendium that is not configured', async () => {
            await cache.load(['Zweihändig'], OUTSIDE)
            contents['world.fremd'] = [eigenschaft('Zweihändig', 'world.fremd')]

            handlers.createItem(contents['world.fremd'][0], {}, 'user')
            await flush()

            expect(cache.get('Zweihändig', OUTSIDE).pack).toBe(SYSTEM)
        })

        it('still takes a changed world item at once', async () => {
            await cache.load(['Zweihändig'], held('ref-krokodil'))
            const worldItem = eigenschaft('Zweihändig', null)

            handlers.createItem(worldItem, {}, 'user')

            expect(cache.get('Zweihändig', OUTSIDE)).toBe(worldItem)
            await cache.load(['Zweihändig'], held('ref-krokodil'))
            // game.items does not hold it in this test, so the house rules answer again.
            expect(cache.get('Zweihändig', held('ref-krokodil')).pack).toBe(HOUSE)
        })
    })
})
