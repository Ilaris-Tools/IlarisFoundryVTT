/** Resolve the configured dodge rating while preserving a real zero. */
export function getConfiguredDodgeRating(actor, talentName, skillName, attributeName = null) {
    if (attributeName) {
        const attribute = actor.system?.attribute?.[attributeName]
        if (!attribute) return undefined
        return attribute.kampfPw ?? attribute.pw ?? Math.floor((attribute.wert ?? 0) / 4)
    }
    if (actor.type === 'kreatur') {
        return actor.freietalente?.find(
            (talent) => talent.name === talentName || talent.name === skillName,
        )?.system?.pw
    }
    const skill = actor.profan?.fertigkeiten?.find((entry) => entry.name === skillName)
    if (!skill) return undefined
    const hasTalent = skill.system?.talente?.some((talent) => talent.name === talentName)
    return hasTalent ? skill.system?.pwt : skill.system?.pw
}
