/**
 * Mapping of a sephrasto.de creature file to an Ilaris `kreatur` actor.
 *
 * The file (`sephrasto-kreaturen`, version 1) carries values and stable rule
 * keys, no rule texts. Texts come from the shipped table of creature traits
 * and from the world's compendiums, which the caller hands in as `lookup`.
 * No Foundry globals are used here.
 *
 * File contract: `backend/app/kreaturen_schema.py` in ArneStrehlow/sephrasto-web.
 */
import { KREATUR_EIGENSCHAFTEN, KREATUR_WAFFENEIGENSCHAFTEN } from './kreaturenregeln.js'
import { SephrastoSyncError } from './manifest.js'

export const CREATURE_FORMAT = 'sephrasto-kreaturen'
export const CREATURE_FORMAT_VERSION = 1
export const CREATURE_SCHEMA_VERSION = 1

/** Marks an item the import created; an update replaces exactly these. */
export const IMPORT_FLAG = Object.freeze({ ilaris: Object.freeze({ sephrastoImport: true }) })

const importFlag = () => ({ ilaris: { sephrastoImport: true } })

const ATTRIBUTE = ['CH', 'FF', 'GE', 'IN', 'KK', 'KL', 'KO', 'MU']
const ENERGIES = { asp: 'AsP', kap: 'KaP', gup: 'GuP' }
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const LIST_FIELDS = ['bewegung', 'angriffe', 'eigenschaften', 'fertigkeiten', 'abschnitte']
const SPELL_TYPES = ['zauber', 'liturgie', 'anrufung']

/** An entry of a lookup table: keys come from a file, so only own keys count. */
const own = (table, key) => (Object.hasOwn(table, key) ? table[key] : undefined)

/** What a reference is called when the file gives it neither name nor key. */
const UNNAMED_TRAIT = 'Unbenannte Eigenschaft'

/** Creature types of sephrasto.de by the `kreaturentyp` of the system. */
const TYPE_KEYS = Object.freeze({
    dämon: 'daemon',
    tier: 'tier',
    humanoid: 'humanoid',
    elementar: 'elementar',
    dschinn: 'elementar',
    'elementarer meister': 'elementar',
    untoter: 'untot',
    ghul: 'untot',
    geist: 'geist',
    daimonid: 'daimonid',
    chimäre: 'daimonid',
    mythenwesen: 'mythen',
    fee: 'fee',
    feenwesen: 'fee',
})

const ICON_KEYS = [
    'daemon',
    'daimonid',
    'elementar',
    'fee',
    'geist',
    'humanoid',
    'mythen',
    'tier',
    'untot',
]

/** The `kreaturentyp` for a creature type of sephrasto.de; unknown types are humanoid. */
export function creatureTypeKey(typ) {
    return (
        own(
            TYPE_KEYS,
            String(typ ?? '')
                .trim()
                .toLowerCase(),
        ) ?? 'humanoid'
    )
}

/** The system's icon of a creature type. */
export function creatureTypeIcon(typeKey) {
    return `systems/Ilaris/assets/images/token/kreaturentypen/${typeKey}.png`
}

/** Every creature-type icon: on a creature they all count as "no image yet". */
export const CREATURE_TYPE_ICONS = Object.freeze(ICON_KEYS.map(creatureTypeIcon))

function invalid(message) {
    return new SephrastoSyncError(
        'invalid-creature',
        `Die Kreaturendatei ist fehlerhaft: ${message}`,
    )
}

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)

/**
 * Validate a parsed creature file and return its one creature.
 * Nothing is written for a creature before this passed.
 * @param {*} raw - Parsed JSON
 * @returns {Object} The creature with every list and map present
 * @throws {SephrastoSyncError} `invalid-creature`
 */
