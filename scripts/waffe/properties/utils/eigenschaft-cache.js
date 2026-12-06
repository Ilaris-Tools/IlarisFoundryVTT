import {
    currentRegistry,
    ruleSetKeyOf,
    scopePackIds,
} from '../../../importer/sephrasto-web/rule-scope.js'

/**
 * Global shared cache for waffeneigenschaft items
 * Uses a singleton pattern to ensure all weapons share the same cache
 */
const globalCache = new Map()
/**
 * What the house rules of a synchronised rule set say about a name, for the
 * characters imported with that rule set: rule-set key → name → item, or
 * `null` where the rule set has nothing of its own and `globalCache` decides.
 */
const ruleSetCaches = new Map()
let globalLoaded = false
let globalLoading = false
let hooksRegistered = false

/**
 * Register hooks to listen for waffeneigenschaft item changes
 * Called automatically on first EigenschaftCache instantiation
 */
function registerGlobalHooks() {
    if (hooksRegistered) return

    // Listen for world item updates
    Hooks.on('updateItem', (item, changes, options, userId) => {
        onItemChange(item, 'update')
    })

    // Listen for world item creation
    Hooks.on('createItem', (item, options, userId) => {
        onItemChange(item, 'create')
    })

    // Listen for world item deletion
    Hooks.on('deleteItem', (item, options, userId) => {
        onItemChange(item, 'delete')
    })

    // Listen for waffeneigenschaften pack changes
    Hooks.on('ilarisWaffeneigenschaftenPacksChanged', () => {
        globalCache.clear()
        ruleSetCaches.clear()
        globalLoaded = false
        console.log('Ilaris | EigenschaftCache: Cache cleared due to pack configuration change')
    })

    hooksRegistered = true
    console.log('Ilaris | EigenschaftCache global hooks registered')
}

/**
 * Get the configured waffeneigenschaften packs from settings
 * @returns {string[]} Array of pack IDs
 */
function getConfiguredPacks() {
    try {
        const packsJson = game.settings.get('Ilaris', 'waffeneigenschaftenPacks')
        return JSON.parse(packsJson)
    } catch (error) {
        console.warn(
            'Ilaris | EigenschaftCache: Failed to parse waffeneigenschaftenPacks setting',
            error,
        )
        return []
    }
}

/**
 * Handle item change events
 * @param {Item} item - The changed item
 * @param {string} action - The action type (create, update, delete)
 */
function onItemChange(item, action) {
    if (item.type !== 'waffeneigenschaft') return

    const name = item.name

    // An entry of a compendium decides nothing by being written: which entry
    // of a name applies follows from the configured compendiums and from the
    // rule set of the actor. Forget the name and look it up again, so that the
    // running session computes what a reload would.
    if (item.pack) {
        const scopes = [...ruleSetCaches.keys()]
        forgetEigenschaft(name)
        resolveEigenschaft(name, scopes)
            .then(() => refreshActorsWithEigenschaft(name))
            .catch((error) =>
                console.warn(`Ilaris | EigenschaftCache: Failed to reload "${name}"`, error),
            )
        return
    }
    // A world item goes before every compendium, for every actor.
    for (const cache of ruleSetCaches.values()) cache.delete(name)

    if (action === 'delete') {
        // Remove from cache
        if (globalCache.has(name)) {
            globalCache.delete(name)
            console.log(`Ilaris | EigenschaftCache: Removed "${name}" from cache (deleted)`)
            // Trigger refresh for all actors with weapons using this eigenschaft
            refreshActorsWithEigenschaft(name)
        }
    } else {
        // Update or create: refresh the cached item
        globalCache.set(name, item)
        console.log(`Ilaris | EigenschaftCache: Updated "${name}" in cache (${action})`)
        // Trigger refresh for all actors with weapons using this eigenschaft
        refreshActorsWithEigenschaft(name)
    }
}

/** Drop what is cached under a name, for the base rules and every rule set. */
function forgetEigenschaft(name) {
    globalCache.delete(name)
    for (const cache of ruleSetCaches.values()) cache.delete(name)
}

/**
 * Look a name up again for the base rules and the given rule sets.
 * @param {string} name
 * @param {string[]} scopes - Rule-set keys
 */
async function resolveEigenschaft(name, scopes) {
    await loadBaseEigenschaft(name)
    for (const scope of scopes) await loadRuleSetEigenschaft(name, scope)
}

/**
 * The configured compendiums in the order they are searched for an actor's
 * rule set.
 * @param {string|null} scope - Rule-set key, `null` for the base rules
 * @returns {{own: string[], base: string[]}} `own`: compendiums of the rule
 *   set; `base`: those every actor uses, followed by the compendiums of
 *   synchronised rule sets, which only answer for a name no other one knows
 */
function packIdsByScope(scope) {
    const { shared, own, foreign } = scopePackIds(
        getConfiguredPacks(),
        currentRegistry(),
        scope ?? undefined,
    )
    return scope
        ? { own, base: [...shared, ...foreign] }
        : { own: [], base: [...shared, ...own, ...foreign] }
}

