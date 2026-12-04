import {
    CREATURE_TYPE_ICONS,
    IMPORT_FLAG,
    buildCreature,
    creatureCreateData,
    creatureTypeIcon,
    creatureTypeKey,
    creatureUpdate,
    parseCreatureFile,
    traitLabel,
} from '../kreatur.js'
import { KREATUR_EIGENSCHAFTEN } from '../kreaturenregeln.js'
import { createActor } from '../../_spec/importer-test-helpers.js'
import { fixtureText } from './fixtures.js'

const rawFile = (name) => JSON.parse(fixtureText(`${name}.kreatur.json`))
const codeOf = (action) => {
    try {
        action()
    } catch (error) {
        return error.code
    }
    return null
}

/** Pack entries by kind and name, as `sync.js` resolves them from the compendiums. */
const PACK = {
    vorteil: {
        Standfest: {
            name: 'Standfest',
            type: 'vorteil',
            img: 'icons/standfest.svg',
            system: {
                voraussetzung: 'Attribut KK 6',
                gruppe: 2,
                text: 'Du stürzt nicht so leicht.',
                sephrastoScript: 'modifyWS(1)',
                foundryScript: 'actor.ws += 1',
            },
            effects: [{ name: 'WS +1' }],
        },
        'Angepasst (Dunkelheit) II': {
            name: 'Angepasst (Dunkelheit) II',
            type: 'vorteil',
            system: {
                voraussetzung: 'Vorteil Angepasst (Dunkelheit) I',
                gruppe: 0,
                text: 'Dunkel.',
            },
        },
        'Angepasst II': {
            name: 'Angepasst II',
            type: 'vorteil',
            system: { voraussetzung: 'Vorteil Angepasst I', gruppe: 0, text: 'Allgemein.' },
        },
        Niederwerfen: {
            name: 'Niederwerfen',
            type: 'vorteil',
            system: { voraussetzung: 'Attribut KK 4', gruppe: 2, text: 'Erlaubt Niederwerfen.' },
        },
        Sturmangriff: {
            name: 'Sturmangriff',
            type: 'vorteil',
            system: { voraussetzung: '', gruppe: 2, text: 'Erlaubt Sturmangriff.' },
        },
    },
    manoever: {
        Überrennen: {
            name: 'Überrennen',
            type: 'manoever',
            system: { text: 'Bewegung durch das Feld des Gegners.', modifications: { 0: {} } },
        },
    },
    waffeneigenschaft: {
        Zerbrechlich: { name: 'Zerbrechlich', type: 'waffeneigenschaft', system: { text: '' } },
        Umklammern: {
            name: 'Umklammern',
            type: 'waffeneigenschaft',
            system: { text: 'Das Ziel wird festgehalten.' },
        },
    },
    uebernatuerlicheFertigkeit: {
        Dämonisch: { name: 'Dämonisch', type: 'uebernatuerliche_fertigkeit', system: {} },
    },
    spruch: {
        Fesselranken: {
            name: 'Fesselranken',
            type: 'zauber',
            img: 'icons/zauber.svg',
            system: {
                fertigkeiten: 'Humus',
                fertigkeit_ausgewaehlt: 'Humus',
                text: 'Ranken fesseln das Ziel.',
                kosten: '8 AsP',
                pw: 0,
            },
        },
    },
    talent: {
        Schwimmen: { name: 'Schwimmen', type: 'talent', system: { text: 'Über Wasser bleiben.' } },
    },
}

const lookup = jest.fn(async (kind, name) => PACK[kind]?.[name] ?? null)
const build = (name) => buildCreature(parseCreatureFile(rawFile(name)), lookup)
const byType = (built, type) => built.items.filter((item) => item.type === type)
const named = (built, name) => built.items.find((item) => item.name === name)