export function parseCreatureFile(raw) {
    if (!isObject(raw) || raw.format !== CREATURE_FORMAT) {
        throw invalid('Sie ist keine Kreaturendatei von sephrasto.de.')
    }
    if (raw.version !== CREATURE_FORMAT_VERSION) {
        throw invalid(
            `Sie hat das Format ${raw.version ?? 'unbekannt'}, dieses System versteht nur Format ${CREATURE_FORMAT_VERSION}. Bitte aktualisiere das Ilaris-System.`,
        )
    }
    if (!Array.isArray(raw.kreaturen) || raw.kreaturen.length !== 1) {
        throw invalid('Sie muss genau eine Kreatur enthalten.')
    }
    const [kreatur] = raw.kreaturen
    if (!isObject(kreatur)) throw invalid('Die Kreatur ist ungültig.')
    if (kreatur.schema_version !== CREATURE_SCHEMA_VERSION) {
        throw invalid(
            `Die Kreatur hat das Schema ${kreatur.schema_version ?? 'unbekannt'}, dieses System versteht nur Schema ${CREATURE_SCHEMA_VERSION}. Bitte aktualisiere das Ilaris-System.`,
        )
    }
    const name = String(kreatur.name ?? '').trim()
    if (!name) throw invalid('Die Kreatur hat keinen Namen.')

    const result = { ...kreatur, name }
    for (const field of LIST_FIELDS) {
        const value = kreatur[field] ?? []
        if (!Array.isArray(value) || !value.every(isObject)) {
            throw invalid(`Das Feld „${field}“ ist ungültig.`)
        }
        result[field] = value
    }
    for (const field of ['attribute', 'werte', 'quelle']) {
        const value = kreatur[field] ?? {}
        if (!isObject(value)) throw invalid(`Das Feld „${field}“ ist ungültig.`)
        result[field] = value
    }
    for (const angriff of result.angriffe) {
        const refs = angriff.eigenschaften ?? []
        if (!Array.isArray(refs) || !refs.every(isObject)) {
            throw invalid(`Der Angriff „${angriff.name ?? ''}“ ist ungültig.`)
        }
    }
    return result
}

const text = (value) => String(value ?? '').trim()

function scalar(value) {
    return typeof value === 'boolean' ? String(value) : text(value)
}

/** Parameter values in the trait's own order, then the rest by name; no rank, no blanks. */
function parameterValues(parameter, order = []) {
    const keys = [
        ...order.filter((key) => key in parameter),
        ...Object.keys(parameter)
            .filter((key) => !order.includes(key))
            .sort(),
    ]
    return keys
        .filter((key) => key !== 'stufe')
        .map((key) => scalar(parameter[key]))
        .filter(Boolean)
}

function rankLabel(parameter) {
    const rank = scalar(parameter.stufe)
    return rank ? (ROMAN[Number(rank)] ?? rank) : ''
}

/**
 * The printed name of a rule reference, as sephrasto.de writes it: title, rank
 * as a roman numeral, the other parameters in brackets, the note after a dash.
 * @param {Object} ref - `{key, name, parameter, notiz}`
 * @param {Object} [definition] - Entry of `KREATUR_EIGENSCHAFTEN`
 * @returns {string}
 */
export function traitLabel(ref, definition) {
    const parameter = isObject(ref.parameter) ? ref.parameter : {}
    const title = definition?.titel ?? (text(ref.name) || text(ref.key) || UNNAMED_TRAIT)
    const rank = rankLabel(parameter)
    const values = parameterValues(parameter, definition?.parameter)
    const note = text(ref.notiz)
    return (
        title +
        (rank ? ` ${rank}` : '') +
        (values.length > 0 ? ` (${values.join(', ')})` : '') +
        (note ? ` — ${note}` : '')
    )
}

function integer(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? Math.trunc(value) : null
    const match = /^[+\-–−]?\d+$/.exec(text(value))
    return match ? Number(match[0].replace(/[–−]/, '-')) : null
}

/** The upper bound of a range such as "1-8" or "1,5"; the field is a number. */
function upperBound(value) {
    const numbers = text(value).match(/\d+(?:[.,]\d+)?/g)
    return numbers ? Number(numbers[numbers.length - 1].replace(',', '.')) : 0
}

/** Koloss as a free trait: "Koloss II" or "Koloss 2". */
function kolossOf(kreatur) {
    const fromValues = integer(kreatur.werte.Koloss)
    if (fromValues !== null) return fromValues
    for (const ref of kreatur.eigenschaften) {
        const match = /^Koloss\s+([IVX]+|\d+)$/i.exec(text(ref.name) || text(ref.key))
        if (!match) continue
        const roman = ROMAN.indexOf(match[1].toUpperCase())
        return roman > 0 ? roman : (integer(match[1]) ?? 0)
    }
    return 0
}