/**
 * The rule set an actor's weapon properties are looked up for, or `null`
 * where the base rules apply: for every actor that was not imported with
 * house rules, and for a rule set without weapon properties of its own.
 * @param {Actor|null} [actor]
 * @returns {string|null}
 */
function scopeOf(actor) {
    if (!actor?.flags?.ilaris?.sephrasto) return null
    const key = ruleSetKeyOf(actor)
    const registry = currentRegistry()
    if (!registry[key]) return null
    return scopePackIds(getConfiguredPacks(), registry, key).own.length > 0 ? key : null
}

async function findInPacks(packIds, name) {
    for (const packId of packIds) {
        const pack = game.packs.get(packId)
        if (pack && pack.metadata.type === 'Item') {
            const items = await pack.getDocuments()
            const item = items.find((i) => i.type === 'waffeneigenschaft' && i.name === name)
            if (item) return item
        }
    }
    return undefined
}

/** Load a name for the base rules: world items, then the compendiums. */
async function loadBaseEigenschaft(name) {
    if (globalCache.has(name)) return globalCache.get(name)
    let item = game.items.find((i) => i.type === 'waffeneigenschaft' && i.name === name)
    if (!item) item = await findInPacks(packIdsByScope(null).base, name)
    // Cache the result (even if not found to avoid repeated searches)
    globalCache.set(name, item)
    return item
}

/** Load what a rule set's own compendiums say about a name; the rest is the base rules'. */
async function loadRuleSetEigenschaft(name, scope) {
    let cache = ruleSetCaches.get(scope)
    if (!cache) ruleSetCaches.set(scope, (cache = new Map()))
    if (!cache.has(name)) {
        const inWorld = game.items.find((i) => i.type === 'waffeneigenschaft' && i.name === name)
        const own = inWorld ? undefined : await findInPacks(packIdsByScope(scope).own, name)
        cache.set(name, own ?? null)
    }
    return cache.get(name) ?? (await loadBaseEigenschaft(name))
}

function isCached(name, scope) {
    if (!scope) return globalCache.has(name)
    const cache = ruleSetCaches.get(scope)
    if (!cache?.has(name)) return false
    return !!cache.get(name) || globalCache.has(name)
}

/**
 * Refresh all actors that have weapons using a specific eigenschaft
 * Now supports both string and object eigenschaft formats
 * @param {string} eigenschaftName - Name of the changed eigenschaft (base name)
 */
function refreshActorsWithEigenschaft(eigenschaftName) {
    for (const actor of game.actors) {
        const hasEigenschaft = actor.items.some(
            (item) =>
                (item.type === 'nahkampfwaffe' || item.type === 'fernkampfwaffe') &&
                Array.isArray(item.system.eigenschaften) &&
                item.system.eigenschaften.some((eig) => {
                    // Support both string format and object format
                    if (typeof eig === 'string') {
                        // Extract base name from string like "Schwer (4)"
                        const baseName = eig.split('(')[0].trim()
                        return baseName === eigenschaftName || eig === eigenschaftName
                    } else if (eig && typeof eig === 'object') {
                        return eig.key === eigenschaftName
                    }
                    return false
                }),
        )
        if (hasEigenschaft) {
            console.log(`Ilaris | Refreshing actor "${actor.name}" due to eigenschaft change`)
            actor.prepareData()
            // Also update any open sheets
            if (actor.sheet?.rendered) {
                actor.sheet.render(false)
            }
        }
    }
}

/**
 * Cache manager for waffeneigenschaft items
 * Handles loading and caching of eigenschaft items from world and compendiums
 * Uses a shared global cache across all instances
 */
export class EigenschaftCache {
    constructor() {
        // Register hooks on first instantiation
        registerGlobalHooks()
        // Track which eigenschaften this instance needs
        this._requiredNames = []
        this._loading = false
    }

    /**
     * Check if all required eigenschaften for this instance are loaded
     * @param {string[]|Array<{key, parameters}>} [eigenschaftNames] - Optional names to check, defaults to _requiredNames
     * @param {Actor|null} [actor] - The actor that owns the weapon; its rule set decides which entry applies
     * @returns {boolean}
     */
    isLoaded(eigenschaftNames, actor = null) {
        const namesToCheck = eigenschaftNames || this._requiredNames
        // Ensure namesToCheck is an array
        if (!Array.isArray(namesToCheck)) return true
        // If no eigenschaften are required, consider it loaded
        if (namesToCheck.length === 0) return true

        // Extract keys from eigenschaften (handle both string and object formats)
        const keys = namesToCheck.map((eig) => this._extractKey(eig))
        const scope = scopeOf(actor)
        return keys.every((key) => isCached(key, scope))
    }

    /**
     * Check if eigenschaften are currently being loaded
     * @returns {boolean}
     */
    isLoading() {
        return this._loading || globalLoading
    }

