import { XMLRuleImporter } from '../../xml_rule_importer/index.js'
import { createPack } from '../../_spec/importer-test-helpers.js'
import { STATUS } from '../diff.js'
import {
    MESSAGES,
    applyActorUpdate,
    applyGroupPlan,
    getLink,
    prepareActorUpdate,
    prepareGroupImport,
    prepareGroupUpdate,
    saveSelection,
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

jest.mock('../../xml_rule_importer/index.js', () => ({ XMLRuleImporter: jest.fn() }))
jest.mock('../../xml-character-import-dialogs.js', () => ({ XmlCharacterImportDialogs: {} }))

const OWN_IMAGE = 'worlds/welt/eigenes-portrait.png'
const NO_VALUES = {
    werte: false,
    ausruestung: false,
    notizen: false,
    bilder: true,
    bilderErzwingen: false,
}
const NO_IMAGES = {
    werte: true,
    ausruestung: false,
    notizen: false,
    bilder: false,
    bilderErzwingen: false,
}
const uploader = { isGM: false, can: jest.fn((permission) => permission === 'FILES_UPLOAD') }
const player = { isGM: false, can: jest.fn(() => false) }
const gameMaster = { isGM: true, can: jest.fn(() => true) }
const as = (user) => Object.assign(game.user, user)

let world
let ruleImport
let folder
let test

/** As in sync.spec.js: the stubbed rule import names its packs after the file. */
function install(options) {
    world = installWorld(options)
    ruleImport = jest.fn(async (file) => {
        const prefix = file.name
            .replace(/\.xml$/, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
        const packIds = Object.fromEntries(
            Object.entries(KROKODIL_PACK_IDS).map(([key, id]) => [
                key,
                id.replace('world.krokodil-', `world.${prefix}-`),
            ]),
        )
        for (const id of Object.values(packIds)) {
            if (!world.packMap.has(id)) world.packMap.set(id, createPack(id))
        }
        return {
            success: true,
            results: { updated: [], created: [], deleted: [], kept: [], errors: [] },
            packIds,
        }
    })
    XMLRuleImporter.mockImplementation(() => ({ updateAndSyncPacks: ruleImport }))
}

async function importGroup(selectedKeys = [IDS.test, IDS.alrik, IDS.kreatur]) {
    const summary = await applyGroupPlan(await prepareGroupImport(MANIFEST_URL), { selectedKeys })
    folder = world.folders.get(summary.folderId)
    test = world.actors.find((actor) => actor.name === 'Test')
    return summary
}

/** "Test" changed on sephrasto.de: new values (MU 4), optionally more. */
function serveChanged(change = () => {}) {
    const manifest = rawManifest()
    change(manifest)
    world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })
    world.serve(manifest.charaktere[0]?.xml_url, { body: characterXml('Test', '<MU>4</MU>') })
}
const newValues = (manifest) => {
    manifest.charaktere[0].aktualisiert_am = '2026-12-02T08:00:00+00:00'
}
const newPortrait = (manifest) => {
    manifest.charaktere[0].portrait_etag = '"portrait-2"'
}
const rowOf = (plan) => plan.rows?.find((row) => row.actorId === test.id)

afterEach(uninstallWorld)

