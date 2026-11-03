// This is an explicit, operator-driven migration; it is never run on ready.
const OBSOLETE_FIELDS = ['_pendingExpiry', '_pendingDurationChange']

function snapshot(effect) {
    return effect.toObject()
}

function withoutPending(source) {
    const copy = structuredClone(source)
    const timing = copy.system?.ilarisTiming
    if (timing) for (const field of OBSOLETE_FIELDS) delete timing[field]
    return copy
}

// A successful Document update legitimately changes Foundry's audit metadata.
function comparable(source) {
    const copy = structuredClone(source)
    if (copy._stats) {
        delete copy._stats.modifiedTime
        delete copy._stats.lastModifiedBy
        delete copy._stats.systemVersion
    }
    return copy
}

/** Capture a private backup before writing. Pass concrete world documents, not pack documents. */
export function inventoryPendingTiming(effects) {
    return effects.flatMap((effect) => {
        const source = snapshot(effect)
        const timing = source.system?.ilarisTiming
        if (!timing || !OBSOLETE_FIELDS.some((field) => Object.hasOwn(timing, field))) return []
        return [{ uuid: effect.uuid, source }]
    })
}

/**
 * Replace timing for the effects recorded under the old schema. The caller must
 * persist that inventory separately before changing the schema or invoking this.
 * Stop on changed documents or a failed post-write comparison so partial work is visible.
 */
export async function migratePendingTiming(effects, backup) {
    if (inventoryPendingTiming(effects).length) throw new Error('Old timing schema is still active')
    const byUuid = new Map(effects.map((effect) => [effect.uuid, effect]))
    if (byUuid.size !== effects.length)
        throw new Error('Duplicate effect UUID in current inventory')
    const seen = new Set()
    const matches = (effect, entry) =>
        JSON.stringify(comparable(snapshot(effect))) ===
        JSON.stringify(comparable(withoutPending(entry.source)))

    // Preflight every target before the first write.
    for (const entry of backup) {
        const timing = entry.source?.system?.ilarisTiming
        const effect = byUuid.get(entry.uuid)
        if (
            seen.has(entry.uuid) ||
            !effect ||
            !timing ||
            !OBSOLETE_FIELDS.some((field) => Object.hasOwn(timing, field)) ||
            !matches(effect, entry)
        ) {
            throw new Error(`Effect inventory changed since backup: ${entry.uuid}`)
        }
        seen.add(entry.uuid)
    }
    for (const entry of backup) {
        const effect = byUuid.get(entry.uuid)
        // Detect concurrent edits immediately before each write as well.
        if (!matches(effect, entry)) {
            throw new Error(`Effect changed during migration: ${entry.uuid}`)
        }
        const timing = structuredClone(snapshot(effect).system.ilarisTiming)
        await effect.update({ 'system.ilarisTiming': _replace(timing) }, { diff: false })
        if (!matches(effect, entry)) {
            throw new Error(`Effect verification failed after migration: ${entry.uuid}`)
        }
    }
    return backup.length
}
