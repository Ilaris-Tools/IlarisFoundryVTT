import { CompendiumUpdater } from '../compendium-updater.js'
import { CompendiumCreator } from '../compendium-creator.js'

/** A rule pack whose documents record updates, deletions and effect changes. */
function createRulePack(name, items = []) {
    const documents = new Map()
    const pack = {
        collection: `world.${name}`,
        metadata: { name, label: name },
        index: { contents: [] },
        getDocuments: jest.fn(async () => [...documents.values()]),
        getDocument: jest.fn(async (id) => documents.get(id)),
        documents,
    }
    items.forEach((item, position) => {
        const doc = {
            _id: `${name}-${position}`,
            img: 'icons/custom.webp',
            folder: null,
            sort: 0,
            ownership: { default: 0 },
            flags: {},
            system: {},
            effects: [],
            ...item,
        }
        doc.update = jest.fn(async (changes) => {
            doc.lastUpdate = changes
            return doc
        })
        doc.delete = jest.fn(async () => {
            documents.delete(doc._id)
            pack.index.contents = pack.index.contents.filter((entry) => entry._id !== doc._id)
        })
        doc.deleteEmbeddedDocuments = jest.fn(async () => [])
        doc.createEmbeddedDocuments = jest.fn(async () => [])
        documents.set(doc._id, doc)
        pack.index.contents.push({ _id: doc._id, name: doc.name })
    })
    return pack
}

function installPacks(packs) {
    global.game = {
        packs: { [Symbol.iterator]: () => packs[Symbol.iterator]() },
        system: { id: 'Ilaris' },
    }
    global.ui = { notifications: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }
    global.Item = { create: jest.fn(async (data) => data), createDocuments: jest.fn() }
}

const scriptedVorteil = {
    name: 'Zäh',
    type: 'vorteil',
    system: { sephrastoScript: 'modifyWS(1)', gruppe: 0, text: 'neu', foundryScript: '' },
    effects: [{ name: 'Zäh Effekt', changes: [], flags: { ilaris: { sourceType: 'vorteil' } } }],
    _id: 'fromXml',
    img: 'systems/Ilaris/assets/images/skills/profan-skill.svg',
    flags: {},
}