describe('parseCreatureFile', () => {
    it('returns the one creature of a sephrasto-kreaturen file', () => {
        const kreatur = parseCreatureFile(rawFile('wolf'))

        expect(kreatur.name).toBe('Wolf')
        expect(kreatur.angriffe).toHaveLength(1)
    })

    it('fills in the lists a sparse file leaves out', () => {
        const kreatur = parseCreatureFile({
            format: 'sephrasto-kreaturen',
            version: 1,
            kreaturen: [{ schema_version: 1, name: 'Karg' }],
        })

        expect(kreatur).toMatchObject({
            attribute: {},
            werte: {},
            bewegung: [],
            angriffe: [],
            eigenschaften: [],
            fertigkeiten: [],
            abschnitte: [],
        })
    })

    it.each([
        ['something that is no object', () => 'text'],
        ['another format', (raw) => ({ ...raw, format: 'sephrasto-charakter' })],
        ['another file version', (raw) => ({ ...raw, version: 2 })],
        ['no creature', (raw) => ({ ...raw, kreaturen: [] })],
        ['two creatures', (raw) => ({ ...raw, kreaturen: [raw.kreaturen[0], raw.kreaturen[0]] })],
        [
            'another schema version',
            (raw) => ({ ...raw, kreaturen: [{ ...raw.kreaturen[0], schema_version: 2 }] }),
        ],
        ['a creature without a name', (raw) => ({ ...raw, kreaturen: [{ schema_version: 1 }] })],
        [
            'attacks that are no list',
            (raw) => ({ ...raw, kreaturen: [{ ...raw.kreaturen[0], angriffe: 'Biss' }] }),
        ],
    ])('rejects %s', (label, change) => {
        expect(codeOf(() => parseCreatureFile(change(rawFile('wolf'))))).toBe('invalid-creature')
    })
})

describe('creature types', () => {
    it.each([
        ['Dämon', 'daemon'],
        ['Tier', 'tier'],
        ['Humanoid', 'humanoid'],
        ['Elementar', 'elementar'],
        ['Dschinn', 'elementar'],
        ['Elementarer Meister', 'elementar'],
        ['Untoter', 'untot'],
        ['Ghul', 'untot'],
        ['Geist', 'geist'],
        ['Daimonid', 'daimonid'],
        ['Chimäre', 'daimonid'],
        ['Mythenwesen', 'mythen'],
        ['Feenwesen', 'fee'],
        ['Effektwesen', 'humanoid'],
        ['', 'humanoid'],
    ])('maps %s to %s', (typ, key) => {
        expect(creatureTypeKey(typ)).toBe(key)
    })

    it('names the system icon of a type', () => {
        expect(creatureTypeIcon('untot')).toBe(
            'systems/Ilaris/assets/images/token/kreaturentypen/untot.png',
        )
        expect(CREATURE_TYPE_ICONS).toHaveLength(9)
        expect(CREATURE_TYPE_ICONS).toContain(creatureTypeIcon('daemon'))
    })
})

describe('traitLabel', () => {
    const resistenz = KREATUR_EIGENSCHAFTEN['ilaris:resistenz']

    it('writes the rank as a roman numeral and the other parameters in brackets', () => {
        const ref = { key: 'ilaris:resistenz', parameter: { schadensquelle: 'Feuer', stufe: 2 } }

        expect(traitLabel(ref, resistenz)).toBe('Resistenz II (Feuer)')
    })

    it('keeps the parameter order of the trait and appends the note', () => {
        const ref = {
            key: 'ilaris:aura',
            notiz: 'nur im Wasser',
            parameter: {
                wirkung: 'Furcht I',
                art: 'Gestank',
                intervall: 'jede Runde',
                probe: 'KO 16',
            },
        }

        expect(traitLabel(ref, KREATUR_EIGENSCHAFTEN['ilaris:aura'])).toBe(
            'Aura (Gestank, KO 16, jede Runde, Furcht I) — nur im Wasser',
        )
    })

    it('falls back to the name of the file, then to the key', () => {
        expect(traitLabel({ key: '', name: 'Koloss II', parameter: {} })).toBe('Koloss II')
        expect(traitLabel({ key: 'hausregel:sumpfhaut', name: '' })).toBe('hausregel:sumpfhaut')
        expect(traitLabel({ key: 'Umklammern', notiz: '–4, 16' })).toBe('Umklammern — –4, 16')
    })

    it('leaves out empty parameters and prints a rank beyond ten as a number', () => {
        const ref = { key: 'ilaris:resistenz', parameter: { stufe: 12, schadensquelle: '' } }

        expect(traitLabel(ref, resistenz)).toBe('Resistenz 12')
    })
})

