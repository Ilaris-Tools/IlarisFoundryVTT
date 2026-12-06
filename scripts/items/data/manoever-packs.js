import {
    ConfigureGameSettingsCategories,
    IlarisGameSettingNames,
} from '../../settings/configure-game-settings.model.js'
import {
    currentRegistry,
    ruleSetKeyOf,
    scopePackIds,
} from '../../importer/sephrasto-web/rule-scope.js'

/**
 * The manoeuvres of an actor's own house-rule set in the place of the
 * same-named ones of the other compendiums; manoeuvres the house rules add
 * follow at the end. The other compendiums stay as they are configured: two
 * of them that hold the same name are both listed.
 * @param {Object[]} shared - Items of the compendiums that apply to everyone
 * @param {Object[]} own - Items of the compendiums of the actor's rule set
 * @returns {Object[]} The list for the actor
 */
export function replaceByOwn(shared, own) {
    const isManoever = (item) => item.type === 'manoever'
    // A name can stand for several entries: one per group of a manoeuvre that
    // exists for attack and for defence.
    const ownByName = new Map()
    for (const item of own.filter(isManoever)) {
        ownByName.set(item.name, [...(ownByName.get(item.name) ?? []), item])
    }
    if (ownByName.size === 0) return [...shared, ...own]
    const placed = new Set()
    const result = []
    for (const item of shared) {
        const replacement = isManoever(item) ? ownByName.get(item.name) : undefined
        if (!replacement) result.push(item)
        else if (!placed.has(item.name)) {
            placed.add(item.name)
            result.push(...replacement)
        }
    }
    return [...result, ...own.filter((item) => !isManoever(item) || !placed.has(item.name))]
}

/**
 * The configured manoeuvre packs that apply to an actor.
 *
 * A world can hold several house-rule sets imported from sephrasto.de. Their
 * compendiums apply to the characters that were imported with that rule set
 * and to nobody else: a character of another rule set, a character on the
 * base rules, and every actor that is not part of a group import (made by
 * hand, imported from a file, linked by its own XML link, a creature) get the
 * manoeuvres they had before the house rules arrived. Packs that belong to no
 * synchronised rule set (the system's, a manual rule import) apply to everyone.
 * @param {Actor|null} actor - The actor the manoeuvres are listed for
 * @param {string[]} selectedPacks - Pack ids of the `manoeverPacks` setting
 * @param {Object} registry - World setting `sephrastoRegelwerke`:
 *   `{ [ref]: { packIds: { [packKey]: collectionId } } }`
 * @returns {{shared: string[], own: string[]}} Pack ids for everyone and of
 *   the actor's rule set, each in the configured order
 */
export function manoeverPackIdsFor(actor, selectedPacks, registry) {
    const { shared, own } = scopePackIds(selectedPacks, registry, ruleSetKeyOf(actor))
    return { shared, own }
}

/**
 * The manoeuvres of the configured compendiums that apply to an actor.
 * @param {Actor|null} [actor] - The actor they are listed for; see `manoeverPackIdsFor`
 * @returns {Promise<Object[]>} Item documents
 */
export async function loadConfiguredManoevers(actor = null) {
    const configured = JSON.parse(
        game.settings.get(
            ConfigureGameSettingsCategories.Ilaris,
            IlarisGameSettingNames.manoeverPacks,
        ),
    )
    const { shared, own } = manoeverPackIdsFor(actor, configured, currentRegistry())
    const documentsOf = async (packIds) => {
        const items = []
        for (const packId of packIds) {
            const pack = game.packs.get(packId)
            if (pack) items.push(...(await pack.getDocuments()))
        }
        return items
    }
    return replaceByOwn(await documentsOf(shared), await documentsOf(own))
}
