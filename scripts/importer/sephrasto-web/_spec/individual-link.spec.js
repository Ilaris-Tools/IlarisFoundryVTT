import { XMLRuleImporter } from '../../xml_rule_importer/index.js'
import { MANUAL_SYNC_PARTS, XmlCharacterImporter } from '../../xml_character_importer.js'
import { STATUS } from '../diff.js'
import { SephrastoSyncError } from '../manifest.js'
import {
    MESSAGES,
    applyActorUpdate,
    applyGroupPlan,
    canLink,
    canUnlink,
    canUpdate,
    getLink,
    linkActor,
    prepareActorUpdate,
    prepareGroupImport,
    toImporterParts,
    unlinkActor,
    validateXmlLink,
} from '../sync.js'
import {
    IDS,
    KROKODIL_PACK_IDS,
    MANIFEST_URL,
    XML_LINK,
    characterXml,
    installWorld,
    uninstallWorld,
} from './world.js'

jest.mock('../../xml_rule_importer/index.js', () => ({
    XMLRuleImporter: jest.fn(),
}))
jest.mock('../../xml-character-import-dialogs.js', () => ({ XmlCharacterImportDialogs: {} }))

const player = () => ({ isGM: false, can: jest.fn(() => false) })
const startSystem = () => ({
    attribute: { MU: { wert: 1 } },
    abgeleitete: { asp_stern: 2 },
    gesundheit: { wunden: 2, erschoepfung: 1 },
    notes: 'Meine Notizen',
})

let world
let ruleImport