describe('buildCreature', () => {
    beforeEach(() => lookup.mockClear())

    describe('the wolf of the base rules', () => {
        let built
        beforeEach(async () => {
            built = await build('wolf')
        })

        it('maps name, description, type and values', () => {
            expect(built.name).toBe('Wolf')
            expect(built.typeKey).toBe('tier')
            expect(built.system).toEqual({
                kurzbeschreibung: 'Verbreitetes Rudeltier.',
                kreaturentyp: 'tier',
                attribute: {
                    CH: { pw: 0 },
                    FF: { pw: 0 },
                    GE: { pw: 14 },
                    IN: { pw: 0 },
                    KK: { pw: 6 },
                    KL: { pw: 0 },
                    KO: { pw: 6 },
                    MU: { pw: 6 },
                },
                kampfwerte: {
                    ws: 4,
                    ws_stern: 5,
                    mr: 2,
                    ini: 2,
                    gs: 8,
                    gs_schwimmend: 0,
                    koloss: 0,
                },
                energien: { asp: { max: 0 }, kap: { max: 0 }, gup: { max: 0 } },
                schips: { schips: 0 },
            })
        })

        it('creates the attack with its weapon property', () => {
            expect(byType(built, 'angriff')).toEqual([
                {
                    name: 'Biss',
                    type: 'angriff',
                    system: {
                        typ: 'Nah',
                        at: 6,
                        vt: 6,
                        tp: '2W6',
                        rw: 0,
                        lz: 0,
                        haerte: 0,
                        wm_at: 0,
                        eigenschaften: [{ name: 'Zerbrechlich', text: null }],
                    },
                    flags: IMPORT_FLAG,
                },
            ])
        })

        it('takes Vorteile and Regeln from the Vorteil packs, in the notation of the pack', () => {
            expect(byType(built, 'vorteil').map((item) => item.name)).toEqual([
                'Angepasst (Dunkelheit) II',
                'Niederwerfen',
                'Standfest',
                'Sturmangriff',
            ])
            expect(named(built, 'Angepasst (Dunkelheit) II').system.text).toBe('Dunkel.')
        })

        it('copies a Vorteil without its script and effects', () => {
            expect(named(built, 'Standfest')).toEqual({
                name: 'Standfest',
                type: 'vorteil',
                img: 'icons/standfest.svg',
                system: {
                    voraussetzung: 'Attribut KK 6',
                    gruppe: 2,
                    text: 'Du stürzt nicht so leicht.',
                },
                flags: IMPORT_FLAG,
            })
        })

        it('creates free talents with their probe value', () => {
            expect(byType(built, 'freiesTalent')).toEqual(
                ['Laufen', 'Pirschen', 'Wachsamkeit', 'Zähigkeit'].map((name, index) => ({
                    name,
                    type: 'freiesTalent',
                    system: { text: '', pw: ['24', '12', '18', '4'][index], profan: true },
                    flags: IMPORT_FLAG,
                })),
            )
        })

        it('keeps text sections and the source as info items', () => {
            expect(byType(built, 'info').map((item) => item.name)).toEqual(['Varianten', 'Quelle'])
            expect(named(built, 'Varianten').system.text).toMatch(/^Großer Hund: gleiche Werte\./)
            expect(named(built, 'Quelle').system.text).toBe(
                'Ilaris 2 (Mai 2021, Errata Juli 2021), S. 108, https://ilarisblog.wordpress.com/wp-content/uploads/2021/07/ilaris.pdf',
            )
        })

        it('reports nothing as missing', () => {
            expect(built.missing).toEqual([])
        })
    })

    describe('a creature that uses every part of the format', () => {
        let built
        beforeEach(async () => {
            built = await build('sumpfkrokodil')
        })

        it('maps the type, energies, fate points and every kind of movement', () => {
            expect(built.typeKey).toBe('daemon')
            expect(built.system.kampfwerte).toEqual({
                ws: 9,
                // No WS* in the file: the wound threshold applies unchanged.
                ws_stern: 9,
                mr: 14,
                ini: 3,
                gs: 4,
                gs_schwimmend: 8,
                koloss: 2,
            })
            expect(built.system.energien).toEqual({
                asp: { max: 24 },
                kap: { max: 0 },
                gup: { max: 0 },
            })
            expect(built.system.schips).toEqual({ schips: 2 })
            expect(named(built, 'Bewegung').system.text).toBe('Fliegend 12')
        })

        it('reads hardness and weapon modifier out of the configuration', () => {
            const biss = named(built, 'Biss').system

            expect(biss).toMatchObject({ typ: 'Nah', at: 14, vt: 8, tp: '3W6+4', rw: 1, lz: 0 })
            expect(biss).toMatchObject({ haerte: 8, wm_at: -1 })
        })

        it('names attack properties with their note and their rule text', () => {
            expect(named(built, 'Biss').system.eigenschaften).toEqual([
                { name: 'Umklammern — –4, 16', text: 'Das Ziel wird festgehalten.' },
                {
                    name: 'Nachbrennen',
                    text: expect.stringMatching(/geht das Opfer in Flammen auf/),
                },
                { name: 'Niederwerfen', text: 'Erlaubt Niederwerfen.' },
            ])
        })

        it('stores a ranged attack with the upper bound of its range', () => {
            expect(named(built, 'Schlammspucken').system).toEqual({
                typ: 'Fern',
                at: 10,
                vt: 0,
                tp: '',
                rw: 8,
                lz: 2,
                haerte: 0,
                wm_at: 0,
                eigenschaften: [],
            })
        })

        it('creates traits with label and rule text', () => {
            const traits = byType(built, 'eigenschaft')

            expect(traits.map((item) => item.name)).toEqual([
                'Koloss II',
                'Resistenz II (Feuer)',
                'Aura (Gestank, KO 16, jede Runde, Furcht I) — nur im Wasser',
                'Astralsinn',
                'hausregel:sumpfhaut',
                'Sumpfläufer',
                'Überrennen',
            ])
            expect(named(built, 'Resistenz II (Feuer)')).toEqual({
                name: 'Resistenz II (Feuer)',
                type: 'eigenschaft',
                system: {
                    text: 'Verringert erlittene Wunden der angegebenen Schadensquelle um die Stufe (I–IV). (Ilaris 2, S. 98)',
                },
                flags: IMPORT_FLAG,
            })
            expect(named(built, 'Koloss II').system.text).toBe('')
        })

        it('takes the text of a Regel from the Manöver packs when no Vorteil has its name', () => {
            expect(named(built, 'Überrennen')).toMatchObject({
                type: 'eigenschaft',
                system: { text: 'Bewegung durch das Feld des Gegners.' },
            })
        })

        it('falls back to the plain Vorteil when the pack has no variant for the parameter', () => {
            // The pack knows "Angepasst II" but no "Angepasst (Wasser) II".
            expect(named(built, 'Angepasst II (Wasser)')).toMatchObject({
                type: 'vorteil',
                system: { text: 'Allgemein.' },
            })
        })

        it('reports references that nothing resolves, and only those', () => {
            expect(built.missing).toEqual(['hausregel:sumpfhaut', 'Sumpfläufer'])
        })

        it('turns a supernatural skill with its spells into a skill and spell items', () => {
            expect(named(built, 'Dämonisch')).toEqual({
                name: 'Dämonisch',
                type: 'freiesTalent',
                system: { text: '', pw: '16', profan: false },
                flags: IMPORT_FLAG,
            })
            // The sheet derives a spell's probe value from the skill named here.
            expect(named(built, 'Fesselranken')).toEqual({
                name: 'Fesselranken',
                type: 'zauber',
                img: 'icons/zauber.svg',
                system: {
                    fertigkeiten: 'Dämonisch',
                    fertigkeit_ausgewaehlt: 'auto',
                    text: 'Ranken fesseln das Ziel.',
                    kosten: '8 AsP',
                    pw: 0,
                },
                flags: IMPORT_FLAG,
            })
        })

        it('keeps a profane talent profane and adds its text', () => {
            expect(named(built, 'Schwimmen').system).toEqual({
                text: 'Über Wasser bleiben.',
                pw: '20',
                profan: true,
            })
        })

        it('lists skills without a value as free skills', () => {
            expect(named(built, 'Freie Fertigkeiten')).toMatchObject({
                type: 'info',
                system: { text: 'Baumeister (meisterlich)' },
            })
            expect(named(built, 'Baumeister (meisterlich)')).toBeUndefined()
        })

        it('keeps a section with entries as text and makes its entries rollable', () => {
            expect(named(built, 'Verwandlung')).toMatchObject({
                type: 'info',
                system: { text: 'Ignifaxius (14), Sumpfnebel (12)' },
            })
            expect(named(built, 'Ignifaxius')).toMatchObject({
                type: 'freiesTalent',
                system: { pw: '14', profan: false },
            })
            expect(named(built, 'Sumpfnebel')).toMatchObject({
                type: 'freiesTalent',
                system: { pw: '12', profan: false },
            })
        })

        it('marks every item as created by the import', () => {
            expect(built.items.length).toBeGreaterThan(15)
            expect(built.items.every((item) => item.flags.ilaris.sephrastoImport === true)).toBe(
                true,
            )
            // Foundry cleans the data it is given in place: no two items share a flag object.
            expect(new Set(built.items.map((item) => item.flags)).size).toBe(built.items.length)
        })
    })

    it('asks the packs only for names the file references', async () => {
        await build('wolf')

        expect(lookup.mock.calls).toContainEqual(['vorteil', 'Angepasst (Dunkelheit) II'])
        expect(lookup.mock.calls).toContainEqual(['waffeneigenschaft', 'Zerbrechlich'])
        expect(lookup.mock.calls.every(([, name]) => typeof name === 'string' && name)).toBe(true)
    })

    it('works without any pack', async () => {
        const built = await buildCreature(parseCreatureFile(rawFile('wolf')), async () => null)

        expect(byType(built, 'vorteil')).toEqual([])
        expect(byType(built, 'eigenschaft').map((item) => item.name)).toEqual([
            'Angepasst II (Dunkelheit)',
            'Niederwerfen',
            'Standfest',
            'Sturmangriff',
        ])
        expect(built.missing).toEqual([
            'Zerbrechlich',
            'Angepasst II (Dunkelheit)',
            'Niederwerfen',
            'Standfest',
            'Sturmangriff',
        ])
    })

    it('reads Koloss out of the values when the file carries it there', async () => {
        const raw = rawFile('wolf')
        raw.kreaturen[0].werte.Koloss = 1

        const built = await buildCreature(parseCreatureFile(raw), lookup)

        expect(built.system.kampfwerte.koloss).toBe(1)
    })
})

