import { getBetaCoverageForItem, loadBetaCoverageRegistry } from '../beta-coverage.js'

const source = 'Compendium.Ilaris.zauberspruche-und-rituale.Item.spellA'
const other = 'Compendium.Ilaris.liturgien-und-mirakel.Item.liturgyB'
const registry = {
    [source]: { decision: 'bounded-partial', label: 'Teilweise', description: 'Rest manuell.' },
    [other]: { decision: 'marker-only', label: 'Nur Marker', description: 'Marker am Ziel.' },
}

describe('shipped beta coverage lookup', () => {
    it('uses the exact compendium UUID, independent of names', () => {
        const item = { inCompendium: true, uuid: source, name: 'Gleicher Name' }
        expect(getBetaCoverageForItem(item, registry)).toMatchObject({
            label: 'Teilweise',
            description: 'Rest manuell.',
            isTemplate: false,
        })
        expect(getBetaCoverageForItem({ ...item, uuid: other }, registry)).toMatchObject({
            label: 'Nur Marker',
        })
    })

    it('qualifies an owned copy as a source-template classification', () => {
        const item = { actor: { id: 'actor' }, _stats: { compendiumSource: source } }
        expect(getBetaCoverageForItem(item, registry)).toMatchObject({
            label: 'Teilweise',
            isTemplate: true,
        })
    })

    it('does not classify same-name house rules, malformed sources, or missing data', () => {
        expect(getBetaCoverageForItem({ name: 'Gleicher Name' }, registry)).toBeNull()
        expect(
            getBetaCoverageForItem({ flags: { core: { sourceId: 'bad' } } }, registry),
        ).toBeNull()
        expect(getBetaCoverageForItem({ inCompendium: true, uuid: source }, {})).toBeNull()
        expect(getBetaCoverageForItem(null, registry)).toBeNull()
    })
})

describe('beta coverage asset loading', () => {
    afterEach(() => {
        delete global.fetch
    })

    it('leaves the sheet usable when the asset is unavailable and retries next time', async () => {
        const warning = jest.spyOn(console, 'warn').mockImplementation(() => {})
        global.fetch = jest
            .fn()
            .mockResolvedValueOnce({ ok: false, status: 404 })
            .mockResolvedValueOnce({ ok: true, json: async () => registry })
        expect(await loadBetaCoverageRegistry()).toBeNull()
        expect(await loadBetaCoverageRegistry()).toEqual(registry)
        expect(global.fetch).toHaveBeenCalledTimes(2)
        warning.mockRestore()
    })
})
