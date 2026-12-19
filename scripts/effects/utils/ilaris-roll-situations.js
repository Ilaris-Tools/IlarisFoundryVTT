import {
    IlarisModifierPhase,
    IlarisModifierTarget,
    normalizeIlarisModifierTarget,
} from './ilaris-modifier-constants.js'

/** Stable contextual tags used by semantic Ilaris modifiers and roll dialogs. */
export const IlarisRollSituation = Object.freeze({
    SocialDuel: 'sozialesDuell',
    SocialDuelWaited: 'sozialesDuellAbwartend',
    InvestigationResearch: 'ermittlungRecherche',
    DestroyObject: 'gegenstandZerstoeren',
    CompatibleLocation: 'passenderOrt',
    SelectedSpellModification: 'zauberModifikation',
    SelectedTarget: 'passendesZiel',
    AvailableResource: 'passendeRessource',
    Kraftlinie2: 'kraftlinie2',
    Kraftlinie3: 'kraftlinie3',
    Kraftlinie4: 'kraftlinie4',
    PhysicalExertion: 'koerperlicheAnstrengung',
    Movement: 'bewegung',
})

export const DEFAULT_ILARIS_SITUATIONS = Object.freeze([
    {
        id: IlarisRollSituation.Movement,
        label: 'Bewegung (z. B. Laufen)',
        dialogs: ['fertigkeit'],
    },
    {
        id: IlarisRollSituation.PhysicalExertion,
        label: 'Körperliche Anstrengung (z. B. Laufen)',
        dialogs: ['fertigkeit'],
    },
    {
        id: IlarisRollSituation.SocialDuel,
        label: 'Rededuell',
        dialogs: ['fertigkeit', 'uebernatuerlich'],
    },
    {
        id: IlarisRollSituation.SocialDuelWaited,
        label: 'Rededuell – abwartend',
        dialogs: ['fertigkeit', 'uebernatuerlich'],
        parents: [IlarisRollSituation.SocialDuel],
    },
    {
        id: IlarisRollSituation.InvestigationResearch,
        label: 'Ermittlung & Recherche',
        dialogs: ['fertigkeit', 'uebernatuerlich'],
    },
    {
        id: IlarisRollSituation.DestroyObject,
        label: 'Gegenstand zerstören/durchbrechen',
        dialogs: ['fertigkeit', 'uebernatuerlich'],
    },
    {
        id: IlarisRollSituation.CompatibleLocation,
        label: 'Passender Ort / passende Umgebung',
        dialogs: ['uebernatuerlich'],
    },
    {
        id: IlarisRollSituation.SelectedSpellModification,
        label: 'Passende Zaubermodifikation gewählt',
        dialogs: ['uebernatuerlich'],
    },
    {
        id: IlarisRollSituation.SelectedTarget,
        label: 'Vorausgesetztes Ziel gewählt',
        dialogs: ['uebernatuerlich'],
    },
    {
        id: IlarisRollSituation.AvailableResource,
        label: 'Vorausgesetzte Ressource verfügbar',
        dialogs: ['uebernatuerlich'],
    },
    {
        id: IlarisRollSituation.Kraftlinie2,
        label: 'Kraftlinie / -knoten: +2',
        dialogs: ['uebernatuerlich'],
        exclusiveGroup: 'kraftlinie',
    },
    {
        id: IlarisRollSituation.Kraftlinie3,
        label: 'Kraftlinie / -knoten: +3',
        dialogs: ['uebernatuerlich'],
        exclusiveGroup: 'kraftlinie',
    },
    {
        id: IlarisRollSituation.Kraftlinie4,
        label: 'Kraftlinie / -knoten: +4',
        dialogs: ['uebernatuerlich'],
        exclusiveGroup: 'kraftlinie',
    },
    { id: 'einschuechternImKampf', label: 'Einschüchtern im Kampf', category: 'Kampf' },
    {
        id: 'seelentierBekannt',
        label: 'Seelentier des Gegenübers bekannt',
        category: 'Gesellschaft',
    },
    {
        id: 'gemeinsamerRausch',
        label: 'Gemeinsamer Rausch mit dem Gegenüber',
        category: 'Gesellschaft',
    },
    { id: 'friedenStiften', label: 'Frieden und Harmonie stiften', category: 'Gesellschaft' },
    {
        id: 'gegenueberInteressiert',
        label: 'Interesse des Gegenübers an Geschlecht und Spezies',
        category: 'Gesellschaft',
    },
    {
        id: 'gefahrGewoehnlichWahrnehmbar',
        label: 'Gefahr mit gewöhnlichen Sinnen wahrnehmbar',
        category: 'Wahrnehmung',
    },
    {
        id: 'versteckGewoehnlichWahrnehmbar',
        label: 'Versteck, Geheimgang oder Falle gewöhnlich wahrnehmbar',
        category: 'Wahrnehmung',
    },
    {
        id: 'doppelteVorbereitung',
        label: 'Sinnvolle Vorbereitung mit doppeltem Zeitaufwand',
        category: 'Unternehmung',
    },
    {
        id: 'gruppenprobeEinzelnerMisserfolg',
        label: 'Einzelner Misserfolg gefährdet Gruppenprobe',
        category: 'Unternehmung',
    },
    {
        id: 'krankheitMagischErkannt',
        label: 'Krankheit zuvor magisch erkannt',
        category: 'Unternehmung',
    },
    {
        id: 'regionEingepraegt',
        label: 'Erneute Reise durch eingeprägte Region',
        category: 'Umgebung',
    },
    { id: 'benannteBeute', label: 'Suche nach benannter Beute', category: 'Unternehmung' },
    { id: 'unterDerErde', label: 'Unter der Erde', category: 'Umgebung' },
    { id: 'unterWasser', label: 'Unter Wasser', category: 'Umgebung' },
    {
        id: 'natuerlichesHindernis',
        label: 'Natürliches Hindernis überwinden',
        category: 'Umgebung',
    },
    {
        id: 'gesegneteSchiffsmannschaft',
        label: 'Gesegnetes Mannschaftsmitglied an Bord',
        category: 'Umgebung',
    },
    {
        id: 'heimsteinInReichweite',
        label: 'Geweihter Heimstein innerhalb von 8 Meilen',
        category: 'Umgebung',
    },
    {
        id: 'sehOderGeruchssinn',
        label: 'Seh- oder Geruchssinn ist gefragt',
        category: 'Wahrnehmung',
    },
    { id: 'gegenUnheiligeWesen', label: 'Gegen unheilige Wesen', category: 'Gegnerart' },
    { id: 'geweihteWaffe', label: 'Mit geweihter Waffe treffen', category: 'Kampf' },
    {
        id: 'hoherAngriffswuerfel',
        label: 'Gewerteter Angriffswürfel mindestens 16',
        category: 'Kampf',
    },
    { id: 'sturmangriffMitBewegung', label: 'Sturmangriff mit Bewegung', category: 'Kampf' },
    {
        id: 'passierschlagNachWunde',
        label: 'Passierschlag nach erlittener Wunde',
        category: 'Kampf',
    },
    { id: 'wundenErlitten', label: 'Wunden erlitten', category: 'Zustand' },
    { id: 'wundabzuegeIgnoriert', label: 'Wundabzüge werden ignoriert', category: 'Zustand' },
    {
        id: 'zielZuvorGetroffen',
        label: 'Ziel wurde in diesem Kampf bereits getroffen',
        category: 'Kampf',
    },
    {
        id: 'gefahreninstinktVorhanden',
        label: 'Gefahreninstinkt vorhanden',
        category: 'Fähigkeiten',
    },
    { id: 'tierempathieVorhanden', label: 'Tierempathie vorhanden', category: 'Fähigkeiten' },
    { id: 'prophezeienVorhanden', label: 'Prophezeien vorhanden', category: 'Fähigkeiten' },
])

