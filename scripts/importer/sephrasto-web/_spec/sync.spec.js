import { XmlCharacterImporter } from '../../xml_character_importer.js'
import { XMLRuleImporter } from '../../xml_rule_importer/index.js'
import { createPack } from '../../_spec/importer-test-helpers.js'
import { STATUS } from '../diff.js'
import { SephrastoSyncError } from '../manifest.js'
import {
    MESSAGES,
    applyActorUpdate,
    applyGroupPlan,
    canUpdate,
    getLink,
    prepareActorUpdate,
    prepareGroupImport,
    prepareGroupUpdate,
    refreshGroupRows,
    saveSelection,
    selectionState,
} from '../sync.js'
import { fixtureText } from './fixtures.js'
import {
    IDS,
    KROKODIL_PACK_IDS,
    MANIFEST_URL,
    characterXml,
    installWorld,
    rawManifest,
    uninstallWorld,
} from './world.js'

jest.mock('../../xml_rule_importer/index.js', () => ({
    XMLRuleImporter: jest.fn(),
}))
jest.mock('../../xml-character-import-dialogs.js', () => ({ XmlCharacterImportDialogs: {} }))

const SELECT_ALL = [IDS.test, IDS.alrik]
const WITH_CREATURE = [...SELECT_ALL, IDS.kreatur]
const CREATURE_URL = rawManifest().charaktere[2].json_url
const DAEMON_ICON = 'systems/Ilaris/assets/images/token/kreaturentypen/daemon.png'

/** The fixture creature's file with changes applied to the creature. */
function creatureFile(change = () => {}) {
    const file = JSON.parse(fixtureText('sumpfkrokodil.kreatur.json'))
    change(file.kreaturen[0])
    return JSON.stringify(file)
}

const itemNames = (actor, type) =>
    actor.items.filter((item) => item.type === type).map((item) => item.name)
const ALL_PARTS = {
    werte: true,
    ausruestung: true,
    notizen: true,
    bilder: true,
    bilderErzwingen: false,
}

let world
let ruleImport
/** Packs the stubbed rule import creates instead of empty ones. */
let rulePacks = []

