import {
    COMPENDIUM_SUPERNATURAL_FIELDS,
    SUPERNATURAL_TYPES,
} from '../../items/supernatural-field-policy.js'

export function selectCompendiumSource(actorItem, compendiumItems) {
    const sourceUuid = actorItem._stats?.compendiumSource || actorItem.flags?.core?.sourceId
    if (sourceUuid) {
        return compendiumItems.find((item) => item.uuid === sourceUuid) || null
    }

    const matches = compendiumItems.filter(
        (item) => item.name === actorItem.name && item.type === actorItem.type,
    )
    return matches.length === 1 ? matches[0] : null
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