describe('creatureCreateData', () => {
    it('starts a new creature with full energy and the icon of its type', async () => {
        const built = await build('sumpfkrokodil')

        const data = creatureCreateData(built)

        expect(data).toMatchObject({
            name: 'Sumpfkrokodil',
            type: 'kreatur',
            img: 'systems/Ilaris/assets/images/token/kreaturentypen/daemon.png',
            prototypeToken: {
                texture: { src: 'systems/Ilaris/assets/images/token/kreaturentypen/daemon.png' },
            },
        })
        expect(data.system.energien.asp).toEqual({ max: 24, value: 24 })
        expect(data.system.schips).toEqual({ schips: 2, schips_stern: 2 })
        expect(data.items).toBe(built.items)
    })
})

describe('creatureUpdate', () => {
    const playedActor = () =>
        createActor({
            name: 'Sumpfkrokodil',
            system: {
                gesundheit: { wunden: 3, erschoepfung: 1 },
                energien: { asp: { max: 30, value: 28 }, kap: { max: 0, value: 0 } },
                schips: { schips: 4, schips_stern: 1 },
                kampfwerte: { ws: 7, baseIni: 5 },
            },
            items: [
                { name: 'Biss', type: 'angriff', flags: { ilaris: { sephrastoImport: true } } },
                {
                    name: 'Alter Zauber',
                    type: 'zauber',
                    flags: { ilaris: { sephrastoImport: true } },
                },
                { name: 'Von Hand', type: 'eigenschaft' },
            ],
        })

    it('replaces the mapped fields and caps the current energy', async () => {
        const actor = playedActor()

        const { changes } = creatureUpdate(actor, await build('sumpfkrokodil'))

        expect(changes).toMatchObject({
            name: 'Sumpfkrokodil',
            'system.kurzbeschreibung': 'Ein besessenes Krokodil aus dem Sumpf.',
            'system.kreaturentyp': 'daemon',
            'system.attribute.KK.pw': 18,
            'system.attribute.CH.pw': 0,
            'system.kampfwerte.ws': 9,
            'system.kampfwerte.koloss': 2,
            'system.energien.asp.max': 24,
            'system.energien.asp.value': 24,
            'system.schips.schips': 2,
        })
    })

    it('leaves wounds, exhaustion and energy below the new maximum alone', async () => {
        const actor = playedActor()
        actor.system.energien.asp.value = 10

        const { changes } = creatureUpdate(actor, await build('sumpfkrokodil'))

        const keys = Object.keys(changes)
        expect(keys.some((key) => key.startsWith('system.gesundheit'))).toBe(false)
        expect(keys).not.toContain('system.energien.asp.value')
        expect(keys).not.toContain('system.schips.schips_stern')
        expect(keys).not.toContain('system.kampfwerte.baseIni')
    })

    it('removes exactly the items of an earlier import', async () => {
        const actor = playedActor()

        const { deleteIds, items } = creatureUpdate(actor, await build('sumpfkrokodil'))

        expect(deleteIds).toEqual(['item-1', 'item-2'])
        expect(items.map((item) => item.name)).toContain('Biss')
    })

    it('renames the prototype token only while it still carries the old name', async () => {
        const actor = playedActor()
        actor.name = 'Krokodil'
        actor.prototypeToken = { name: 'Krokodil' }
        expect(creatureUpdate(actor, await build('sumpfkrokodil')).changes).toMatchObject({
            'prototypeToken.name': 'Sumpfkrokodil',
        })

        actor.prototypeToken = { name: 'Das Biest' }
        expect(
            Object.keys(creatureUpdate(actor, await build('sumpfkrokodil')).changes),
        ).not.toContain('prototypeToken.name')
    })
})