/** Pack ids as the rule importer derives them from a rule file's name. */
function packIdsFor(fileName) {
    const prefix = fileName
        .replace(/\.xml$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
    return Object.fromEntries(
        Object.entries(KROKODIL_PACK_IDS).map(([key, id]) => [
            key,
            id.replace('world.krokodil-', `world.${prefix}-`),
        ]),
    )
}

function install({ rulePacks: prepared = [], ...options } = {}) {
    rulePacks = prepared
    world = installWorld(options)
    ruleImport = jest.fn(async (file) => {
        world.events.push(`regelwerk:${file.name}`)
        // The rule importer names the packs after the file and leaves them behind.
        const packIds = packIdsFor(file.name)
        for (const id of Object.values(packIds)) {
            const prepared = rulePacks.find((pack) => pack.collection === id)
            if (!world.packMap.has(id)) world.packMap.set(id, prepared ?? createPack(id))
        }
        return {
            success: true,
            results: { updated: [], created: [], deleted: [], kept: [], errors: [] },
            packIds,
        }
    })
    XMLRuleImporter.mockImplementation(() => ({ updateAndSyncPacks: ruleImport }))
    return world
}

async function importGroup(choice = {}) {
    const plan = await prepareGroupImport(MANIFEST_URL)
    const summary = await applyGroupPlan(plan, { selectedKeys: SELECT_ALL, ...choice })
    return { plan, summary, folder: world.folders.get(summary.folderId) }
}

async function failure(promise) {
    try {
        await promise
    } catch (error) {
        expect(error).toBeInstanceOf(SephrastoSyncError)
        return error
    }
    throw new Error('expected a SephrastoSyncError')
}

const byName = (name) => world.actors.find((actor) => actor.name === name)

describe('group import', () => {
    beforeEach(() => install())
    afterEach(uninstallWorld)

    it('previews the manifest without writing anything', async () => {
        const plan = await prepareGroupImport(MANIFEST_URL)

        expect(plan.manifest.gruppe).toBe('Die Krokodile')
        expect(plan.rows.map((row) => row.status)).toEqual([STATUS.NEU, STATUS.NEU, STATUS.NEU])
        expect(world.actors).toHaveLength(0)
        expect(world.folders).toHaveLength(0)
        expect(game.settings.set).not.toHaveBeenCalled()
        expect(ruleImport).not.toHaveBeenCalled()
    })

    it('processes rule sets, then pack settings, then characters', async () => {
        await importGroup()

        const firstActor = world.events.findIndex((event) => event.startsWith('actor:'))
        const lastSetting = world.events
            .map((event) => event.startsWith('setting:'))
            .lastIndexOf(true)
        const ruleImportAt = world.events.indexOf('regelwerk:Krokodil.xml')
        // Before the import only the name of the rule set is kept.
        expect(world.events.slice(0, ruleImportAt)).toEqual(['setting:sephrastoRegelwerke'])
        expect(lastSetting).toBeGreaterThan(ruleImportAt)
        expect(lastSetting).toBeLessThan(firstActor)
    })

    it('creates a linked folder tree with one held actor per character', async () => {
        const { folder, summary } = await importGroup({ folderName: 'Meine Runde' })

        expect(folder.name).toBe('Meine Runde')
        expect(getLink(folder)).toMatchObject({
            manifestUrl: MANIFEST_URL,
            gruppe: 'Die Krokodile',
        })
        const magier = world.folders.find((entry) => entry.name === 'Magier')
        const helden = world.folders.find((entry) => entry.name === 'Helden')
        expect(helden.folder.id).toBe(folder.id)
        expect(magier.folder.id).toBe(helden.id)
        expect(byName('Test').folder.id).toBe(magier.id)
        expect(byName('Alrik').folder.id).toBe(folder.id)
        expect(byName('Test').type).toBe('held')
        expect(getLink(byName('Test'))).toMatchObject({
            quelle: 'gruppe',
            manifestUrl: MANIFEST_URL,
            charakterId: IDS.test,
            aktualisiertAm: '2026-11-30T18:00:00+00:00',
            regelwerk: { ref: IDS.krokodilRef, version: 3 },
            portraitEtag: '"portrait-1"',
            tokenEtag: '"token-1"',
            ordner: 'Helden/Magier',
            ordnerId: magier.id,
        })
        expect(summary.erstellt).toEqual(['Test', 'Alrik'])
    })

    it('lists a creature the game master did not select as not synchronised', async () => {
        const { summary } = await importGroup()

        expect(world.actors.map((actor) => actor.name)).toEqual(['Test', 'Alrik'])
        expect(summary.ausstehend).toEqual(['Sumpfkrokodil'])
    })

    it('creates a linked kreatur actor in the folder of the creature', async () => {
        const { summary, folder } = await importGroup({ selectedKeys: WITH_CREATURE })

        const kreatur = byName('Sumpfkrokodil')
        const kreaturen = world.folders.find((entry) => entry.name === 'Kreaturen')
        expect(kreatur.type).toBe('kreatur')
        expect(kreaturen.folder.id).toBe(folder.id)
        expect(kreatur.folder.id).toBe(kreaturen.id)
        expect(kreatur.system).toMatchObject({
            kurzbeschreibung: 'Ein besessenes Krokodil aus dem Sumpf.',
            kreaturentyp: 'daemon',
            attribute: { KK: { pw: 18 } },
            kampfwerte: { ws: 9, mr: 14, ini: 3, gs: 4, gs_schwimmend: 8, koloss: 2 },
            energien: { asp: { max: 24, value: 24 } },
        })
        expect(itemNames(kreatur, 'angriff')).toEqual(['Biss', 'Schlammspucken'])
        expect(itemNames(kreatur, 'eigenschaft')).toContain('Resistenz II (Feuer)')
        expect(getLink(kreatur)).toMatchObject({
            quelle: 'gruppe',
            manifestUrl: MANIFEST_URL,
            charakterId: IDS.kreatur,
            aktualisiertAm: '2026-11-28T12:00:00+00:00',
            regelwerk: { ref: null, version: null },
            ordner: 'Kreaturen',
            ordnerId: kreaturen.id,
        })
        expect(summary.erstellt).toEqual(['Test', 'Alrik', 'Sumpfkrokodil'])
        expect(getLink(folder).manifestEtag).toBe('"manifest-1"')
    })

    it('gives a creature without images the icon of its type', async () => {
        await importGroup({ selectedKeys: WITH_CREATURE })

        const kreatur = byName('Sumpfkrokodil')
        expect(kreatur.img).toBe(DAEMON_ICON)
        expect(kreatur.prototypeToken.texture.src).toBe(DAEMON_ICON)
    })

    it('uploads the images of a creature over the icon of its type', async () => {
        const manifest = rawManifest()
        const base = `https://sephrasto.de/api/sammlungs-link/testtoken/charaktere/${IDS.kreatur}`
        Object.assign(manifest.charaktere[2], {
            portrait_url: `${base}/portrait.webp`,
            portrait_etag: '"k-portrait-1"',
        })
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-1"' } })
        world.serve(`${base}/portrait.webp`, { body: 'portrait' })

        const { summary } = await importGroup({ selectedKeys: [IDS.kreatur] })

        const kreatur = byName('Sumpfkrokodil')
        expect(kreatur.img).toBe(
            `worlds/welt/sephrasto/${IDS.kreatur}-portrait.webp?v=k-portrait-1`,
        )
        expect(kreatur.prototypeToken.texture.src).toBe(DAEMON_ICON)
        expect(summary.bilderHochgeladen).toBe(1)
        expect(getLink(kreatur).portraitEtag).toBe('"k-portrait-1"')
    })

    it('resolves the rule references of a creature in the configured compendiums', async () => {
        uninstallWorld()
        install({
            packs: [
                createPack('Ilaris.vorteile', [
                    {
                        name: 'Standfest',
                        type: 'vorteil',
                        system: { text: 'Steht fest.', gruppe: 2, sephrastoScript: 'modifyWS(1)' },
                    },
                ]),
                createPack('Ilaris.manover', [
                    { name: 'Überrennen', type: 'manoever', system: { text: 'Durch den Gegner.' } },
                ]),
                createPack('Ilaris.ubernaturliche-fertigkeiten', [
                    { name: 'Dämonisch', type: 'uebernatuerlicheFertigkeit', system: {} },
                ]),
                createPack('Ilaris.zauber', [
                    { name: 'Fesselranken', type: 'zauber', system: { fertigkeiten: 'Humus' } },
                ]),
            ],
            settings: {
                vorteilePacks: '["Ilaris.vorteile"]',
                manoeverPacks: '["Ilaris.manover"]',
                fertigkeitenPacks: '["Ilaris.ubernaturliche-fertigkeiten"]',
                talentePacks: '["Ilaris.zauber"]',
            },
        })

        const { summary } = await importGroup({ selectedKeys: [IDS.kreatur] })

        const kreatur = byName('Sumpfkrokodil')
        const item = (name) => kreatur.items.find((entry) => entry.name === name)
        expect(item('Standfest')).toMatchObject({
            type: 'vorteil',
            system: { text: 'Steht fest.', gruppe: 2 },
        })
        expect(item('Standfest').system.sephrastoScript).toBeUndefined()
        expect(item('Überrennen')).toMatchObject({
            type: 'eigenschaft',
            system: { text: 'Durch den Gegner.' },
        })
        expect(item('Dämonisch')).toMatchObject({ type: 'freiesTalent', system: { pw: '16' } })
        expect(item('Fesselranken')).toMatchObject({
            type: 'zauber',
            system: { fertigkeiten: 'Dämonisch', fertigkeit_ausgewaehlt: 'auto' },
        })
        // What no pack knows is created by name and named in the summary.
        expect(summary.nichtGefunden).toEqual([
            {
                name: 'Sumpfkrokodil',
                items: expect.arrayContaining(['hausregel:sumpfhaut', 'Sumpfläufer']),
            },
        ])
        expect(summary.nichtGefunden[0].items).not.toContain('Standfest')
    })

    it('reports an invalid creature file and still imports the other entries', async () => {
        world.serve(CREATURE_URL, { body: '{"format":"sephrasto-kreaturen","version":2}' })

        const { summary, folder } = await importGroup({ selectedKeys: WITH_CREATURE })

        expect(world.actors.map((actor) => actor.name)).toEqual(['Test', 'Alrik'])
        expect(summary.ausstehend).toEqual(['Sumpfkrokodil'])
        expect(summary.fehler).toEqual([
            {
                name: 'Sumpfkrokodil',
                message: expect.stringMatching(/^Die Kreaturendatei ist fehlerhaft: /),
            },
        ])
        expect(getLink(folder).manifestEtag).toBeNull()
    })

    it('reports a creature file that is no JSON', async () => {
        world.serve(CREATURE_URL, { body: '<html>Wartung</html>' })

        const { summary } = await importGroup({ selectedKeys: [IDS.kreatur] })

        expect(world.actors).toHaveLength(0)
        expect(summary.fehler[0].message).toBe(
            'Die Kreaturendatei ist fehlerhaft: Sie ist kein JSON.',
        )
    })

    it('records the rule set and wires its packs once, without derived values', async () => {
        await importGroup()

        expect(world.settingValues.sephrastoRegelwerke[IDS.krokodilRef]).toEqual({
            version: 3,
            name: 'Krokodil',
            packIds: KROKODIL_PACK_IDS,
        })
        expect(JSON.parse(world.settingValues.talentePacks)).toEqual([
            'world.krokodil-talente',
            'world.krokodil-uebernatuerlichetalente',
        ])
        expect(JSON.parse(world.settingValues.vorteilePacks)).toEqual(['world.krokodil-vorteile'])
        expect(world.settingValues.abgeleiteteWertePacks).toBeUndefined()
    })

    it('says that derived values still follow the world configuration', async () => {
        const { summary } = await importGroup()

        expect(summary.hinweise).toContain(MESSAGES.derivedValues)
    })

    it('never imports the base rules', async () => {
        // The system's compendiums are the base rules, with their automation.
        await importGroup({ includeBaseRules: true })

        expect(ruleImport.mock.calls.map(([file]) => file.name)).toEqual(['Krokodil.xml'])
        expect(world.fetchedUrls()).not.toContain(rawManifest().regelwerke[0].url)
        expect(world.settingValues.sephrastoRegelwerke.ilaris).toBeUndefined()
    })

    it('uploads images into the world and never stores a sephrasto.de address', async () => {
        const { summary } = await importGroup()

        const test = byName('Test')
        expect(test.img).toBe(`worlds/welt/sephrasto/${IDS.test}-portrait.webp?v=portrait-1`)
        expect(test.prototypeToken.texture.src).toBe(
            `worlds/welt/sephrasto/${IDS.test}-token.webp?v=token-1`,
        )
        expect(summary.bilderHochgeladen).toBe(2)
        for (const actor of world.actors) {
            expect(actor.img).not.toContain('sephrasto.de')
            expect(actor.prototypeToken.texture.src).not.toContain('sephrasto.de')
            expect(JSON.stringify(actor.updates)).not.toMatch(/"(img|src)":"https?:/)
        }
    })

    it('creates the image folder even when the group has no images yet', async () => {
        const manifest = rawManifest()
        for (const charakter of manifest.charaktere) {
            Object.assign(charakter, {
                portrait: null,
                portrait_url: null,
                portrait_etag: null,
                token: null,
                token_url: null,
                token_etag: null,
            })
        }
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-1"' } })

        await importGroup()

        expect(world.filePicker.upload).not.toHaveBeenCalled()
        expect(world.filePicker.createDirectory).toHaveBeenCalledWith(
            'data',
            'worlds/welt/sephrasto',
        )
    })

    it('creates the image folder even when the image part is switched off', async () => {
        world.filePicker.createDirectory.mockClear()

        await importGroup({ parts: { werte: true, bilder: false } })

        expect(world.filePicker.createDirectory).toHaveBeenCalledWith(
            'data',
            'worlds/welt/sephrasto',
        )
    })

    it('gives a new character its images whatever parts are chosen for existing ones', async () => {
        const { summary } = await importGroup({ parts: { werte: true, bilder: false } })

        expect(summary.bilderHochgeladen).toBe(2)
        expect(byName('Test').img).toContain(`worlds/welt/sephrasto/${IDS.test}-portrait.webp`)
    })

    it('does not clear an image the manifest does not name', async () => {
        await importGroup()

        expect(byName('Alrik').img).toBe('icons/svg/mystery-man.svg')
    })

    it('stores the manifest ETag after a complete run', async () => {
        const { folder } = await importGroup({ selectedKeys: WITH_CREATURE })

        expect(getLink(folder).manifestEtag).toBe('"manifest-1"')
        expect(getLink(folder).letzterSync).toEqual(expect.any(String))
    })

    it('does not store the ETag while an entry of the group was left out', async () => {
        const { folder, summary } = await importGroup({ selectedKeys: [IDS.test, IDS.alrik] })

        expect(summary.ausstehend).toEqual(['Sumpfkrokodil'])
        expect(getLink(folder).manifestEtag).toBeNull()
    })

    it('imports what needs no rule set even when a rule set could not be imported', async () => {
        ruleImport.mockResolvedValueOnce({ success: false, error: 'kaputt' })

        const { summary } = await importGroup({ selectedKeys: WITH_CREATURE })

        // Test is built on the house rules and waits. Alrik uses the base
        // rules and the creature brings no rule set: both are imported.
        expect(world.actors.map((actor) => actor.name)).toEqual(['Alrik', 'Sumpfkrokodil'])
        expect(summary.ausstehend).toEqual(['Test'])
    })

    it('is offered to game masters only', async () => {
        uninstallWorld()
        install({ user: { isGM: false } })

        const error = await failure(prepareGroupImport(MANIFEST_URL))

        expect(error.message).toBe(MESSAGES.gmOnly)
        expect(fetch).not.toHaveBeenCalled()
    })

    it('reports a failed rule set, skips its characters and keeps the ETag unset', async () => {
        ruleImport.mockResolvedValueOnce({ success: false, error: 'kaputt' })

        const { summary, folder } = await importGroup({ selectedKeys: WITH_CREATURE })

        // A creature brings no rule set, so it does not wait for one.
        expect(world.actors.map((actor) => actor.name)).toEqual(['Alrik', 'Sumpfkrokodil'])
        expect(summary.ausstehend).toEqual(['Test'])
        expect(summary.fehler.map((entry) => entry.name)).toEqual(['Krokodil (Version 3)', 'Test'])
        expect(getLink(folder).manifestEtag).toBeNull()
    })

    it('finds an already imported group instead of importing it twice', async () => {
        const { folder } = await importGroup()

        expect(await prepareGroupImport(MANIFEST_URL)).toEqual({ status: 'exists', folder })
    })
})

describe('group update', () => {
    beforeEach(() => install())
    afterEach(uninstallWorld)

    it('answers an unchanged manifest without writing', async () => {
        const { folder } = await importGroup({ selectedKeys: WITH_CREATURE })
        const writes = world.actors.map((actor) => actor.update.mock.calls.length)

        const plan = await prepareGroupUpdate(folder)

        expect(plan.status).toBe('unchanged')
        expect(fetch.mock.calls.at(-1)[1].headers).toEqual({ 'If-None-Match': '"manifest-1"' })
        expect(world.actors.map((actor) => actor.update.mock.calls.length)).toEqual(writes)
    })

    it('matches a repeated run by character id and skips the known rule set', async () => {
        const { folder } = await importGroup()

        const plan = await prepareGroupUpdate(folder, { force: true })
        await applyGroupPlan(plan, { selectedKeys: SELECT_ALL })

        expect(plan.rows.slice(0, 2).map((row) => row.status)).toEqual([
            STATUS.UNVERAENDERT,
            STATUS.UNVERAENDERT,
        ])
        expect(plan.ruleSets.find((rule) => rule.ref === IDS.krokodilRef).status).toBe('aktuell')
        expect(Actor.create).toHaveBeenCalledTimes(2)
        expect(ruleImport).toHaveBeenCalledTimes(1)
        expect(world.fetchedUrls().filter((url) => url.endsWith('/3/hausregeln.xml'))).toHaveLength(
            1,
        )
        expect(JSON.parse(world.settingValues.talentePacks)).toHaveLength(2)
    })

    it('fetches the manifest unconditionally after a manual XML sync', async () => {
        const { folder } = await importGroup()
        await byName('Test').update({ 'flags.ilaris.sephrasto.aktualisiertAm': null })

        const plan = await prepareGroupUpdate(folder)

        expect(fetch.mock.calls.at(-1)[1].headers).toEqual({})
        expect(plan.rows[0]).toMatchObject({ status: STATUS.AKTUALISIERT, gruende: ['werte'] })
    })

    it('writes only the selected characters and parts', async () => {
        const { folder } = await importGroup()
        const manifest = rawManifest()
        manifest.charaktere[0].aktualisiert_am = '2026-12-02T08:00:00+00:00'
        manifest.charaktere[1].aktualisiert_am = '2026-12-02T08:00:00+00:00'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        world.serve(manifest.charaktere[0].xml_url, {
            body: characterXml('Test', '<MU>4</MU><Notiz>Neue Notiz</Notiz>'),
        })
        const test = byName('Test')
        const alrik = byName('Alrik')
        test.system.notes = 'Alte Notiz'
        const alrikWrites = alrik.update.mock.calls.length

        const plan = await prepareGroupUpdate(folder)
        const summary = await applyGroupPlan(plan, {
            selectedKeys: [IDS.test],
            parts: { werte: true, ausruestung: false, notizen: false, bilder: false },
        })

        expect(test.system.attribute.MU.wert).toBe(4)
        expect(test.system.notes).toBe('Alte Notiz')
        expect(alrik.update.mock.calls.length).toBe(alrikWrites)
        expect(summary.aktualisiert).toEqual(['Test'])
        expect(summary.ausstehend).toEqual(['Alrik', 'Sumpfkrokodil'])
        expect(getLink(test).aktualisiertAm).toBe('2026-12-02T08:00:00+00:00')
        // Alrik's change was left out: the next update must not say "Alles aktuell".
        expect(getLink(folder)).toMatchObject({
            manifestEtag: null,
            updateAuswahl: { werte: true, ausruestung: false, notizen: false, bilder: false },
        })
    })

    it('remembers the part selection for the next dialog', async () => {
        const { folder } = await importGroup({ parts: ALL_PARTS })

        const plan = await prepareGroupUpdate(folder, { force: true })

        expect(plan.parts).toEqual(ALL_PARTS)
    })

    it('keeps a character marked as changed when its values were not applied', async () => {
        const { folder } = await importGroup()
        const manifest = rawManifest()
        manifest.charaktere[0].aktualisiert_am = '2026-12-02T08:00:00+00:00'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, {
            selectedKeys: [IDS.test],
            parts: { werte: false, ausruestung: false, notizen: false, bilder: true },
        })

        expect(getLink(byName('Test')).aktualisiertAm).toBe('2026-11-30T18:00:00+00:00')
    })

    it('imports a bumped rule set and offers its characters', async () => {
        const { folder } = await importGroup()
        const manifest = rawManifest()
        manifest.regelwerke[1].version = 4
        manifest.regelwerke[1].url = manifest.regelwerke[1].url.replace('/3.xml', '/4.xml')
        manifest.charaktere[0].regelwerk.version = 4
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        world.serve(manifest.regelwerke[1].url, { body: '<Datenbank/>' })

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: [IDS.test] })

        expect(plan.rows[0]).toMatchObject({ status: STATUS.AKTUALISIERT, gruende: ['regelwerk'] })
        expect(ruleImport).toHaveBeenCalledTimes(2)
        expect(ruleImport.mock.calls[1][0].name).toBe('Krokodil.xml')
        expect(world.settingValues.sephrastoRegelwerke[IDS.krokodilRef].version).toBe(4)
        expect(getLink(byName('Test')).regelwerk).toEqual({ ref: IDS.krokodilRef, version: 4 })
    })

    it('keeps the compendiums of the first import when a rule set is renamed', async () => {
        const { folder } = await importGroup()
        const manifest = rawManifest()
        manifest.regelwerke[1].version = 4
        manifest.regelwerke[1].name = 'Krokodil (überarbeitet)'
        manifest.regelwerke[1].url = manifest.regelwerke[1].url.replace('/3.xml', '/4.xml')
        manifest.charaktere[0].regelwerk = {
            ...manifest.charaktere[0].regelwerk,
            version: 4,
            name: 'Krokodil (überarbeitet)',
        }
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        world.serve(manifest.regelwerke[1].url, { body: '<Datenbank/>' })

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: [IDS.test] })

        expect(ruleImport.mock.calls[1][0].name).toBe('Krokodil.xml')
        expect(world.settingValues.sephrastoRegelwerke[IDS.krokodilRef]).toMatchObject({
            version: 4,
            name: 'Krokodil',
        })
    })

    it('gives a second rule set of the same name its own compendiums', async () => {
        const otherRef = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
        const manifest = rawManifest()
        manifest.regelwerke.push({
            ...manifest.regelwerke[1],
            ref: otherRef,
            version: 1,
            url: 'https://sephrasto.de/api/sammlungs-link/testtoken/regeln/other/1.xml',
        })
        manifest.charaktere[1].regelwerk = { ref: otherRef, version: 1, name: 'Krokodil' }
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-1"' } })
        world.serve(manifest.regelwerke[2].url, { body: '<Datenbank/>' })

        await importGroup()

        expect(ruleImport.mock.calls.map(([file]) => file.name)).toEqual([
            'Krokodil.xml',
            'Krokodil bbbbbbbb.xml',
        ])
    })

    it('keeps the compendiums of two rule sets of one name apart when the first import failed', async () => {
        const otherRef = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
        const manifest = rawManifest()
        manifest.regelwerke.push({
            ...manifest.regelwerke[1],
            ref: otherRef,
            version: 1,
            url: 'https://sephrasto.de/api/sammlungs-link/testtoken/regeln/other/1.xml',
            hausregeln_url: null,
        })
        manifest.charaktere[1].regelwerk = { ref: otherRef, version: 1, name: 'Krokodil' }
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-1"' } })
        world.serve(manifest.regelwerke[2].url, { body: '<Datenbank/>' })
        // The rule importer cannot read the first rule set: no compendium is
        // created, but its name is taken from then on.
        ruleImport.mockResolvedValueOnce({ success: false, error: 'Datei unlesbar' })

        const { folder, summary } = await importGroup()
        await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [IDS.test] })

        expect(summary.regelwerke.map((entry) => entry.status)).toEqual(['fehler', 'importiert'])
        expect(ruleImport.mock.calls.map(([file]) => file.name)).toEqual([
            'Krokodil.xml',
            'Krokodil bbbbbbbb.xml',
            'Krokodil.xml',
        ])
        const registry = world.settingValues.sephrastoRegelwerke
        expect(registry[IDS.krokodilRef].packIds.vorteile).toBe('world.krokodil-vorteile')
        expect(registry[otherRef].packIds.vorteile).toBe('world.krokodil-bbbbbbbb-vorteile')
    })

    it('moves an actor the sync placed and leaves one that was moved by hand', async () => {
        const { folder } = await importGroup()
        const manifest = rawManifest()
        manifest.charaktere[0].ordner = 'Helden/Krieger'
        manifest.charaktere[1].ordner = 'Helden'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        const elsewhere = world.makeFolder({ name: 'Eigener Ordner' })
        byName('Alrik').folder = { id: elsewhere.id }

        const plan = await prepareGroupUpdate(folder, { force: true })
        const summary = await applyGroupPlan(plan, { selectedKeys: SELECT_ALL })

        const krieger = world.folders.find((entry) => entry.name === 'Krieger')
        expect(byName('Test').folder.id).toBe(krieger.id)
        expect(getLink(byName('Test'))).toMatchObject({
            ordner: 'Helden/Krieger',
            ordnerId: krieger.id,
        })
        expect(byName('Alrik').folder.id).toBe(elsewhere.id)
        expect(summary.nichtVerschoben).toEqual(['Alrik'])
        world.folders.forEach((entry) => expect(entry.delete).not.toHaveBeenCalled())
    })

    it('joins folders below the allowed depth and names the path', async () => {
        const manifest = rawManifest()
        manifest.charaktere[0].ordner = 'A/B/C/D'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-1"' } })

        const { summary } = await importGroup()

        expect(world.folders.map((entry) => entry.name)).toEqual([
            'Die Krokodile',
            'A',
            'B',
            'C / D',
        ])
        expect(summary.ordnerGekuerzt).toEqual(['A/B/C/D'])
    })

    it('reports a removed character and does not delete its actor', async () => {
        const { folder } = await importGroup()
        const manifest = rawManifest()
        manifest.charaktere.splice(1, 1)
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })

        const plan = await prepareGroupUpdate(folder)
        const summary = await applyGroupPlan(plan, { selectedKeys: [] })

        expect(summary.entfernt).toEqual(['Alrik'])
        expect(byName('Alrik')).toBeDefined()
    })

    it('keeps an image chosen in Foundry and records the new ETag', async () => {
        const { folder } = await importGroup()
        const test = byName('Test')
        test.img = 'worlds/welt/eigenes-portrait.png'
        const manifest = rawManifest()
        manifest.charaktere[0].portrait_etag = '"portrait-2"'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        const uploads = world.filePicker.upload.mock.calls.length

        const plan = await prepareGroupUpdate(folder)
        const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.test] })

        expect(test.img).toBe('worlds/welt/eigenes-portrait.png')
        expect(world.filePicker.upload.mock.calls.length).toBe(uploads)
        expect(summary.bilderFremd).toEqual(['Test'])
        expect(getLink(test).portraitEtag).toBe('"portrait-2"')
    })

    it('never changes ownership', async () => {
        const { folder } = await importGroup()
        const plan = await prepareGroupUpdate(folder, { force: true })
        await applyGroupPlan(plan, { selectedKeys: SELECT_ALL, parts: ALL_PARTS })

        expect(JSON.stringify(world.actors.flatMap((actor) => actor.updates))).not.toContain(
            'ownership',
        )
        expect(Actor.create.mock.calls.every(([data]) => data.ownership === undefined)).toBe(true)
    })
})