describe('CompendiumUpdater', () => {
    afterEach(() => {
        delete global.game
        delete global.ui
        delete global.Item
        jest.restoreAllMocks()
    })

    describe('Vorteil with script', () => {
        it('updates the existing item in place and replaces its script effects', async () => {
            const oldEffect = { id: 'e1', flags: { ilaris: { sourceType: 'vorteil' } } }
            const manualEffect = { id: 'e2', flags: {} }
            const pack = createRulePack('hausregeln-vorteile', [
                {
                    name: 'Zäh',
                    type: 'vorteil',
                    flags: { other: { keep: true } },
                    ownership: { default: 2 },
                    system: { sephrastoScript: 'modifyWS(2)', text: 'alt' },
                    effects: [oldEffect, manualEffect],
                },
            ])
            installPacks([pack])
            const doc = pack.documents.get('hausregeln-vorteile-0')

            const results = await CompendiumUpdater.updateCompendiumPacks(
                { vorteile: [scriptedVorteil] },
                'Hausregeln',
            )

            expect(doc.delete).not.toHaveBeenCalled()
            expect(Item.create).not.toHaveBeenCalled()
            expect(doc.update).toHaveBeenCalledTimes(1)
            expect(doc.lastUpdate._id).toBe('hausregeln-vorteile-0')
            expect(doc.lastUpdate.img).toBe('icons/custom.webp')
            expect(doc.lastUpdate.ownership).toEqual({ default: 2 })
            expect(doc.lastUpdate.flags.other).toEqual({ keep: true })
            expect(doc.lastUpdate.system.text).toBe('neu')
            expect(doc.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['e1'])
            expect(doc.createEmbeddedDocuments).toHaveBeenCalledWith(
                'ActiveEffect',
                scriptedVorteil.effects,
            )
            expect(results.updated).toEqual([
                { name: 'Zäh', pack: 'hausregeln-vorteile', type: 'vorteile' },
            ])
        })
    })

    describe('Vorteil that lost its script', () => {
        it('removes the effect the old script produced and keeps the others', async () => {
            const scriptEffect = { id: 'e1', flags: { ilaris: { sourceType: 'vorteil' } } }
            const manualEffect = { id: 'e2', flags: {} }
            const pack = createRulePack('hausregeln-vorteile', [
                {
                    name: 'Zäh',
                    type: 'vorteil',
                    system: { sephrastoScript: 'modifyWS(1)', text: 'alt' },
                    effects: [scriptEffect, manualEffect],
                },
            ])
            installPacks([pack])
            const doc = pack.documents.get('hausregeln-vorteile-0')

            await CompendiumUpdater.updateCompendiumPacks(
                {
                    vorteile: [
                        {
                            name: 'Zäh',
                            type: 'vorteil',
                            system: { sephrastoScript: '', gruppe: 0, text: 'ohne Bonus' },
                            effects: [],
                        },
                    ],
                },
                'Hausregeln',
            )

            expect(doc.lastUpdate.system.sephrastoScript).toBe('')
            expect(doc.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['e1'])
            expect(doc.createEmbeddedDocuments).not.toHaveBeenCalled()
        })

        it('leaves a Vorteil without any script effect alone', async () => {
            const manualEffect = { id: 'e2', flags: {} }
            const pack = createRulePack('hausregeln-vorteile', [
                { name: 'Zäh', type: 'vorteil', system: { text: 'alt' }, effects: [manualEffect] },
            ])
            installPacks([pack])
            const doc = pack.documents.get('hausregeln-vorteile-0')

            await CompendiumUpdater.updateCompendiumPacks(
                {
                    vorteile: [
                        { name: 'Zäh', type: 'vorteil', system: { text: 'neu' }, effects: [] },
                    ],
                },
                'Hausregeln',
            )

            expect(doc.deleteEmbeddedDocuments).not.toHaveBeenCalled()
            expect(doc.createEmbeddedDocuments).not.toHaveBeenCalled()
        })
    })

    describe('packs of a rule set that grows', () => {
        const setFolder = jest.fn(async () => {})
        const install = (packs) => {
            setFolder.mockClear()
            installPacks(packs)
            global.Folder = { create: jest.fn(async () => ({ id: 'folder-neu' })) }
            global.CompendiumCollection = {
                createCompendium: jest.fn(async (metadata) => ({
                    collection: `world.${metadata.name}`,
                    metadata,
                    setFolder,
                })),
            }
        }

        afterEach(() => {
            delete global.Folder
            delete global.CompendiumCollection
        })

        it('creates the pack for an entry type the rule set did not have before', async () => {
            const pack = createRulePack('hausregeln-vorteile', [
                { name: 'Zäh', type: 'vorteil', flags: { ilaris: { ruleImport: true } } },
            ])
            pack.folder = { id: 'folder-alt' }
            install([pack])

            const results = await CompendiumUpdater.updateCompendiumPacks(
                {
                    vorteile: [{ name: 'Zäh', type: 'vorteil', system: {}, flags: {} }],
                    talente: [{ name: 'Boote fahren', type: 'talent', system: {}, flags: {} }],
                    waffen: [],
                },
                'Hausregeln',
            )

            expect(CompendiumCollection.createCompendium).toHaveBeenCalledTimes(1)
            expect(CompendiumCollection.createCompendium.mock.calls[0][0]).toMatchObject({
                name: 'hausregeln-talente',
                label: 'Hausregeln - Talente',
                folder: 'folder-alt',
            })
            expect(Folder.create).not.toHaveBeenCalled()
            // Foundry 14 ignores `folder` at creation: the pack is moved afterwards.
            expect(setFolder).toHaveBeenCalledWith('folder-alt')
            const [created, options] = Item.createDocuments.mock.calls[0]
            expect(created.map((item) => item.name)).toEqual(['Boote fahren'])
            expect(created[0].flags.ilaris.ruleImport).toBe(true)
            expect(options).toEqual({ pack: 'world.hausregeln-talente' })
            expect(results.created).toContainEqual({
                name: 'Boote fahren',
                pack: 'Hausregeln - Talente',
                type: 'talente',
            })
            expect(results.errors).toEqual([])
        })

        it('reports a pack that could not be created', async () => {
            const pack = createRulePack('hausregeln-vorteile', [])
            install([pack])
            CompendiumCollection.createCompendium.mockRejectedValue(new Error('nicht erlaubt'))

            const results = await CompendiumUpdater.updateCompendiumPacks(
                { talente: [{ name: 'Boote fahren', type: 'talent', system: {}, flags: {} }] },
                'Hausregeln',
            )

            expect(results.errors).toEqual([
                { type: 'pack', name: 'Talente', error: 'nicht erlaubt' },
            ])
        })

        it('creates neither folder nor pack for a rule set without entries', async () => {
            install([])

            const results = await CompendiumUpdater.updateCompendiumPacks(
                { vorteile: [], talente: [] },
                'Hausregeln',
                { notify: false },
            )

            expect(Folder.create).not.toHaveBeenCalled()
            expect(CompendiumCollection.createCompendium).not.toHaveBeenCalled()
            expect(results).toEqual({ updated: [], created: [], deleted: [], kept: [], errors: [] })
        })

        it('stays silent when the caller reports the result itself', async () => {
            install([])

            await CompendiumUpdater.updateCompendiumPacks(
                { talente: [{ name: 'Boote fahren', type: 'talent', system: {}, flags: {} }] },
                'Hausregeln',
                { notify: false },
            )

            expect(ui.notifications.warn).not.toHaveBeenCalled()
            expect(Folder.create).toHaveBeenCalledTimes(1)
            expect(setFolder).toHaveBeenCalledWith('folder-neu')
        })

        it('announces new compendiums of a manual update', async () => {
            install([])

            await CompendiumUpdater.updateCompendiumPacks(
                { talente: [{ name: 'Boote fahren', type: 'talent', system: {}, flags: {} }] },
                'Hausregeln',
            )

            expect(ui.notifications.warn).toHaveBeenCalledTimes(1)
        })
    })

    describe('rule-import flag', () => {
        it('flags updated and created items', async () => {
            const pack = createRulePack('hausregeln-talente', [
                { name: 'Klettern', type: 'talent', flags: { ilaris: { other: 1 } } },
            ])
            installPacks([pack])

            await CompendiumUpdater.updateCompendiumPacks(
                {
                    talente: [
                        { name: 'Klettern', type: 'talent', system: {}, flags: {} },
                        { name: 'Schwimmen', type: 'talent', system: {}, flags: {} },
                    ],
                },
                'Hausregeln',
            )

            const updated = pack.documents.get('hausregeln-talente-0').lastUpdate
            expect(updated.flags.ilaris).toEqual({ other: 1, ruleImport: true })
            expect(Item.create).toHaveBeenCalledTimes(1)
            const [created, options] = Item.create.mock.calls[0]
            expect(created.flags.ilaris.ruleImport).toBe(true)
            expect(options).toEqual({ pack: 'world.hausregeln-talente' })
        })

        it('flags the items of newly created packs', async () => {
            installPacks([])
            global.Folder = { create: jest.fn(async () => ({ id: 'folder-1' })) }
            global.CompendiumCollection = {
                createCompendium: jest.fn(async (metadata) => ({
                    collection: `world.${metadata.name}`,
                })),
            }

            const results = await CompendiumCreator.createCompendiumPacks(
                { talente: [{ name: 'Klettern', type: 'talent', system: {}, flags: {} }] },
                'Hausregeln',
            )

            const [created] = Item.createDocuments.mock.calls[0]
            expect(created[0].flags.ilaris.ruleImport).toBe(true)
            expect(results.createdPacks[0].packId).toBe('world.hausregeln-talente')
            delete global.Folder
            delete global.CompendiumCollection
        })
    })

    describe('entries Foundry does not accept', () => {
        // Foundry reports an invalid document and goes on: the call returns
        // without the document instead of throwing.
        it('reports a new entry that was not created', async () => {
            const pack = createRulePack('hausregeln-talente', [])
            installPacks([pack])
            Item.create.mockResolvedValueOnce(undefined)

            const results = await CompendiumUpdater.updateCompendiumPacks(
                { talente: [{ name: 'Schwimmen', type: 'talent', system: {}, flags: {} }] },
                'Hausregeln',
            )

            expect(results.created).toEqual([])
            expect(results.errors).toEqual([
                { type: 'item', name: 'Schwimmen', error: expect.stringContaining('abgelehnt') },
            ])
        })

        it('reports the entries a new pack did not take', async () => {
            installPacks([])
            global.Folder = { create: jest.fn(async () => ({ id: 'folder-1' })) }
            global.CompendiumCollection = {
                createCompendium: jest.fn(async (metadata) => ({
                    collection: `world.${metadata.name}`,
                })),
            }
            Item.createDocuments.mockResolvedValueOnce([{ name: 'Klettern' }])

            const results = await CompendiumCreator.createCompendiumPacks(
                {
                    talente: [
                        { name: 'Klettern', type: 'talent', system: {}, flags: {} },
                        { name: 'Schwimmen', type: 'talent', system: {}, flags: {} },
                    ],
                },
                'Hausregeln',
            )

            expect(results.createdPacks[0].itemCount).toBe(1)
            expect(results.errors).toEqual([
                { type: 'item', name: 'Schwimmen', error: expect.stringContaining('abgelehnt') },
            ])
            delete global.Folder
            delete global.CompendiumCollection
        })

        it('reports the entries the pack of a new entry type did not take', async () => {
            const pack = createRulePack('hausregeln-talente', [])
            installPacks([pack])
            global.CompendiumCollection = {
                createCompendium: jest.fn(async (metadata) => ({
                    collection: `world.${metadata.name}`,
                })),
            }
            Item.createDocuments.mockResolvedValueOnce([{ name: 'Finte' }])

            const results = await CompendiumUpdater.updateCompendiumPacks(
                {
                    manoever: [
                        { name: 'Finte', type: 'manoever', system: {}, flags: {} },
                        { name: 'Hammerschlag', type: 'manoever', system: {}, flags: {} },
                    ],
                },
                'Hausregeln',
            )

            expect(results.created.map((entry) => entry.name)).toEqual(['Finte'])
            expect(results.errors).toEqual([
                {
                    type: 'item',
                    name: 'Hammerschlag',
                    error: expect.stringContaining('abgelehnt'),
                },
            ])
            delete global.CompendiumCollection
        })

        // Foundry trims a name when it stores the document.
        it('takes an entry as created whose name Foundry trimmed', () => {
            expect(
                CompendiumCreator.rejectedNames([{ name: ' Finte ' }], [{ name: 'Finte' }]),
            ).toEqual([])
        })

        it('counts entries of the same name one by one', () => {
            expect(
                CompendiumCreator.rejectedNames(
                    [{ name: 'Finte' }, { name: 'Finte' }, { name: 'Klettern' }],
                    [{ name: 'Finte' }, { name: 'Klettern' }],
                ),
            ).toEqual(['Finte'])
        })
    })

    describe('deletion', () => {
        it('deletes only flagged items and reports the others as kept', async () => {
            const pack = createRulePack('hausregeln-talente', [
                { name: 'Klettern', type: 'talent', flags: { ilaris: { ruleImport: true } } },
                { name: 'Veraltet', type: 'talent', flags: { ilaris: { ruleImport: true } } },
                { name: 'Eigenbau', type: 'talent', flags: {} },
            ])
            installPacks([pack])

            const results = await CompendiumUpdater.updateCompendiumPacks(
                { talente: [{ name: 'Klettern', type: 'talent', system: {}, flags: {} }] },
                'Hausregeln',
            )

            expect(pack.documents.get('hausregeln-talente-1')).toBeUndefined()
            expect(pack.documents.get('hausregeln-talente-2').delete).not.toHaveBeenCalled()
            expect(results.deleted.map((entry) => entry.name)).toEqual(['Veraltet'])
            expect(results.kept.map((entry) => entry.name)).toEqual(['Eigenbau'])
        })
    })

    describe('Pre-Effekte', () => {
        it('keeps maintained Pre-Effekte on update', async () => {
            const preEffects = [{ name: 'Ignifaxius', type: 'damage' }]
            const pack = createRulePack('hausregeln-uebernatuerlichetalente', [
                { name: 'Ignifaxius', type: 'zauber', system: { preEffects, text: 'alt' } },
            ])
            installPacks([pack])

            await CompendiumUpdater.updateCompendiumPacks(
                {
                    uebernatuerlicheTalente: [
                        { name: 'Ignifaxius', type: 'zauber', system: { text: 'neu' }, flags: {} },
                    ],
                },
                'Hausregeln',
            )

            const update = pack.documents.get('hausregeln-uebernatuerlichetalente-0').lastUpdate
            // A spell is updated in part: only the rule fields of the XML are
            // written, so the Pre-Effekte of the pack entry stay untouched.
            expect(update.system).toEqual({ text: 'neu' })
            expect(update.flags.ilaris.ruleImport).toBe(true)
        })
    })

    describe('pack matching', () => {
        it('matches only the exact pack names of the rule set', async () => {
            const own = createRulePack('haus-talente', [{ name: 'A', type: 'talent' }])
            const longer = createRulePack('haus-erweitert-talente', [{ name: 'B', type: 'talent' }])
            const prefixed = createRulePack('mein-haus-talente', [{ name: 'C', type: 'talent' }])
            installPacks([own, longer, prefixed])

            expect(CompendiumUpdater.findMatchingPacks('Haus')).toEqual([own])
            expect(CompendiumUpdater.getPackIds('Haus')).toEqual({ talente: 'world.haus-talente' })

            await CompendiumUpdater.updateCompendiumPacks(
                { talente: [{ name: 'A', type: 'talent', system: {}, flags: {} }] },
                'Haus',
            )

            expect(longer.getDocuments).not.toHaveBeenCalled()
            expect(prefixed.getDocuments).not.toHaveBeenCalled()
        })

        it('tells talents and supernatural talents of one rule set apart', () => {
            const talente = createRulePack('haus-talente')
            const zauber = createRulePack('haus-uebernatuerlichetalente')
            installPacks([talente, zauber])

            expect(CompendiumUpdater.getPackIds('Haus')).toEqual({
                talente: 'world.haus-talente',
                uebernatuerlicheTalente: 'world.haus-uebernatuerlichetalente',
            })
        })
    })
})

