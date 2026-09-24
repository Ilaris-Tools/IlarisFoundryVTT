/** Build the semantic context for a direct attribute probe. */
export function buildAttributeProbeDialogOptions(attribute, systemData, situation) {
    return {
        probeType: 'attribut',
        fertigkeitKey: attribute,
        fertigkeitName: CONFIG.ILARIS.label[attribute],
        pw: systemData.attribute[attribute].pw,
        attributeTargets: [attribute],
        situation: situation || undefined,
    }
}

const LEGACY_SKILL_CATEGORIES = Object.freeze({ Athletik: 'koerperlich' })

/** Build the semantic context for a profane skill probe. */
export function buildFertigkeitProbeDialogOptions(fertigkeitKey, fertigkeitData, situation) {
    const talentList = {}
    for (const [index, talent] of (fertigkeitData.system.talente || []).entries()) {
        talentList[index] = talent.name
    }

    return {
        probeType: 'fertigkeit',
        fertigkeitKey,
        fertigkeitName: fertigkeitData.name,
        skillCategory:
            fertigkeitData.system.kategorie || LEGACY_SKILL_CATEGORIES[fertigkeitData.name] || '',
        pw: fertigkeitData.system.pw,
        talentList,
        attributeTargets: [
            fertigkeitData.system.attribut_0,
            fertigkeitData.system.attribut_1,
            fertigkeitData.system.attribut_2,
        ].filter(Boolean),
        situation: situation || undefined,
    }
}