describe('creature update', () => {
    let folder
    let kreatur

    /** A changed creature on the server: other values, one attack less. */
    function serveChangedCreature() {
        const manifest = rawManifest()
        manifest.charaktere[2].aktualisiert_am = '2026-12-02T08:00:00+00:00'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        world.serve(CREATURE_URL, {
            body: creatureFile((creature) => {
                creature.name = 'Sumpfkrokodil-Alpha'
                creature.werte = { WS: 11, MR: 14, INI: 3, AsP: 20 }
                creature.angriffe = creature.angriffe.slice(0, 1)
            }),
        })
    }

    beforeEach(async () => {
        install()
        ;({ folder } = await importGroup({ selectedKeys: WITH_CREATURE }))
        kreatur = byName('Sumpfkrokodil')
    })
    afterEach(uninstallWorld)

    it('lists an unchanged creature as unverändert', async () => {
        const plan = await prepareGroupUpdate(folder, { force: true })

        expect(plan.rows.find((row) => row.key === IDS.kreatur)).toMatchObject({
            status: STATUS.UNVERAENDERT,
            actorId: kreatur.id,
        })
    })

    it('replaces values and imported items, and keeps play state and hand-added items', async () => {
        kreatur.system.gesundheit = { wunden: 2, erschoepfung: 1 }
        kreatur.system.energien.asp.value = 5
        await kreatur.createEmbeddedDocuments('Item', [{ name: 'Von Hand', type: 'eigenschaft' }])
        serveChangedCreature()

        const plan = await prepareGroupUpdate(folder)
        const row = plan.rows.find((entry) => entry.key === IDS.kreatur)
        const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.kreatur] })

        expect(row).toMatchObject({ status: STATUS.AKTUALISIERT, gruende: ['werte'] })
        expect(kreatur.name).toBe('Sumpfkrokodil-Alpha')
        expect(kreatur.system.kampfwerte.ws).toBe(11)
        expect(kreatur.system.energien.asp).toMatchObject({ max: 20, value: 5 })
        expect(kreatur.system.gesundheit).toEqual({ wunden: 2, erschoepfung: 1 })
        expect(itemNames(kreatur, 'angriff')).toEqual(['Biss'])
        // Foundry does not keep the order of a batch, so no batch is sent.
        expect(
            kreatur.createEmbeddedDocuments.mock.calls.every(([, list]) => list.length === 1),
        ).toBe(true)
        expect(itemNames(kreatur, 'eigenschaft')).toContain('Von Hand')
        expect(
            itemNames(kreatur, 'eigenschaft').filter((name) => name === 'Astralsinn'),
        ).toHaveLength(1)
        expect(getLink(kreatur).aktualisiertAm).toBe('2026-12-02T08:00:00+00:00')
        expect(summary.aktualisiert).toEqual(['Sumpfkrokodil-Alpha'])
        expect(Actor.create).toHaveBeenCalledTimes(3)
    })

    it('creates the new items before it removes the old ones', async () => {
        const order = []
        const create = kreatur.createEmbeddedDocuments
        const remove = kreatur.deleteEmbeddedDocuments
        kreatur.createEmbeddedDocuments = jest.fn(async (...args) => {
            order.push('create')
            return create(...args)
        })
        kreatur.deleteEmbeddedDocuments = jest.fn(async (...args) => {
            order.push('delete')
            return remove(...args)
        })
        serveChangedCreature()

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: [IDS.kreatur] })

        expect(order.length).toBeGreaterThan(1)
        expect(order.indexOf('delete')).toBe(order.length - 1)
        expect(itemNames(kreatur, 'angriff')).toEqual(['Biss'])
    })

    it('caps the current energy at a lowered maximum', async () => {
        serveChangedCreature()

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: [IDS.kreatur] })

        expect(kreatur.system.energien.asp).toMatchObject({ max: 20, value: 20 })
    })

    it('leaves the creature as it is and listed as changed without "Werte und Fähigkeiten"', async () => {
        serveChangedCreature()
        const items = kreatur.items.length

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, {
            selectedKeys: [IDS.kreatur],
            parts: { werte: false, ausruestung: true, notizen: true, bilder: true },
        })

        expect(kreatur.name).toBe('Sumpfkrokodil')
        expect(kreatur.system.kampfwerte.ws).toBe(9)
        expect(kreatur.items).toHaveLength(items)
        expect(getLink(kreatur).aktualisiertAm).toBe('2026-11-28T12:00:00+00:00')
    })

    it('keeps an image someone chose for the creature, and replaces another type icon', async () => {
        const manifest = rawManifest()
        const base = `https://sephrasto.de/api/sammlungs-link/testtoken/charaktere/${IDS.kreatur}`
        Object.assign(manifest.charaktere[2], {
            portrait_url: `${base}/portrait.webp`,
            portrait_etag: '"k-portrait-1"',
            token_url: `${base}/token.webp`,
            token_etag: '"k-token-1"',
        })
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        world.serve(`${base}/portrait.webp`, { body: 'portrait' })
        world.serve(`${base}/token.webp`, { body: 'token' })
        kreatur.img = 'worlds/welt/mein-krokodil.png'
        kreatur.prototypeToken.texture.src =
            'systems/Ilaris/assets/images/token/kreaturentypen/untot.png'

        const plan = await prepareGroupUpdate(folder)
        const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.kreatur] })

        expect(kreatur.img).toBe('worlds/welt/mein-krokodil.png')
        expect(kreatur.prototypeToken.texture.src).toBe(
            `worlds/welt/sephrasto/${IDS.kreatur}-token.webp?v=k-token-1`,
        )
        expect(summary.bilderFremd).toEqual(['Sumpfkrokodil'])
    })

    it('adopts an unlinked creature of the same name, never a hero', async () => {
        uninstallWorld()
        install()
        ;({ folder } = await importGroup())
        const hero = world.makeActor({ name: 'Sumpfkrokodil', folder: folder.id })
        const creature = world.makeActor({
            name: 'Sumpfkrokodil',
            type: 'kreatur',
            folder: folder.id,
            items: [{ name: 'Eigener Angriff', type: 'angriff' }],
        })

        const plan = await prepareGroupUpdate(folder, { force: true })
        const row = plan.rows.find((entry) => entry.key === IDS.kreatur)
        const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.kreatur] })

        expect(row).toMatchObject({ status: STATUS.VERKNUEPFEN, actorId: creature.id })
        expect(getLink(hero)).toBeNull()
        expect(getLink(creature)).toMatchObject({ quelle: 'gruppe', charakterId: IDS.kreatur })
        expect(itemNames(creature, 'angriff')).toEqual([
            'Eigener Angriff',
            'Biss',
            'Schlammspucken',
        ])
        expect(summary.verknuepft).toEqual(['Sumpfkrokodil'])
    })

    describe('by an owner', () => {
        const player = { isGM: false, can: jest.fn(() => false) }
        beforeEach(() => Object.assign(game.user, player))

        it('updates an owned creature without a rule-set check or further permissions', async () => {
            kreatur.system.gesundheit = { wunden: 1 }
            serveChangedCreature()
            const settingWrites = game.settings.set.mock.calls.length

            const plan = await prepareActorUpdate(kreatur)
            const summary = await applyActorUpdate(plan, { parts: plan.parts })

            expect(canUpdate(kreatur)).toBe(true)
            expect(plan).toMatchObject({ art: 'gruppe', gruende: ['werte'], canUpload: false })
            expect(kreatur.system.kampfwerte.ws).toBe(11)
            expect(kreatur.system.gesundheit).toEqual({ wunden: 1 })
            expect(itemNames(kreatur, 'angriff')).toEqual(['Biss'])
            expect(getLink(kreatur).aktualisiertAm).toBe('2026-12-02T08:00:00+00:00')
            expect(summary.aktualisiert).toEqual(['Sumpfkrokodil-Alpha'])
            expect(Actor.create).toHaveBeenCalledTimes(3)
            expect(game.settings.set.mock.calls.length).toBe(settingWrites)
        })

        it('is not offered for a creature without a group link or one the user does not own', () => {
            const loose = world.makeActor({ name: 'Wolf', type: 'kreatur' })
            const foreign = world.makeActor({
                name: 'Fremd',
                type: 'kreatur',
                isOwner: false,
                flags: { ilaris: { sephrasto: getLink(kreatur) } },
            })

            expect(canUpdate(loose)).toBe(false)
            expect(canUpdate(foreign)).toBe(false)
        })

        it('stops when the creature left the group', async () => {
            const manifest = rawManifest()
            manifest.charaktere = manifest.charaktere.slice(0, 2)
            world.serve(MANIFEST_URL, { body: manifest })

            const error = await failure(prepareActorUpdate(kreatur))

            expect(error.message).toBe('Diese Kreatur ist nicht mehr Teil der Gruppe.')
        })
    })
})

