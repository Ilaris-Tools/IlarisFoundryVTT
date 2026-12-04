import { XmlCharacterImporter } from '../xml_character_importer.js'
import {
    createActor,
    createCharacterData,
    createPack,
    installFoundryGlobals,
} from './importer-test-helpers.js'

const playState = () => ({
    gesundheit: { wunden: 3, erschoepfung: 2 },
    schips: { schips: 4, schips_stern: 1 },
    abgeleitete: {
        asp_zugekauft: 20,
        gasp: 0,
        asp_stern: 7,
        kap_zugekauft: 16,
        gkap: 0,
        kap_stern: 5,
        gup_zugekauft: 12,
        ggup: 0,
        gup_stern: 4,
    },
    attribute: {},
})

describe('XML sync preserves play state', () => {
    let importer

    beforeEach(() => {
        installFoundryGlobals()
        importer = new XmlCharacterImporter()
    })

    it('keeps wounds, exhaustion, Schicksalspunkte and current energy', async () => {
        const actor = createActor({ system: playState() })
        const data = createCharacterData({
            energies: {
                AsP: { value: 24, bound: 2 },
                KaP: { value: 16, bound: 0 },
                GuP: { value: 12, bound: 0 },
            },
        })

        await importer.applyCharacterDataToActor(actor, data)

        expect(actor.system.gesundheit).toEqual({ wunden: 3, erschoepfung: 2 })
        expect(actor.system.schips.schips_stern).toBe(1)
        expect(actor.system.abgeleitete.asp_stern).toBe(7)
        expect(actor.system.abgeleitete.kap_stern).toBe(5)
        expect(actor.system.abgeleitete.gup_stern).toBe(4)
        expect(actor.system.abgeleitete.asp_zugekauft).toBe(24)
        expect(actor.system.abgeleitete.gasp).toBe(2)
    })

    it('never sends a play-state field in the update payload', async () => {
        const actor = createActor({ system: playState() })
        const data = createCharacterData({ energies: { AsP: { value: 24, bound: 0 } } })

        await importer.applyCharacterDataToActor(actor, data)

        const sent = JSON.stringify(actor.updates)
        for (const field of ['wunden', 'erschoepfung', 'schips_stern']) {
            expect(sent).not.toContain(field)
        }
        expect(sent).not.toContain('asp_stern')
    })

    it('writes the GuP maximum without resetting the current value', async () => {
        const actor = createActor({ system: playState() })
        const data = createCharacterData({ energies: { GuP: { value: 14, bound: 1 } } })

        await importer.applyCharacterDataToActor(actor, data)

        expect(actor.system.abgeleitete.gup_zugekauft).toBe(14)
        expect(actor.system.abgeleitete.ggup).toBe(1)
        expect(actor.system.abgeleitete.gup_stern).toBe(4)
        expect(JSON.stringify(actor.updates)).not.toContain('energien')
    })

    it('caps a current energy value at a lowered maximum', async () => {
        const actor = createActor({ system: playState() })
        const data = createCharacterData({
            energies: {
                AsP: { value: 6, bound: 1 },
                KaP: { value: 16, bound: 0 },
                GuP: { value: 3, bound: 0 },
            },
        })

        await importer.applyCharacterDataToActor(actor, data)

        expect(actor.system.abgeleitete.asp_stern).toBe(5)
        expect(actor.system.abgeleitete.kap_stern).toBe(5)
        expect(actor.system.abgeleitete.gup_stern).toBe(3)
    })

    it('clears an energy the character no longer has', async () => {
        const actor = createActor({ system: playState() })

        await importer.applyCharacterDataToActor(actor, createCharacterData())

        expect(actor.system.abgeleitete.asp_zugekauft).toBe(0)
        expect(actor.system.abgeleitete.gup_zugekauft).toBe(0)
        expect(actor.system.abgeleitete.asp_stern).toBe(0)
    })

    it('starts a newly created character with full energy', async () => {
        const data = createCharacterData({
            energies: { AsP: { value: 20, bound: 4 }, GuP: { value: 8, bound: 0 } },
        })
        global.Actor = { create: jest.fn(async (actorData) => createActor(actorData)) }

        const { actor } = await importer.createActorFromCharacterData(data)

        expect(actor.system.abgeleitete.asp_stern).toBe(16)
        expect(actor.system.abgeleitete.gup_zugekauft).toBe(8)
        expect(actor.system.abgeleitete.gup_stern).toBe(8)
        expect(actor.system.energien).toBeUndefined()
    })
})

describe('energy granted by Vorteile', () => {
    const ZAUBERER = {
        name: 'Zauberer II',
        type: 'vorteil',
        effects: [{ changes: [{ key: 'system.abgeleitete.asp', value: 16 }] }],
    }
    const GEWEIHT = {
        name: 'Geweiht I',
        type: 'vorteil',
        effects: [{ changes: [{ key: 'system.abgeleitete.kap', value: 8 }] }],
    }
    let importer

    beforeEach(() => {
        installFoundryGlobals({
            packs: [createPack('Ilaris.vorteile', [ZAUBERER, GEWEIHT])],
            settings: { vorteilePacks: '["Ilaris.vorteile"]' },
        })
        importer = new XmlCharacterImporter()
    })

    const caster = (abgeleitete) =>
        createActor({
            system: { gesundheit: {}, schips: {}, attribute: {}, abgeleitete },
            items: [ZAUBERER, GEWEIHT],
        })

    it('keeps current energy below a maximum that comes from a Vorteil', async () => {
        // Nothing bought: 16 AsP and 8 KaP exist only through the Vorteile.
        const actor = caster({ asp_stern: 12, kap_zugekauft: 4, kap_stern: 10 })
        const data = createCharacterData({
            advantages: [{ name: 'Zauberer II' }, { name: 'Geweiht I' }],
            energies: { AsP: { value: 0, bound: 0 }, KaP: { value: 4, bound: 0 } },
        })

        await importer.applyCharacterDataToActor(actor, data)

        expect(actor.system.abgeleitete.asp_stern).toBe(12)
        expect(actor.system.abgeleitete.kap_stern).toBe(10)
    })

    it('lowers current energy when the Vorteil is gone', async () => {
        const actor = caster({ asp_zugekauft: 4, asp_stern: 18 })
        const data = createCharacterData({ energies: { AsP: { value: 4, bound: 0 } } })

        await importer.applyCharacterDataToActor(actor, data)

        expect(actor.system.abgeleitete.asp_stern).toBe(4)
    })

    it('lowers current energy to a maximum that includes the Vorteil', async () => {
        const actor = caster({ asp_zugekauft: 10, asp_stern: 26 })
        const data = createCharacterData({
            advantages: [{ name: 'Zauberer II' }],
            energies: { AsP: { value: 6, bound: 2 } },
        })

        await importer.applyCharacterDataToActor(actor, data)

        expect(actor.system.abgeleitete.asp_stern).toBe(20)
    })

    it('fills a new character up to the maximum that includes the Vorteil', async () => {
        const data = createCharacterData({
            advantages: [{ name: 'Zauberer II' }],
            energies: { AsP: { value: 4, bound: 0 } },
        })
        global.Actor = { create: jest.fn(async (actorData) => createActor(actorData)) }

        const { actor } = await importer.createActorFromCharacterData(data)

        expect(actor.system.abgeleitete.asp_stern).toBe(20)
        expect(actor.system.abgeleitete.kap_stern ?? 0).toBe(0)
    })
})