function movement(kreatur, art) {
    const entry = kreatur.bewegung.find((candidate) => text(candidate.art) === art)
    return integer(entry?.wert)
}

/**
 * The speed on the sheet: on the ground, or else the first other way the
 * creature moves. A creature that only flies is not left with speed 0.
 */
function speed(kreatur) {
    const ground = movement(kreatur, 'Boden')
    if (ground !== null) return ground
    const other = kreatur.bewegung.find(
        (entry) => text(entry.art) !== 'Schwimmend' && integer(entry.wert) !== null,
    )
    return integer(other?.wert) ?? 0
}

/** Split a list at the commas outside of brackets. */
function splitList(value) {
    const parts = []
    let depth = 0
    let current = ''
    for (const char of value) {
        if (char === '(') depth += 1
        if (char === ')') depth = Math.max(0, depth - 1)
        if (char === ',' && depth === 0) {
            parts.push(current)
            current = ''
        } else {
            current += char
        }
    }
    parts.push(current)
    return parts.map(text).filter(Boolean)
}

function buildSystem(kreatur, typeKey) {
    const ws = integer(kreatur.werte.WS) ?? 0
    return {
        kurzbeschreibung: text(kreatur.beschreibung),
        kreaturentyp: typeKey,
        attribute: Object.fromEntries(
            ATTRIBUTE.map((key) => [key, { pw: integer(kreatur.attribute[key]) ?? 0 }]),
        ),
        kampfwerte: {
            ws,
            ws_stern: integer(kreatur.werte['WS*']) ?? ws,
            mr: integer(kreatur.werte.MR) ?? 0,
            ini: integer(kreatur.werte.INI) ?? 0,
            gs: speed(kreatur),
            gs_schwimmend: movement(kreatur, 'Schwimmend') ?? 0,
            koloss: kolossOf(kreatur),
        },
        energien: Object.fromEntries(
            Object.entries(ENERGIES).map(([key, name]) => [
                key,
                { max: integer(kreatur.werte[name]) ?? 0 },
            ]),
        ),
        schips: { schips: integer(kreatur.werte.SchiP) ?? 0 },
    }
}

/**
 * Hardness and weapon modifier out of an attack's configuration
 * ("WM -1, Härte 8"). Parts that are neither stay as text.
 */
function readConfiguration(konfiguration, wsStern) {
    const result = { haerte: 0, wm_at: 0, rest: [] }
    for (const part of text(konfiguration)
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)) {
        const wm = /^WM\s*([+\-–−]?\d+)$/i.exec(part)
        const haerte = /^Härte\s*(\d+|WS\*?)$/i.exec(part)
        if (wm) result.wm_at = integer(wm[1]) ?? 0
        else if (haerte) result.haerte = integer(haerte[1]) ?? wsStern
        else result.rest.push(part)
    }
    return result
}

/** A Vorteil with a parameter is its own pack entry: "Angepasst (Wasser) II". */
function packVariantName(ref) {
    const parameter = isObject(ref.parameter) ? ref.parameter : {}
    const values = parameterValues(parameter)
    if (values.length === 0) return null
    const key = text(ref.key) || text(ref.name)
    const ranked = /^(.+?)\s+([IVX]+)$/.exec(key)
    return ranked
        ? `${ranked[1]} (${values.join(', ')}) ${ranked[2]}`
        : `${key} (${values.join(', ')})`
}

function vorteilItem(entry, name) {
    return {
        name,
        type: 'vorteil',
        ...(entry.img ? { img: entry.img } : {}),
        // Name, text, group and prerequisite only: scripts and effects are
        // written for heroes and would change values the file gives as final.
        system: {
            voraussetzung: entry.system?.voraussetzung ?? '',
            gruppe: entry.system?.gruppe ?? 0,
            text: entry.system?.text ?? '',
        },
        flags: importFlag(),
    }
}

function traitText(definition) {
    if (!definition) return ''
    return definition.quelle ? `${definition.text} (${definition.quelle})` : definition.text
}