describe('owner update', () => {
    const player = { isGM: false, can: jest.fn(() => false) }
    let test

    /** A world as a group import left it, then seen by an owning player. */
    async function importedAsPlayer({ packs = [] } = {}) {
        install({ rulePacks: packs })
        await importGroup()
        Object.assign(game.user, player)
        test = byName('Test')
        return test
    }

    afterEach(uninstallWorld)

    it('updates the values of an owned actor without further permissions', async () => {
        await importedAsPlayer({
            packs: Object.values(KROKODIL_PACK_IDS).map((id) => createPack(id)),
        })
        const manifest = rawManifest()
        manifest.charaktere[0].aktualisiert_am = '2026-12-02T08:00:00+00:00'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        world.serve(manifest.charaktere[0].xml_url, { body: characterXml('Test', '<MU>5</MU>') })
        const settingWrites = game.settings.set.mock.calls.length

        const plan = await prepareActorUpdate(test)
        const summary = await applyActorUpdate(plan, { parts: plan.parts })

        expect(canUpdate(test)).toBe(true)
        expect(plan.gruende).toEqual(['werte'])
        expect(test.system.attribute.MU.wert).toBe(5)
        expect(getLink(test).aktualisiertAm).toBe('2026-12-02T08:00:00+00:00')
        expect(summary.aktualisiert).toEqual(['Test'])
        expect(Actor.create).toHaveBeenCalledTimes(2)
        expect(game.settings.set.mock.calls.length).toBe(settingWrites)
    })

    it('keeps wounds and current energy', async () => {
        // The character bought no AsP: its 8 AsP come from the Vorteil alone.
        const zauberer = {
            name: 'Zauberer I',
            type: 'vorteil',
            effects: [{ changes: [{ key: 'system.abgeleitete.asp', value: 8 }] }],
        }
        install({
            rulePacks: Object.values(KROKODIL_PACK_IDS).map((id) =>
                createPack(id, id === KROKODIL_PACK_IDS.vorteile ? [zauberer] : []),
            ),
        })
        const xmlUrl = rawManifest().charaktere[0].xml_url
        world.serve(xmlUrl, { body: characterXml('Test', '<Vorteil name="Zauberer I"/>') })
        await importGroup()
        Object.assign(game.user, player)
        test = byName('Test')
        expect(test.system.abgeleitete.asp_stern).toBe(8)
        test.system.gesundheit = { wunden: 3, erschoepfung: 2 }
        test.system.schips = { schips_stern: 1 }
        test.system.abgeleitete.asp_stern = 7

        const plan = await prepareActorUpdate(test)
        await applyActorUpdate(plan, { parts: plan.parts })

        expect(test.system.gesundheit).toEqual({ wunden: 3, erschoepfung: 2 })
        expect(test.system.schips.schips_stern).toBe(1)
        expect(test.system.abgeleitete.asp_stern).toBe(7)
    })

    it('does not attempt an upload without FILES_UPLOAD and says whom to ask', async () => {
        await importedAsPlayer({
            packs: Object.values(KROKODIL_PACK_IDS).map((id) => createPack(id)),
        })
        const manifest = rawManifest()
        manifest.charaktere[0].portrait_etag = '"portrait-2"'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        const uploads = world.filePicker.upload.mock.calls.length
        const image = test.img

        const plan = await prepareActorUpdate(test)
        const summary = await applyActorUpdate(plan, { parts: { ...plan.parts, bilder: true } })

        expect(plan.canUpload).toBe(false)
        expect(plan.parts.bilder).toBe(false)
        expect(world.filePicker.upload.mock.calls.length).toBe(uploads)
        expect(world.fetchedUrls().filter((url) => url.endsWith('portrait.webp'))).toHaveLength(1)
        expect(test.img).toBe(image)
        expect(summary.hinweise).toContain(MESSAGES.noUploadPermission)
        // The change stays visible for the game master's next group update.
        expect(getLink(test).portraitEtag).toBe('"portrait-1"')
    })

    it('says nothing about images when none changed', async () => {
        await importedAsPlayer({
            packs: Object.values(KROKODIL_PACK_IDS).map((id) => createPack(id)),
        })

        const plan = await prepareActorUpdate(test)
        const summary = await applyActorUpdate(plan, { parts: plan.parts })

        expect(summary.hinweise).not.toContain(MESSAGES.noUploadPermission)
    })

    it('uploads images for an owner who holds FILES_UPLOAD', async () => {
        await importedAsPlayer({
            packs: Object.values(KROKODIL_PACK_IDS).map((id) => createPack(id)),
        })
        game.user.can = jest.fn((permission) => permission === 'FILES_UPLOAD')
        const manifest = rawManifest()
        manifest.charaktere[0].portrait_etag = '"portrait-2"'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })

        const plan = await prepareActorUpdate(test)
        await applyActorUpdate(plan, { parts: plan.parts })

        expect(test.img).toBe(`worlds/welt/sephrasto/${IDS.test}-portrait.webp?v=portrait-2`)
        expect(getLink(test).portraitEtag).toBe('"portrait-2"')
    })

    // Foundry lets only an Assistant GM or above create a folder, whatever the
    // user's file permissions are, and answers everyone else with an error.
    it.each([
        ['may upload only', (permission) => permission === 'FILES_UPLOAD'],
        ['may upload and browse files', () => true],
    ])('uploads without creating the folder when the owner %s', async (label, can) => {
        await importedAsPlayer({
            packs: Object.values(KROKODIL_PACK_IDS).map((id) => createPack(id)),
        })
        world.filePicker.createDirectory.mockClear()
        world.filePicker.createDirectory.mockRejectedValue(
            new Error('You may not create directories in this location'),
        )
        game.user.can = jest.fn(can)
        const manifest = rawManifest()
        manifest.charaktere[0].portrait_etag = '"portrait-2"'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })

        const plan = await prepareActorUpdate(test)
        const summary = await applyActorUpdate(plan, { parts: plan.parts })

        expect(world.filePicker.createDirectory).not.toHaveBeenCalled()
        expect(summary.fehler).toEqual([])
        expect(test.img).toBe(`worlds/welt/sephrasto/${IDS.test}-portrait.webp?v=portrait-2`)
    })

    it('stops before any write when the rule-set version is not in the world', async () => {
        await importedAsPlayer({
            packs: Object.values(KROKODIL_PACK_IDS).map((id) => createPack(id)),
        })
        const manifest = rawManifest()
        manifest.regelwerke[1].version = 4
        manifest.charaktere[0].regelwerk.version = 4
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        const writes = test.update.mock.calls.length

        const error = await failure(prepareActorUpdate(test))

        expect(error.code).toBe('rules-missing')
        expect(error.message).toBe(
            'Das Regelwerk „Krokodil“ (Version 4) ist in dieser Welt noch nicht vorhanden. Bitte deine SL, die Gruppe zu aktualisieren.',
        )
        expect(test.update.mock.calls.length).toBe(writes)
    })

    it('stops before any write when a rule pack is not readable', async () => {
        await importedAsPlayer({
            packs: Object.values(KROKODIL_PACK_IDS).map((id) =>
                createPack(id, [], { readable: id !== 'world.krokodil-vorteile' }),
            ),
        })
        const writes = test.update.mock.calls.length

        const error = await failure(prepareActorUpdate(test))

        expect(error.code).toBe('pack-unreadable')
        expect(error.message).toContain('world.krokodil-vorteile')
        expect(test.update.mock.calls.length).toBe(writes)
    })

    it('stops when the character left the group', async () => {
        await importedAsPlayer()
        const manifest = rawManifest()
        manifest.charaktere.shift()
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })

        const error = await failure(prepareActorUpdate(test))

        expect(error.message).toBe('Dieser Charakter ist nicht mehr Teil der Gruppe.')
    })

    it('is not offered for an actor the user does not own', async () => {
        await importedAsPlayer()
        test.isOwner = false

        expect(canUpdate(test)).toBe(false)
        expect((await failure(prepareActorUpdate(test))).code).toBe('forbidden')
    })

    it('reports an invalid or revoked link', async () => {
        await importedAsPlayer()
        world.serve(MANIFEST_URL, { status: 404 })

        const error = await failure(prepareActorUpdate(test))

        expect(error.message).toBe('Link ungültig oder widerrufen.')
    })
})