    /**
     * Load all eigenschaft items for the given names
     * Supports both string array and object array formats
     * @param {Array<string|{key, parameters}>} eigenschaftNames - Names/objects of eigenschaften to load
     * @param {Actor|null} [actor] - The actor that owns the weapon
     * @returns {Promise<void>}
     */
    async load(eigenschaftNames, actor = null) {
        if (this._loading) return

        // Ensure eigenschaftNames is an array
        if (!Array.isArray(eigenschaftNames)) {
            eigenschaftNames = []
        }

        this._requiredNames = eigenschaftNames

        // Check if all are already cached
        if (this.isLoaded(undefined, actor)) return

        this._loading = true
        globalLoading = true

        try {
            // Extract unique keys from eigenschaften
            const keys = [...new Set(eigenschaftNames.map((eig) => this._extractKey(eig)))]

            const scope = scopeOf(actor)
            for (const key of keys) {
                if (!isCached(key, scope)) {
                    await this._loadEigenschaftItem(key, scope)
                }
            }
        } finally {
            this._loading = false
            globalLoading = false
        }
    }

    /**
     * Get an eigenschaft item from cache (synchronous)
     * @param {string} name - Name of the eigenschaft
     * @param {Actor|null} [actor] - The actor that owns the weapon: a character
     *   imported with house rules gets their entry, every other actor the base rules'
     * @returns {Item|null} The eigenschaft item or null if not found
     */
    get(name, actor = null) {
        const scope = scopeOf(actor)
        const own = scope ? ruleSetCaches.get(scope)?.get(name) : null
        return own || globalCache.get(name) || null
    }

    getForProperty(property, actor = null) {
        return this.get(this._extractKey(property), actor)
    }

    /**
     * Check if an eigenschaft is in the cache
     * @param {string} name - Name of the eigenschaft
     * @returns {boolean}
     */
    has(name) {
        return globalCache.has(name)
    }

    /**
     * Clear instance state (does not clear global cache)
     */
    clear() {
        this._requiredNames = []
        this._loading = false
    }

    /**
     * Get the number of cached items
     * @returns {number}
     */
    size() {
        return globalCache.size
    }

    /**
     * Get access to the underlying cache Map (for testing)
     * @returns {Map}
     */
    get cache() {
        return globalCache
    }

    /**
     * Set the loaded state (for testing)
     * Sets _requiredNames to current cache keys to simulate loaded state
     * @param {boolean} value
     */
    set loaded(value) {
        if (value) {
            // Set _requiredNames to match what's in cache so isLoaded() returns true
            this._requiredNames = Array.from(globalCache.keys())
        } else {
            this._requiredNames = []
        }
    }

    /**
     * Load a single eigenschaft item from world or compendiums
     * @param {string} name - Name of the eigenschaft
     * @param {string|null} [scope] - Rule-set key, `null` for the base rules
     * @returns {Promise<Item|null>} The eigenschaft item or null
     * @private
     */
    async _loadEigenschaftItem(name, scope = null) {
        return scope ? loadRuleSetEigenschaft(name, scope) : loadBaseEigenschaft(name)
    }

    /**
     * Extract the base key/name from an eigenschaft
     * Handles both string and object formats
     * @param {string|{key, parameters}} eigenschaft - Eigenschaft in any format
     * @returns {string} The base eigenschaft key
     * @private
     */
    _extractKey(eigenschaft) {
        if (typeof eigenschaft === 'string') {
            // Extract base name from string like "Schwer (4)" → "Schwer"
            return eigenschaft.split('(')[0].trim()
        } else if (eigenschaft && typeof eigenschaft === 'object' && eigenschaft.key) {
            return eigenschaft.key
        }
        return String(eigenschaft || '')
    }
}

/**
 * Reset the global cache state (for testing purposes)
 */
export function resetGlobalCache() {
    globalCache.clear()
    ruleSetCaches.clear()
    globalLoaded = false
    globalLoading = false
}

/**
 * Preload all waffeneigenschaft items from world and compendiums
 * Call this during system initialization to populate the cache
 * @returns {Promise<number>} Number of eigenschaften loaded
 */
export async function preloadAllEigenschaften() {
    if (globalLoading) {
        console.log('Ilaris | EigenschaftCache: Already loading eigenschaften')
        return globalCache.size
    }

    globalLoading = true
    console.log('Ilaris | EigenschaftCache: Preloading all waffeneigenschaften...')

    try {
        // Load from world items
        const worldEigenschaften = game.items.filter((i) => i.type === 'waffeneigenschaft')
        for (const item of worldEigenschaften) {
            globalCache.set(item.name, item)
        }

        // Load from configured compendiums only; those of a synchronised rule
        // set last, so that they only answer for a name no other one knows
        const selectedPacks = packIdsByScope(null).base
        for (const packId of selectedPacks) {
            const pack = game.packs.get(packId)
            if (pack && pack.metadata.type === 'Item') {
                const items = await pack.getDocuments()
                const eigenschaften = items.filter((i) => i.type === 'waffeneigenschaft')
                for (const item of eigenschaften) {
                    if (!globalCache.has(item.name)) {
                        globalCache.set(item.name, item)
                    }
                }
            }
        }

        globalLoaded = true
        console.log(
            `Ilaris | EigenschaftCache: Preloaded ${globalCache.size} waffeneigenschaften from ${selectedPacks.length} configured packs`,
        )
        return globalCache.size
    } finally {
        globalLoading = false
    }
}
