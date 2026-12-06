import { IlarisGameSettingNames } from '../settings/configure-game-settings.model.js'
import { scopePackIdsFor } from '../importer/sephrasto-web/rule-scope.js'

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

/**
 * Load associated talents without importing them into the Actor.
 * Talents of house rules a group import brought are offered to the characters
 * imported with that rule set only.
 */
export async function buildAssociatedTalentOptions(skillName, ownedTalents = [], actor = null) {
    const ownedNames = new Set(ownedTalents.map((talent) => talent.name).filter(Boolean))
    const names = new Set(ownedNames)
    const missingPacks = []
    let packIds = []

    try {
        const configured = JSON.parse(
            game.settings.get('Ilaris', IlarisGameSettingNames.talentePacks) || '[]',
        )
        if (!Array.isArray(configured)) throw new TypeError('talentePacks must be an array')
        const { shared, own } = scopePackIdsFor(configured, actor)
        packIds = [...shared, ...own]
    } catch (error) {
        console.warn('Ilaris | Invalid talent pack setting:', error)
        missingPacks.push('talentePacks')
    }

    for (const packId of packIds) {
        const pack = game.packs.get(packId)
        if (!pack) {
            missingPacks.push(packId)
            console.warn(`Ilaris | Talent pack is unavailable: ${packId}`)
            continue
        }
        try {
            const index = await pack.getIndex({ fields: ['type', 'system.fertigkeit'] })
            for (const entry of index) {
                if (entry.type === 'talent' && entry.system?.fertigkeit === skillName) {
                    names.add(entry.name)
                }
            }
        } catch (error) {
            missingPacks.push(packId)
            console.warn(`Ilaris | Failed to load talent pack ${packId}:`, error)
        }
    }

    return {
        options: Array.from(names)
            .sort((a, b) => a.localeCompare(b, 'de'))
            .map((name) => ({ name, owned: ownedNames.has(name) })),
        missingPacks,
    }
}

/** Include embedded Actor talents even if a stale prepared skill omitted one. */
export function getOwnedSkillTalents(actor, skill) {
    const prepared = skill.system.talente || []
    const embedded = Array.from(actor.items || []).filter(
        (item) => item.type === 'talent' && item.system?.fertigkeit === skill.name,
    )
    return [...prepared, ...embedded]
}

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