describe('owner update that leaves a rest of the selection', () => {
    beforeEach(async () => {
        install()
        await importGroup()
    })

    it.each([
        ['without FILES_UPLOAD', player],
        ['with FILES_UPLOAD', uploader],
    ])(
        'lists an actor whose owner dropped a selection without taking the values (owner %s)',
        async (label, user) => {
            await saveSelection(test, NO_VALUES)
            serveChanged(newValues)
            // The group update applies the selection (no values) and acknowledges the change.
            await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [IDS.test] })
            expect(getLink(folder).manifestEtag).toBe('"manifest-2"')

            // The owner opens the dialog, unticks "Für diesen Charakter merken", confirms.
            as(user)
            const plan = await prepareActorUpdate(test)
            await applyActorUpdate(plan, { parts: plan.parts, merken: false })
            expect(getLink(test).auswahl ?? null).toBeNull()

            // The actor follows the group default (with values) again: either it got
            // the values, or the group update lists it.
            as(gameMaster)
            const gotValues = test.system.attribute.MU.wert === 4
            const next = await prepareGroupUpdate(folder)
            const shown = await prepareGroupUpdate(folder, { force: true })
            expect({
                gotValues,
                update: next.status,
                rowWhenForced: rowOf(shown).status,
            }).not.toEqual({
                gotValues: false,
                update: 'unchanged',
                rowWhenForced: STATUS.UNVERAENDERT,
            })
        },
    )

    it('lists an actor whose owner dropped a selection without taking the images', async () => {
        await saveSelection(test, NO_IMAGES)
        serveChanged(newPortrait)
        await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [] })
        expect(getLink(folder).manifestEtag).toBe('"manifest-2"')

        as(uploader)
        const plan = await prepareActorUpdate(test)
        await applyActorUpdate(plan, { parts: plan.parts, merken: false })

        as(gameMaster)
        const shown = await prepareGroupUpdate(folder, { force: true })
        expect(rowOf(shown).gruende).toContain('portrait')
        expect((await prepareGroupUpdate(folder)).status).not.toBe('unchanged')
    })

    it('lists an actor whose owner added the images when the upload failed', async () => {
        await saveSelection(test, NO_IMAGES)
        serveChanged(newPortrait)
        await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [] })

        as(uploader)
        world.filePicker.upload.mockRejectedValueOnce(new Error('Speicher voll'))
        const plan = await prepareActorUpdate(test)
        const summary = await applyActorUpdate(plan, {
            parts: { ...plan.parts, bilder: true },
            merken: true,
        })
        expect(summary.fehler).toHaveLength(1)
        expect(getLink(test)).toMatchObject({
            portraitEtag: '"portrait-1"',
            auswahl: { bilder: true },
        })

        as(gameMaster)
        expect((await prepareGroupUpdate(folder)).status).not.toBe('unchanged')
    })

    it('keeps the mark of the game master when the owner leaves the added part out', async () => {
        await saveSelection(test, NO_VALUES)
        serveChanged(newValues)
        await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [IDS.test] })
        // Row control of the group dialog: selection removed, dialog closed without a run.
        await saveSelection(test, null)
        expect(getLink(test).ausstehend).toBe(true)

        as(uploader)
        const plan = await prepareActorUpdate(test)
        await applyActorUpdate(plan, { parts: { ...plan.parts, werte: false }, merken: false })

        as(gameMaster)
        expect(test.system.attribute.MU.wert).not.toBe(4)
        expect((await prepareGroupUpdate(folder)).status).not.toBe('unchanged')
    })

    it('keeps the mark of a forced image when the owner may not upload', async () => {
        test.img = OWN_IMAGE
        await saveSelection(test, { ...NO_VALUES, werte: true, bilderErzwingen: true })
        expect(getLink(test).ausstehend).toBe(true)

        as(player)
        const plan = await prepareActorUpdate(test)
        await applyActorUpdate(plan, { parts: plan.parts, merken: true })

        expect(test.img).toBe(OWN_IMAGE)
        expect(getLink(test).auswahl.bilderErzwingen).toBe(true)
        expect(getLink(test).ausstehend).toBe(true)
    })

    it('does not ask for the upload permission while the selection leaves the images out', async () => {
        await saveSelection(test, { ...NO_IMAGES, werte: false })
        serveChanged((manifest) => {
            newValues(manifest)
            newPortrait(manifest)
        })

        as(player)
        const plan = await prepareActorUpdate(test)
        expect(plan.gruende).toEqual(['werte'])
        const summary = await applyActorUpdate(plan, {
            parts: { ...plan.parts, werte: true },
            merken: true,
        })
        as(gameMaster)
        const next = await prepareGroupUpdate(folder)

        expect(test.system.attribute.MU.wert).toBe(4)
        expect(getLink(test).auswahl).toMatchObject({ werte: true, bilder: false })
        expect({
            hint: summary.hinweise.includes(MESSAGES.noUploadPermission),
            ausstehend: getLink(test).ausstehend ?? null,
            gruende: rowOf(next)?.gruende ?? [],
        }).toEqual({ hint: false, ausstehend: null, gruende: [] })
    })

    it('answers "nothing changed" again when the actor with the mark left the group', async () => {
        await saveSelection(test, NO_IMAGES)
        await saveSelection(test, null)
        serveChanged((manifest) => manifest.charaktere.shift())

        const plan = await prepareGroupUpdate(folder)
        expect(rowOf(plan).status).toBe(STATUS.ENTFERNT)
        await applyGroupPlan(plan, { selectedKeys: [] })
        expect(getLink(folder).manifestEtag).toBe('"manifest-2"')

        expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')
    })
})

