import {
    MANUAL_SYNC_PARTS,
    NO_SYNC_PARTS,
    XmlCharacterImporter,
} from '../xml_character_importer.js'
import { XmlCharacterImportDialogs } from '../xml-character-import-dialogs.js'
import {
    createActor,
    createCharacterData,
    createPack,
    installFoundryGlobals,
} from './importer-test-helpers.js'

jest.mock('../xml-character-import-dialogs.js', () => ({
    XmlCharacterImportDialogs: {
        showImportConfirmationDialog: jest.fn(async () => true),
        showSyncConfirmationDialog: jest.fn(async () => true),
    },
}))

const weaponElement = (name) => ({ getAttribute: (key) => (key === 'name' ? name : name) })

function setup() {
    const packs = [
        createPack('Ilaris.fertigkeiten', [
            { name: 'Klingenwaffen', type: 'fertigkeit', system: { fw: 0, basis: 3 } },
        ]),
        createPack('Ilaris.vorteile', [{ name: 'Glück I', type: 'vorteil' }]),
    ]
    installFoundryGlobals({
        packs,
        settings: {
            fertigkeitenPacks: '["Ilaris.fertigkeiten"]',
            vorteilePacks: '["Ilaris.vorteile"]',
        },
    })
    const importer = new XmlCharacterImporter()
    importer.weaponConverter = {
        convertWaffe: (element) => ({
            name: element.getAttribute('name'),
            type: 'nahkampfwaffe',
            system: { tp: '2W6', hauptwaffe: false, nebenwaffe: false },
        }),
    }
    return importer
}

const fullCharacter = () =>
    createCharacterData({
        skills: [{ name: 'Klingenwaffen', value: 9 }],
        advantages: [{ name: 'Glück I' }, { name: 'Unbekannter Vorteil' }],
        weapons: [weaponElement('Schwert')],
        armors: [
            {
                name: 'Kettenhemd',
                rs_beine: 0,
                rs_larm: 2,
                rs_rarm: 2,
                rs_bauch: 3,
                rs_brust: 3,
                rs_kopf: 0,
                be: 2,
            },
        ],
        eigenheiten: [{ name: 'Neugierig', text: 'Neugierig auf alles' }],
        notes: 'Notiz aus Sephrasto',
    })

const existingActor = () =>
    createActor({
        system: { notes: 'Eigene Notiz', abgeleitete: {}, attribute: {} },
        items: [
            { name: 'Alte Fertigkeit', type: 'fertigkeit' },
            { name: 'Seil', type: 'gegenstand' },
            {
                name: 'Schwert',
                type: 'nahkampfwaffe',
                system: { tp: '1W6', hauptwaffe: true, nebenwaffe: false },
            },
            { name: 'Erbstück', type: 'nahkampfwaffe', system: { tp: '3W6' } },
            {
                name: 'Lederwams',
                type: 'ruestung',
                flags: { ilaris: { xmlImported: true } },
                system: { aktiv: true },
            },
            { name: 'Stur', type: 'eigenheit', system: { text: 'Sehr stur' } },
        ],
    })

const names = (actor, type) =>
    actor.items
        .filter((item) => item.type === type)
        .map((item) => item.name)
        .sort()

