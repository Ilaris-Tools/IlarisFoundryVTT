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
} from '../sync.js'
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
const ALL_PARTS = { werte: true, ausruestung: true, notizen: true, bilder: true }

let world
let ruleImport

function install(options) {
    world = installWorld(options)
    ruleImport = jest.fn(async (file) => {
        world.events.push(`regelwerk:${file.name}`)
        return {
            success: true,
            results: { updated: [], created: [], deleted: [], kept: [], errors: [] },
            packIds: { ...KROKODIL_PACK_IDS },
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
        expect(plan.rows.map((row) => row.status)).toEqual([STATUS.NEU, STATUS.NEU, STATUS.KREATUR])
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
        expect(world.events[0]).toBe('regelwerk:Krokodil.xml')
        expect(lastSetting).toBeGreaterThan(0)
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

    it('never creates an actor for a creature and reports it', async () => {
        const { summary } = await importGroup()

        expect(world.actors.map((actor) => actor.name)).toEqual(['Test', 'Alrik'])
        expect(summary.kreaturen).toEqual(['Sumpfkrokodil'])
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

    it('does not import the base rules unless selected', async () => {
        await importGroup()
        expect(ruleImport).toHaveBeenCalledTimes(1)
        expect(world.settingValues.sephrastoRegelwerke.ilaris).toBeUndefined()
    })

    it('imports the base rules when the game master selects them', async () => {
        await importGroup({ includeBaseRules: true })

        expect(ruleImport.mock.calls.map(([file]) => file.name)).toEqual([
            'Ilaris.xml',
            'Krokodil.xml',
        ])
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

    it('does not clear an image the manifest does not name', async () => {
        await importGroup()

        expect(byName('Alrik').img).toBe('icons/svg/mystery-man.svg')
    })

    it('stores the manifest ETag after a complete run', async () => {
        const { folder } = await importGroup()

        expect(getLink(folder).manifestEtag).toBe('"manifest-1"')
        expect(getLink(folder).letzterSync).toEqual(expect.any(String))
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

        const { summary, folder } = await importGroup()

        expect(world.actors.map((actor) => actor.name)).toEqual(['Alrik'])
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
        const { folder } = await importGroup()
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
        expect(world.fetchedUrls().filter((url) => url.endsWith('/3.xml'))).toHaveLength(1)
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
        expect(summary.ausstehend).toEqual(['Alrik'])
        expect(getLink(test).aktualisiertAm).toBe('2026-12-02T08:00:00+00:00')
        expect(getLink(folder)).toMatchObject({
            manifestEtag: '"manifest-2"',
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

describe('owner update', () => {
    const player = { isGM: false, can: jest.fn(() => false) }
    let test

    /** A world as a group import left it, then seen by an owning player. */
    async function importedAsPlayer({ packs = [] } = {}) {
        install({ packs })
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
        await importedAsPlayer({
            packs: Object.values(KROKODIL_PACK_IDS).map((id) => createPack(id)),
        })
        test.system.gesundheit = { wunden: 3, erschoepfung: 2 }
        test.system.schips = { schips_stern: 1 }
        test.system.abgeleitete.asp_stern = 0

        const plan = await prepareActorUpdate(test)
        await applyActorUpdate(plan, { parts: plan.parts })

        expect(test.system.gesundheit).toEqual({ wunden: 3, erschoepfung: 2 })
        expect(test.system.schips.schips_stern).toBe(1)
        expect(test.system.abgeleitete.asp_stern).toBe(0)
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

    it('uploads without creating the folder when the owner may not browse files', async () => {
        await importedAsPlayer({
            packs: Object.values(KROKODIL_PACK_IDS).map((id) => createPack(id)),
        })
        // Foundry answers a folder creation without FILES_BROWSE with an error.
        world.filePicker.createDirectory.mockClear()
        world.filePicker.createDirectory.mockRejectedValue(
            new Error('You do not have permission to browse the host file system!'),
        )
        game.user.can = jest.fn((permission) => permission === 'FILES_UPLOAD')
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