/**
 * Map a validated creature to actor data.
 * @param {Object} kreatur - From `parseCreatureFile`
 * @param {(kind: string, name: string) => Promise<Object|null>} lookup - Finds a
 *   compendium entry `{name, type, img, system}`. Kinds: `vorteil`, `manoever`,
 *   `waffeneigenschaft`, `uebernatuerlicheFertigkeit`, `spruch` (Zauber,
 *   Liturgie or Anrufung) and `talent` (profane Fertigkeit or Talent).
 * @returns {Promise<{name: string, typeKey: string, system: Object, items: Object[],
 *   missing: string[]}>} `missing` names the references nothing resolved
 */
export async function buildCreature(kreatur, lookup) {
    const typeKey = creatureTypeKey(kreatur.typ)
    const system = buildSystem(kreatur, typeKey)
    const items = []
    const missing = []
    const find = async (kind, name) => (name ? ((await lookup(kind, name)) ?? null) : null)
    const reportMissing = (name) => {
        if (!missing.includes(name)) missing.push(name)
    }

    /** A Vorteil or Regel: the pack entry and the name to show. */
    const resolveRule = async (ref) => {
        const label = traitLabel(ref)
        const variant = packVariantName(ref)
        const byVariant = await find('vorteil', variant)
        if (byVariant) {
            // The pack names rank and parameter; the note is the file's own.
            const note = text(ref.notiz)
            const name = byVariant.name ?? variant
            return { entry: byVariant, name: note ? `${name} — ${note}` : name, vorteil: true }
        }
        const byKey = await find('vorteil', text(ref.key) || text(ref.name))
        if (byKey) return { entry: byKey, name: label, vorteil: true }
        if (ref.typ === 'Regel') {
            const manoever = await find('manoever', text(ref.key))
            if (manoever) return { entry: manoever, name: label, vorteil: false }
        }
        return { entry: null, name: label, vorteil: false }
    }

    /**
     * Name and rule text of a reference that is no Vorteil: a creature trait,
     * a weapon property, a talent or a rule. Reports what nothing resolves.
     */
    const describe = async (ref) => {
        const typ = ref.typ ?? 'Kreatureneigenschaft'
        const key = text(ref.key)
        if (typ === 'Waffeneigenschaft') {
            const name = traitLabel(ref)
            const shipped = own(KREATUR_WAFFENEIGENSCHAFTEN, key)
            if (shipped) return { name, text: shipped.text }
            const entry = await find('waffeneigenschaft', key || text(ref.name))
            if (!entry) reportMissing(name)
            return { name, text: entry?.system?.text || null }
        }
        if (typ === 'Talent') {
            const name = traitLabel(ref)
            const wanted = key || text(ref.name)
            const entry = (await find('talent', wanted)) ?? (await find('spruch', wanted))
            if (!entry) reportMissing(name)
            return { name, text: entry?.system?.text || null }
        }
        if (typ === 'Kreatureneigenschaft') {
            const definition = own(KREATUR_EIGENSCHAFTEN, key)
            const name = traitLabel(ref, definition)
            // A trait without a key is free text; only a key can fail to resolve.
            if (key && !definition) reportMissing(name)
            return { name, text: traitText(definition) || null }
        }
        const { entry, name } = await resolveRule(ref)
        if (!entry) reportMissing(name)
        return { name, text: entry?.system?.text || null }
    }
    const attackProperty = describe

    for (const angriff of kreatur.angriffe) {
        const konfiguration = readConfiguration(angriff.konfiguration, system.kampfwerte.ws_stern)
        const eigenschaften = []
        for (const ref of angriff.eigenschaften ?? []) {
            eigenschaften.push(await attackProperty(ref))
        }
        for (const part of konfiguration.rest) eigenschaften.push({ name: part, text: null })
        const tp = text(angriff.tp)
        items.push({
            name: text(angriff.name) || 'Angriff',
            type: 'angriff',
            system: {
                typ: angriff.art === 'fernkampf' ? 'Fern' : 'Nah',
                at: integer(angriff.at) ?? 0,
                vt: integer(angriff.vt) ?? 0,
                // "-" stands for an attack without damage; the sheet rolls this field.
                tp: /\d/.test(tp) ? tp : '',
                rw: upperBound(angriff.rw),
                lz: upperBound(angriff.lz),
                haerte: konfiguration.haerte,
                wm_at: konfiguration.wm_at,
                eigenschaften,
            },
            flags: importFlag(),
        })
    }

    for (const ref of kreatur.eigenschaften) {
        const typ = ref.typ ?? 'Kreatureneigenschaft'
        if (typ === 'Vorteil' || typ === 'Regel') {
            const { entry, name, vorteil } = await resolveRule(ref)
            if (entry && vorteil) {
                items.push(vorteilItem(entry, name))
                continue
            }
            if (!entry) reportMissing(name)
            items.push({
                name,
                type: 'eigenschaft',
                system: { text: entry?.system?.text ?? '' },
                flags: importFlag(),
            })
            continue
        }
        const described = await describe(ref)
        items.push({
            name: described.name,
            type: 'eigenschaft',
            system: { text: described.text ?? '' },
            flags: importFlag(),
        })
    }

    const freeSkills = []
    for (const entry of kreatur.fertigkeiten) {
        const name = text(entry.name)
        const wert = text(entry.wert)
        if (!name) continue
        if (!wert) {
            // "Händler (meisterlich)": a free skill has a rank, no probe value.
            freeSkills.push(name)
            continue
        }
        // "Dämonisch (Fesselranken, …)": a supernatural skill and its spells.
        // A skill the compendiums do not know is read the same way when its
        // list holds a spell they know; "Überleben (Sumpf)" stays one talent.
        const grouped = /^(.+?)\s*\((.+)\)$/.exec(name)
        if (grouped) {
            const skill = await find('uebernatuerlicheFertigkeit', grouped[1])
            const spells = []
            for (const spellName of splitList(grouped[2])) {
                spells.push({ name: spellName, entry: await find('spruch', spellName) })
            }
            if (skill || spells.some((spell) => spell.entry)) {
                if (!skill) reportMissing(grouped[1])
                // An entry without a compendium entry is not turned into a
                // spell: it may be free text such as "alle". The skill names it.
                const unknown = spells.filter((spell) => !spell.entry).map((spell) => spell.name)
                unknown.forEach(reportMissing)
                items.push({
                    name: grouped[1],
                    type: 'freiesTalent',
                    system: {
                        text: [
                            skill?.system?.text ?? '',
                            unknown.length > 0
                                ? `Ohne Eintrag im Kompendium: ${unknown.join(', ')}`
                                : '',
                        ]
                            .filter(Boolean)
                            .join('\n'),
                        pw: wert,
                        profan: false,
                    },
                    flags: importFlag(),
                })
                for (const { entry: spell } of spells.filter((candidate) => candidate.entry)) {
                    items.push({
                        name: spell.name,
                        type: SPELL_TYPES.includes(spell.type) ? spell.type : 'zauber',
                        ...(spell.img ? { img: spell.img } : {}),
                        // The sheet derives a spell's probe value from the skill named here.
                        system: {
                            ...(spell.system ?? {}),
                            fertigkeiten: grouped[1],
                            fertigkeit_ausgewaehlt: 'auto',
                        },
                        flags: importFlag(),
                    })
                }
                continue
            }
        }
        const supernatural = !grouped && !!(await find('uebernatuerlicheFertigkeit', name))
        const talent = supernatural
            ? null
            : ((await find('talent', name)) ?? (grouped ? await find('talent', grouped[1]) : null))
        items.push({
            name,
            type: 'freiesTalent',
            system: { text: talent?.system?.text ?? '', pw: wert, profan: !supernatural },
            flags: importFlag(),
        })
    }

    const info = (name, content) => {
        if (!content) return
        items.push({ name, type: 'info', system: { text: content }, flags: importFlag() })
    }
    info('Freie Fertigkeiten', freeSkills.join(', '))
    info(
        'Bewegung',
        kreatur.bewegung
            .filter((entry) => !['Boden', 'Schwimmend'].includes(text(entry.art)))
            .filter((entry) => integer(entry.wert) !== null)
            .map((entry) => `${text(entry.art)} ${integer(entry.wert)}`)
            .join(', '),
    )
    for (const abschnitt of kreatur.abschnitte) {
        const eintraege = Array.isArray(abschnitt.eintraege) ? abschnitt.eintraege : []
        const fallback = eintraege
            .map((entry) => `${text(entry?.name)} (${text(entry?.wert)})`)
            .join(', ')
        info(text(abschnitt.titel) || 'Anmerkung', text(abschnitt.text) || fallback)
        // Entries are name and value pairs of supernatural talents: rollable.
        for (const entry of eintraege) {
            if (!text(entry?.name) || !text(entry?.wert)) continue
            items.push({
                name: text(entry.name),
                type: 'freiesTalent',
                system: { text: '', pw: text(entry.wert), profan: false },
                flags: importFlag(),
            })
        }
    }
    const quelle = kreatur.quelle
    info(
        'Quelle',
        [
            text(quelle.titel),
            text(quelle.seite) ? `S. ${text(quelle.seite)}` : '',
            text(quelle.autor),
            text(quelle.lizenz),
            text(quelle.url),
        ]
            .filter(Boolean)
            .join(', '),
    )

    return { name: kreatur.name, typeKey, system, items, missing }
}

