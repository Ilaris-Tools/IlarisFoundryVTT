import { IlarisModifierTarget } from './ilaris-modifier-constants.js'
import { parseIlarisModifierValue } from './ilaris-modifier-resolver.js'
import { resolveSelectorOption } from './ilaris-modifier-selector-options.js'

const targets = new Set(
    Object.values(IlarisModifierTarget).filter((target) =>
        [
            'probe',
            'talent',
            'at',
            'vt',
            'damage',
            'mu',
            'kl',
            'in',
            'ch',
            'ff',
            'ge',
            'ko',
            'kk',
        ].includes(target),
    ),
)
const selectorKeys = ['fertigkeit', 'talent', 'situation']
const snapshot = (item) =>
    JSON.stringify({
        id: item.id,
        name: item.name,
        system: item.system,
        effects: Array.from(item.effects || [], (effect) =>
            typeof effect.toObject === 'function' ? effect.toObject() : effect,
        ),
    })

export function buildVorteilEffectPrompt(item, options, model) {
    return {
        model,
        messages: [
            {
                role: 'system',
                content: `Du schlägst überprüfbare Ilaris-Vorteil-Effekte vor. Antworte nur als JSON: {"rules":[{"source":"Regel","status":"automated|manual|narrative","explanation":"Erklärung"}],"effects":[{"name":"Name","target":"probe","value":"2","selector":{"fertigkeit":[],"talent":[],"situation":[]}}]}. Verwende nur additive Probenmodifikatoren und diese Ziele: ${JSON.stringify([...targets])}. Fertigkeiten, Talente und Situationen nur aus diesen Katalogen: ${JSON.stringify(options)}. Gib bestehende IDs bei Situationen an. Nicht unterstützte Regeln als manual ausweisen. Keine Effekte erfinden. Jeder Vorschlag wird einzeln geprüft. Vorteil: ${JSON.stringify({ name: item.name, text: item.system?.text, voraussetzung: item.system?.voraussetzung })}`,
            },
            { role: 'user', content: 'Erstelle einen Vorschlag für diesen Vorteil.' },
        ],
    }
}

export function parseVorteilEffectProposal(raw, options) {
    if (typeof raw !== 'string' || raw.length > 100000) throw new Error('Ungültige KI-Antwort.')
    let response
    try {
        response = JSON.parse(raw)
    } catch {
        throw new Error('Die KI-Antwort ist kein gültiges JSON.')
    }
    if (!Array.isArray(response?.rules) || !Array.isArray(response?.effects))
        throw new Error('Regeln oder Effekte fehlen im KI-Vorschlag.')
    if (response.rules.length > 40 || response.effects.length > 20)
        throw new Error('Der KI-Vorschlag enthält zu viele Einträge.')
    const rules = response.rules.map((rule) => {
        if (
            !rule ||
            !['automated', 'manual', 'narrative'].includes(rule.status) ||
            typeof rule.source !== 'string' ||
            typeof rule.explanation !== 'string'
        )
            throw new Error('Ungültige Regelbewertung im KI-Vorschlag.')
        return {
            source: rule.source.slice(0, 500),
            status: rule.status,
            explanation: rule.explanation.slice(0, 1000),
        }
    })
    const effects = []
    let hasRejectedEffect = false
    for (const candidate of response.effects) {
        try {
            if (!candidate || typeof candidate.name !== 'string' || !candidate.name.trim())
                throw new Error('Effektname fehlt.')
            if (
                Object.keys(candidate).some(
                    (key) => !['name', 'target', 'value', 'selector'].includes(key),
                )
            )
                throw new Error('Nicht unterstützte Effektfelder müssen manuell geprüft werden.')
            if (!targets.has(candidate.target)) throw new Error('Unbekanntes Ziel.')
            const parsed = parseIlarisModifierValue(candidate.value)
            if (parsed.diceFormula && candidate.target !== 'damage')
                throw new Error('Würfelmodifikatoren werden nur für Schaden unterstützt.')
            const selector = {}
            for (const key of selectorKeys) {
                const values = candidate.selector?.[key] ?? []
                if (!Array.isArray(values)) throw new Error(`Ungültiger Selektor ${key}.`)
                selector[key] = values.map((value) => {
                    if (typeof value !== 'string') throw new Error(`Ungültiger Selektor ${key}.`)
                    const match = resolveSelectorOption(value, options[key] || [])
                    if (!match) throw new Error(`Unbekannte Auswahl ${key}: ${value}`)
                    return match.value
                })
            }
            if (Object.keys(candidate.selector || {}).some((key) => !selectorKeys.includes(key)))
                throw new Error('Nicht unterstützter Selektor.')
            effects.push({
                name: candidate.name.trim().slice(0, 150),
                icon: 'icons/svg/aura.svg',
                transfer: true,
                disabled: false,
                system: {
                    ilarisSource: 'ordinary',
                    ilarisModifiers: [
                        { phase: 'roll', target: candidate.target, value: parsed.raw, selector },
                    ],
                },
            })
        } catch (error) {
            hasRejectedEffect = true
            rules.push({
                source: String(candidate?.name || 'Effekt').slice(0, 150),
                status: 'manual',
                explanation: error.message,
            })
        }
    }
    if (hasRejectedEffect || effects.length === 0) {
        for (const rule of rules) {
            if (rule.status === 'automated') {
                rule.status = 'manual'
                rule.explanation += hasRejectedEffect
                    ? ' Mindestens ein vorgeschlagener Effekt konnte nicht übernommen werden. Bitte die Zuordnung und Vollständigkeit manuell prüfen.'
                    : ' Es wurde kein übernehmbarer Effekt vorgeschlagen. Bitte die Regel manuell prüfen.'
            }
        }
    }
    return { rules, effects }
}

export function createVorteilEffectReview(proposal, item) {
    return { proposal, snapshot: snapshot(item), itemId: item.id }
}

export function selectedVorteilEffects(review, item, selected) {
    if (item.id !== review.itemId || snapshot(item) !== review.snapshot)
        throw new Error('Der Vorteil oder seine Effekte wurden geändert; bitte erneut generieren.')
    if (selected.some((index) => !/^\d+$/.test(String(index))))
        throw new Error('Ungültige Effektauswahl.')
    const indices = [...new Set(selected.map(Number))]
    if (
        indices.some(
            (index) =>
                !Number.isInteger(index) || index < 0 || index >= review.proposal.effects.length,
        )
    )
        throw new Error('Ungültige Effektauswahl.')
    const existing = Array.from(item.effects || [], (effect) =>
        JSON.stringify(effect.system?.ilarisModifiers || []),
    )
    const selectedEffects = indices.map((index) => review.proposal.effects[index])
    for (const effect of selectedEffects) {
        const modifiers = JSON.stringify(effect.system.ilarisModifiers)
        if (existing.includes(modifiers))
            throw new Error('Ein Effekt mit denselben Modifikatoren ist bereits vorhanden.')
        existing.push(modifiers)
    }
    return selectedEffects.map((effect) => structuredClone(effect))
}