/** Canonical situation choices for semantic modifier authoring. */
export const IlarisRollSituationOptions = Object.freeze(
    DEFAULT_ILARIS_SITUATIONS.map(({ id, label }) => ({ value: id, label })),
)

export const IlarisSkillSituationOptions = Object.freeze(
    DEFAULT_ILARIS_SITUATIONS.filter(
        (definition) => !definition.dialogs || definition.dialogs.includes('fertigkeit'),
    ),
)

export function validateIlarisSituations(input) {
    if (!Array.isArray(input)) throw new Error('Die Situationsliste ist ungültig.')
    const ids = new Set()
    const labels = new Set()
    const result = input.map((entry) => {
        const id = String(entry.id || '').trim()
        const label = String(entry.label || '').trim()
        const category = String(entry.category || '').trim()
        const exclusiveGroup = String(entry.exclusiveGroup || '').trim()
        if (!/^[a-zA-Z0-9_]+$/.test(id) || !label)
            throw new Error('Jede Situation benötigt einen gültigen Schlüssel und Namen.')
        if (ids.has(id) || labels.has(label.toLocaleLowerCase('de')))
            throw new Error('Situationsschlüssel und Namen müssen eindeutig sein.')
        ids.add(id)
        labels.add(label.toLocaleLowerCase('de'))
        return {
            id,
            label,
            category,
            parents: Array.isArray(entry.parents) ? entry.parents.map(String) : [],
            exclusiveGroup,
            dialogs: Array.isArray(entry.dialogs)
                ? entry.dialogs
                : ['fertigkeit', 'uebernatuerlich'],
        }
    })
    const byId = new Map(result.map((entry) => [entry.id, entry]))
    const visiting = new Set()
    const visited = new Set()
    function visit(id) {
        if (visiting.has(id))
            throw new Error('Situationen dürfen keine zyklischen Beziehungen haben.')
        if (visited.has(id)) return
        const entry = byId.get(id)
        if (!entry) throw new Error(`Unbekannte eingeschlossene Situation: ${id}`)
        visiting.add(id)
        for (const parent of entry.parents) visit(parent)
        visiting.delete(id)
        visited.add(id)
    }
    for (const id of ids) visit(id)
    return result
}

