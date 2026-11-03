import { parsePreEffectProposal } from './llm-pre-effect-proposal.js'
import {
    PRE_EFFECT_KNOWLEDGE_VERSION,
    selectPreEffectPatterns,
} from './pre-effect-authoring-knowledge.js'

const SUPPORTED_ACTIVATIONS = Object.freeze({
    onConfirmedHit: 'defender',
    onSuccessfulDefense: 'attacker',
})
const clone = (value) => structuredClone(value)
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** Build a separate maneuver contract; spell-only profiles and fields are never described. */
export function buildManeuverPreEffectPrompt(system, name, systemKeys, model) {
    const patterns = selectPreEffectPatterns('maneuver', system)
        .map(
            (pattern) =>
                `- [${pattern.id}] ${pattern.guidance} Form: ${pattern.shape}. Grenze: ${pattern.manualBoundary} Beispiel: ${JSON.stringify(pattern.supported || pattern.unsupported)}`,
        )
        .join('\n')
    const context = {
        gruppe: system.gruppe ?? '',
        text: system.text ?? '',
        input: system.input ?? {},
        modifications: system.modifications ?? {},
        preEffects: system.preEffects ?? [],
    }
    return {
        model,
        messages: [
            {
                role: 'system',
                content: `Du erstellst einen konservativen, prüfbaren Pre-Effect-Vorschlag ausschließlich für ein Ilaris-Manöver. Antworte nur als JSON ohne Markdown. Bewerte jede Regel separat; unklare Regeln sind manual. Erfinde keine Werte und keine Effekte.\n\nAntwortvertrag: {"classification":"complete|bounded-partial|marker-only|manual-only|needs-runtime","ruleAssessment":[{"source":"Regelbezug","status":"automated|manual|narrative","explanation":"Begründung","updateFields":["preEffects"]}],"updates":{"preEffects":[{"activation":"onConfirmedHit|onSuccessfulDefense","targetDirection":"defender|attacker", ...unterstützte Pre-Effect-Felder...}]}}. Manuelle oder runtime nötige Vorschläge müssen updates={} enthalten. Niemals andere Update-Felder als preEffects, keine leeren Arrays.\n\nAktivierung und Zielrichtung müssen zusammenpassen: onConfirmedHit zielt auf defender; onSuccessfulDefense zielt auf attacker. Eine Binden-artige erfolgreiche Verteidigung bestraft den Angreifer, nicht den Verteidiger. Wenn Auslöser oder Zielrichtung aus dem Regeltext nicht eindeutig hervorgehen, keinen Effekt automatisieren und den Punkt als manual bewerten. Input und modifications sind nur Kontext; ändere sie niemals.\n\nNutze ausschließlich system.* Pfade aus dieser Liste: ${systemKeys.join(', ')}.\n\nKontextbezogene Muster (Version ${PRE_EFFECT_KNOWLEDGE_VERSION}):\n${patterns || 'Keine passenden Muster.'}\n\nKontext: ${JSON.stringify({ name, ...context })}`,
            },
            { role: 'user', content: 'Erstelle den Vorschlag für dieses Manöver.' },
        ],
    }
}

/** Validate maneuver-only metadata, then delegate effect payload validation to the production validator. */
export function parseManeuverPreEffectProposal(raw, options = {}) {
    if (typeof raw !== 'string' || raw.length > 100_000)
        throw new Error('LLM-Antwort ist leer oder zu lang.')
    let value
    try {
        value = JSON.parse(raw.trim())
    } catch {
        const error = new Error('LLM-Antwort ist kein gültiges JSON.')
        error.responseExcerpt = raw.slice(0, 120)
        throw error
    }
    if (
        !value ||
        typeof value !== 'object' ||
        Array.isArray(value) ||
        !value.updates ||
        typeof value.updates !== 'object'
    ) {
        throw new Error('Ungültiger Manövervorschlag.')
    }
    const updateKeys = Object.keys(value.updates)
    if (updateKeys.some((key) => key !== 'preEffects'))
        throw new Error('Manöver dürfen ausschließlich Pre-Effects vorschlagen.')
    const candidateEffects = value.updates.preEffects
    if (candidateEffects !== undefined) {
        if (!Array.isArray(candidateEffects) || !candidateEffects.length)
            throw new Error('Leere Pre-Effects ersetzen keine bestehenden Daten.')
        for (const [index, effect] of candidateEffects.entries()) {
            if (!effect || typeof effect !== 'object' || Array.isArray(effect))
                throw new Error(`Pre-Effect ${index + 1} ist ungültig.`)
            const activation = effect.activation
            if (!Object.hasOwn(SUPPORTED_ACTIVATIONS, activation))
                throw new Error('Nicht unterstützter Manöver-Auslöser.')
            if (effect.targetDirection !== SUPPORTED_ACTIVATIONS[activation])
                throw new Error('Auslöser und Zielrichtung des Manövers widersprechen sich.')
        }
    }
    const sanitized = clone(value)
    if (candidateEffects)
        sanitized.updates.preEffects = candidateEffects.map(
            ({ activation, targetDirection, ...effect }) => effect,
        )
    const parsed = parsePreEffectProposal(JSON.stringify(sanitized), options)
    if (Object.keys(parsed.updates).some((key) => key !== 'preEffects'))
        throw new Error('Manöver dürfen ausschließlich Pre-Effects vorschlagen.')
    if (candidateEffects)
        parsed.updates.preEffects = candidateEffects.map(({ targetDirection, ...effect }) => effect)
    return parsed
}

export function createManeuverPreEffectReview(proposal, item) {
    const sourceKeys = ['text', 'gruppe', 'input', 'modifications', 'preEffects']
    const existing = item.system?.preEffects
    const hasExistingEffects = Array.isArray(existing)
        ? existing.length > 0
        : Boolean(existing && typeof existing === 'object' && Object.keys(existing).length)
    return {
        itemId: item.id,
        proposal,
        fields: [
            {
                name: 'preEffects',
                previous: clone(item.system?.preEffects ?? null),
                next: clone(proposal.updates.preEffects ?? []),
                requiresOptIn: hasExistingEffects,
            },
        ],
        source: {
            name: item.name ?? null,
            ...Object.fromEntries(
                sourceKeys.map((key) => [key, clone(item.system?.[key] ?? null)]),
            ),
        },
    }
}

export function buildAcceptedManeuverPreEffectUpdate(review, selectedFields, item) {
    if (item.id !== review.itemId)
        throw new Error('Das Item hat sich geändert; bitte erneut generieren.')
    for (const [key, expected] of Object.entries(review.source)) {
        const current = key === 'name' ? item.name : item.system?.[key]
        if (!same(current, expected))
            throw new Error('Das Manöver hat sich geändert; bitte erneut generieren.')
    }
    if (selectedFields.some((field) => field !== 'preEffects'))
        throw new Error('Unbekanntes Übernahmefeld.')
    const field = review.fields[0]
    if (!same(item.system?.preEffects, field.previous))
        throw new Error('Das Item hat sich geändert; bitte erneut generieren.')
    return selectedFields.includes('preEffects') ? { 'system.preEffects': clone(field.next) } : {}
}
