import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_DAMAGE_TYPES } from '../../../settings/damage-types.js'
import {
    materializeZoneGeometry,
    normalizeZoneProfile,
} from '../../../combat/zones/zone-profile.js'
import { resolveIlarisModifiers } from '../../utils/ilaris-modifier-resolver.js'
import { handleModifications } from '../../../combat/dialogs/shared-dialog-helpers.js'
import { materializeArmedCombat } from '../armed-combat-effects.js'
import { materializePreEffectValue } from '../pre-effects-processor.js'
import { materializeItemChanges } from '../item-target-effects.js'

const spellSourceDirectory = join(
    process.cwd(),
    'comp_packs',
    'zauberspruche-und-rituale',
    '_source',
)
const liturgySourceDirectory = join(process.cwd(), 'comp_packs', 'liturgien-und-mirakel', '_source')
const weaponSourceDirectory = join(process.cwd(), 'comp_packs', 'waffen', '_source')
const itemSourceDirectory = join(process.cwd(), 'comp_packs', 'gegenstande', '_source')
const creatureSourceDirectory = join(process.cwd(), 'comp_packs', 'kreaturen', '_source')
const skillSourceDirectories = [
    'fertigkeiten-und-talente',
    'fertigkeiten-und-talente-advanced',
].map((pack) => join(process.cwd(), 'comp_packs', pack, '_source'))

function readSpell(filename) {
    return JSON.parse(readFileSync(join(spellSourceDirectory, filename), 'utf8'))
}

function readLiturgy(filename) {
    return JSON.parse(readFileSync(join(liturgySourceDirectory, filename), 'utf8'))
}

function readWeapon(filename) {
    return JSON.parse(readFileSync(join(weaponSourceDirectory, filename), 'utf8'))
}

function readItem(filename) {
    return JSON.parse(readFileSync(join(itemSourceDirectory, filename), 'utf8'))
}

function readCreature(filename) {
    return JSON.parse(readFileSync(join(creatureSourceDirectory, filename), 'utf8'))
}

test('the in-game quick reference explains first creature import, reuse and Item permissions', () => {
    const journalPath = join(
        process.cwd(),
        'comp_packs',
        'kurzuebersichten',
        '_source',
        'Zauber_Liturgien_Pre_Effects_Quick_Reference_preeffect001.json',
    )
    const journal = JSON.parse(readFileSync(journalPath, 'utf8'))
    const page = journal.pages.find((entry) => entry.name === 'Kreaturen beschwören')
    expect(page.text.content).toMatch(/<h3>Foundry-Berechtigungen<\/h3>/)
    expect(page.text.content).toMatch(/TOKEN_CREATE.*Fehlt.*ACTOR_CREATE.*vorhanden.*nur das Token/)
    expect(page.text.content).toMatch(/online.*Beschwörung.*eigenen Foundry-Client/)
    expect(page.text.content).toMatch(/Waffen und Gegenstände.*Akteur.*bearbeiten/)
})

test('the in-game quick reference contains illustrated tutorials and states current automation limits', () => {
    const journalPath = join(
        process.cwd(),
        'comp_packs',
        'kurzuebersichten',
        '_source',
        'Zauber_Liturgien_Pre_Effects_Quick_Reference_preeffect001.json',
    )
    const journal = JSON.parse(readFileSync(journalPath, 'utf8'))
    for (const document of [journal, ...journal.pages]) {
        expect(document._id).toMatch(/^[a-zA-Z0-9]{16}$/)
    }
    const overview = journal.pages.find((page) => page._id === 'kurzprepage00001').text.content
    expect(overview).toContain('Bebilderte Anleitung')
    const tutorials = journal.pages.filter((page) => page.name.startsWith('Übung '))
    expect(tutorials.map((page) => page.name)).toEqual([
        'Übung 1: Sofortiger Schaden',
        'Übung 2: Zeitlich begrenzter Actor-Bonus',
        'Übung 3: Widerstandsprobe mit zwei unterschiedlichen Ausgängen',
        'Übung 4: Bleibende Zone mit Pandämonium',
        'Übung 5: Eine Kreatur beschwören',
        'Übung 6: Einen Gegenstand beschwören',
        'Übung 7: Einen Gegenstand verzaubern',
    ])
    for (const page of tutorials) {
        const images = [
            ...page.text.content.matchAll(
                /<img src="systems\/Ilaris\/(docs\/[^"]+)" alt="[^"]+">/g,
            ),
        ]
        expect(images.length).toBeGreaterThan(1)
        for (const [, path] of images) {
            const image = readFileSync(join(process.cwd(), path))
            expect(image.subarray(1, 4).toString('ascii')).toBe('PNG')
        }
    }
    expect(overview).toContain('Dauer (Initiativephasen)')
    expect(overview).toContain('Sofortwirkung (direkter Schaden ohne bleibenden Effekt)')
    expect(overview).toContain('Eindrucksvoll I')
    expect(overview).toMatch(/Eindrucksvoll I.*Ilaris-Modifikator/)
    expect(overview).toMatch(/Falkenauge.*passenden.*Angriff/)
    expect(overview).toMatch(/Mirakel.*manuell/)
    expect(overview).toMatch(/Betreten.*Durchqueren.*Initiativephase/)
    expect(overview).not.toContain(
        'Bewegte Zonen, Kontakt- oder Durchqueren-Auslöser und wiederholte Auswirkungen je Initiativphase.',
    )
    expect(overview).not.toContain('Eindrucksvoll I</strong> sind noch kein automatischer')
})

test('persistent weapon enchantments declare their bound portion without changing their listed cost', () => {
    for (const [source, amount, resource, listed] of [
        [readSpell('Bannschwert_YjKGD5RL5gfkTgy5.json'), 4, 'gasp', '16 AsP, davon 4 gAsP'],
        [readSpell('Brazoraghs_Hieb_ap7DIMYTNnDQ04Rh.json'), 4, 'gasp', '16 AsP, davon 4 gAsP'],
        [readLiturgy('Waffenweihe_cwneDxOPjSQh5Ul1.json'), 2, 'gkap', '8 KaP, davon 2 gKaP'],
    ]) {
        expect(source.system.kosten).toBe(listed)
        expect(source.system.preEffects[0].itemTarget).toMatchObject({
            lifecycle: { type: 'persistent' },
            boundResourceCost: { enabled: true, resource, amount },
        })
    }
})

function expectDamageChange(preEffect, { value, damageType, maechtigBonus = '' }) {
    expect(preEffect).toMatchObject({ instant: true, baseDuration: 0 })
    expect(preEffect.changes).toEqual([
        expect.objectContaining({
            key: 'system.gesundheit.wunden',
            type: 'add',
            value,
            damageType,
            maechtigBonus,
        }),
    ])
}

