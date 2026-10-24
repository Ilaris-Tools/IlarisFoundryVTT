import { IlarisGameSettingNames } from './configure-game-settings.model.js'

const BEHAVIOR_OUTCOME_LABELS = Object.freeze({
    nachbrennen: '1 Wunde nach 4 eigenen Phasen',
    erfrieren: '1 Punkt Erschöpfung',
    ertraenken: 'Handlungsunfähig (2 Phasen; Marker)',
    fesseln: 'Gefesselt (4 Phasen; Marker)',
    niederschmettern: 'Sehr schlechte Position (Liegend)',
    zurueckstossen: '4 Schritt zurückstoßen (manuell)',
})
const BEHAVIOR_KINDS = Object.freeze(Object.keys(BEHAVIOR_OUTCOME_LABELS))
const ATTRIBUTES = new Set(['MU', 'KL', 'IN', 'CH', 'FF', 'GE', 'KO', 'KK'])

export const DEFAULT_SIDE_EFFECT_DEFINITIONS = Object.freeze([
    { id: 'nachbrennen', label: 'Nachbrennen', attribute: 'KO', behaviorKind: 'nachbrennen' },
    { id: 'erfrieren', label: 'Erfrieren', attribute: 'KO', behaviorKind: 'erfrieren' },
    { id: 'ertraenken', label: 'Ertränken', attribute: 'GE', behaviorKind: 'ertraenken' },
    { id: 'fesseln', label: 'Fesseln', attribute: 'GE', behaviorKind: 'fesseln' },
    {
        id: 'niederschmettern',
        label: 'Niederschmettern',
        attribute: 'KK',
        behaviorKind: 'niederschmettern',
    },
    {
        id: 'zurueckstossen',
        label: 'Zurückstoßen',
        attribute: 'KK',
        behaviorKind: 'zurueckstossen',
    },
])

export const SIDE_EFFECT_BEHAVIOR_OPTIONS = BEHAVIOR_KINDS.map((id) => ({
    value: id,
    label: BEHAVIOR_OUTCOME_LABELS[id],
}))

export function normalizeSideEffectDefinition(source = {}) {
    const id = String(source.id || '').trim()
    const label = String(source.label || '').trim()
    const attribute = String(source.attribute || '').trim()
    const behaviorKind = String(source.behaviorKind || '').trim()
    if (!/^[a-z][a-z0-9_]*$/.test(id))
        throw new Error('Nebeneffekt-Key: nur Kleinbuchstaben, Zahlen und Unterstrich verwenden.')
    if (!label) throw new Error('Nebeneffekt: Anzeigename fehlt.')
    if (!ATTRIBUTES.has(attribute)) throw new Error('Nebeneffekt: gültiges Prüfattribut wählen.')
    if (!BEHAVIOR_KINDS.includes(behaviorKind))
        throw new Error('Nebeneffekt: bekannte Wirkung wählen.')
    return { id, label, attribute, behaviorKind }
}

export function validateSideEffectDefinitions(definitions = []) {
    if (!Array.isArray(definitions)) throw new Error('Nebeneffekt-Liste ist ungültig.')
    const ids = new Set()
    const labels = new Set()
    return definitions.map((source) => {
        const definition = normalizeSideEffectDefinition(source)
        const foldedLabel = definition.label.toLocaleLowerCase('de')
        if (ids.has(definition.id))
            throw new Error(`Nebeneffekt-Key ${definition.id} ist bereits vorhanden.`)
        if (labels.has(foldedLabel))
            throw new Error(`Nebeneffekt-Anzeigename ${definition.label} ist bereits vorhanden.`)
        ids.add(definition.id)
        labels.add(foldedLabel)
        return definition
    })
}

export function serializeDefaultSideEffectDefinitions() {
    return JSON.stringify(DEFAULT_SIDE_EFFECT_DEFINITIONS)
}

export function getConfiguredSideEffectDefinitions() {
    if (typeof game === 'undefined' || typeof game.settings?.get !== 'function') {
        return DEFAULT_SIDE_EFFECT_DEFINITIONS
    }
    try {
        const raw = game.settings.get('Ilaris', IlarisGameSettingNames.sideEffectDefinitions)
        if (raw === undefined || raw === null || raw === '') return DEFAULT_SIDE_EFFECT_DEFINITIONS
        return validateSideEffectDefinitions(JSON.parse(raw))
    } catch (error) {
        console.warn('Ilaris | Failed to read sideEffectDefinitions:', error)
        return DEFAULT_SIDE_EFFECT_DEFINITIONS
    }
}

export function indexSideEffectDefinitions(definitions = getConfiguredSideEffectDefinitions()) {
    return Object.fromEntries(definitions.map((definition) => [definition.id, definition]))
}

export function itemReferencesSideEffect(item, id) {
    const system = item?.system || {}
    const asEntries = (value) => (Array.isArray(value) ? value : Object.values(value || {}))
    const effects = [
        ...asEntries(system.preEffects),
        ...asEntries(system.spellModifications).flatMap((form) => asEntries(form.preEffects)),
    ]
    return effects.some((effect) => asEntries(effect?.elementalSideEffectIds).includes(id))
}

/** Translate a visible autocomplete selection into a persisted stable ID. */
export function resolveSideEffectSelection(input, definitions, previousId = null) {
    const text = String(input || '').trim()
    if (!text) return null
    const selected = definitions.find((entry) => entry.label === text)
    if (selected) return selected.id
    if (previousId && text === `Unbekannter Nebeneffekt (${previousId})`) return previousId
    throw new Error('Unbekannter Nebeneffekt. Bitte einen Vorschlag aus der Liste auswählen.')
}