describe('rule sets of a group', () => {
    const OVERLAY_URL = rawManifest().regelwerke[1].hausregeln_url
    const DATABASE_URL = rawManifest().regelwerke[1].url
    const registryEntry = () => world.settingValues.sephrastoRegelwerke[IDS.krokodilRef]

    /** The manifest with the fixture rule set at another version. */
    function bumped(version) {
        const manifest = rawManifest()
        const ruleSet = manifest.regelwerke[1]
        ruleSet.version = version
        ruleSet.url = ruleSet.url.replace('/3.xml', `/${version}.xml`)
        ruleSet.hausregeln_url = ruleSet.hausregeln_url.replace('/3/', `/${version}/`)
        manifest.charaktere[0].regelwerk.version = version
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: `"manifest-v${version}"` } })
        world.serve(ruleSet.hausregeln_url, { body: '<Datenbank/>' })
        return manifest
    }

    const importResult = (overrides = {}) => ({
        success: true,
        results: { updated: [], created: [], deleted: [], kept: [], errors: [] },
        packIds: { ...KROKODIL_PACK_IDS },
        ...overrides,
    })

    beforeEach(() => install())
    afterEach(uninstallWorld)

    it('fetches what the house rules change, not the complete database', async () => {
        await importGroup()

        expect(world.fetchedUrls()).toContain(OVERLAY_URL)
        expect(world.fetchedUrls()).not.toContain(DATABASE_URL)
    })

    it('fetches the complete database when the manifest names no house-rule file', async () => {
        const manifest = rawManifest()
        manifest.regelwerke[1].hausregeln_url = null
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-1"' } })

        await importGroup()

        expect(world.fetchedUrls()).toContain(DATABASE_URL)
    })

    it('records only the name of a rule set whose compendium could not be created', async () => {
        ruleImport.mockResolvedValueOnce(
            importResult({
                results: {
                    updated: [],
                    created: [],
                    deleted: [],
                    kept: [],
                    errors: [{ type: 'pack', name: 'Vorteile', error: 'nicht erlaubt' }],
                },
            }),
        )

        const { summary } = await importGroup()

        // No version: the rule set counts as missing. The name is kept, so
        // the next attempt writes into the same compendiums.
        expect(registryEntry()).toEqual({
            version: null,
            name: 'Krokodil',
            packIds: {},
            unvollstaendig: true,
        })
        expect(summary.ausstehend).toContain('Test')
        expect(summary.erstellt).toEqual(['Alrik'])
        expect(summary.regelwerke).toEqual([{ name: 'Krokodil (Version 3)', status: 'fehler' }])
        expect(summary.fehler[0].message).toContain('Vorteile')
    })

    it('imports a rule set again after entries failed, and says which', async () => {
        ruleImport.mockImplementationOnce(async () => {
            for (const id of Object.values(KROKODIL_PACK_IDS)) {
                world.packMap.set(id, createPack(id))
            }
            return importResult({
                results: {
                    updated: [],
                    created: [],
                    deleted: [],
                    kept: [],
                    errors: [{ type: 'item', name: 'Zäh', error: 'kaputt' }],
                },
            })
        })

        const { summary, folder } = await importGroup()
        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: [] })

        // The characters of the rule set are imported: only single entries failed.
        expect(summary.erstellt).toEqual(['Test', 'Alrik'])
        expect(summary.fehler[0].message).toContain('Zäh')
        expect(fetch.mock.calls.at(-2)[1].headers).toEqual({})
        expect(plan.ruleSets.find((rule) => rule.ref === IDS.krokodilRef).status).toBe(
            'unvollstaendig',
        )
        expect(ruleImport).toHaveBeenCalledTimes(2)
        expect(registryEntry()).toEqual({
            version: 3,
            name: 'Krokodil',
            packIds: KROKODIL_PACK_IDS,
        })
    })

    it('imports a rule set again when one of its compendiums was deleted', async () => {
        const { folder } = await importGroup()
        world.packMap.delete('world.krokodil-vorteile')

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: [] })

        expect(plan.ruleSets.find((rule) => rule.ref === IDS.krokodilRef).status).toBe(
            'unvollstaendig',
        )
        expect(ruleImport).toHaveBeenCalledTimes(2)
    })

    it('leaves a pack alone that the game master removed from the settings', async () => {
        const { folder } = await importGroup()
        await game.settings.set('Ilaris', 'talentePacks', '["Ilaris.talente"]')
        bumped(4)

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: [IDS.test] })

        expect(registryEntry().version).toBe(4)
        expect(JSON.parse(world.settingValues.talentePacks)).toEqual(['Ilaris.talente'])
    })

    it('gives the manoeuvres of the house rules the automation of the system', async () => {
        const updateDocuments = jest.fn(async () => [])
        const manoeuvres = (id, entries) =>
            Object.assign(createPack(id, entries), {
                getDocuments: async () => entries,
                documentClass: { updateDocuments },
            })
        const systemEntry = {
            name: 'Wuchtschlag',
            type: 'manoever',
            system: {
                probe: 'AT -X',
                gruppe: 0,
                input: { field: 'NUMBER', max: 8 },
                modifications: [{ type: 'ATTACK' }, { type: 'DAMAGE' }],
            },
        }
        world.packMap.set('Ilaris.manover', manoeuvres('Ilaris.manover', [systemEntry]))
        ruleImport.mockImplementationOnce(async () => {
            const entry = {
                _id: 'wucht',
                name: 'Wuchtschlag',
                type: 'manoever',
                system: {
                    probe: 'AT -X',
                    gruppe: 0,
                    input: { label: 'Number', field: 'NUMBER' },
                    modifications: [
                        {
                            type: 'ATTACK',
                            value: 1,
                            operator: 'SUBTRACT',
                            affectedByInput: true,
                            target: '',
                        },
                    ],
                },
                flags: { ilaris: { ruleImport: true } },
            }
            world.packMap.set(
                'world.krokodil-manoever',
                manoeuvres('world.krokodil-manoever', [entry]),
            )
            return importResult({
                packIds: { ...KROKODIL_PACK_IDS, manoever: 'world.krokodil-manoever' },
            })
        })

        await importGroup()

        const [[updates, options]] = updateDocuments.mock.calls
        expect(options).toEqual({ pack: 'world.krokodil-manoever' })
        expect(updates).toEqual([
            expect.objectContaining({
                _id: 'wucht',
                system: expect.objectContaining({
                    modifications: [{ type: 'ATTACK' }, { type: 'DAMAGE' }],
                }),
            }),
        ])
        expect(JSON.parse(world.settingValues.manoeverPacks)).toContain('world.krokodil-manoever')
    })

    it('names what the house rules hold that Foundry does not take over', async () => {
        world.serve(OVERLAY_URL, {
            body: '<Datenbank><Einstellung name="Basis Energie">8</Einstellung><Remove name="Hammerschlag" typ="Regel"/></Datenbank>',
        })

        const { summary } = await importGroup()

        expect(summary.hinweise).toContainEqual(
            expect.stringContaining(
                'die Foundry nicht übernimmt: 1 entfernter Eintrag (Hammerschlag); 1 Einstellung (Basis Energie).',
            ),
        )
    })

    it('wires a compendium that a new version adds', async () => {
        const { folder } = await importGroup()
        await game.settings.set('Ilaris', 'talentePacks', '[]')
        bumped(4)
        ruleImport.mockImplementationOnce(async () => {
            world.packMap.set('world.krokodil-waffen', createPack('world.krokodil-waffen'))
            return importResult({
                packIds: { ...KROKODIL_PACK_IDS, waffen: 'world.krokodil-waffen' },
            })
        })

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: [IDS.test] })

        expect(JSON.parse(world.settingValues.waffenPacks)).toEqual(['world.krokodil-waffen'])
        expect(JSON.parse(world.settingValues.talentePacks)).toEqual([])
    })

    it('wires the packs on the next run when a pack setting could not be written', async () => {
        const write = game.settings.set
        let failOnce = true
        game.settings.set = jest.fn(async (scope, key, value) => {
            if (key === 'vorteilePacks' && failOnce) {
                failOnce = false
                throw new Error('Verbindung unterbrochen')
            }
            return write(scope, key, value)
        })

        const { folder, summary } = await importGroup()
        expect(summary.regelwerke.map((entry) => entry.status)).toEqual(['fehler'])
        expect(world.settingValues.sephrastoRegelwerke[IDS.krokodilRef].unvollstaendig).toBe(true)

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: plan.rows.map((row) => row.key) })

        expect(JSON.parse(world.settingValues.vorteilePacks)).toContain('world.krokodil-vorteile')
        expect(world.settingValues.sephrastoRegelwerke[IDS.krokodilRef].unvollstaendig).toBe(
            undefined,
        )
    })

    it('does not go back to an older version another group still uses', async () => {
        const { folder } = await importGroup()
        world.settingValues.sephrastoRegelwerke[IDS.krokodilRef].version = 5

        const plan = await prepareGroupUpdate(folder, { force: true })
        await applyGroupPlan(plan, { selectedKeys: [] })

        expect(plan.ruleSets.find((rule) => rule.ref === IDS.krokodilRef).status).toBe('aktuell')
        expect(ruleImport).toHaveBeenCalledTimes(1)
        expect(registryEntry().version).toBe(5)
    })

    it('does not go back to an older version to repair an incomplete rule set', async () => {
        const { folder } = await importGroup()
        world.settingValues.sephrastoRegelwerke[IDS.krokodilRef].version = 5
        world.packMap.delete('world.krokodil-vorteile')

        const plan = await prepareGroupUpdate(folder, { force: true })
        await applyGroupPlan(plan, { selectedKeys: [] })

        expect(plan.ruleSets.find((rule) => rule.ref === IDS.krokodilRef).status).toBe('aktuell')
        expect(ruleImport).toHaveBeenCalledTimes(1)
        expect(registryEntry().version).toBe(5)
    })

    it('imports a rule set under the same name again after its first import failed', async () => {
        ruleImport.mockImplementationOnce(async () => {
            world.packMap.set('world.krokodil-vorteile', createPack('world.krokodil-vorteile'))
            return importResult({
                results: {
                    updated: [],
                    created: [],
                    deleted: [],
                    kept: [],
                    errors: [{ type: 'pack', name: 'Talente', error: 'nicht erlaubt' }],
                },
            })
        })

        const { folder } = await importGroup()
        const plan = await prepareGroupUpdate(folder)
        const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.test] })

        expect(plan.ruleSets.find((rule) => rule.ref === IDS.krokodilRef).status).toBe('neu')
        expect(ruleImport.mock.calls[1][0].name).toBe('Krokodil.xml')
        expect(registryEntry()).toEqual({
            version: 3,
            name: 'Krokodil',
            packIds: KROKODIL_PACK_IDS,
        })
        expect(summary.regelwerke).toEqual([{ name: 'Krokodil (Version 3)', status: 'importiert' }])
        expect(summary.erstellt).toEqual(['Test'])
    })

    // A world may hold base-rule compendiums an earlier state of this sync
    // imported on request. They are left alone and never used.
    it('answers "nothing changed" whatever base-rule compendiums the world holds', async () => {
        const { folder } = await importGroup({ selectedKeys: WITH_CREATURE })
        world.settingValues.sephrastoRegelwerke.ilaris = {
            version: null,
            name: 'Ilaris',
            packIds: { vorteile: 'world.ilaris-vorteile' },
        }

        const again = await prepareGroupUpdate(folder)

        expect(again.status).toBe('unchanged')
    })

    it('resolves a base-rule character in the configured compendiums only', async () => {
        world.packMap.set('world.ilaris-vorteile', createPack('world.ilaris-vorteile'))
        await game.settings.set('Ilaris', 'sephrastoRegelwerke', {
            ilaris: {
                version: null,
                name: 'Ilaris',
                packIds: { vorteile: 'world.ilaris-vorteile' },
            },
        })
        const create = jest.spyOn(XmlCharacterImporter.prototype, 'createActorFromCharacterData')

        await importGroup()

        const orders = Object.fromEntries(
            create.mock.calls.map(([, options]) => [options.fileName, options.packOrder]),
        )
        create.mockRestore()
        expect(orders.Alrik).toEqual([])
        expect(orders.Test).toContain('world.krokodil-vorteile')
    })

    it('gives a rule set its own compendiums when a manual import used the name', async () => {
        world.packMap.set('world.krokodil-vorteile', createPack('world.krokodil-vorteile'))

        await importGroup()

        expect(ruleImport.mock.calls[0][0].name).toBe('Krokodil aaaaaaaa.xml')
    })

    it('tells an owner that a compendium of the rule set is gone', async () => {
        await importGroup()
        world.packMap.delete('world.krokodil-vorteile')
        Object.assign(game.user, { isGM: false, can: jest.fn(() => false) })

        const error = await failure(prepareActorUpdate(byName('Test')))

        expect(error.code).toBe('rules-missing')
        expect(error.message).toBe(
            'Dem Regelwerk „Krokodil“ fehlt in dieser Welt ein Kompendium. Bitte deine SL, die Gruppe zu aktualisieren.',
        )
    })
})

