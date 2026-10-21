export const SUPERNATURAL_TYPES = new Set(['zauber', 'liturgie', 'anrufung'])

// Sephrasto XML provides these rule fields. Actor and Foundry state is intentionally absent.
export const XML_SUPERNATURAL_FIELDS = [
    'fertigkeiten',
    'text',
    'maechtig',
    'schwierigkeit',
    'modifikationen',
    'vorbereitung',
    'ziel',
    'reichweite',
    'wirkungsdauer',
    'kosten',
    'erlernen',
]

// The compendium authors these fields; an embedded character Item mirrors them.
export const COMPENDIUM_SUPERNATURAL_FIELDS = [
    ...XML_SUPERNATURAL_FIELDS,
    'magicResistance',
    'ballistic',
    'requiresConcentration',
    'preEffects',
    'zone',
    'spellModifications',
    'spellModificationGroups',
]

export function preserveAutomationText(xmlText, existingText) {
    const section = /(?:^|\r?\n)\s*Automatisierung:\s*/m
    const existingMatch = section.exec(existingText || '')
    if (!existingMatch) return xmlText

    const suffix = existingText.slice(existingMatch.index).trim()
    const xmlMatch = section.exec(xmlText || '')
    const ruleText = (xmlMatch ? xmlText.slice(0, xmlMatch.index) : xmlText || '').trimEnd()
    return ruleText ? `${ruleText}\n\n${suffix}` : suffix
}