export function getConfiguredIlarisSituations() {
    try {
        const raw = game.settings.get('Ilaris', 'rollSituations')
        return raw
            ? validateIlarisSituations(typeof raw === 'string' ? JSON.parse(raw) : raw)
            : DEFAULT_ILARIS_SITUATIONS
    } catch (_error) {
        return DEFAULT_ILARIS_SITUATIONS
    }
}

/** Create a shared situation only after explicit GM confirmation. */
export async function createIlarisSituation(initialLabel = '') {
    if (!game.user.isGM) {
        ui.notifications.warn('Nur die Spielleitung kann Situationen anlegen.')
        return null
    }
    const content = document.createElement('div')
    const label = document.createElement('label')
    label.textContent = 'Name der neuen Situation'
    const input = document.createElement('input')
    input.name = 'label'
    input.value = initialLabel.trim()
    label.appendChild(input)
    content.appendChild(label)
    const result = await foundry.applications.api.DialogV2.input({
        window: { title: 'Situation anlegen' },
        content,
        ok: { label: 'Anlegen' },
        rejectClose: false,
    })
    if (!result || !game.user.isGM) return null
    const entry = {
        id: foundry.utils.randomID(16),
        label: String(result.label || '').trim(),
        category: '',
        parents: [],
        exclusiveGroup: '',
        dialogs: ['fertigkeit', 'uebernatuerlich'],
    }
    const updated = validateIlarisSituations([...getConfiguredIlarisSituations(), entry])
    await game.settings.set('Ilaris', 'rollSituations', JSON.stringify(updated))
    return updated.find((situation) => situation.id === entry.id)
}

function toArray(value) {
    if (Array.isArray(value)) return value
    if (value && typeof value === 'object') return Object.values(value)
    return []
}