describe('a group that is already in the world', () => {
    const NEW_URL = MANIFEST_URL.replace('testtoken', 'neuertoken')

    /** The group as a regenerated sync link serves it. */
    function serveUnderNewLink(change = () => {}) {
        const manifest = JSON.parse(
            JSON.stringify(rawManifest()).replaceAll('/testtoken', '/neuertoken'),
        )
        change(manifest)
        world.serve(NEW_URL, { body: manifest, headers: { ETag: '"manifest-neu"' } })
        for (const entry of manifest.charaktere) {
            if (entry.xml_url) world.serve(entry.xml_url, { body: characterXml(entry.name) })
            if (entry.json_url) {
                world.serve(entry.json_url, { body: fixtureText('sumpfkrokodil.kreatur.json') })
            }
            if (entry.portrait_url) world.serve(entry.portrait_url, { body: 'portrait' })
            if (entry.token_url) world.serve(entry.token_url, { body: 'token' })
        }
        return manifest
    }

    beforeEach(() => install())
    afterEach(uninstallWorld)

    it('finds the group under the older form of its link', async () => {
        const { folder } = await importGroup()

        const plan = await prepareGroupImport(
            MANIFEST_URL.replace('/sammlungs-link/', '/gruppen-link/'),
        )

        expect(plan).toEqual({ status: 'exists', folder })
    })

    it('moves the group to a regenerated link instead of importing it twice', async () => {
        const { folder } = await importGroup({ selectedKeys: WITH_CREATURE })
        serveUnderNewLink()

        const plan = await prepareGroupImport(NEW_URL)
        const summary = await applyGroupPlan(plan, {
            selectedKeys: plan.rows.filter((row) => row.selected).map((row) => row.key),
        })

        expect(plan.folder).toBe(folder)
        expect(plan.ersetzterLink).toBe(true)
        expect(plan.rows.map((row) => row.status)).toEqual([
            STATUS.UNVERAENDERT,
            STATUS.UNVERAENDERT,
            STATUS.UNVERAENDERT,
        ])
        expect(Actor.create).toHaveBeenCalledTimes(3)
        expect(world.folders.filter((entry) => getLink(entry))).toEqual([folder])
        expect(getLink(folder).manifestUrl).toBe(NEW_URL)
        expect(world.actors.map((actor) => getLink(actor).manifestUrl)).toEqual([
            NEW_URL,
            NEW_URL,
            NEW_URL,
        ])
        expect(summary.hinweise).toContain(MESSAGES.linkReplaced)
        // Nothing points at the old link any more: the next update is a plain one.
        const again = await prepareGroupUpdate(folder)
        expect(again.status).toBe('unchanged')
    })

    it('moves the folder to the new link before the actors', async () => {
        const { folder } = await importGroup({ selectedKeys: WITH_CREATURE })
        serveUnderNewLink()
        const actor = byName('Test')
        const update = actor.update.bind(actor)
        const folderLinks = []
        actor.update = async (...args) => {
            folderLinks.push(getLink(folder).manifestUrl)
            return update(...args)
        }

        const plan = await prepareGroupImport(NEW_URL)
        await applyGroupPlan(plan, { selectedKeys: [] })

        // A run that is cut off must not leave the folder on the revoked link.
        expect(folderLinks[0]).toBe(NEW_URL)
    })

    it('does not move a group to a link on another server', async () => {
        const { folder } = await importGroup()
        const foreign = JSON.parse(
            JSON.stringify(rawManifest()).replaceAll(
                'https://sephrasto.de',
                'https://evil.example',
            ),
        )
        const foreignUrl = MANIFEST_URL.replace('https://sephrasto.de', 'https://evil.example')
        world.serve(foreignUrl, { body: foreign, headers: { ETag: '"manifest-fremd"' } })

        const plan = await prepareGroupImport(foreignUrl)

        expect(plan.folder).toBeNull()
        expect(plan.ersetzterLink).toBeFalsy()
        expect(getLink(folder).manifestUrl).toBe(MANIFEST_URL)
    })

    it('imports another group of the same name as a group of its own', async () => {
        await importGroup()
        serveUnderNewLink((manifest) => {
            manifest.charaktere = manifest.charaktere.slice(0, 1)
            manifest.charaktere[0].id = '55555555-5555-4555-8555-555555555555'
        })

        const plan = await prepareGroupImport(NEW_URL)

        expect(plan.folder).toBeNull()
        expect(plan.ersetzterLink).toBeFalsy()
        expect(plan.rows[0].status).toBe(STATUS.NEU)
    })

    it('does not take a group with other characters for a renamed link', async () => {
        await importGroup()
        serveUnderNewLink((manifest) => {
            manifest.gruppe = 'Andere Runde'
        })

        const plan = await prepareGroupImport(NEW_URL)

        expect(plan.folder).toBeNull()
    })

    it('adopts the linked actors again when the folder of the group was deleted', async () => {
        const { folder } = await importGroup()
        world.folders.splice(world.folders.indexOf(folder), 1)

        const plan = await prepareGroupImport(MANIFEST_URL)
        await applyGroupPlan(plan, {
            selectedKeys: plan.rows.filter((row) => row.selected).map((row) => row.key),
        })

        expect(plan.rows.slice(0, 2).map((row) => row.status)).toEqual([
            STATUS.UNVERAENDERT,
            STATUS.UNVERAENDERT,
        ])
        expect(world.actors.filter((actor) => actor.type === 'held')).toHaveLength(2)
    })

    it('does not store the ETag while an image change waits for the image part', async () => {
        const { folder } = await importGroup({ selectedKeys: WITH_CREATURE })
        const manifest = rawManifest()
        manifest.charaktere[0].portrait_etag = '"portrait-2"'
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })

        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, {
            selectedKeys: [IDS.test],
            parts: { werte: true, ausruestung: true, notizen: true, bilder: false },
        })

        expect(getLink(folder).manifestEtag).toBeNull()
        const again = await prepareGroupUpdate(folder)
        expect(again.rows[0]).toMatchObject({ status: STATUS.AKTUALISIERT, gruende: ['portrait'] })
    })

    it('does not apply a character file to an actor that is a creature', async () => {
        const { folder } = await importGroup({ selectedKeys: WITH_CREATURE })
        const creature = byName('Sumpfkrokodil')
        await byName('Alrik').update({ 'flags.ilaris.sephrasto': null })
        await creature.update({
            'flags.ilaris.sephrasto.charakterId': IDS.alrik,
            'flags.ilaris.sephrasto.aktualisiertAm': null,
        })
        const writes = creature.update.mock.calls.length

        const plan = await prepareGroupUpdate(folder)
        const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.alrik] })

        expect(summary.fehler).toEqual([
            { name: 'Alrik', message: 'Der verknüpfte Akteur ist kein Charakter.' },
        ])
        expect(creature.update.mock.calls.length).toBe(writes)
    })

    describe('update of one actor', () => {
        it('is refused when no group folder of the world carries the link of the actor', async () => {
            await importGroup()
            const test = byName('Test')
            serveUnderNewLink()
            await test.update({ 'flags.ilaris.sephrasto.manifestUrl': NEW_URL })
            const requests = fetch.mock.calls.length

            const error = await failure(prepareActorUpdate(test))

            expect(error.code).toBe('not-linked')
            expect(error.message).toBe(MESSAGES.groupGone)
            expect(fetch.mock.calls.length).toBe(requests)
        })
    })
})

