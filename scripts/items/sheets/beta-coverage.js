const SOURCE_UUID =
    /^Compendium\.Ilaris\.(?:zauberspruche-und-rituale|liturgien-und-mirakel)\.Item\.[A-Za-z0-9]+$/

let registryPromise

/** A source classification is shown only for an exact shipped Item identity. */
export function getBetaCoverageForItem(item, registry) {
    if (!item || !registry || typeof registry !== 'object') return null
    const sourceUuid = item.inCompendium
        ? item.uuid
        : item._stats?.compendiumSource || item.flags?.core?.sourceId
    if (typeof sourceUuid !== 'string' || !SOURCE_UUID.test(sourceUuid)) return null
    const coverage = registry[sourceUuid]
    if (!coverage?.label || !coverage?.description) return null
    return { ...coverage, isTemplate: !item.inCompendium }
}

/** Failed requests may be retried when the sheet is opened again. */
export async function loadBetaCoverageRegistry() {
    if (!registryPromise) {
        registryPromise = fetch('systems/Ilaris/assets/data/pre-effect-beta-coverage.json')
            .then((response) => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`)
                return response.json()
            })
            .catch((error) => {
                registryPromise = null
                console.warn('Ilaris: Beta-Kennzeichnungen konnten nicht geladen werden.', error)
                return null
            })
    }
    return registryPromise
}
