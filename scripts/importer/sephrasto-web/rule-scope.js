import { ruleSetKey } from './manifest.js'

/**
 * Whom the compendiums of a synchronised house-rule set apply to.
 *
 * A group import from sephrasto.de creates compendiums that hold what a
 * collection's house rules add or change, and enters them in the world's pack
 * settings. They are meant for the characters that were imported with that
 * rule set. Every other actor of the world (made by hand, imported from a
 * file, linked on its own, a creature, a character of another group) plays by
 * the rules it had before, so a lookup by name for such an actor must not end
 * up in a house-rule compendium because that happens to be configured.
 *
 * The pack settings are plain lists, and the settings dialog rewrites them in
 * the order Foundry lists the packs. Nothing here depends on the position of a
 * house-rule compendium in such a list.
 */

/**
 * Key of the rule set an actor was imported with: its house rules for a
 * character of a group import, the base rules for every other actor.
 * @param {Actor|null} actor
 * @returns {string} Key of the world setting `sephrastoRegelwerke`
 */
export function ruleSetKeyOf(actor) {
    const link = actor?.flags?.ilaris?.sephrasto
    if (actor?.type !== 'held' || link?.quelle !== 'gruppe' || !link.regelwerk) {
        return ruleSetKey(null)
    }
    return ruleSetKey(link.regelwerk.ref ?? null)
}

/**
 * @param {Object} registry - World setting `sephrastoRegelwerke`:
 *   `{ [key]: { packIds: { [packKey]: collectionId } } }`
 * @returns {Map<string, string>} Pack id → key of the rule set it belongs to
 */
export function packOwners(registry) {
    const owners = new Map()
    if (!registry || typeof registry !== 'object') return owners
    for (const [key, entry] of Object.entries(registry)) {
        const packIds = entry?.packIds
        if (!packIds || typeof packIds !== 'object') continue
        for (const packId of Object.values(packIds)) {
            if (typeof packId === 'string' && !owners.has(packId)) owners.set(packId, key)
        }
    }
    return owners
}

/**
 * Sort pack ids by whom they apply to, each part in the given order.
 * @param {string[]} packIds
 * @param {Object} registry - World setting `sephrastoRegelwerke`
 * @param {string} ownKey - Rule set of the actor, see `ruleSetKeyOf`
 * @returns {{shared: string[], own: string[], foreign: string[]}} `shared`
 *   belong to no synchronised rule set (the system's, a manual rule import),
 *   `own` to the actor's rule set, `foreign` to another one
 */
export function scopePackIds(packIds, registry, ownKey = ruleSetKey(null)) {
    const owners = packOwners(registry)
    const scope = { shared: [], own: [], foreign: [] }
    for (const packId of packIds ?? []) {
        const owner = owners.get(packId)
        if (owner === undefined) scope.shared.push(packId)
        else if (owner === ownKey) scope.own.push(packId)
        else scope.foreign.push(packId)
    }
    return scope
}

/**
 * The same split for an actor, read from the world's registry.
 * @param {string[]} packIds
 * @param {Actor|null} [actor]
 * @returns {{shared: string[], own: string[], foreign: string[]}}
 */
export function scopePackIdsFor(packIds, actor = null) {
    return scopePackIds(packIds, currentRegistry(), ruleSetKeyOf(actor))
}

/** The world's registry of synchronised rule sets; empty before it exists. */
export function currentRegistry() {
    try {
        return game.settings.get('Ilaris', 'sephrastoRegelwerke') ?? {}
    } catch {
        return {}
    }
}