describe('selection of one actor', () => {
    beforeEach(async () => {
        install()
        await importGroup()
    })

    describe('set in the owner dialog', () => {
        it('counts the character as up to date once the remembered selection was applied', async () => {
            serveChanged(newValues)

            as(uploader)
            const plan = await prepareActorUpdate(test)
            await applyActorUpdate(plan, { parts: NO_VALUES, merken: true })

            as(gameMaster)
            expect(test.system.attribute.MU.wert).not.toBe(4)
            expect(getLink(test).aktualisiertAm).toBe('2026-12-02T08:00:00+00:00')
            const shown = await prepareGroupUpdate(folder, { force: true })
            expect(rowOf(shown).status).toBe(STATUS.UNVERAENDERT)
        })

        it('leaves the character listed after a single run without the values', async () => {
            const before = getLink(test).aktualisiertAm
            serveChanged(newValues)

            as(uploader)
            const plan = await prepareActorUpdate(test)
            await applyActorUpdate(plan, { parts: NO_VALUES, merken: false })

            as(gameMaster)
            expect(getLink(test).aktualisiertAm).toBe(before)
            expect(rowOf(await prepareGroupUpdate(folder)).gruende).toEqual(['werte'])
        })

        it('clears the mark with a run that brings everything the selection covers', async () => {
            await saveSelection(test, NO_VALUES)
            await saveSelection(test, null)
            expect(getLink(test).ausstehend).toBe(true)

            as(uploader)
            const plan = await prepareActorUpdate(test)
            expect(plan.gruende).toEqual([])
            await applyActorUpdate(plan, { parts: plan.parts, merken: false })

            as(gameMaster)
            expect(getLink(test).ausstehend ?? null).toBeNull()
            expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')
        })

        it('applies the parts of the dialog in the run that drops the selection', async () => {
            await saveSelection(test, NO_VALUES)
            serveChanged(newValues)

            as(uploader)
            const plan = await prepareActorUpdate(test)
            await applyActorUpdate(plan, { parts: { ...plan.parts, werte: true }, merken: false })

            expect(test.system.attribute.MU.wert).toBe(4)
            expect(getLink(test).auswahl ?? null).toBeNull()
            expect(getLink(test).ausstehend ?? null).toBeNull()
        })

        it('keeps the image part of the own selection for an owner who may not upload', async () => {
            await saveSelection(test, NO_IMAGES)

            as(player)
            const plan = await prepareActorUpdate(test)
            await applyActorUpdate(plan, { parts: { ...plan.parts, notizen: true }, merken: true })

            // Not the group default, which takes the images over.
            expect(getLink(test).auswahl).toEqual({ ...NO_IMAGES, notizen: true })
        })
    })

    describe('stored without a run', () => {
        it('marks the actor when the stored selection takes over more than the one before', async () => {
            await saveSelection(test, NO_IMAGES)
            expect(getLink(test).ausstehend ?? null).toBeNull()

            await saveSelection(test, { ...NO_IMAGES, notizen: true })

            expect(getLink(test).ausstehend).toBe(true)
        })

        it('is refused for an individually linked actor', async () => {
            await test.update({
                'flags.ilaris.sephrasto': {
                    quelle: 'selbst',
                    xmlUrl: 'https://sephrasto.de/links/x',
                },
            })

            await expect(saveSelection(test, NO_IMAGES)).rejects.toMatchObject({
                code: 'forbidden',
            })
        })
    })

    describe('in a group update', () => {
        // The image box is locked for a game master who may not upload.
        it('keeps the image part of the group default for a game master who may not upload', async () => {
            await applyGroupPlan(await prepareGroupUpdate(folder, { force: true }), {
                selectedKeys: [],
                parts: { ...NO_VALUES, werte: true, bilderErzwingen: true },
            })
            as({ isGM: true, can: jest.fn((permission) => permission !== 'FILES_UPLOAD') })

            const plan = await prepareGroupUpdate(folder, { force: true })
            await applyGroupPlan(plan, {
                selectedKeys: [],
                parts: { ...NO_IMAGES, notizen: true },
            })

            expect(plan.canUpload).toBe(false)
            expect(getLink(folder).updateAuswahl).toEqual({
                werte: true,
                ausruestung: false,
                notizen: true,
                bilder: true,
                bilderErzwingen: true,
            })
        })

        it('reads the selection when the run starts, not when the dialog opened', async () => {
            serveChanged((manifest) => {
                newValues(manifest)
                newPortrait(manifest)
            })
            const plan = await prepareGroupUpdate(folder)
            const uploads = world.filePicker.upload.mock.calls.length

            // Changed through the row control while the dialog is open.
            await saveSelection(test, NO_IMAGES)
            await applyGroupPlan(plan, { selectedKeys: [IDS.test] })

            expect(test.system.attribute.MU.wert).toBe(4)
            expect(world.filePicker.upload.mock.calls.length).toBe(uploads)
            expect(getLink(test).portraitEtag).toBe('"portrait-1"')
        })

        it('replaces no image chosen in Foundry for a stored selection that forces without the image part', async () => {
            test.img = OWN_IMAGE
            // As a browser console could write it; the dialogs never store this.
            await test.update({
                'flags.ilaris.sephrasto': {
                    auswahl: { ...NO_IMAGES, bilderErzwingen: true },
                },
            })
            serveChanged((manifest) => {
                newValues(manifest)
                newPortrait(manifest)
            })

            await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [IDS.test] })

            expect(test.img).toBe(OWN_IMAGE)
        })
    })
})