describe('XML rule compendium updater', () => {
    const existing = {
        _id: 'item-id',
        name: 'Adlerauge',
        type: 'zauber',
        system: {
            text: 'Alte Regel.\n\nAutomatisierung: +4 auf Sinnesschärfe.',
            fertigkeiten: 'Alt',
            preEffects: [{ type: 'skillBonus', value: 4 }],
            zone: { radius: 4 },
            magicResistance: { enabled: true },
            ballistic: { enabled: true },
            requiresConcentration: true,
            spellModifications: [{ id: 'one' }],
            spellModificationGroups: [{ id: 'group' }],
            fertigkeit_ausgewaehlt: 'Sinnesschärfe',
            pw: 12,
            gruppe: 3,
        },
        effects: [{ label: 'Bonus' }],
    }
    const xml = {
        name: 'Adlerauge',
        type: 'zauber',
        system: {
            text: 'Neue Regel.',
            fertigkeiten: 'Neu',
            fertigkeit_ausgewaehlt: 'auto',
            pw: 0,
            gruppe: 0,
        },
        effects: [],
    }

    it('refreshes only XML rule fields and retains authored automation', () => {
        const update = CompendiumUpdater.mergeItemData(existing, xml)
        expect(update._id).toBe('item-id')
        expect(update.system).toEqual({
            text: 'Neue Regel.\n\nAutomatisierung: +4 auf Sinnesschärfe.',
            fertigkeiten: 'Neu',
        })
        expect(update.effects).toBeUndefined()
        expect(update.system.preEffects).toBeUndefined()
        expect(update.system.zone).toBeUndefined()
        expect(update.system.pw).toBeUndefined()
    })

    it('does not duplicate an automation section supplied by XML', () => {
        const withNote = structuredClone(xml)
        withNote.system.text = 'Neue Regel.\n\nAutomatisierung: XML-Notiz.'
        const update = CompendiumUpdater.mergeItemData(existing, withNote)
        expect(update.system.text).toBe('Neue Regel.\n\nAutomatisierung: +4 auf Sinnesschärfe.')
    })

    it('keeps full converter data for newly created entries', () => {
        const created = CompendiumUpdater.mergeItemData(null, { ...xml, _id: 'temporary' })
        expect(created._id).toBeUndefined()
        expect(created.system.fertigkeit_ausgewaehlt).toBe('auto')
    })
})