describe('selection per character', () => {
    const OWN_IMAGE = 'worlds/welt/eigenes-portrait.png'
    const NOTES_ONLY = {
        werte: false,
        ausruestung: false,
        notizen: true,
        bilder: true,
        bilderErzwingen: false,
    }
    /** Takes over less than the group's default, which has values and images. */
    const WITHOUT_IMAGES = {
        werte: true,
        ausruestung: false,
        notizen: false,
        bilder: false,
        bilderErzwingen: false,
    }
    const player = { isGM: false, can: jest.fn(() => false) }
    const gameMaster = { isGM: true, can: jest.fn(() => true) }
    let folder
    let test

    beforeEach(async () => {
        install({ rulePacks: Object.values(KROKODIL_PACK_IDS).map((id) => createPack(id)) })
        ;({ folder } = await importGroup({ selectedKeys: WITH_CREATURE }))
        test = byName('Test')
    })

    afterEach(uninstallWorld)

    /** Serve a manifest in which "Test" changed, with new values and notes. */
    function serveChangedTest(change = () => {}) {
        const manifest = rawManifest()
        manifest.charaktere[0].aktualisiert_am = '2026-12-02T08:00:00+00:00'
        change(manifest)
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
        world.serve(manifest.charaktere[0].xml_url, {
            body: characterXml('Test', '<MU>4</MU><Notiz>Neue Notiz</Notiz>'),
        })
        return manifest
    }

    describe('chosen by the owner', () => {
        beforeEach(() => Object.assign(game.user, player))

        it('offers the owner the default of the group', async () => {
            Object.assign(game.user, gameMaster)
            await applyGroupPlan(await prepareGroupUpdate(folder, { force: true }), {
                parts: { werte: true, ausruestung: true, notizen: false, bilder: true },
            })
            Object.assign(game.user, player)

            const plan = await prepareActorUpdate(test)

            expect(plan.eigeneAuswahl).toBeNull()
            expect(plan.standard).toMatchObject({ werte: true, ausruestung: true, bilder: true })
            // What the dialog offers: no image part without the upload permission.
            expect(plan.parts).toMatchObject({ werte: true, ausruestung: true, bilder: false })
        })

        it('stores the selection on the character and offers it the next time', async () => {
            const plan = await prepareActorUpdate(test)
            await applyActorUpdate(plan, {
                parts: { werte: false, ausruestung: false, notizen: true, bilder: false },
                merken: true,
            })

            // The image part was not the owner's to choose: it follows the group.
            expect(getLink(test).auswahl).toEqual(NOTES_ONLY)
            const next = await prepareActorUpdate(test)
            expect(next.eigeneAuswahl).toEqual(NOTES_ONLY)
            expect(next.parts).toMatchObject({ werte: false, notizen: true, bilder: false })
        })

        it('follows the group again when the selection is no longer remembered', async () => {
            await applyActorUpdate(await prepareActorUpdate(test), {
                parts: NOTES_ONLY,
                merken: true,
            })

            await applyActorUpdate(await prepareActorUpdate(test), {
                parts: NOTES_ONLY,
                merken: false,
            })

            expect(getLink(test).auswahl ?? null).toBeNull()
            const next = await prepareActorUpdate(test)
            expect(next.eigeneAuswahl).toBeNull()
            expect(next.parts.werte).toBe(true)
        })

        it('keeps a stored selection in a run that says nothing about remembering', async () => {
            await applyActorUpdate(await prepareActorUpdate(test), {
                parts: NOTES_ONLY,
                merken: true,
            })

            await applyActorUpdate(await prepareActorUpdate(test), { parts: ALL_PARTS })

            expect(getLink(test).auswahl).toEqual(NOTES_ONLY)
        })

        it('replaces an image chosen in Foundry when the owner asks for it', async () => {
            game.user.can = jest.fn((permission) => permission === 'FILES_UPLOAD')
            test.img = OWN_IMAGE

            const plan = await prepareActorUpdate(test)
            const kept = await applyActorUpdate(plan, { parts: plan.parts })
            expect(test.img).toBe(OWN_IMAGE)
            expect(kept.bilderHochgeladen).toBe(0)

            const summary = await applyActorUpdate(await prepareActorUpdate(test), {
                parts: { ...plan.parts, bilder: true, bilderErzwingen: true },
            })

            expect(test.img).toBe(`worlds/welt/sephrasto/${IDS.test}-portrait.webp?v=portrait-1`)
            expect(summary.bilderHochgeladen).toBe(1)
            expect(summary.bilderFremd).toEqual([])
        })

        it('is refused for an actor the user does not own', async () => {
            test.isOwner = false

            const error = await failure(saveSelection(test, NOTES_ONLY))

            expect(error.code).toBe('forbidden')
            expect(getLink(test).auswahl ?? null).toBeNull()
        })
    })

    describe('in a group update', () => {
        it('applies the selection of the character instead of the group default', async () => {
            await saveSelection(test, NOTES_ONLY)
            serveChangedTest()
            test.system.notes = 'Alte Notiz'
            const mu = test.system.attribute.MU.wert

            await applyGroupPlan(await prepareGroupUpdate(folder), {
                selectedKeys: [IDS.test],
                parts: { werte: true, ausruestung: false, notizen: false, bilder: false },
            })

            expect(test.system.attribute.MU.wert).toBe(mu)
            expect(test.system.notes).toBe('Neue Notiz')
            expect(getLink(test).auswahl).toEqual(NOTES_ONLY)
        })

        it('counts a character as up to date once its own selection was applied', async () => {
            await saveSelection(test, NOTES_ONLY)
            serveChangedTest()

            await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [IDS.test] })

            // Without "Werte und Fähigkeiten" in the group default the character
            // would stay listed as changed; its own selection is its owner's word.
            expect(getLink(test).aktualisiertAm).toBe('2026-12-02T08:00:00+00:00')
            expect(getLink(folder).manifestEtag).toBe('"manifest-2"')
            expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')
        })

        it('lists no image change for a character whose selection leaves images out', async () => {
            await saveSelection(test, WITHOUT_IMAGES)
            const manifest = rawManifest()
            manifest.charaktere[0].portrait_etag = '"portrait-2"'
            world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })

            const plan = await prepareGroupUpdate(folder)
            const row = plan.rows.find((entry) => entry.key === IDS.test)
            await applyGroupPlan(plan, { selectedKeys: [] })

            expect(row).toMatchObject({ status: STATUS.UNVERAENDERT, gruende: [] })
            expect(getLink(folder).manifestEtag).toBe('"manifest-2"')
            // The image itself was not looked at: its marker stays.
            expect(getLink(test).portraitEtag).toBe('"portrait-1"')
        })

        it('lists a character as changed after its selection was widened', async () => {
            await saveSelection(test, WITHOUT_IMAGES)
            const manifest = rawManifest()
            manifest.charaktere[0].portrait_etag = '"portrait-2"'
            world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
            await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [] })
            expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')

            await saveSelection(test, null)

            expect(getLink(test).ausstehend).toBe(true)
            const plan = await prepareGroupUpdate(folder)
            // The manifest did not change: the request must not be conditional.
            expect(fetch.mock.calls.at(-1)[1].headers).toEqual({})
            const row = plan.rows.find((entry) => entry.key === IDS.test)
            expect(row).toMatchObject({
                status: STATUS.AKTUALISIERT,
                selected: true,
                gruende: ['portrait', 'auswahl'],
            })

            await applyGroupPlan(plan, { selectedKeys: [IDS.test] })

            expect(test.img).toBe(`worlds/welt/sephrasto/${IDS.test}-portrait.webp?v=portrait-2`)
            expect(getLink(test).ausstehend ?? null).toBeNull()
            expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')
        })

        it('marks nothing when a selection takes over less than before', async () => {
            await saveSelection(test, WITHOUT_IMAGES)
            await saveSelection(test, { ...WITHOUT_IMAGES, werte: false })

            expect(getLink(test).ausstehend ?? null).toBeNull()
            expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')
        })

        it.each([
            ['the group default', (parts) => ({ parts })],
            ['the selection of the character', () => ({})],
        ])('replaces an image chosen in Foundry when %s says so', async (label, choice) => {
            const forced = { ...ALL_PARTS, bilderErzwingen: true }
            if (label.startsWith('the selection')) await saveSelection(test, forced)
            test.img = OWN_IMAGE
            const uploads = world.filePicker.upload.mock.calls.length

            const summary = await applyGroupPlan(
                await prepareGroupUpdate(folder, { force: true }),
                {
                    selectedKeys: [IDS.test],
                    ...choice(forced),
                },
            )

            expect(test.img).toBe(`worlds/welt/sephrasto/${IDS.test}-portrait.webp?v=portrait-1`)
            expect(world.filePicker.upload.mock.calls.length).toBe(uploads + 1)
            expect(summary.bilderFremd).toEqual([])
        })

        it('keeps an image chosen in Foundry when only another character forces images', async () => {
            await saveSelection(byName('Alrik'), { ...ALL_PARTS, bilderErzwingen: true })
            test.img = OWN_IMAGE

            await applyGroupPlan(await prepareGroupUpdate(folder, { force: true }), {
                selectedKeys: SELECT_ALL,
            })

            expect(test.img).toBe(OWN_IMAGE)
        })

        it('leaves a creature alone whose selection takes over no values', async () => {
            const krokodil = byName('Sumpfkrokodil')
            await saveSelection(krokodil, { werte: false, bilder: true })
            const manifest = rawManifest()
            manifest.charaktere[2].aktualisiert_am = '2026-12-03T08:00:00+00:00'
            world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
            world.serve(CREATURE_URL, {
                body: creatureFile((creature) => {
                    creature.werte = { WS: 99, MR: 14, INI: 3, AsP: 20 }
                }),
            })
            const ws = krokodil.system.kampfwerte.ws

            await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [IDS.kreatur] })

            expect(ws).not.toBe(99)
            expect(krokodil.system.kampfwerte.ws).toBe(ws)
            expect(getLink(krokodil).aktualisiertAm).toBe('2026-12-03T08:00:00+00:00')
        })

        it('shows the selection of each row and follows a change while the dialog is open', async () => {
            const plan = await prepareGroupUpdate(folder, { force: true })
            expect(plan.rows.find((row) => row.key === IDS.test).auswahl).toBeNull()

            await saveSelection(test, NOTES_ONLY)
            refreshGroupRows(plan)

            expect(plan.rows.find((row) => row.key === IDS.test).auswahl).toEqual(NOTES_ONLY)
            expect(plan.rows.find((row) => row.key === IDS.alrik).auswahl).toBeNull()
        })

        it('describes what applies to an actor: the group default and its own selection', async () => {
            await applyGroupPlan(await prepareGroupUpdate(folder, { force: true }), {
                parts: ALL_PARTS,
            })
            expect(selectionState(test)).toEqual({ standard: ALL_PARTS, own: null })

            await saveSelection(test, NOTES_ONLY)

            expect(selectionState(test)).toEqual({ standard: ALL_PARTS, own: NOTES_ONLY })
        })
    })
})