describe('mark after a group run', () => {
    const FORCED = {
        werte: true,
        ausruestung: false,
        notizen: false,
        bilder: true,
        bilderErzwingen: true,
    }
    const assistant = { isGM: true, can: jest.fn((permission) => permission !== 'FILES_UPLOAD') }
    let kreatur

    beforeEach(async () => {
        install()
        await importGroup()
        kreatur = world.actors.find((actor) => actor.type === 'kreatur')
    })

    it('keeps an actor listed whose forced image the group run could not upload', async () => {
        test.img = OWN_IMAGE
        await saveSelection(test, FORCED)
        expect(getLink(test).ausstehend).toBe(true)

        const plan = await prepareGroupUpdate(folder)
        expect(rowOf(plan).gruende).toEqual(['auswahl'])
        world.filePicker.upload.mockRejectedValueOnce(new Error('Speicher voll'))
        const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.test] })
        expect(summary.fehler).toHaveLength(1)
        expect(test.img).toBe(OWN_IMAGE)

        const next = await prepareGroupUpdate(folder)
        expect([rowOf(next).status, rowOf(next).gruende]).toEqual([
            STATUS.AKTUALISIERT,
            ['auswahl'],
        ])
    })

    it('keeps it listed after the run of a game master who may not upload', async () => {
        test.img = OWN_IMAGE
        await saveSelection(test, FORCED)

        as(assistant)
        const plan = await prepareGroupUpdate(folder)
        await applyGroupPlan(plan, { selectedKeys: [IDS.test], parts: NO_IMAGES })
        expect(test.img).toBe(OWN_IMAGE)

        as(gameMaster)
        const next = await prepareGroupUpdate(folder)
        expect([rowOf(next).status, rowOf(next).gruende]).toEqual([
            STATUS.AKTUALISIERT,
            ['auswahl'],
        ])
    })

    it('keeps waiting for the forced default of the group after such a run', async () => {
        await applyGroupPlan(await prepareGroupUpdate(folder, { force: true }), {
            selectedKeys: [],
            parts: FORCED,
        })
        await saveSelection(test, NO_IMAGES)
        test.img = OWN_IMAGE
        await saveSelection(test, null)
        expect(getLink(test).ausstehend).toBe(true)

        as(assistant)
        const plan = await prepareGroupUpdate(folder)
        const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.test], parts: NO_IMAGES })
        expect(summary.fehler).toEqual([])
        expect(getLink(folder).updateAuswahl).toMatchObject({ bilder: true, bilderErzwingen: true })

        as(gameMaster)
        expect((await prepareGroupUpdate(folder)).status).not.toBe('unchanged')
    })

    it('clears the mark once a group run brought the forced image', async () => {
        test.img = OWN_IMAGE
        await saveSelection(test, FORCED)

        await applyGroupPlan(await prepareGroupUpdate(folder), { selectedKeys: [IDS.test] })

        expect(test.img).not.toBe(OWN_IMAGE)
        expect(getLink(test).ausstehend ?? null).toBeNull()
        expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')
    })

    it('does not mark a creature for a part a creature does not have', async () => {
        as(uploader)
        let plan = await prepareActorUpdate(kreatur)
        await applyActorUpdate(plan, { parts: plan.parts, merken: true })
        as(gameMaster)
        await applyGroupPlan(await prepareGroupUpdate(folder, { force: true }), {
            selectedKeys: [],
            parts: { ...FORCED, bilderErzwingen: false, notizen: true },
        })
        expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')

        as(uploader)
        plan = await prepareActorUpdate(kreatur)
        // What the creature dialog submits: it has only these two boxes.
        await applyActorUpdate(plan, { parts: { werte: true, bilder: true }, merken: false })

        as(gameMaster)
        expect(getLink(kreatur).ausstehend ?? null).toBeNull()
        expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')
    })

    it('answers "nothing changed" when only a removed actor is on an incomplete rule set', async () => {
        const registry = world.settingValues.sephrastoRegelwerke
        registry[IDS.krokodilRef] = { ...registry[IDS.krokodilRef], unvollstaendig: true }
        const manifest = rawManifest()
        manifest.charaktere.shift()
        manifest.regelwerke.pop()
        world.serve(MANIFEST_URL, { body: manifest, headers: { ETag: '"manifest-2"' } })

        const plan = await prepareGroupUpdate(folder)
        expect(rowOf(plan).status).toBe(STATUS.ENTFERNT)
        await applyGroupPlan(plan, { selectedKeys: [] })
        expect(getLink(folder).entfernt).toEqual([test.id])

        expect((await prepareGroupUpdate(folder)).status).toBe('unchanged')
    })
})