describe('buildCreature: files at the edge of the format', () => {
    /** The wolf with changes applied, built against the test packs. */
    async function wolfWith(change) {
        const raw = rawFile('wolf')
        change(raw.kreaturen[0])
        return buildCreature(parseCreatureFile(raw), lookup)
    }

    it('names a trait that has neither name nor key, so that the creature can be created', async () => {
        const built = await wolfWith((kreatur) => {
            kreatur.eigenschaften = [{ typ: 'Kreatureneigenschaft', name: ' ', key: '' }]
            kreatur.angriffe[0].eigenschaften = [{ typ: 'Vorteil', name: '', key: '' }]
        })

        expect(built.items.every((item) => item.name)).toBe(true)
        expect(byType(built, 'eigenschaft').map((item) => item.name)).toEqual([
            'Unbenannte Eigenschaft',
        ])
        expect(byType(built, 'angriff')[0].system.eigenschaften.map((entry) => entry.name)).toEqual(
            ['Unbenannte Eigenschaft'],
        )
    })

    it('looks up a weapon property and a talent that stand among the traits', async () => {
        const built = await wolfWith((kreatur) => {
            kreatur.eigenschaften = [
                { typ: 'Waffeneigenschaft', key: 'Umklammern', name: 'Umklammern' },
                { typ: 'Talent', key: 'Schwimmen', name: 'Schwimmen' },
                { typ: 'Talent', key: 'Fesselranken', name: 'Fesselranken' },
                { typ: 'Talent', key: 'Unbekannt', name: 'Unbekannt' },
            ]
        })

        expect(byType(built, 'eigenschaft').map((item) => [item.name, item.system.text])).toEqual([
            ['Umklammern', 'Das Ziel wird festgehalten.'],
            ['Schwimmen', 'Über Wasser bleiben.'],
            ['Fesselranken', 'Ranken fesseln das Ziel.'],
            ['Unbekannt', ''],
        ])
        expect(built.missing).toContain('Unbekannt')
        expect(built.missing).not.toContain('Umklammern')
        expect(built.missing).not.toContain('Schwimmen')
    })

    it('keeps the note of a Vorteil that is resolved through its variant in the pack', async () => {
        const built = await wolfWith((kreatur) => {
            kreatur.eigenschaften = [
                {
                    typ: 'Vorteil',
                    key: 'Angepasst II',
                    name: 'Angepasst II',
                    parameter: { umgebung: 'Dunkelheit' },
                    notiz: 'nur nachts',
                },
            ]
        })

        expect(byType(built, 'vorteil').map((item) => item.name)).toEqual([
            'Angepasst (Dunkelheit) II — nur nachts',
        ])
    })

    it('splits a spell list at its own commas only', async () => {
        const built = await wolfWith((kreatur) => {
            kreatur.fertigkeiten = [
                { name: 'Dämonisch (Fesselranken, Höllenpein (2, 4))', wert: '12' },
            ]
        })

        expect(byType(built, 'zauber').map((item) => item.name)).toEqual(['Fesselranken'])
        expect(built.missing).toEqual(expect.arrayContaining(['Höllenpein (2, 4)']))
    })

    it('does not invent a spell for an entry the compendiums do not know', async () => {
        const built = await wolfWith((kreatur) => {
            kreatur.fertigkeiten = [{ name: 'Dämonisch (Fesselranken, alle)', wert: '12' }]
        })

        expect(byType(built, 'zauber').map((item) => item.name)).toEqual(['Fesselranken'])
        expect(named(built, 'Dämonisch').system).toEqual({
            text: 'Ohne Eintrag im Kompendium: alle',
            pw: '12',
            profan: false,
        })
        expect(built.missing).toContain('alle')
    })

    it('reads a skill the compendiums do not know as supernatural when it lists a known spell', async () => {
        const built = await wolfWith((kreatur) => {
            kreatur.fertigkeiten = [{ name: 'Sumpfmagie (Fesselranken)', wert: '14' }]
        })

        expect(named(built, 'Sumpfmagie')).toMatchObject({
            type: 'freiesTalent',
            system: { pw: '14', profan: false },
        })
        expect(named(built, 'Fesselranken').system.fertigkeiten).toBe('Sumpfmagie')
        expect(built.missing).toContain('Sumpfmagie')
    })

    it('keeps a profane talent with a specialisation as one profane talent', async () => {
        const built = await wolfWith((kreatur) => {
            kreatur.fertigkeiten = [{ name: 'Überleben (Sumpf)', wert: '9' }]
        })

        expect(named(built, 'Überleben (Sumpf)').system).toMatchObject({ pw: '9', profan: true })
        expect(byType(built, 'zauber')).toEqual([])
    })

    it('takes the only way a creature moves as its speed', async () => {
        const built = await wolfWith((kreatur) => {
            kreatur.bewegung = [{ art: 'Fliegend', wert: 12 }]
        })

        expect(built.system.kampfwerte.gs).toBe(12)
        expect(named(built, 'Bewegung').system.text).toBe('Fliegend 12')
    })

    it('reads a range with a decimal comma as one number', async () => {
        const built = await wolfWith((kreatur) => {
            kreatur.angriffe[0].rw = '1,5'
        })

        expect(byType(built, 'angriff')[0].system.rw).toBe(1.5)
    })

    it.each(['constructor', '__proto__', 'toString'])(
        'does not take %p for an entry of its tables',
        async (key) => {
            const built = await wolfWith((kreatur) => {
                kreatur.typ = key
                kreatur.eigenschaften = [{ typ: 'Kreatureneigenschaft', key, name: key }]
                kreatur.angriffe[0].eigenschaften = [{ typ: 'Waffeneigenschaft', key, name: key }]
            })

            expect(built.typeKey).toBe('humanoid')
            expect(byType(built, 'eigenschaft')[0]).toMatchObject({
                name: key,
                system: { text: '' },
            })
            expect(byType(built, 'angriff')[0].system.eigenschaften[0]).toEqual({
                name: key,
                text: null,
            })
        },
    )
})

