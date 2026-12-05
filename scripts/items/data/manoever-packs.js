import {
    ConfigureGameSettingsCategories,
    IlarisGameSettingNames,
} from '../../settings/configure-game-settings.model.js'
import { ruleSetKey } from '../../importer/sephrasto-web/manifest.js'

/**
 * One entry per name: of several manoeuvres with the same name the one from the
 * pack that is configured last stays, at the position of the first. A house-rule
 * compendium that changes a manoeuvre is listed after the system's compendium
 * and so replaces the system's entry instead of doubling it. Only the name is
 * compared: which packs take part is decided before, in `manoeverPackIdsFor`.
 * @param {Object[]} items - Items in the order of the configured packs
 * @returns {Object[]} Items with unique names
 */
export function uniqueManoevers(items) {
    const byName = new Map()
    for (const item of items) {
        byName.set(item.type === 'manoever' ? `manoever:${item.name}` : item, item)
    }
    return [...byName.values()]
}

/**
 * The configured manoeuvre packs that apply to an actor.
 *
 * A world can hold several house-rule sets imported from sephrasto.de, and two
 * of them may change the same manoeuvre differently. A character that was
 * imported with a rule set therefore sees that rule set's packs and not those
 * of the others; a character on the base rules sees none of them. Packs that
 * belong to no synchronised rule set (the system's, a manual rule import)
 * apply to everyone. An actor without a rule set of its own (not linked,
 * linked by its own XML link, a creature) keeps every configured pack.
 * @param {Actor|null} actor - The actor the manoeuvres are listed for
 * @param {string[]} selectedPacks - Pack ids of the `manoeverPacks` setting
 * @param {Object} registry - World setting `sephrastoRegelwerke`:
 *   `{ [ref]: { packIds: { [packKey]: collectionId } } }`
 * @returns {string[]} Pack ids, in the configured order
 */
export function manoeverPackIdsFor(actor, selectedPacks, registry) {
    const link = actor?.flags?.ilaris?.sephrasto
    if (actor?.type !== 'held' || link?.quelle !== 'gruppe' || !link.regelwerk) {
        return selectedPacks
    }
    const ownKey = ruleSetKey(link.regelwerk.ref ?? null)
    const foreign = new Set()
    for (const [key, entry] of Object.entries(registry ?? {})) {
        if (key === ownKey) continue
        for (const packId of Object.values(entry?.packIds ?? {})) foreign.add(packId)
    }
    return selectedPacks.filter((packId) => !foreign.has(packId))
}

/**
 * The manoeuvres of the compendiums the world configured, each name once.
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
    const selectedPacks = actor
        ? manoeverPackIdsFor(
              actor,
              configured,
              game.settings.get(
                  ConfigureGameSettingsCategories.Ilaris,
                  IlarisGameSettingNames.sephrastoRegelwerke,
              ),
          )
        : configured
    const packItems = []
    for (const packId of selectedPacks) {
        const pack = game.packs.get(packId)
        if (pack) packItems.push(...(await pack.getDocuments()))
    }
    return uniqueManoevers(packItems)
}
