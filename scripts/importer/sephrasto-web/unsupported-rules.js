import { SUPPORTED_MANOEVER_TYPES } from '../xml_rule_importer/constants.js'

/**
 * What a house-rule file holds that the rule importer does not take over, so
 * the summary can say so instead of reporting a complete import.
 *
 * Read with patterns, not with a DOM: the file comes from sephrasto.de, which
 * writes one element per line, and only names and two attributes are needed.
 */

/** Element kinds the rule importer reads (some only in part, see below). */
const SUPPORTED = new Set([
    'Version',
    'Plugins',
    'Vorteil',
    'Talent',
    'Regel',
    'Fertigkeit',
    'ÜbernatürlicheFertigkeit',
    'Waffe',
    'Waffeneigenschaft',
    'Rüstung',
    'AbgeleiteterWert',
])

const LABELS = {
    Remove: ['entfernter Eintrag', 'entfernte Einträge'],
    Regel: ['Regel, die kein Manöver ist', 'Regeln, die keine Manöver sind'],
    Talent: ['Talent einer anderen Kategorie', 'Talente anderer Kategorien'],
    Einstellung: ['Einstellung', 'Einstellungen'],
    FreieFertigkeit: ['freie Fertigkeit', 'freie Fertigkeiten'],
    Attribut: ['Attribut', 'Attribute'],
    Energie: ['Energie', 'Energien'],
    Spezies: ['Spezies', 'Spezies'],
}

const decode = (value) =>
    value
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')

function attribute(tag, name) {
    const match = tag.match(new RegExp(`\\s${name}="([^"]*)"`))
    return match ? decode(match[1]) : null
}

/**
 * @param {string} xml - A house-rule file (or a complete rule database)
 * @returns {string[]} One German line per kind, e.g. "1 Einstellung (Basis Energie)"
 */
export function unsupportedRules(xml) {
    const found = new Map()
    const add = (kind, name) => {
        if (!found.has(kind)) found.set(kind, [])
        found.get(kind).push(name ?? '?')
    }
    // Elements directly below <Datenbank>: the file has them at the start of a line.
    for (const [tag, kind] of String(xml ?? '').matchAll(/<([A-Za-zÄÖÜäöü]+)\b[^>]*>/g)) {
        if (kind === 'Datenbank') continue
        const name = attribute(tag, 'name')
        const kategorie = Number.parseInt(attribute(tag, 'kategorie') ?? '0', 10) || 0
        if (kind === 'Regel' && !SUPPORTED_MANOEVER_TYPES.includes(kategorie)) add(kind, name)
        else if (kind === 'Talent' && kategorie > 3) add(kind, name)
        else if (!SUPPORTED.has(kind) && /^[A-ZÄÖÜ]/.test(kind) && name !== null) add(kind, name)
    }
    const order = Object.keys(LABELS)
    return [...found.entries()]
        .sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
        .map(([kind, list]) => {
            const [one, many] = LABELS[kind] ?? [kind, kind]
            return `${list.length} ${list.length === 1 ? one : many} (${list.join(', ')})`
        })
}