describe('reviewed supported spell pre-effect source data', () => {
    it('keeps every enabled spell and liturgy resistance check linked to configured skill and talent data', () => {
        const configuredSkills = new Set()
        const configuredTalents = new Map()
        for (const directory of skillSourceDirectories) {
            for (const filename of readdirSync(directory).filter((name) =>
                name.endsWith('.json'),
            )) {
                const entry = JSON.parse(readFileSync(join(directory, filename), 'utf8'))
                if (entry.type === 'fertigkeit') configuredSkills.add(entry.name)
                if (entry.type === 'talent')
                    configuredTalents.set(entry.name, entry.system?.fertigkeit)
            }
        }

        const enabledChecks = []
        for (const directory of [spellSourceDirectory, liturgySourceDirectory]) {
            for (const filename of readdirSync(directory).filter((name) =>
                name.endsWith('.json'),
            )) {
                const item = JSON.parse(readFileSync(join(directory, filename), 'utf8'))
                for (const preEffect of item.system?.preEffects || []) {
                    if (preEffect.avoidTest?.enabled) {
                        enabledChecks.push({ item: item.name, avoidTest: preEffect.avoidTest })
                    }
                }
            }
        }

        expect(enabledChecks.map(({ item }) => item).sort()).toEqual([
            'Aeolitus Windgebraus',
            'Fluch des Gewürms',
            'Hexengalle',
            'Krabbelnder Schrecken',
            'Tlalucs Odem Pestgestank',
        ])
        for (const { item, avoidTest } of enabledChecks) {
            if (avoidTest.talent) {
                expect(configuredSkills.has(avoidTest.fertigkeit)).toBe(true)
                expect(configuredTalents.get(avoidTest.talent)).toBe(avoidTest.fertigkeit)
            } else {
                expect(avoidTest.fertigkeit).toBe('')
                expect(avoidTest.attribut).toBe('KK')
            }
            if (item === 'Fluch des Gewürms' || item === 'Krabbelnder Schrecken') {
                expect(avoidTest).toMatchObject({
                    fertigkeit: 'Selbstbeherrschung',
                    talent: 'Willenskraft',
                })
            }
            if (item === 'Hexengalle' || item === 'Tlalucs Odem Pestgestank') {
                expect(avoidTest).toMatchObject({
                    fertigkeit: 'Selbstbeherrschung',
                    talent: 'Zähigkeit',
                })
            }
        }
    })

    it('limits Brazoraghs Hieb to an owned melee weapon while scaling its damage bonus', () => {
        const spell = readSpell('Brazoraghs_Hieb_ap7DIMYTNnDQ04Rh.json')
        const profile = spell.system.preEffects[0].itemTarget
        const weapon = {
            type: 'nahkampfwaffe',
            system: { schadenstyp: 'PROFAN', schadenBonus: 0 },
        }

        expect(profile.types).toEqual(['nahkampfwaffe'])
        expect(profile.lifecycle.type).toBe('persistent')
        expect(materializeItemChanges(weapon, profile, 0)).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ key: 'system.schadenstyp', value: 'MAGISCH' }),
                expect.objectContaining({ key: 'system.schadenBonus', value: '0' }),
            ]),
        )
        expect(materializeItemChanges(weapon, profile, 2)).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ key: 'system.schadenBonus', value: '2' }),
            ]),
        )
        expect(spell.system.text).toContain('Niederwerfen bei einem Treffer')
    })

    it('places fixed partial zones with their rule dimensions and keeps unhandled rules visible', () => {
        const aerogelo = readSpell('Aerogelo_Atemqual_sdpHGijvd8TYBBJL.json')
        const limbus = readSpell('Limbus_versiegeln_1Q6RBe3tXFqxjZBh.json')
        const schelmenkleister = readSpell('Schelmenkleister_TlOSqxQbg5WXHg3s.json')

        expect(normalizeZoneProfile(aerogelo.system.zone)).toMatchObject({
            shape: 'rectangle',
            distance: 4,
            width: 4,
            height: 4,
            duration: { remaining: 960 },
        })
        expect(materializeZoneGeometry(limbus.system.zone, 2).distance).toBe(32)
        expect(normalizeZoneProfile(schelmenkleister.system.zone)).toMatchObject({
            shape: 'circle',
            distance: 4,
            duration: { remaining: 16 },
        })
        const modifier = schelmenkleister.system.preEffects[0].ilarisModifiers[0]
        const gsBonus = resolveIlarisModifiers({
            actor: {
                allApplicableEffects: () => [
                    {
                        name: 'Schelmenkleister',
                        system: {
                            ilarisSource: 'uebernatuerlich',
                            ilarisModifiers: [
                                { ...modifier, value: materializePreEffectValue(modifier, 2) },
                            ],
                        },
                    },
                ],
            },
            phase: 'prepare',
            target: 'gs',
            stackingMode: 'ilaris',
        }).value
        expect(gsBonus).toBe(-4)
        expect(schelmenkleister.system.text).toContain('Festkleben bei GS 0')

        const aerofugo = readSpell('Aerofugo_Vakuum_AHKVpJV10EfGqeAZ.json')
        const fortifex = readSpell('Fortifex_arkane_Wand_PPnf0M0GQ22yYGku.json')
        expect(materializeZoneGeometry(aerofugo.system.zone, 2).distance).toBe(8)
        expect(normalizeZoneProfile(fortifex.system.zone)).toMatchObject({
            shape: 'rectangle',
            distance: 2,
            width: 0.1,
            height: 2,
        })
        expect(fortifex.system.preEffects).toBeUndefined()
    })

    it('applies Igniplano damage in its four-step area and leaves ignition to the GM', () => {
        const spell = readSpell('Igniplano_Fl_chenbrand_NMTjp55Aagh1WCgk.json')
        const zone = normalizeZoneProfile(spell.system.zone)
        const damage = spell.system.preEffects[0].changes[0]

        expect(zone).toMatchObject({
            shape: 'circle',
            distance: 4,
            lifecycle: 'instant',
            placement: { range: 32 },
            targeting: { includeCaster: true },
        })
        expect(damage).toMatchObject({
            value: '4W6',
            maechtigBonus: '+2W6',
            damageType: 'FEUER',
        })
        expect(spell.system.text).toContain('Brennbare Gegenstände')
    })

    it('keeps Fluch der Verwirrung as an area marker until MR 16 can be resolved', () => {
        const spell = readSpell('Fluch_der_Verwirrung_iWEvInvqQsQPMZs2.json')
        const zone = normalizeZoneProfile(spell.system.zone)

        expect(zone).toMatchObject({
            distance: 2,
            targetFilter: { includeCreatureTypes: ['humanoid'] },
        })
        expect(spell.system.preEffects).toBeUndefined()
        expect(spell.system.text).toContain('MR-16-Gegenprobe')
    })

    it('defaults Attributo to MU and scopes every amplified attribute and skill modifier', () => {
        const files = [
            'Attributo_Eez4aStXBRDyv7w4.json',
            'Attributo__Tiergeist__wOgQVikKBkL7190O.json',
        ]
        const attributes = ['MU', 'KL', 'IN', 'CH', 'FF', 'GE', 'KO', 'KK']
        const resolvedBonus = (modifiers, stage, target, attribute, probeKind, stackingMode) =>
            resolveIlarisModifiers({
                actor: {
                    allApplicableEffects: () => [
                        {
                            name: 'Attributo',
                            system: {
                                ilarisSource: 'uebernatuerlich',
                                ilarisModifiers: modifiers.map((modifier) => ({
                                    ...modifier,
                                    value: materializePreEffectValue(modifier, stage),
                                })),
                            },
                        },
                    ],
                },
                phase: 'roll',
                target,
                probeKind,
                attributes: [attribute],
                stackingMode,
            }).value

        for (const file of files) {
            const spell = readSpell(file)
            expect(spell.system.spellModificationGroups).toEqual([
                { id: 'attribute', label: 'Attribut', required: true, defaultFormId: 'mu' },
            ])
            expect(spell.system.spellModifications.map((choice) => choice.name)).toEqual(attributes)
            for (const choice of spell.system.spellModifications) {
                const [attributeBonus, skillBonus] = choice.preEffects[0].ilarisModifiers
                expect(attributeBonus.selector).toEqual({ probeKind: 'attribut' })
                expect(skillBonus.selector).toEqual({
                    probeKind: 'fertigkeit',
                    attribute: [choice.name],
                })
                for (const stage of [0, 1, 2]) {
                    for (const stackingMode of ['ilaris', 'foundry']) {
                        expect(
                            resolvedBonus(
                                [attributeBonus, skillBonus],
                                stage,
                                choice.id,
                                choice.name,
                                'attribut',
                                stackingMode,
                            ),
                        ).toBe(2 + 2 * stage)
                        expect(
                            resolvedBonus(
                                [attributeBonus, skillBonus],
                                stage,
                                'probe',
                                choice.name,
                                'fertigkeit',
                                stackingMode,
                            ),
                        ).toBe(1 + stage)
                        expect(
                            resolvedBonus(
                                [attributeBonus, skillBonus],
                                stage,
                                'probe',
                                'MU',
                                'fertigkeit',
                                stackingMode,
                            ),
                        ).toBe(choice.name === 'MU' ? 1 + stage : 0)
                    }
                }
            }
        }
    })

    it('authors an explicit ballistic profile for every reviewed ballistic spell source', () => {
        const filenames = [
            'Aeolitus_Windgebraus_ea5T01US3ahXmt6l.json',
            'Aquafaxius_qGTl4hle6tGQfRUU.json',
            'Archofaxius_6GQHnvM8eDMRRWv7.json',
            'Frigifaxius_cP98ftTImKT0OZbC.json',
            'Hexengalle_9rwCzQDAtGzeuU24.json',
            'Humofaxius_JRqMeGLxJ7dcjdv0.json',
            'Ignifaxius_Flammenstrahl_MnFJNJi1yZSxCSGt.json',
            'Orcanofaxius_JrEkhIUW0Pv4wbmd.json',
            'Zorn_der_Elemente_21x0U7hhMfXNlQiz.json',
        ]

        for (const filename of filenames) {
            expect(readSpell(filename).system.ballistic).toEqual({ enabled: true })
        }

        expect(
            readSpell('Ignifaxius_Flammenstrahl_MnFJNJi1yZSxCSGt.json').system.preEffects?.[0],
        ).toMatchObject({
            instant: true,
            changes: [expect.objectContaining({ damageType: 'FEUER', value: '4W6' })],
        })
    })

    it('binds Ignifaxius fire damage to the configured Nachbrennen damage type', () => {
        const ignifaxius = readSpell('Ignifaxius_Flammenstrahl_MnFJNJi1yZSxCSGt.json')
        const fireType = DEFAULT_DAMAGE_TYPES.find((type) => type.value === 'FEUER')

        expect(ignifaxius.system.preEffects?.[0]?.changes?.[0]).toMatchObject({
            damageType: 'FEUER',
        })
        expect(fireType?.behavior.elementalSideEffect).toBe('nachbrennen')
    })

    it('authors target Magieresistenz only for the audited single-Actor sources', () => {
        const eligibleTargets = new Set(['Einzelperson', 'Einzelwesen', 'einzelnes Tier', 'Tier'])
        const spells = readdirSync(spellSourceDirectory)
            .filter((filename) => filename.endsWith('.json'))
            .map(readSpell)
        const automatic = spells.filter(
            (spell) =>
                spell.system?.schwierigkeit?.trim() === 'Magieresistenz' &&
                eligibleTargets.has(spell.system?.ziel),
        )
        const excluded = spells.filter(
            (spell) =>
                spell.system?.schwierigkeit?.includes('Magieresistenz') &&
                !eligibleTargets.has(spell.system?.ziel),
        )

        expect(automatic).toHaveLength(86)
        for (const spell of automatic) {
            expect(spell.system.magicResistance).toEqual({
                enabled: true,
            })
        }
        for (const spell of excluded) {
            expect(spell.system.magicResistance?.enabled).not.toBe(true)
        }
    })

    it('configures Krähenruf and Skelettarius as generic creature summons', () => {
        const kraehenruf = readSpell('Kr_henruf_pmYauhoUrn6PEgJA.json')
        const skelettarius = readSpell('Skelettarius_Totenherr_001JyIWh0a6PVD8k.json')

        expect(kraehenruf.system.preEffects?.[0]).toMatchObject({
            baseDuration: 16,
            summonCreature: { enabled: true, kreaturentypen: ['tier'] },
        })
        expect(skelettarius.system.preEffects?.[0]).toMatchObject({
            summonCreature: { enabled: true, kreaturentypen: ['untot'] },
        })
    })

    it('authors the direct Krähenruf and Skelettarius counterparts with their reviewed summon profiles', () => {
        const cases = [
            [
                'Kr_henruf__Tiergeist__MepYbHtcbWLnLrVX.json',
                'Kr_henruf_pmYauhoUrn6PEgJA.json',
                {
                    baseDuration: 16,
                    sourceUuid: 'Compendium.Ilaris.kreaturen.Actor.Kraehenschwarm1',
                    kreaturentypen: ['tier'],
                    lifetime: 'timed',
                    overridePaths: [
                        'system.kampfwerte.ws',
                        'items.0.system.at',
                        'items.0.system.tp',
                    ],
                },
            ],
            [
                'Tairachs_Krieger_RVmtjddwzOeohyhZ.json',
                'Skelettarius_Totenherr_001JyIWh0a6PVD8k.json',
                { baseDuration: 0, kreaturentypen: ['untot'] },
            ],
        ]

        for (const [filename, referenceFilename, expected] of cases) {
            const spell = readSpell(filename).system
            const reference = readSpell(referenceFilename).system
            expect(spell.preEffects).toEqual(reference.preEffects)
            expect(spell.preEffects).toEqual([
                expect.objectContaining({
                    baseDuration: expected.baseDuration,
                    instant: false,
                    changes: [],
                    ilarisModifiers: [],
                    summonCreature: expect.objectContaining({
                        enabled: true,
                        kreaturentypen: expected.kreaturentypen,
                        boundResourceCost: { enabled: false, resource: 'gasp', amount: 0 },
                        dominationChecks: { enabled: false },
                    }),
                }),
            ])
            const summon = spell.preEffects[0].summonCreature
            if (expected.sourceUuid) {
                expect(summon.sourceUuid).toBe(expected.sourceUuid)
                expect(summon.lifetime).toBe(expected.lifetime)
                expect(summon.overrides.map((override) => override.path)).toEqual(
                    expected.overridePaths,
                )
                for (const override of summon.overrides) {
                    expect(override).toMatchObject({
                        value: 0,
                        amplifiedByMaechtigeMagie: true,
                        maechtigBonus: 1,
                    })
                }
            } else {
                expect(summon.sourceUuid).toBeUndefined()
                expect(summon.lifetime).toBeUndefined()
                expect(summon.overrides).toBeUndefined()
            }
        }
    })

    it('authors the reviewed elemental, daemonic, and undead summons with one base profile each', () => {
        const elementalText =
            'Ruft ein Elementarwesen des jeweiligen Elements herbei (mehr zu Herbeirufungen S. 81), das in deiner unmittelbaren Nähe erscheint.'
        const daemonText =
            'Ruft einen Dämon herbei (mehr zur Dämonenbeschwörung siehe S. 81), der in deiner unmittelbaren Nähe erscheint.'
        const cases = [
            ['Herbeirufung_der_Luft_kFBeMl5x2vsmlK8Q.json', 'elementar', elementalText],
            ['Herbeirufung_des_Eises_uEVuaoHUujTEjPv9.json', 'elementar', elementalText],
            ['Herbeirufung_des_Erzes_nkZLzWtw9WYaKE8P.json', 'elementar', elementalText],
            ['Herbeirufung_des_Feuers_jOLx1F2MCxrIIfMg.json', 'elementar', elementalText],
            ['Herbeirufung_des_Humus_Z6zy1KmKgY3XEugj.json', 'elementar', elementalText],
            ['Herbeirufung_des_Wassers_ovngCcIyF7AqU0XI.json', 'elementar', elementalText],
            ['Macht_der_Luft_6Y0MMhm5CQSDvr3J.json', 'elementar', elementalText],
            ['Macht_des_Erzes_8DggHYI1FteVLp3X.json', 'elementar', elementalText],
            ['Macht_des_Feuers_uT9sKUmZcm2m6R5v.json', 'elementar', elementalText],
            ['Macht_des_Humus_Tx2rDjQM4LO01iua.json', 'elementar', elementalText],
            ['Macht_des_Wassers_tjGLu2qqUF7Ktczy.json', 'elementar', elementalText],
            ['Invocatio_SFKC5Fhrbp1bUdoK.json', 'daemon', daemonText],
            ['Macht_der_Ungeformten_UHrgqJ9qVjdLJehy.json', 'daemon', daemonText],
            [
                'Totes_handle__DNiG0RxRHykIYaYT.json',
                'untot',
                'Du erschaffst aus einer Leiche einen untoten Diener (mehr zu Beschwörungen siehe S. 81). Der Untote hat sich nach 1 Stunde an seine Existenz gewöhnt und ist einsatzfähig.',
            ],
        ]

        expect(cases).toHaveLength(14)
        for (const [filename, creatureType, text] of cases) {
            const spell = readSpell(filename)
            expect(spell.system.text.split('\n\nAutomatisierung:')[0]).toBe(text)
            expect(spell.system.text).toContain('Manuell:')
            expect(spell.system.preEffects).toEqual([
                {
                    baseDuration: 0,
                    instant: false,
                    changes: [],
                    ilarisModifiers: [],
                    summonCreature: {
                        enabled: true,
                        kreaturentypen: [creatureType],
                        boundResourceCost: { enabled: false, resource: 'gasp', amount: 0 },
                        dominationChecks: { enabled: false },
                    },
                },
            ])
        }
    })

    it('authors Golem and Chimera creation spells without reclassifying existing creatures', () => {
        const cases = [
            [
                'Staub_wandle__7r8rCeueei2zxpke.json',
                'golem',
                'Du erschaffst einen Golem aus Sand (mehr zu Beschwörungen siehe S. 81). Der Golem hat sich nach 1 Stunde an seine Existenz gewöhnt und ist einsatzfähig.',
            ],
            [
                'Stein_wandle__eJhHQecyCdinr5Fu.json',
                'golem',
                'Du erschaffst einen Golem aus Holz, Stein oder anderen Materialien (mehr zu Beschwörungen siehe S. 81). Der Golem hat sich nach 1 Stunde an seine Existenz gewöhnt und ist einsatzfähig.',
            ],
            [
                'Chimaeroform_Hybridgestalt_tWi2U4CnS6xMBT3u.json',
                'chimaere',
                'Du erschaffst eine Chimäre aus zwei oder mehr Lebewesen (mehr zu Beschwörungen siehe S. 81). Eines dieser Lebewesen kann durch einen Dämon ersetzt werden. Die Chimäre hat sich nach 1 Stunde an ihre Existenz gewöhnt und ist einsatzfähig.',
            ],
        ]

        for (const [filename, creatureType, text] of cases) {
            const spell = readSpell(filename)
            expect(spell.system.text.split('\n\nAutomatisierung:')[0]).toBe(text)
            expect(spell.system.text).toContain('Manuell:')
            expect(spell.system.preEffects).toEqual([
                {
                    baseDuration: 0,
                    instant: false,
                    changes: [],
                    ilarisModifiers: [],
                    summonCreature: {
                        enabled: true,
                        kreaturentypen: [creatureType],
                        boundResourceCost: { enabled: false, resource: 'gasp', amount: 0 },
                        dominationChecks: { enabled: false },
                    },
                },
            ])
        }

        expect(readCreature('Alter_Golem_pCP79sH9gGyQRMa2.json').system.kreaturentyp).toBe('mythen')
        expect(readCreature('Wei_er_Hetzer_aZLvvrYDZjVmaJRC.json').system.kreaturentyp).toBe(
            'daimonid',
        )
    })

    it('authors Bannschwert as a persistent selected-weapon Item effect', () => {
        const bannschwert = readSpell('Bannschwert_YjKGD5RL5gfkTgy5.json')
        const profile = bannschwert.system.preEffects?.[0]?.itemTarget

        expect(bannschwert.system.preEffects).toHaveLength(1)
        expect(bannschwert.system.preEffects[0]).not.toHaveProperty('weaponEnchantment')
        expect(profile).toMatchObject({
            enabled: true,
            types: ['nahkampfwaffe', 'fernkampfwaffe'],
            lifecycle: { type: 'persistent' },
            range: {
                base: 0,
                maechtigeMagie: [
                    { stufen: 2, reichweite: 1 },
                    { stufen: 4, reichweite: 2 },
                ],
            },
            changes: [{ key: 'system.schadenstyp', type: 'override', value: 'MAGISCH' }],
            ilarisModifiers: [
                expect.objectContaining({
                    phase: 'roll',
                    target: 'at',
                    value: '2',
                    selector: { situation: 'banishmentAgainstSummoned' },
                }),
            ],
        })
    })

    it('authors Adamantium with type-specific hardness, damage, and armor scaling', () => {
        const adamantium = readSpell('Adamantium_Erzstruktur_QWvcmxbDxTgNnA33.json')
        const preEffect = adamantium.system.preEffects?.[0]
        const profile = preEffect?.itemTarget

        expect(preEffect).toMatchObject({ baseDuration: 960, durationType: 'ownerTurns' })
        expect(profile).toMatchObject({
            enabled: true,
            types: ['nahkampfwaffe', 'fernkampfwaffe', 'ruestung'],
            maxWeight: 16,
            lifecycle: { type: 'ownerTurns' },
            changes: expect.arrayContaining([
                { key: 'system.haerte', type: 'multiply', value: '2' },
                {
                    key: 'system.schadenBonus',
                    type: 'add',
                    value: '2',
                    forTypes: ['nahkampfwaffe', 'fernkampfwaffe'],
                    amplifiedByMaechtigeMagie: true,
                    maechtigBonus: '+1',
                },
                {
                    key: 'system.rs',
                    type: 'add',
                    value: '1',
                    forTypes: ['ruestung'],
                    amplifiedByMaechtigeMagie: true,
                    maechtigBonus: '+1',
                    maechtigEvery: 2,
                },
            ]),
        })
        expect(profile.changes).toHaveLength(3)
        expect(profile.ilarisModifiers ?? []).toEqual([])
        expect(adamantium.system.modifikationen).toContain('Adamantenquader')
        expect(adamantium.system.modifikationen).toContain('Kristallglanz')
        expect(adamantium.system.modifikationen).toContain('Zauberklinge')
    })

    it('configures Phexens Sternenwurf and Segen der Heiligen Ardare as first-slice summons', () => {
        const phexensSternenwurf = readLiturgy('Phexens_Sternenwurf_Zd8WWyywzZvGNjrP.json')
        const ardare = readLiturgy('Segen_der_Heiligen_Ardare_nniOXont43xAf4Bq.json')
        const wurfstern = readWeapon('Phexens_Wurfstern_C9Qy0anjBUWn9TUw.json')

        expect(phexensSternenwurf.system.preEffects?.[0]).toMatchObject({
            baseDuration: 64,
            summonItem: {
                sourceKind: 'waffe',
                sourceUuid: 'Compendium.Ilaris.waffen.Item.C9Qy0anjBUWn9TUw',
                overrides: [expect.objectContaining({ path: 'system.tp', maechtigBonus: '+1W20' })],
            },
        })
        expect(ardare.system.preEffects?.[0]).toMatchObject({
            baseDuration: 16,
            summonItem: {
                sourceKind: 'waffe',
                sourceUuid: 'Compendium.Ilaris.waffen.Item.mpqeLctvVQjSMrdT',
            },
        })
        expect(wurfstern.effects).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    transfer: true,
                    system: {
                        ilarisArmedCombat: expect.objectContaining({
                            sourceItemOnly: true,
                            onExhaust: 'deleteOwningItem',
                        }),
                    },
                }),
            ]),
        )
    })

    it('configures reviewed Largorax Hammer and Hexenkrallen summons', () => {
        const largorax = readLiturgy('Largorax__Hammer_qT9xDYX9Df1iVYuV.json')
        const hexenkrallen = readSpell('Hexenkrallen_M1xClzIiwBP1e2yu.json')
        const hammer = readWeapon('Largorax__Hammer_b6qMsEBOjUhbVjPo.json')

        expect(largorax.system.preEffects?.[0]).toMatchObject({
            baseDuration: 161280,
            summonItem: {
                sourceKind: 'waffe',
                sourceUuid: 'Compendium.Ilaris.waffen.Item.b6qMsEBOjUhbVjPo',
                overrides: [expect.objectContaining({ path: 'system.tp', maechtigBonus: '+10' })],
            },
        })
        expect(hexenkrallen.system.preEffects?.[0]).toMatchObject({
            baseDuration: 16,
            summonItem: {
                sourceKind: 'waffe',
                sourceUuid: 'Compendium.Ilaris.waffen.Item.iyoROxzExM0toe8P',
                overrides: [expect.objectContaining({ path: 'system.tp', maechtigBonus: '+2' })],
            },
        })
        expect(hammer.effects).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    transfer: true,
                    system: {
                        ilarisArmedCombat: expect.objectContaining({
                            scope: 'melee',
                            sourceItemOnly: true,
                            onExhaust: 'deleteOwningItem',
                        }),
                    },
                }),
            ]),
        )
    })

    it('configures reviewed ordinary Item and Flammenschwert summons', () => {
        const firunsEinsicht = readLiturgy('Firuns_Einsicht_yjHWlMiWIJSaoyL3.json')
        const ingalfsAlchemie = readLiturgy('Ingalfs_Alchemie_982l2HMFL4EzoCDq.json')
        const meisterschluessel = readLiturgy('Phexens_Meisterschl_ssel_8Ti80i4sZ6u4G8wn.json')
        const flammenschwert = readSpell('Flammenschwert_6Le0B028zxoqgr7e.json')
        const ring = readItem('Firuns_Rings_nzMDgayAm0lz5QZP.json')
        const trichter = readItem('Hesindes_Trichter_YDE6JC5XNS3bJatr.json')
        const schluessel = readItem('Phexens_Meisterschl_ssel_boTWlXOLtukSGoQL.json')
        const flameSword = readWeapon('Flammenschwert_KKOHovBsVU9bphLS.json')

        expect(firunsEinsicht.system.preEffects?.[0]).toMatchObject({
            baseDuration: 960,
            summonItem: {
                sourceKind: 'gegenstand',
                sourceUuid: `Compendium.Ilaris.gegenstande.Item.${ring._id}`,
            },
        })
        expect(ingalfsAlchemie.system.preEffects?.[0]).toMatchObject({
            baseDuration: 7680,
            summonItem: {
                sourceKind: 'gegenstand',
                sourceUuid: `Compendium.Ilaris.gegenstande.Item.${trichter._id}`,
            },
        })
        expect(meisterschluessel.system.preEffects?.[0]).toMatchObject({
            baseDuration: 16,
            summonItem: {
                sourceKind: 'gegenstand',
                sourceUuid: `Compendium.Ilaris.gegenstande.Item.${schluessel._id}`,
            },
        })
        expect(flammenschwert.system.preEffects?.[0]).toMatchObject({
            baseDuration: 16,
            summonItem: {
                sourceKind: 'waffe',
                sourceUuid: `Compendium.Ilaris.waffen.Item.${flameSword._id}`,
                overrides: [expect.objectContaining({ path: 'system.tp', maechtigBonus: '+2' })],
            },
        })
        expect(flameSword.name).toBe('Flammenschwert')
    })

    it('configures Falkenauge and Neun Streiche as charged armed combat effects', () => {
        const falkenauge = readSpell('Falkenauge_Meisterschuss_1IrKao8Dho4TTgsR.json')
        const neunStreiche = readLiturgy('Neun_Streiche_in_einem_G1Ei7UA4kqCYhF8r.json')

        expect(falkenauge.system.preEffects?.[0].armedCombat).toMatchObject({
            scope: 'ranged',
            attackBonus: 4,
            attackBonusAmplification: {
                amplifiedByMaechtigeMagie: true,
                maechtigBonus: 2,
            },
            charges: { base: 1, amplifiedByMaechtigeMagie: false },
        })
        expect(neunStreiche.system.preEffects?.[0].armedCombat).toMatchObject({
            scope: 'any',
            inputs: [expect.objectContaining({ key: 'previousHits', min: 0, max: 8 })],
            damage: { input: 'previousHits', perInput: 'W6' },
            attackBonusAmplification: {
                amplifiedByMaechtigeMagie: true,
                maechtigBonus: 2,
            },
            charges: { base: 1, amplifiedByMaechtigeMagie: false },
        })
    })
    it('passes Mächtige Liturgie QS through the real maneuver pipeline to Neun Streiche', () => {
        const liturgy = readLiturgy('Neun_Streiche_in_einem_G1Ei7UA4kqCYhF8r.json')
        const maneuver = JSON.parse(
            readFileSync(
                join(
                    process.cwd(),
                    'comp_packs',
                    'manover',
                    '_source',
                    'M_chtige_Liturgie_wxO3RaUQFgMcP859.json',
                ),
                'utf8',
            ),
        )
        const result = handleModifications(
            Object.values(maneuver.system.modifications).map((modification) => ({
                modification,
                manoever: maneuver,
                number: 1,
            })),
            {
                mod_at: 0,
                mod_vt: 0,
                mod_dm: 0,
                mod_energy: 0,
                text_at: '',
                text_vt: '',
                text_dm: '',
                text_energy: '',
                nodmg: { name: '', value: false },
            },
        )

        expect(result[0]).toBe(-4)
        expect(result[14]).toBe(1)
        expect(
            materializeArmedCombat(
                liturgy.system.preEffects[0].armedCombat,
                { previousHits: 5 },
                result[14],
            ),
        ).toMatchObject({ attackBonus: 2, remainingCharges: 1, damage: { units: 5 } })
    })
    it('configures Axxeleratus Blitzgeschwind (Tiergeist) like its supported base spell', () => {
        const spell = readSpell('Axxeleratus_Blitzgeschwind__Tiergeist__NZax4EdnXTHTpt8F.json')

        expect(spell.system.preEffects).toEqual([
            expect.objectContaining({
                baseDuration: 16,
                instant: false,
                changes: [],
                ilarisModifiers: expect.arrayContaining([
                    expect.objectContaining({ phase: 'prepare', target: 'gs', value: '4' }),
                    expect.objectContaining({ phase: 'roll', target: 'at', value: '2' }),
                    expect.objectContaining({ phase: 'roll', target: 'vt', value: '2' }),
                ]),
            }),
        ])
    })

    it('configures Armatrutz as a 64-phase semantic armor-protection effect', () => {
        const preEffect = readSpell('Armatrutz_Eeh413BFGJnq3QiV.json').system.preEffects?.[0]

        expect(preEffect).toMatchObject({ baseDuration: 64, instant: false, changes: [] })
        expect(preEffect.ilarisModifiers).toEqual([
            expect.objectContaining({
                phase: 'prepare',
                target: 'rs',
                value: '1',
                amplifiedByMaechtigeMagie: true,
                maechtigBonus: '+1',
                maechtigEvery: 2,
            }),
        ])
    })

    it('configures reviewed direct-damage spells with their agreed damage type and Mächtige Magie bonus', () => {
        expectDamageChange(
            readSpell('Fulminictus_Donnerkeil_H7ImAYog4hQrArTY.json').system.preEffects?.[0],
            { value: '2W6', damageType: 'TRUE_DAMAGE', maechtigBonus: '+4' },
        )
        expectDamageChange(readSpell('Hexengalle_9rwCzQDAtGzeuU24.json').system.preEffects?.[0], {
            value: '2W6',
            damageType: 'TRUE_DAMAGE',
            maechtigBonus: '+1W6',
        })
        expectDamageChange(
            readSpell('Tlalucs_Odem_Pestgestank_AxZ1uUWFUlGIECDS.json').system.preEffects?.[0],
            { value: '2W6', damageType: 'TRUE_DAMAGE', maechtigBonus: '+1W6' },
        )
    })

    it('configures Plumbumbarum as an eight-phase semantic attack modifier', () => {
        const preEffect = readSpell('Plumbumbarum_schwerer_Arm_jpmAxEkEsqT9cV8l.json').system
            .preEffects?.[0]

        expect(preEffect).toMatchObject({ baseDuration: 8, instant: false })
        expect(preEffect.changes).toEqual([])
        expect(preEffect.ilarisModifiers).toEqual([
            expect.objectContaining({
                phase: 'roll',
                target: 'at',
                value: '-4',
                amplifiedByMaechtigeMagie: true,
                maechtigBonus: '-2',
            }),
        ])
    })

    it('configures Corpofesso as a Magieresistenz-gated physical exertion effect', () => {
        const corpofesso = readSpell('Corpofesso_Gliederschmerz_m7r8nROgB7J1NqgK.json')

        expect(corpofesso.system.magicResistance).toEqual({ enabled: true })
        expect(corpofesso.system.preEffects).toEqual([
            expect.objectContaining({
                baseDuration: 16,
                instant: false,
                changes: [],
                physicalExertion: {
                    enabled: true,
                    intervalSource: 'system.abgeleitete.dh',
                },
            }),
        ])
    })

    it('authors the three stepped DH* buffs for the reviewed spell sources', () => {
        const cases = [
            ['Movimento_Dauerlauf_8prQrp7nQRdhNzxx.json', 7680],
            ['Movimento_Dauerlauf__Tiergeist__MVbDcit4ZfdQWZfn.json', 7680],
            ['Weg_des_Windes_1sCNwwZgYiBRUUTg.json', 23040],
        ]

        for (const [filename, duration] of cases) {
            const spell = readSpell(filename)
            expect(spell.system.preEffects).toEqual([
                {
                    baseDuration: duration,
                    durationType: 'ownerTurns',
                    instant: false,
                    changes: [],
                    ilarisModifiers: [
                        expect.objectContaining({
                            operation: 'multiply',
                            phase: 'prepare',
                            target: 'dh',
                            value: '2',
                            amplifiedByMaechtigeMagie: true,
                            maechtigIncrement: 1,
                            maechtigEvery: 2,
                            maechtigMaxFactor: 4,
                        }),
                    ],
                },
            ])
            expect(spell.system.preEffects[0]).not.toHaveProperty('physicalExertion')
            expect(spell.system.preEffects[0]).not.toHaveProperty('zone')
        }
    })

    it('authors Lied des Wanderers as one GM-selected listener without a zone', () => {
        const spell = readSpell('Lied_des_Wanderers_CbvK9XbP3NlwIyiK.json')

        expect(spell.system.ziel).toBe('Einzelperson')
        expect(spell.system.text).toContain('Der Zuhörer mit dem geringsten DH')
        expect(spell.system.text).toContain('\n\nHinweis für die Anwendung in Foundry:')
        expect(spell.system.text).toMatch(/Spielleitung.*Zuhörer.*4 Schritt/i)
        expect(spell.system.text).toMatch(/Gleichstand/)
        expect(spell.system.text).toMatch(/keine Zone/i)
        expect(spell.system.preEffects).toEqual([
            {
                baseDuration: 7680,
                durationType: 'ownerTurns',
                instant: false,
                changes: [],
                ilarisModifiers: [
                    expect.objectContaining({
                        operation: 'multiply',
                        phase: 'prepare',
                        target: 'dh',
                        value: '2',
                    }),
                ],
            },
        ])
        expect(spell.system.preEffects[0].ilarisModifiers[0]).not.toHaveProperty(
            'amplifiedByMaechtigeMagie',
        )
        expect(spell.system.preEffects[0]).not.toHaveProperty('physicalExertion')
        expect(spell.system.preEffects[0]).not.toHaveProperty('zone')
    })

    it('configures Corpofrigo as a Magieresistenz-gated GS fraction and movement-only Athletik penalty', () => {
        const corpofrigo = readSpell('Corpofrigo_K_lteschock_D6ZFRzB3JbvnFmcL.json')

        expect(corpofrigo.system.magicResistance).toEqual({ enabled: true })
        expect(corpofrigo.system.preEffects).toEqual([
            expect.objectContaining({
                baseDuration: 8,
                instant: false,
                changes: [],
                ilarisModifiers: expect.arrayContaining([
                    expect.objectContaining({
                        operation: 'multiply',
                        phase: 'prepare',
                        target: 'gs',
                        value: '0.5',
                        maechtigFactor: '0.5',
                    }),
                    expect.objectContaining({
                        phase: 'roll',
                        target: 'probe',
                        value: '-4',
                        selector: {
                            fertigkeit: ['Athletik'],
                            situation: ['bewegung'],
                        },
                        maechtigBonus: '-2',
                    }),
                ]),
            }),
        ])
    })

    it('keeps Tlalucs damage separate from its Zähigkeit-guarded global modifier', () => {
        const preEffects = readSpell('Tlalucs_Odem_Pestgestank_AxZ1uUWFUlGIECDS.json').system
            .preEffects

        expect(preEffects).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ instant: true }),
                expect.objectContaining({
                    baseDuration: 8,
                    instant: false,
                    avoidTest: expect.objectContaining({
                        enabled: true,
                        fertigkeit: 'Selbstbeherrschung',
                        talent: 'Zähigkeit',
                        resistDifficulty: 16,
                    }),
                    changes: [],
                    ilarisModifiers: [
                        expect.objectContaining({
                            target: 'probe',
                            value: '-4',
                        }),
                    ],
                }),
            ]),
        )
    })

    it('configures the supported zone profiles for Tlalucs Odem and Wand aus Dornen', () => {
        const tlalucs = readSpell('Tlalucs_Odem_Pestgestank_AxZ1uUWFUlGIECDS.json')
        const dornen = readSpell('Wand_aus_Dornen_XthRIeEiC9Te02tL.json')

        expect(tlalucs.system.zone).toMatchObject({
            shape: 'cone',
            distance: 8,
            angle: 45,
            placement: { anchor: 'caster', pivot: 'tip' },
            lifecycle: 'instant',
        })
        expect(tlalucs.system.spellModifications).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'miasmasphaero',
                    zone: expect.objectContaining({
                        shape: 'circle',
                        placement: expect.objectContaining({
                            anchor: 'caster',
                            pivot: 'center',
                        }),
                    }),
                }),
                expect.objectContaining({ id: 'miasmafaxius', zone: false }),
            ]),
        )
        expect(dornen.system.zone).toMatchObject({
            shape: 'rectangle',
            distance: 4,
            width: 1,
            lifecycle: 'persistent',
            duration: { remaining: 256, originalValue: 256 },
            trigger: { triggerOnCreate: false, onEnter: false, onTraverse: true },
            traversal: {
                avoidTest: { attribut: 'GE', resistDifficulty: 16 },
                failureMarker: { name: 'Durchquerung fehlgeschlagen' },
            },
        })
        expectDamageChange(dornen.system.preEffects?.[0], {
            value: '2W6',
            damageType: 'PROFAN',
        })
        expect(dornen.system.preEffects?.[0]?.avoidTest?.enabled).not.toBe(true)
    })

    it('configures Aeolitus Windgebraus and all reviewed structured forms', () => {
        const aeolitus = readSpell('Aeolitus_Windgebraus_ea5T01US3ahXmt6l.json')

        expect(aeolitus.system.zone).toMatchObject({
            shape: 'cone',
            distance: 16,
            angle: 45,
            placement: { anchor: 'caster', range: 0, pivot: 'tip' },
            lifecycle: 'instant',
            targeting: { includeCaster: false },
        })
        expect(aeolitus.system.preEffects).toEqual([
            expect.objectContaining({
                elementalSideEffectIds: ['niederschmettern'],
                avoidTest: expect.objectContaining({
                    enabled: true,
                    attribut: 'KK',
                    resistDifficulty: 16,
                }),
            }),
        ])
        expect(aeolitus.system.preEffects[0]).not.toHaveProperty('condition')
        expect(aeolitus.system.spellModifications).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'langer-atem',
                    effectMode: 'inherit',
                    profile: { difficulty: -8, cost: { mode: 'set', value: 8 } },
                    zone: expect.objectContaining({
                        lifecycle: 'persistent',
                        duration: { source: 'casterAttribute', attribute: 'KO' },
                        trigger: { triggerOnCreate: true, onEnter: true, onRoundStart: true },
                    }),
                }),
                expect.objectContaining({
                    id: 'sturm',
                    effectMode: 'replace',
                    profile: { difficulty: -4 },
                    preEffects: [
                        expect.objectContaining({
                            elementalSideEffectIds: ['niederschmettern', 'zurueckstossen'],
                        }),
                    ],
                }),
                expect.objectContaining({
                    id: 'winde-der-anderen-art',
                    effectMode: 'inherit',
                    profile: { difficulty: -4 },
                    preEffects: [],
                }),
            ]),
        )
    })

    it('configures Dunkelheit as a stationary, marker-only passive zone', () => {
        const dunkelheit = readSpell('Dunkelheit_Q4kEr8XiRJQs0owu.json')

        expect(dunkelheit.system.zone).toMatchObject({
            shape: 'circle',
            distance: 4,
            placement: { anchor: 'caster', range: 0, pivot: 'center' },
            lifecycle: 'persistent',
            effectMode: 'passive',
            duration: { remaining: 64, originalValue: 64 },
            trigger: { triggerOnCreate: true, onEnter: true },
            targeting: { includeCaster: false },
        })
        expect(dunkelheit.system.preEffects).toEqual([
            expect.objectContaining({
                baseDuration: 0,
                instant: false,
                marker: { enabled: true },
                changes: [],
                ilarisModifiers: [],
            }),
        ])
    })

    it('configures explicit source-linked resistance outcome payloads', () => {
        const hexengalle = readSpell('Hexengalle_9rwCzQDAtGzeuU24.json').system.preEffects
        const gewuerm = readSpell('Fluch_des_Gew_rms_iLc4RFaAgAFDdvUg.json').system.preEffects
        const schrecken = readSpell('Krabbelnder_Schrecken_DUHdFMwgQ69rEMoc.json').system.preEffects

        expect(hexengalle).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    baseDuration: 2,
                    instant: false,
                    avoidTest: expect.objectContaining({
                        fertigkeit: 'Selbstbeherrschung',
                        talent: 'Zähigkeit',
                        resistDifficulty: 16,
                    }),
                    changes: [],
                    resistanceOutcomes: expect.objectContaining({
                        failure: expect.objectContaining({
                            marker: expect.objectContaining({ id: 'handlungsunfaehig' }),
                        }),
                    }),
                }),
            ]),
        )
        expect(gewuerm).toEqual([
            expect.objectContaining({
                baseDuration: 16,
                instant: false,
                avoidTest: expect.objectContaining({
                    fertigkeit: 'Selbstbeherrschung',
                    talent: 'Willenskraft',
                    diminishedOnly: false,
                    resistDifficulty: 16,
                }),
                changes: [],
                ilarisModifiers: [],
                resistanceOutcomes: expect.objectContaining({
                    failure: expect.objectContaining({
                        marker: expect.objectContaining({ id: 'handlungsunfaehig' }),
                    }),
                    success: expect.objectContaining({
                        ilarisModifiers: [
                            expect.objectContaining({ target: 'probe', value: '-4' }),
                        ],
                    }),
                }),
            }),
        ])
        expect(schrecken).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    baseDuration: 16,
                    avoidTest: expect.objectContaining({
                        fertigkeit: 'Selbstbeherrschung',
                        talent: 'Willenskraft',
                    }),
                    resistanceOutcomes: expect.objectContaining({
                        failure: expect.objectContaining({
                            marker: expect.objectContaining({ id: 'handlungsunfaehig' }),
                        }),
                        success: expect.objectContaining({
                            ilarisModifiers: [expect.objectContaining({ value: '-4' })],
                        }),
                    }),
                }),
            ]),
        )
    })

    it('keeps direct damage for the accepted contact spells', () => {
        expectDamageChange(readSpell('Seelenfeuer_QkRPoYl037LeA7Pi.json').system.preEffects?.[0], {
            value: '2W6',
            damageType: 'TRUE_DAMAGE',
            maechtigBonus: '+4',
        })
        expectDamageChange(
            readSpell('Wand_aus_Flammen_cwYNL2OTHHn8HGmA.json').system.preEffects?.[0],
            { value: '4W6', damageType: 'TRUE_DAMAGE', maechtigBonus: '+2W6' },
        )
    })

    it('authors Wand aus Flammen as a scaled, persistent traversal wall with a separate KO-12 trigger', () => {
        const spell = readSpell('Wand_aus_Flammen_cwYNL2OTHHn8HGmA.json').system
        expect(spell.zone).toMatchObject({
            shape: 'rectangle',
            distance: 4,
            width: 1,
            height: 3,
            scaling: { distancePerQs: 2, heightPerQs: 1 },
            placement: { anchor: 'free', range: 8 },
            lifecycle: 'persistent',
            duration: { remaining: 256 },
            trigger: { triggerOnCreate: false, onEnter: false, onTraverse: true },
            proximity: {
                enabled: true,
                avoidTest: { attribut: 'KO', resistDifficulty: 12 },
                elementalSideEffectIds: ['nachbrennen'],
            },
        })
        expect(spell.preEffects[0].changes[0]).toMatchObject({
            value: '4W6',
            maechtigBonus: '+2W6',
            damageType: 'TRUE_DAMAGE',
            suppressElementalSideEffect: true,
        })
    })

    it('authors all six elemental walls with their rulebook dimensions and persistent placement', () => {
        const walls = [
            ['Gletscherwand_GOVA4g6e7Zp0pJFB.json', 3, 1],
            ['Orkanwand_ZNXGKNW5t2adVYRI.json', 8, 4],
            ['Wasserwand_gK6YHSv021Mp25mQ.json', 3, 1],
            ['Wand_aus_Erz_Md3mm6gleZv4U4Sq.json', 3, 1],
            ['Wand_aus_Dornen_XthRIeEiC9Te02tL.json', 3, 1],
            ['Wand_aus_Flammen_cwYNL2OTHHn8HGmA.json', 3, 1],
        ]

        for (const [filename, height, heightPerQs] of walls) {
            const spell = readSpell(filename).system
            expect(spell).toMatchObject({
                ziel: 'Zone',
                reichweite: '8 Schritt',
                wirkungsdauer: '16 Minuten',
                zone: {
                    shape: 'rectangle',
                    distance: 4,
                    width: 1,
                    height,
                    scaling: { distancePerQs: 2, heightPerQs },
                    placement: { anchor: 'free', range: 8, pivot: 'topLeft' },
                    lifecycle: 'persistent',
                    duration: { remaining: 256, originalValue: 256 },
                },
            })
            expect(spell.text).toContain('\n\nHinweis für die Anwendung in Foundry:')
            const profile = normalizeZoneProfile(spell.zone)
            expect(profile).not.toBeNull()
            expect(materializeZoneGeometry(profile, 1)).toMatchObject({
                distance: 6,
                height: height + heightPerQs,
            })
        }
    })

    it('authors cold and wind entry effects independently of wind traversal exhaustion', () => {
        const gletscher = readSpell('Gletscherwand_GOVA4g6e7Zp0pJFB.json').system
        const orkan = readSpell('Orkanwand_ZNXGKNW5t2adVYRI.json').system

        expect(gletscher.text).toContain('Härte von 16')
        expect(gletscher.maechtig).toContain('Härte der Wand steigt um 8')
        expect(gletscher.zone).toMatchObject({
            trigger: { triggerOnCreate: false, onEnter: false, onTraverse: true },
            proximity: {
                enabled: true,
                avoidTest: { attribut: 'KO', resistDifficulty: 12 },
                elementalSideEffectIds: ['erfrieren'],
            },
        })
        expect(gletscher.zone.traversal?.flatExhaustion).toBeUndefined()
        expect(gletscher.preEffects ?? []).toEqual([])

        expect(orkan.text).toContain('Durchqueren verursacht 2 Punkte Erschöpfung')
        expect(orkan.maechtig).toContain('1 weiteren Punkt Erschöpfung')
        expect(orkan.zone).toMatchObject({
            trigger: { triggerOnCreate: false, onEnter: false, onTraverse: true },
            proximity: {
                enabled: true,
                avoidTest: { attribut: 'KK', resistDifficulty: 16 },
                elementalSideEffectIds: ['zurueckstossen'],
            },
            traversal: { flatExhaustion: { base: 2, perMaechtigeQs: 1 } },
        })
        expect(orkan.preEffects ?? []).toEqual([])
    })

    it('limits Wasserwand automation to its initial KO-16 entry', () => {
        const wasser = readSpell('Wasserwand_gK6YHSv021Mp25mQ.json').system

        expect(wasser.text).toContain('alle 2 Initiativphasen')
        expect(wasser.text).toContain('1 Punkt Erschöpfung (egal ob die Probe gelingt)')
        expect(wasser.text).toMatch(
            /Hinweis für die Anwendung in Foundry:[\s\S]*alle 2 Initiativphasen[\s\S]*Erschöpfung[\s\S]*manuell/i,
        )
        expect(wasser.zone).toMatchObject({
            trigger: { triggerOnCreate: false, onEnter: false, onTraverse: true },
            traversal: {
                event: 'enter',
                avoidTest: { attribut: 'KO', resistDifficulty: 16 },
                failureMarker: { name: 'Durchquerung fehlgeschlagen' },
            },
        })
        expect(wasser.zone.traversal.flatExhaustion).toBeUndefined()
        expect(wasser.preEffects ?? []).toEqual([])
    })

    it('keeps Erz as a placement-only wall and thorn/fire traversal behavior intact', () => {
        const erz = readSpell('Wand_aus_Erz_Md3mm6gleZv4U4Sq.json').system
        const dornen = readSpell('Wand_aus_Dornen_XthRIeEiC9Te02tL.json').system
        const flammen = readSpell('Wand_aus_Flammen_cwYNL2OTHHn8HGmA.json').system

        expect(erz.text).toContain('Härte von 32')
        expect(erz.text).toContain('Konterprobe (Klettern, 20) in 8 Aktionen')
        expect(erz.maechtig).toContain('Härte der Wand steigt um 16')
        expect(erz.zone.trigger).toMatchObject({
            triggerOnCreate: false,
            onEnter: false,
            onTraverse: false,
        })
        expect(erz.zone.traversal).toBeUndefined()
        expect(erz.preEffects ?? []).toEqual([])

        expect(dornen.zone).toMatchObject({
            height: 3,
            scaling: { distancePerQs: 2, heightPerQs: 1 },
            trigger: { triggerOnCreate: false, onEnter: false, onTraverse: true },
            traversal: { avoidTest: { attribut: 'GE', resistDifficulty: 16 } },
        })
        expect(dornen.zone.traversal.event).toBeUndefined()
        expectDamageChange(dornen.preEffects[0], { value: '2W6', damageType: 'PROFAN' })

        expect(flammen.zone.traversal).toBeUndefined()
        expect(flammen.zone.proximity).toMatchObject({
            avoidTest: { attribut: 'KO', resistDifficulty: 12 },
            elementalSideEffectIds: ['nachbrennen'],
        })
        expectDamageChange(flammen.preEffects[0], {
            value: '4W6',
            damageType: 'TRUE_DAMAGE',
            maechtigBonus: '+2W6',
        })
    })

    it('authors Ignisphaero as a concentrated, caster-owned detonation with radial fire falloff', () => {
        const spell = readSpell('Ignisphaero_ZnouAzs7EYK1n6GY.json').system
        expect(spell.requiresConcentration).toBe(true)
        expect(spell.zone).toBeUndefined()
        expect(spell.preEffects).toEqual([
            expect.objectContaining({
                instant: false,
                spellSphere: {
                    enabled: true,
                    baseDice: 4,
                    dicePerQs: 1,
                    stepDistance: 1,
                    durationTurns: 2,
                    damageType: 'FEUER',
                },
            }),
        ])
    })

    it('authors each elemental Sphaero with its own damage type and the shared sphere profile', () => {
        const cases = [
            ['Aquasphaero_FAZPGBiipwX2fPym.json', 'WASSER'],
            ['Archosphaero_jtRJ3GfJBlMoPwoW.json', 'ERZ'],
            ['Frigisphaero_THRYdPlchQFC0YTz.json', 'EIS'],
            ['Humosphaero_yB3EB0LXTZ3BAaCo.json', 'HUMUS'],
            ['Orcanosphaero_QUOYdj1NUVyoY3ZF.json', 'LUFT'],
        ]

        for (const [filename, damageType] of cases) {
            const spell = readSpell(filename).system
            expect(spell.requiresConcentration).toBe(true)
            expect(spell.zone).toBeUndefined()
            expect(spell.preEffects).toEqual([
                {
                    baseDuration: 0,
                    instant: false,
                    spellSphere: {
                        enabled: true,
                        baseDice: 4,
                        dicePerQs: 1,
                        stepDistance: 1,
                        durationTurns: 2,
                        damageType,
                    },
                },
            ])
        }
    })

    it('configures Pandämonium as a passive Zone DOT with GE 16 movement resistance', () => {
        const pandemonium = readSpell('Pand_monium_veNTD1rnQURhqGjs.json').system
        expect(pandemonium.zone).toMatchObject({
            shape: 'circle',
            distance: 2,
            scaling: { distancePerQs: 4 },
            placement: { anchor: 'free', range: 16, pivot: 'center' },
            lifecycle: 'persistent',
            effectMode: 'passive',
            duration: { remaining: 960, originalValue: 960 },
            trigger: { triggerOnCreate: true, onEnter: true },
            movementResistance: { enabled: true, attribut: 'GE', resistDifficulty: 16 },
            targetFilter: { excludeItemNames: ['Unheilig'] },
        })
        expect(pandemonium.preEffects[0]).toMatchObject({ baseDuration: 0, instant: false })
        expect(pandemonium.preEffects[0].changes[0]).toMatchObject({
            type: 'dot',
            value: '2W6',
            damageType: 'PROFAN',
            maechtigBonus: '+1W6',
        })
        const profile = normalizeZoneProfile(pandemonium.zone)
        expect(profile).not.toBeNull()
        for (const [qs, radius] of [
            [0, 2],
            [1, 6],
            [2, 10],
        ]) {
            expect(materializeZoneGeometry(profile, qs)).toMatchObject({
                distance: radius,
                resolvedMaechtigeMagieQs: qs,
            })
        }
        expect(profile.distance).toBe(2)
    })

    it('authors the reviewed Schutzkreise with their canonical creature type filters', () => {
        const cases = [
            ['Schutzkreis_gegen_Daimonide_HJ8WtG7KY2xr4xr6.json', 'daimonid'],
            ['Schutzkreis_gegen_D_monen_roOc3Lg1JzLnSbgi.json', 'daemon'],
            ['Schutzkreis_gegen_Elementare_jvWkyYazhpQZZvBL.json', 'elementar'],
            ['Schutzkreis_gegen_Untote_IPnjU9dEgkv9h774.json', 'untot'],
        ]

        for (const [filename, creatureType] of cases) {
            const protectionCircle = readSpell(filename).system
            expect(protectionCircle.zone).toMatchObject({
                shape: 'circle',
                distance: 4,
                lifecycle: 'persistent',
                effectMode: 'passive',
                targetFilter: { includeCreatureTypes: [creatureType] },
            })
            expect(protectionCircle.preEffects).toEqual([
                expect.objectContaining({ marker: expect.objectContaining({ enabled: true }) }),
            ])
        }
    })

    it('authors Blitz dich find and Fesselranken with the agreed timed effects', () => {
        const blitz = readSpell('Blitz_dich_find_H5aRgUe56wz8kWiT.json').system
        const fesselranken = readSpell('Fesselranken_RtN05aDzNUiYm3gy.json').system

        expect(blitz.magicResistance).toEqual({ enabled: true })
        expect(blitz.preEffects).toEqual([
            expect.objectContaining({
                baseDuration: 4,
                instant: false,
                changes: [],
                ilarisModifiers: [
                    expect.objectContaining({
                        phase: 'roll',
                        target: 'probe',
                        value: '-2',
                        selector: {},
                        amplifiedByMaechtigeMagie: true,
                        maechtigBonus: '-1',
                    }),
                ],
                avoidTest: expect.objectContaining({ enabled: false }),
            }),
        ])

        expect(fesselranken.preEffects).toEqual([
            expect.objectContaining({
                baseDuration: 4,
                instant: false,
                changes: [
                    expect.objectContaining({
                        key: 'system.abgeleitete.gs',
                        type: 'override',
                        value: '0',
                    }),
                ],
                ilarisModifiers: [
                    expect.objectContaining({
                        phase: 'roll',
                        target: 'probe',
                        value: '-4',
                        selector: {},
                    }),
                ],
                ilarisEnding: { type: 'opposedEscape' },
                avoidTest: expect.objectContaining({ enabled: false }),
            }),
        ])
        expect(fesselranken.spellModifications).toEqual([
            expect.objectContaining({
                id: 'dornenfessel',
                effectMode: 'replace',
                profile: expect.objectContaining({ difficulty: -8 }),
                preEffects: [
                    expect.objectContaining({
                        ilarisEnding: expect.objectContaining({
                            type: 'opposedEscape',
                            failureDamage: {
                                formula: '2W6',
                                damageType: 'PROFAN',
                                label: 'Dornenfessel',
                            },
                        }),
                    }),
                ],
            }),
        ])
    })

    it('configures Tanz der Schwerter with its complete 16-phase combat modifiers', () => {
        const preEffect = readLiturgy('Tanz_der_Schwerter_0mKqCy9GHd4GPzxW.json').system
            .preEffects?.[0]

        expect(preEffect).toMatchObject({ baseDuration: 16, instant: false, changes: [] })
        expect(preEffect.ilarisModifiers).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    phase: 'prepare',
                    target: 'gs',
                    value: '4',
                    amplifiedByMaechtigeMagie: true,
                    maechtigBonus: '+2',
                }),
                expect.objectContaining({ phase: 'roll', target: 'at', value: '2' }),
                expect.objectContaining({ phase: 'roll', target: 'vt', value: '2' }),
            ]),
        )
    })

    it('configures exact named-talent modifiers with converted Initiativephase durations', () => {
        const cases = [
            [
                readSpell('Adlerauge_Luchsenohr_QjByI4mdvimnXnUy.json'),
                64,
                ['Sinnenschärfe', 'Wachsamkeit'],
            ],
            [
                readSpell('Adlerauge_Luchsenohr__Tiergeist__RrDf1TSVA7hrsy3c.json'),
                64,
                ['Sinnenschärfe', 'Wachsamkeit'],
            ],
            [readLiturgy('Innere_Ruhe_mnib8KZWADSbWIxw.json'), 7680, ['Selbstbeherrschung']],
            [readLiturgy('Mondsilberzunge_V3yVnzomRnXUZWFA.json'), 960, ['Überreden']],
            [
                readLiturgy('Rahjas_Wohlgefallen_3Lye7M6LN2L4BtC9.json'),
                960,
                ['Menschenkenntnis', 'Betören'],
            ],
        ]

        for (const [item, baseDuration, talents] of cases) {
            const preEffect = item.system.preEffects?.[0]
            expect(preEffect).toMatchObject({ baseDuration, instant: false, changes: [] })
            expect(preEffect.ilarisModifiers).toEqual([
                expect.objectContaining({
                    phase: 'roll',
                    target: 'talent',
                    value: '4',
                    selector: { talent: talents },
                    amplifiedByMaechtigeMagie: true,
                    maechtigBonus: '+2',
                }),
            ])
        }
    })

    it('authors all anti-magic forms explicitly and configures Dämonenbann suppression', () => {
        const filenames = [
            'D_monenbann_hpWwGFDGDNXFwQUa.json',
            'Eigenschaft_wiederherstellen_pj3Es4uzyY7q29LW.json',
            'Einfluss_bannen_EUNleNzjpQinIkqC.json',
            'Elementarbann_KAZ5SaAP2ey6q8j0.json',
            'Hellsicht_tr_ben_op9bdZaS34Cetv4S.json',
            'Illusion_aufl_sen_3nDS8VDkI62IjYDp.json',
            'Kraftmagie_neutralisieren_1PPzzg8e8XhhtBVp.json',
            'Ver_nderung_aufheben_Gj8ii7vEOGD3fsZF.json',
            'Verst_ndigung_st_ren_UbGPpv5gU6dsDRle.json',
            'Verwandlung_beenden_s96x6LbypdSPkDCU.json',
        ]

        for (const filename of filenames) {
            const spell = readSpell(filename)
            expect(spell.system).not.toHaveProperty('spellModificationPreset')
            expect(spell.system.spellModificationGroups).toEqual([
                { id: 'antiMagicForm', label: 'Antimagieform', required: true },
            ])
            expect(spell.system.spellModifications.map((form) => form.id)).toEqual([
                'gegenzauber',
                'magie-unterdruecken',
                'zauber-aufheben',
                'wesenheit-bannen',
            ])
            expect(spell.system.spellModifications).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ id: 'gegenzauber', effectMode: 'replace' }),
                    expect.objectContaining({ id: 'magie-unterdruecken', effectMode: 'replace' }),
                    expect.objectContaining({
                        id: 'zauber-aufheben',
                        effectMode: 'replace',
                        profile: expect.objectContaining({
                            permanentCost: 'Halbe Basiskosten des Zielzaubers',
                        }),
                    }),
                    expect.objectContaining({
                        id: 'wesenheit-bannen',
                        effectMode: 'replace',
                        profile: expect.objectContaining({
                            permanentCost: 'Halbe Basiskosten der Beschwörung',
                        }),
                    }),
                ]),
            )
        }

        const daemonban = readSpell('D_monenbann_hpWwGFDGDNXFwQUa.json')
        const suppression = daemonban.system.spellModifications.find(
            (form) => form.id === 'magie-unterdruecken',
        )
        expect(suppression).toMatchObject({
            effectMode: 'replace',
            profile: {
                difficulty: 0,
                cost: { mode: 'set', value: 8 },
                target: 'Zone',
                range: '8 Schritt',
                duration: '1 Stunde',
            },
            zone: {
                shape: 'circle',
                distance: 16,
                placement: { anchor: 'free', range: 8, pivot: 'center' },
                lifecycle: 'persistent',
                effectMode: 'passive',
                duration: { remaining: 960, originalValue: 960 },
                trigger: { triggerOnCreate: true, onEnter: true },
                targeting: { includeCaster: true },
            },
            preEffects: [
                {
                    baseDuration: 0,
                    durationType: 'infinite',
                    instant: false,
                    changes: [],
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'probe',
                            value: '-8',
                            selector: { fertigkeit: 'Dämonisch' },
                            amplifiedByMaechtigeMagie: true,
                            maechtigBonus: '-4',
                        },
                    ],
                },
            ],
        })
    })

    it('authors nine skill-scoped anti-magic suppression zones without changing other forms', () => {
        const reference = readSpell(
            'D_monenbann_hpWwGFDGDNXFwQUa.json',
        ).system.spellModifications.find((form) => form.id === 'magie-unterdruecken')
        const cases = [
            ['Eigenschaft_wiederherstellen_pj3Es4uzyY7q29LW.json', 'Eigenschaften'],
            ['Einfluss_bannen_EUNleNzjpQinIkqC.json', 'Einfluss'],
            ['Elementarbann_KAZ5SaAP2ey6q8j0.json', 'Eis, Erz, Feuer, Humus, Luft, Wasser'],
            ['Hellsicht_tr_ben_op9bdZaS34Cetv4S.json', 'Hellsicht'],
            ['Illusion_aufl_sen_3nDS8VDkI62IjYDp.json', 'Illusion'],
            ['Kraftmagie_neutralisieren_1PPzzg8e8XhhtBVp.json', 'Kraft'],
            ['Ver_nderung_aufheben_Gj8ii7vEOGD3fsZF.json', 'Umwelt'],
            ['Verst_ndigung_st_ren_UbGPpv5gU6dsDRle.json', 'Verständigung'],
            ['Verwandlung_beenden_s96x6LbypdSPkDCU.json', 'Verwandlung'],
        ]

        for (const [filename, affectedSkills] of cases) {
            const spell = readSpell(filename)
            const suppression = spell.system.spellModifications.find(
                (form) => form.id === 'magie-unterdruecken',
            )
            expect(suppression.zone).toEqual(reference.zone)
            expect(suppression.preEffects).toEqual([
                {
                    ...reference.preEffects[0],
                    ilarisModifiers: [
                        {
                            ...reference.preEffects[0].ilarisModifiers[0],
                            selector: { fertigkeit: affectedSkills },
                        },
                    ],
                },
            ])
            for (const form of spell.system.spellModifications.filter(
                (entry) => entry.id !== 'magie-unterdruecken',
            )) {
                expect(form).not.toHaveProperty('zone')
                expect(form.preEffects).toEqual([])
            }

            const effect = {
                name: `${spell.name}: Magie unterdrücken`,
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisModifiers: suppression.preEffects[0].ilarisModifiers,
                },
            }
            const resolveSkill = (fertigkeit) =>
                resolveIlarisModifiers({
                    actor: { allApplicableEffects: () => [effect] },
                    phase: 'roll',
                    target: 'probe',
                    fertigkeit,
                    stackingMode: 'ilaris',
                })
            for (const fertigkeit of affectedSkills.split(', ')) {
                expect(resolveSkill(fertigkeit).value).toBe(-8)
            }
            expect(resolveSkill('Antimagie').value).toBe(0)
            expect(resolveSkill('Dämonisch').value).toBe(0)
        }
    })

    it('configures the reviewed MR effects with semantic modifiers and converted durations', () => {
        const cases = [
            [readSpell('Psychostabilis_vgfz3Gra9JYsLN4V.json'), 960],
            [readSpell('Psychostabilis__Tiergeist__2SCc6VIJLbIoqXd4.json'), 960],
            [readSpell('Tanz_des_Ungehorsams_zYncwAznu4Jiv9H2.json'), 23040],
        ]

        for (const [item, baseDuration] of cases) {
            expect(item.system.preEffects?.[0]).toMatchObject({
                baseDuration,
                instant: false,
                changes: [],
                ilarisModifiers: [
                    expect.objectContaining({
                        phase: 'prepare',
                        target: 'mr',
                        value: '4',
                        amplifiedByMaechtigeMagie: true,
                        maechtigBonus: '+2',
                    }),
                ],
            })
        }
    })
})