/**
 * Data for `Actor.create`: a new creature starts with full energy and, until
 * an image is uploaded, with the icon of its type.
 * @param {Object} built - From `buildCreature`
 * @returns {Object}
 */
export function creatureCreateData(built) {
    const icon = creatureTypeIcon(built.typeKey)
    return {
        name: built.name,
        type: 'kreatur',
        img: icon,
        prototypeToken: { texture: { src: icon } },
        system: {
            ...built.system,
            energien: Object.fromEntries(
                Object.entries(built.system.energien).map(([key, energy]) => [
                    key,
                    { max: energy.max, value: energy.max },
                ]),
            ),
            schips: {
                schips: built.system.schips.schips,
                schips_stern: built.system.schips.schips,
            },
        },
        items: built.items,
    }
}

/**
 * What an update of an existing creature writes. Wounds, exhaustion, current
 * energy and fate points, and items added in Foundry are not part of it.
 * @param {Actor} actor - The linked `kreatur` actor
 * @param {Object} built - From `buildCreature`
 * @returns {{changes: Object, deleteIds: string[], items: Object[]}}
 */
export function creatureUpdate(actor, built) {
    const { system } = built
    const changes = {
        name: built.name,
        'system.kurzbeschreibung': system.kurzbeschreibung,
        'system.kreaturentyp': system.kreaturentyp,
    }
    if (actor.prototypeToken?.name === actor.name && actor.name !== built.name) {
        changes['prototypeToken.name'] = built.name
    }
    // A creature that still wears the icon of a type follows a changed type.
    const icon = creatureTypeIcon(built.typeKey)
    if (CREATURE_TYPE_ICONS.includes(actor.img) && actor.img !== icon) changes.img = icon
    const tokenImage = actor.prototypeToken?.texture?.src
    if (CREATURE_TYPE_ICONS.includes(tokenImage) && tokenImage !== icon) {
        changes['prototypeToken.texture.src'] = icon
    }
    for (const [key, attribut] of Object.entries(system.attribute)) {
        changes[`system.attribute.${key}.pw`] = attribut.pw
    }
    for (const [key, value] of Object.entries(system.kampfwerte)) {
        changes[`system.kampfwerte.${key}`] = value
    }
    for (const [key, energy] of Object.entries(system.energien)) {
        changes[`system.energien.${key}.max`] = energy.max
        // A lowered maximum caps what is left; it never refills.
        if ((actor.system?.energien?.[key]?.value ?? 0) > energy.max) {
            changes[`system.energien.${key}.value`] = energy.max
        }
    }
    changes['system.schips.schips'] = system.schips.schips
    if ((actor.system?.schips?.schips_stern ?? 0) > system.schips.schips) {
        changes['system.schips.schips_stern'] = system.schips.schips
    }
    const deleteIds = [...(actor.items ?? [])]
        .filter((item) => item.flags?.ilaris?.sephrastoImport === true)
        .map((item) => item.id)
    return { changes, deleteIds, items: built.items }
}