function install(options) {
    world = installWorld(options)
    ruleImport = jest.fn(async () => ({
        success: true,
        results: { updated: [], created: [], deleted: [], kept: [], errors: [] },
        packIds: { ...KROKODIL_PACK_IDS },
    }))
    XMLRuleImporter.mockImplementation(() => ({ updateAndSyncPacks: ruleImport }))
    return world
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

describe('individual XML link', () => {
    afterEach(uninstallWorld)

    describe('validating a link', () => {
        beforeEach(() => install({ user: player() }))

        it('accepts a link that answers with a character XML', async () => {
            expect(await validateXmlLink(` ${XML_LINK} `)).toEqual({
                xmlUrl: XML_LINK,
                name: 'Alrik',
            })
        })

        it('rejects a link that answers with a PDF', async () => {
            world.serve(XML_LINK, {
                body: '%PDF-1.7 …',
                headers: { 'Content-Type': 'application/pdf' },
            })

            const error = await failure(validateXmlLink(XML_LINK))

            expect(error.code).toBe('pdf-link')
            expect(error.message).toBe(MESSAGES.pdfLink)
        })

        it('rejects a PDF even without a content type', async () => {
            world.serve(XML_LINK, { body: '%PDF-1.7 …' })

            expect((await failure(validateXmlLink(XML_LINK))).code).toBe('pdf-link')
        })

        it('rejects content that is no character', async () => {
            world.serve(XML_LINK, { body: '<html><body>Anmelden</body></html>' })

            const error = await failure(validateXmlLink(XML_LINK))

            expect(error.code).toBe('no-character')
            expect(error.message).toContain('XML-Download-Link')
        })

        it('rejects a group sync link and reports a revoked link', async () => {
            expect((await failure(validateXmlLink(MANIFEST_URL))).code).toBe('invalid-link')
            world.serve(XML_LINK, { status: 404 })
            expect((await failure(validateXmlLink(XML_LINK))).message).toBe(
                'Link ungültig oder widerrufen.',
            )
        })
    })

    describe('linking', () => {
        beforeEach(() => install({ user: player() }))

        it('stores the link on an owned actor without creating one', async () => {
            const actor = world.makeActor({ name: 'Alrik' })

            await linkActor(actor, XML_LINK)

            expect(getLink(actor)).toEqual({ quelle: 'selbst', xmlUrl: XML_LINK })
            expect(Actor.create).not.toHaveBeenCalled()
            expect(game.user.can).not.toHaveBeenCalledWith('ACTOR_CREATE')
            expect(canUpdate(actor)).toBe(true)
        })

        it('is offered only on unlinked characters the user owns', async () => {
            const own = world.makeActor({ name: 'Eigener' })
            const foreign = world.makeActor({ name: 'Fremder', isOwner: false })
            const creature = world.makeActor({ name: 'Kreatur', type: 'kreatur' })
            const linked = world.makeActor({
                name: 'Verknüpft',
                flags: { ilaris: { sephrasto: { quelle: 'selbst', xmlUrl: XML_LINK } } },
            })
            const grouped = world.makeActor({
                name: 'Gruppe',
                flags: {
                    ilaris: {
                        sephrasto: {
                            quelle: 'gruppe',
                            manifestUrl: MANIFEST_URL,
                            charakterId: 'x',
                        },
                    },
                },
            })

            expect([own, foreign, creature, linked, grouped].map(canLink)).toEqual([
                true,
                false,
                false,
                false,
                false,
            ])
            expect((await failure(linkActor(grouped, XML_LINK))).code).toBe('forbidden')
            expect(getLink(grouped).quelle).toBe('gruppe')
        })

        it('removes the link and leaves the actor as it is', async () => {
            const actor = world.makeActor({ name: 'Alrik', system: startSystem() })
            await linkActor(actor, XML_LINK)

            await unlinkActor(actor)

            expect(getLink(actor)).toBeNull()
            expect(canLink(actor)).toBe(true)
            expect(actor.system).toMatchObject(startSystem())
            expect(actor.name).toBe('Alrik')
        })

        it('lets only a game master remove a group link', async () => {
            const grouped = world.makeActor({
                name: 'Gruppe',
                flags: {
                    ilaris: {
                        sephrasto: {
                            quelle: 'gruppe',
                            manifestUrl: MANIFEST_URL,
                            charakterId: 'x',
                        },
                    },
                },
            })

            expect(canUnlink(grouped)).toBe(false)
            expect((await failure(unlinkActor(grouped))).code).toBe('forbidden')
            game.user.isGM = true
            expect(canUnlink(grouped)).toBe(true)
        })
    })

    describe('updating', () => {
        beforeEach(() => install({ user: player() }))

        it('equals the manual XML sync of the same XML with the same parts', async () => {
            const xml = characterXml('Alrik', '<MU>6</MU><Notiz>Aus Sephrasto</Notiz>')
            world.serve(XML_LINK, { body: xml })
            const linked = world.makeActor({ name: 'Alrik', system: startSystem() })
            const manual = world.makeActor({ name: 'Alrik', system: startSystem() })
            await linkActor(linked, XML_LINK)

            const plan = await prepareActorUpdate(linked)
            const summary = await applyActorUpdate(plan, { parts: plan.parts })
            const importer = new XmlCharacterImporter()
            await importer.applyCharacterDataToActor(
                manual,
                importer.parseCharacterXmlString(xml),
                {
                    parts: MANUAL_SYNC_PARTS,
                },
            )

            expect(toImporterParts(plan.parts)).toEqual(MANUAL_SYNC_PARTS)
            expect(linked.system).toEqual(manual.system)
            expect(linked.items).toEqual(manual.items)
            expect(linked.system.attribute.MU.wert).toBe(6)
            expect(linked.system.gesundheit).toEqual({ wunden: 2, erschoepfung: 1 })
            expect(linked.system.notes).toBe('Meine Notizen')
            expect(summary.aktualisiert).toEqual(['Alrik'])
            expect(getLink(linked)).toEqual({ quelle: 'selbst', xmlUrl: XML_LINK })
        })

        it('remembers the selection of the owner on the character', async () => {
            const linked = world.makeActor({ name: 'Alrik', system: startSystem() })
            await linkActor(linked, XML_LINK)
            const chosen = { werte: false, ausruestung: true, notizen: true }

            const first = await prepareActorUpdate(linked)
            await applyActorUpdate(first, { parts: chosen, merken: true })
            const next = await prepareActorUpdate(linked)

            expect(first.eigeneAuswahl).toBeNull()
            // An individual link has no images: the selection says nothing about them.
            expect(getLink(linked).auswahl).toEqual(chosen)
            expect(next.eigeneAuswahl).toEqual(chosen)
            expect(next.parts).toEqual(chosen)

            await applyActorUpdate(next, { parts: chosen, merken: false })

            expect(getLink(linked).auswahl ?? null).toBeNull()
            expect((await prepareActorUpdate(linked)).parts).toEqual({
                werte: true,
                ausruestung: false,
                notizen: false,
            })
        })

        it('applies the notes only when that part is selected', async () => {
            world.serve(XML_LINK, { body: characterXml('Alrik', '<Notiz>Aus Sephrasto</Notiz>') })
            const actor = world.makeActor({ name: 'Alrik', system: startSystem() })
            await linkActor(actor, XML_LINK)

            const plan = await prepareActorUpdate(actor)
            await applyActorUpdate(plan, { parts: { ...plan.parts, notizen: true } })

            expect(actor.system.notes).toBe('Aus Sephrasto')
        })

        it('keeps the notes when the XML carries none', async () => {
            const actor = world.makeActor({ name: 'Alrik', system: startSystem() })
            await linkActor(actor, XML_LINK)

            const plan = await prepareActorUpdate(actor)
            await applyActorUpdate(plan, { parts: { ...plan.parts, notizen: true } })

            expect(actor.system.notes).toBe('Meine Notizen')
        })

        it('lists items that are not in the configured packs', async () => {
            const actor = world.makeActor({ name: 'Alrik' })
            await linkActor(actor, XML_LINK)
            jest.spyOn(
                XmlCharacterImporter.prototype,
                'applyCharacterDataToActor',
            ).mockResolvedValue({
                missing: [{ name: 'Tiergeist (Krokodil)', type: 'vorteil' }],
                inheritedPreEffects: [],
            })

            const plan = await prepareActorUpdate(actor)
            const summary = await applyActorUpdate(plan, { parts: plan.parts })

            expect(summary.nichtGefunden).toEqual([
                { name: 'Alrik', items: ['Tiergeist (Krokodil)'] },
            ])
        })

        it('fetches and uploads no image and touches no compendium or setting', async () => {
            game.user.can = jest.fn(() => true)
            const actor = world.makeActor({ name: 'Alrik', img: 'worlds/welt/mein-bild.png' })
            await linkActor(actor, XML_LINK)

            const plan = await prepareActorUpdate(actor)
            await applyActorUpdate(plan, { parts: { ...plan.parts, bilder: true } })

            expect(plan.art).toBe('selbst')
            expect(world.fetchedUrls()).toEqual([XML_LINK])
            expect(world.filePicker.upload).not.toHaveBeenCalled()
            expect(world.filePicker.createDirectory).not.toHaveBeenCalled()
            expect(actor.img).toBe('worlds/welt/mein-bild.png')
            expect(ruleImport).not.toHaveBeenCalled()
            expect(game.settings.set).not.toHaveBeenCalled()
        })

        it('reports a PDF link at update time', async () => {
            const actor = world.makeActor({ name: 'Alrik' })
            await linkActor(actor, XML_LINK)
            world.serve(XML_LINK, { body: '%PDF', headers: { 'Content-Type': 'application/pdf' } })

            const plan = await prepareActorUpdate(actor)

            expect((await failure(applyActorUpdate(plan))).code).toBe('pdf-link')
        })
    })

    describe('together with a group sync', () => {
        beforeEach(() => install())

        it('offers a same-named individually linked actor for adoption and replaces its link', async () => {
            const elsewhere = world.makeFolder({ name: 'Spielercharaktere' })
            const actor = world.makeActor({
                name: 'Alrik',
                folder: elsewhere.id,
                img: 'worlds/welt/mein-bild.png',
            })
            await linkActor(actor, XML_LINK)

            const plan = await prepareGroupImport(MANIFEST_URL)
            const row = plan.rows.find((entry) => entry.key === IDS.alrik)
            const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.test, IDS.alrik] })

            expect(row).toMatchObject({
                status: STATUS.VERKNUEPFEN,
                actorId: actor.id,
                grund: 'selbst',
                selected: false,
            })
            expect(getLink(actor)).toMatchObject({
                quelle: 'gruppe',
                manifestUrl: MANIFEST_URL,
                charakterId: IDS.alrik,
                xmlUrl: null,
            })
            expect(actor.folder.id).toBe(summary.folderId)
            expect(canLink(actor)).toBe(false)
            expect(summary.verknuepft).toEqual(['Alrik'])
            expect(world.actors.filter((entry) => entry.name === 'Alrik')).toHaveLength(1)
        })

        it('creates a new actor when the game master does not confirm the adoption', async () => {
            const actor = world.makeActor({ name: 'Alrik' })
            await linkActor(actor, XML_LINK)

            const plan = await prepareGroupImport(MANIFEST_URL)
            const summary = await applyGroupPlan(plan, { selectedKeys: [IDS.test] })

            expect(getLink(actor)).toEqual({ quelle: 'selbst', xmlUrl: XML_LINK })
            expect(summary.ausstehend).toEqual(['Alrik', 'Sumpfkrokodil'])
        })

        it('clears the change marker when a group character is synced manually', async () => {
            const plan = await prepareGroupImport(MANIFEST_URL)
            await applyGroupPlan(plan, { selectedKeys: [IDS.test] })
            const actor = world.actors.find((entry) => entry.name === 'Test')
            expect(getLink(actor).aktualisiertAm).not.toBeNull()

            await new XmlCharacterImporter()._markManualSync(actor)

            expect(getLink(actor).aktualisiertAm).toBeNull()
            expect(getLink(actor).quelle).toBe('gruppe')
        })
    })
})
