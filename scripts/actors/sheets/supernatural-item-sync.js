import {
    COMPENDIUM_SUPERNATURAL_FIELDS,
    SUPERNATURAL_TYPES,
} from '../../items/supernatural-field-policy.js'

/**
 * The compendium entry an embedded item is synchronised from.
 * @param {Item} actorItem
 * @param {Item[]} compendiumItems - Entries of all Item compendiums
 * @param {{shared: string[], own: string[], foreign: string[]}} [scope] - The
 *   compendiums by whom they apply to (`rule-scope.js`). With it, house rules a
 *   group import brought do not make a name ambiguous for actors they are not
 *   meant for: the actor's own rule set is asked first, then the compendiums
 *   that apply to everyone, and other house rules only for a name nobody else has.
 * @returns {Item|null}
 */
export function selectCompendiumSource(actorItem, compendiumItems, scope = null) {
    const sourceUuid = actorItem._stats?.compendiumSource || actorItem.flags?.core?.sourceId
    if (sourceUuid) {
        return compendiumItems.find((item) => item.uuid === sourceUuid) || null
    }

    const matches = compendiumItems.filter(
        (item) => item.name === actorItem.name && item.type === actorItem.type,
    )
    if (!scope) return matches.length === 1 ? matches[0] : null
    const special = new Set([...scope.own, ...scope.foreign])
    const groups = [
        matches.filter((item) => scope.own.includes(item.pack)),
        matches.filter((item) => !special.has(item.pack)),
        matches.filter((item) => scope.foreign.includes(item.pack)),
    ]
    const first = groups.find((group) => group.length > 0)
    return first?.length === 1 ? first[0] : null
}

export function buildSupernaturalSyncUpdate(actorItem, compendiumItem) {
    if (!SUPERNATURAL_TYPES.has(actorItem.type) || actorItem.type !== compendiumItem.type) {
        return null
    }
    const update = { _id: actorItem.id }
    for (const field of COMPENDIUM_SUPERNATURAL_FIELDS) {
        const value = compendiumItem.system[field]
        if (value === undefined || foundry.utils.equals(actorItem.system[field], value)) continue
        update[`system.${field}`] = foundry.utils.deepClone(value)
    }
    return Object.keys(update).length > 1 ? update : null
}