function toSelectorList(value) {
    if (Array.isArray(value)) return value.map((entry) => String(entry).trim()).filter(Boolean)
    return String(value || '')
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)
}

function selectorMatches(selectorValue, contextValue) {
    const choices = toSelectorList(selectorValue)
    if (!choices.length) return true
    if (Array.isArray(contextValue)) {
        return contextValue.some((value) => choices.includes(String(value)))
    }
    return choices.includes(String(contextValue || ''))
}

function getEffects(actor) {
    if (typeof actor?.allApplicableEffects === 'function') {
        return Array.from(actor.allApplicableEffects())
    }
    return Array.from(actor?.appliedEffects || actor?.effects || [])
}

/** Expand selected contextual tags with their declared parents, preserving order. */
export function getIlarisSituationTags(selection) {
    const definitionById = new Map(
        getConfiguredIlarisSituations().map((entry) => [entry.id, entry]),
    )
    const selected = Array.isArray(selection) ? selection : [selection]
    const tags = []
    const append = (id) => {
        const normalized = String(id || '').trim()
        if (!normalized || tags.includes(normalized)) return
        tags.push(normalized)
        for (const parent of definitionById.get(normalized)?.parents || []) append(parent)
    }
    selected.forEach(append)
    return tags
}

/**
 * Discover manual supernatural condition controls that can affect the current probe.
 */
export function getRelevantSupernaturalSituationControls(actor, context = {}) {
    return getRelevantIlarisSituationControls(actor, {
        ...context,
        target: IlarisModifierTarget.Probe,
        dialog: 'uebernatuerlich',
    })
}

export function getRelevantIlarisSituationControls(actor, context = {}) {
    const ids = new Set()
    const definitions = getConfiguredIlarisSituations()
    const definitionById = new Map(definitions.map((entry) => [entry.id, entry]))
    const targets = Array.isArray(context.target) ? context.target : [context.target]

    for (const effect of getEffects(actor)) {
        if (effect?.disabled || effect?.isSuppressed) continue
        for (const modifier of toArray(effect?.system?.ilarisModifiers)) {
            if ((modifier?.phase || IlarisModifierPhase.Roll) !== IlarisModifierPhase.Roll) continue
            if (modifier?.operation === 'multiply') continue
            if (
                !targets.some(
                    (target) =>
                        normalizeIlarisModifierTarget(modifier?.target) ===
                        normalizeIlarisModifierTarget(target),
                )
            ) {
                continue
            }
            const selector = modifier?.selector || {}
            if (
                !selectorMatches(selector.fertigkeit, context.fertigkeit) ||
                !selectorMatches(selector.talent, context.talent) ||
                !selectorMatches(selector.itemId, context.itemId) ||
                !selectorMatches(selector.probeKind, context.probeKind) ||
                !selectorMatches(
                    toSelectorList(selector.attribute).map((value) => value.toLowerCase()),
                    toSelectorList(context.attributes).map((value) => value.toLowerCase()),
                )
            ) {
                continue
            }
            for (const id of toSelectorList(selector.situation)) {
                const definition = definitionById.get(id)
                if (definition) ids.add(id)
            }
        }
    }

    for (const definition of definitions) {
        if (getIlarisSituationTags(definition.id).some((id) => ids.has(id))) {
            ids.add(definition.id)
        }
    }

    const selected = definitions.filter((definition) => ids.has(definition.id))
    const boolean = selected.filter((definition) => !definition.exclusiveGroup)
    const groupIds = [
        ...new Set(selected.map((definition) => definition.exclusiveGroup).filter(Boolean)),
    ]
    const exclusive = groupIds.map((id) => {
        const options = selected.filter((definition) => definition.exclusiveGroup === id)
        return {
            id,
            label: id === 'kraftlinie' ? 'Kraftlinienmagie' : id,
            optionIds: options.map((option) => option.id),
            options,
        }
    })

    return { boolean, exclusive }
}