describe('creatureUpdate: icon of the type', () => {
    const built = { name: 'Wesen', typeKey: 'geist', system: buildSystemStub(), items: [] }

    function buildSystemStub() {
        return {
            kurzbeschreibung: '',
            kreaturentyp: 'geist',
            attribute: {},
            kampfwerte: {},
            energien: {},
            schips: { schips: 0 },
        }
    }

    it('follows a changed creature type while the creature still wears a type icon', () => {
        const actor = createActor({ name: 'Wesen' })
        actor.img = creatureTypeIcon('tier')
        actor.prototypeToken = { name: 'Wesen', texture: { src: creatureTypeIcon('tier') } }

        const { changes } = creatureUpdate(actor, built)

        expect(changes.img).toBe(creatureTypeIcon('geist'))
        expect(changes['prototypeToken.texture.src']).toBe(creatureTypeIcon('geist'))
    })

    it('leaves an image alone that someone chose', () => {
        const actor = createActor({ name: 'Wesen' })
        actor.img = 'worlds/welt/eigenes.webp'
        actor.prototypeToken = { name: 'Wesen', texture: { src: 'worlds/welt/token.webp' } }

        const { changes } = creatureUpdate(actor, built)

        expect(changes.img).toBeUndefined()
        expect(changes['prototypeToken.texture.src']).toBeUndefined()
    })
})