describe('dialog-free importer cores', () => {
    beforeEach(() => jest.clearAllMocks())

    it('creates an actor in a folder with flags and no dialog', async () => {
        const importer = setup()
        const created = createActor()
        global.Actor = { create: jest.fn(async () => created) }

        const { actor, report } = await importer.createActorFromCharacterData(fullCharacter(), {
            folderId: 'folder-1',
            flags: { ilaris: { sephrasto: { quelle: 'gruppe' } } },
            markAsImported: true,
        })

        expect(actor).toBe(created)
        const actorData = Actor.create.mock.calls[0][0]
        expect(actorData.folder).toBe('folder-1')
        expect(actorData.flags.ilaris.sephrasto.quelle).toBe('gruppe')
        expect(names(created, 'fertigkeit')).toEqual(['Klingenwaffen'])
        expect(names(created, 'nahkampfwaffe')).toEqual(['Schwert'])
        expect(created.items.every((item) => item.flags?.ilaris?.xmlImported)).toBe(true)
        expect(report.missing).toEqual([{ name: 'Unbekannter Vorteil', type: 'vorteil' }])
        expect(XmlCharacterImportDialogs.showImportConfirmationDialog).not.toHaveBeenCalled()
    })

    it('applies only values and rule items for the manual sync parts', async () => {
        const importer = setup()
        const actor = existingActor()

        await importer.applyCharacterDataToActor(actor, fullCharacter(), {
            parts: MANUAL_SYNC_PARTS,
        })

        expect(names(actor, 'fertigkeit')).toEqual(['Klingenwaffen'])
        expect(actor.items.find((item) => item.name === 'Klingenwaffen').system.fw).toBe(9)
        expect(names(actor, 'vorteil')).toEqual(['Glück I'])
        expect(names(actor, 'gegenstand')).toEqual(['Seil'])
        expect(names(actor, 'nahkampfwaffe')).toEqual(['Erbstück', 'Schwert'])
        expect(names(actor, 'ruestung')).toEqual(['Lederwams'])
        expect(names(actor, 'eigenheit')).toEqual(['Neugierig', 'Stur'])
        expect(actor.system.notes).toBe('Eigene Notiz')
        expect(actor.name).toBe('Alrik')
        expect(XmlCharacterImportDialogs.showSyncConfirmationDialog).not.toHaveBeenCalled()
    })

    it('changes nothing when no part is selected', async () => {
        const importer = setup()
        const actor = existingActor()
        const before = JSON.stringify({ items: actor.items, system: actor.system })

        await importer.applyCharacterDataToActor(actor, fullCharacter(), { parts: NO_SYNC_PARTS })

        expect(JSON.stringify({ items: actor.items, system: actor.system })).toBe(before)
        expect(actor.update).not.toHaveBeenCalled()
    })

    it('replaces weapons and armour for the equipment part and keeps the rest', async () => {
        const importer = setup()
        const actor = existingActor()

        await importer.applyCharacterDataToActor(actor, fullCharacter(), {
            parts: { ausruestung: true },
        })

        expect(names(actor, 'nahkampfwaffe')).toEqual(['Erbstück', 'Schwert'])
        const sword = actor.items.find((item) => item.name === 'Schwert')
        expect(sword.system.tp).toBe('2W6')
        expect(sword.system.hauptwaffe).toBe(true)
        expect(names(actor, 'ruestung')).toEqual(['Kettenhemd'])
        expect(names(actor, 'gegenstand')).toEqual(['Seil'])
        expect(names(actor, 'fertigkeit')).toEqual(['Alte Fertigkeit'])
        expect(actor.update).not.toHaveBeenCalled()
    })

    it('writes notes only for the notes part and keeps them when the XML has none', async () => {
        const importer = setup()
        const actor = existingActor()

        await importer.applyCharacterDataToActor(actor, fullCharacter(), {
            parts: { notizen: true },
        })
        expect(actor.system.notes).toBe('Notiz aus Sephrasto')
        expect(names(actor, 'fertigkeit')).toEqual(['Alte Fertigkeit'])

        await importer.applyCharacterDataToActor(actor, createCharacterData(), {
            parts: { notizen: true },
        })
        expect(actor.system.notes).toBe('Notiz aus Sephrasto')
    })

    it('keeps the old rule items when resolving the new ones fails', async () => {
        const importer = setup()
        const actor = existingActor()
        importer.buildRuleItems = jest.fn(async () => {
            throw new Error('Kompendium nicht lesbar')
        })

        await expect(
            importer.applyCharacterDataToActor(actor, fullCharacter(), {
                parts: { werte: true },
            }),
        ).rejects.toThrow('Kompendium nicht lesbar')
        expect(names(actor, 'fertigkeit')).toEqual(['Alte Fertigkeit'])
    })

    it('runs the manual sync dialog flow through the same core', async () => {
        const importer = setup()
        const actor = existingActor()
        importer.parseCharacterXml = () => fullCharacter()
        const core = jest.spyOn(importer, 'applyCharacterDataToActor')

        await importer.updateActorFromXml(actor, '<Charakter/>', 'held.xml')

        expect(XmlCharacterImportDialogs.showSyncConfirmationDialog).toHaveBeenCalledTimes(1)
        expect(core).toHaveBeenCalledWith(actor, expect.any(Object), { parts: MANUAL_SYNC_PARTS })
    })

    it('does nothing when the manual sync is cancelled', async () => {
        const importer = setup()
        const actor = existingActor()
        importer.parseCharacterXml = () => fullCharacter()
        XmlCharacterImportDialogs.showSyncConfirmationDialog.mockResolvedValueOnce(false)

        await importer.updateActorFromXml(actor, '<Charakter/>', 'held.xml')

        expect(actor.update).not.toHaveBeenCalled()
        expect(names(actor, 'fertigkeit')).toEqual(['Alte Fertigkeit'])
    })

    it('clears the change marker of a group-linked actor after a manual sync', async () => {
        const importer = setup()
        importer.parseCharacterXml = () => fullCharacter()
        const actor = existingActor()
        actor.flags = {
            ilaris: {
                sephrasto: {
                    quelle: 'gruppe',
                    charakterId: 'c-1',
                    aktualisiertAm: '2026-09-03T06:23:41+00:00',
                },
            },
        }

        await importer.updateActorFromXml(actor, '<Charakter/>', 'held.xml')

        expect(actor.flags.ilaris.sephrasto.aktualisiertAm).toBeNull()
        expect(actor.flags.ilaris.sephrasto.charakterId).toBe('c-1')
    })

    it('leaves an individually linked actor without a change marker untouched', async () => {
        const importer = setup()
        importer.parseCharacterXml = () => fullCharacter()
        const actor = existingActor()
        actor.flags = { ilaris: { sephrasto: { quelle: 'selbst', xmlUrl: 'https://x/links/t' } } }

        await importer.updateActorFromXml(actor, '<Charakter/>', 'held.xml')

        expect(actor.flags.ilaris.sephrasto).toEqual({
            quelle: 'selbst',
            xmlUrl: 'https://x/links/t',
        })
    })
})
