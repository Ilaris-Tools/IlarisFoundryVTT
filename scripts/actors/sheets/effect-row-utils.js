/**
 * Origin labels for `flags.ilaris.sourceType`. The set is complete for the values the
 * system actually writes; anything else is reported as unknown instead of being hidden.
 */
const SOURCE_LABELS = {
    vorteil: 'Vorteil',
    uebernatuerlich: 'Zauber',
    maneuver: 'Manöver',
    manual: 'Manuell',
    spellSphereMarker: 'Zauberkugel',
    summonCreatureMarker: 'Beschworene Kreatur',
    summonItemMarker: 'Beschworener Gegenstand',
}

const UNKNOWN_SOURCE_LABEL = 'Unbekannt'

/**
 * Shape the actor's applied effects for the Effekte tab.
 *
 * A row is permanent when it carries neither a remaining duration nor armed charges —
 * origin is deliberately not used for that decision, because passive effects can come
 * from a spell just as well as from a Vorteil.
 *
 * Rows are ordered temporary first. `Array.prototype.sort` is stable, so the incoming
 * `appliedEffects` order is preserved within each group.
 *
 * @param {Iterable<ActiveEffect>} effects
 * @returns {object[]} Prepared rows
 */
export function prepareEffectRows(effects) {
    const rows = Array.from(effects || []).map((effect) => {
        const ownerTurns = effect.system?.ilarisTiming?.durationType === 'ownerTurns'
        const remaining = ownerTurns
            ? effect.system?.ilarisTiming?.remaining
            : effect.duration?.remaining
        const conditionSources = effect.system?.ilarisCondition?.sources
        const sourceEntries = Array.isArray(conditionSources)
            ? conditionSources
            : Object.values(conditionSources || {})
        const conditionSourcesLabel = sourceEntries.length
            ? `Quellen: ${sourceEntries
                  .map((source) => {
                      if (source.type === 'manual') return 'manuell'
                      if (!source.spellName) return 'automatisch'
                      return source.castSkill
                          ? `${source.spellName} (${source.castSkill})`
                          : source.spellName
                  })
                  .join(', ')}`
            : ''

        const burningTurns =
            effect.system?.ilarisCondition?.statusId === 'Nachbrennen'
                ? sourceEntries
                      .filter((source) => source.type === 'nachbrennen')
                      .map((source) => Number(source.timing?.remaining))
                      .filter((value) => Number.isFinite(value))
                : []
        const effectDurationLabel = burningTurns.length
            ? `Noch ${Math.min(...burningTurns)} eigene Züge`
            : Number.isFinite(remaining)
              ? `Dauer: ${remaining} Runden`
              : ''
        const effectRuleLabel = burningTurns.length
            ? 'Nachbrennen: Nach dem vierten eigenen Zug entsteht 1 Wunde, falls der Effekt bis dahin besteht.'
            : ''
        const armedChargesLabel = Number.isFinite(
            effect.system?.ilarisArmedCombat?.remainingCharges,
        )
            ? `Ladungen: ${effect.system.ilarisArmedCombat.remainingCharges}`
            : ''

        return {
            _id: effect.id,
            name: effect.name,
            flags: effect.flags,
            system: effect.system,
            effectDurationLabel,
            effectRuleLabel,
            armedChargesLabel,
            conditionSourcesLabel,
            sourceLabel: SOURCE_LABELS[effect.flags?.ilaris?.sourceType] ?? UNKNOWN_SOURCE_LABEL,
            isPermanent: !effectDurationLabel && !armedChargesLabel,
            disabled: effect.disabled === true,
        }
    })

    return rows.sort((a, b) => Number(a.isPermanent) - Number(b.isPermanent))
}

/**
 * Filter prepared rows. An unknown lifetime falls back to showing everything.
 *
 * @param {object[]} rows Prepared rows from {@link prepareEffectRows}
 * @param {{status?: string, origin?: string, query?: string}} [filter]
 * @returns {object[]} Filtered rows
 */
export function filterEffectRows(rows, { status = 'all', origin = '', query = '' } = {}) {
    const needle = String(query ?? '')
        .trim()
        .toLowerCase()

    return Array.from(rows || []).filter((row) => {
        if (status === 'temporary' && row.isPermanent) return false
        if (status === 'permanent' && !row.isPermanent) return false
        if (origin && row.sourceLabel !== origin) return false
        if (needle) {
            const haystack = `${row.name ?? ''}\n${row.sourceLabel ?? ''}`.toLowerCase()
            if (!haystack.includes(needle)) return false
        }
        return true
    })
}

/**
 * Count rows by lifetime kind. Always computed over the unfiltered set so the
 * segment labels stay stable.
 *
 * @param {object[]} rows Prepared rows
 * @returns {{all: number, temporary: number, permanent: number}}
 */
export function countEffectRows(rows) {
    const list = Array.from(rows || [])
    const permanent = list.filter((row) => row.isPermanent).length
    return { all: list.length, temporary: list.length - permanent, permanent }
}

/**
 * Distinct origin labels present in the prepared rows, sorted for display.
 *
 * @param {object[]} rows Prepared rows
 * @returns {string[]} Origin labels
 */
export function effectRowOrigins(rows) {
    const labels = new Set(
        Array.from(rows || [])
            .map((row) => row.sourceLabel)
            .filter(Boolean),
    )
    return Array.from(labels).sort((a, b) => a.localeCompare(b, 'de'))
}
