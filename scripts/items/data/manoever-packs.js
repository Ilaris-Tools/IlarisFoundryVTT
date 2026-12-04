import {
    ConfigureGameSettingsCategories,
    IlarisGameSettingNames,
} from '../../settings/configure-game-settings.model.js'

/**
 * One entry per name: of several manoeuvres with the same name the one from the
 * pack that is configured last stays, at the position of the first. A house-rule
 * compendium that changes a manoeuvre is listed after the system's compendium
 * and so replaces the system's entry instead of doubling it.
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
 * The manoeuvres of the compendiums the world configured, each name once.
 * @returns {Promise<Object[]>} Item documents
 */
export async function loadConfiguredManoevers() {
    const selectedPacks = JSON.parse(
        game.settings.get(
            ConfigureGameSettingsCategories.Ilaris,
            IlarisGameSettingNames.manoeverPacks,
        ),
    )
    const packItems = []
    for (const packId of selectedPacks) {
        const pack = game.packs.get(packId)
        if (pack) packItems.push(...(await pack.getDocuments()))
    }
    return uniqueManoevers(packItems)
}
