/** Build the searchable values without exposing a compendium UUID as visible text. */
export function getSummonItemChoices(groups) {
    const sources = groups.flatMap(({ packName, items }) =>
        items.map((item) => ({ ...item, packName })),
    )
    const counts = new Map()
    for (const { name } of sources) counts.set(name, (counts.get(name) || 0) + 1)
    const used = new Set(counts.keys())
    return sources.map((source) => {
        const label = `${source.packName} · ${source.type}`
        let value = source.name
        if (counts.get(source.name) > 1) {
            const qualified = `${source.name} — ${label}`
            value = qualified
            let index = 2
            while (used.has(value)) value = `${qualified} (${index++})`
            used.add(value)
        }
        return { ...source, value, label }
    })
}

export function getSummonItemSourceDisplay(config, choices) {
    const match = choices.find(({ uuid }) => uuid === config.sourceUuid)
    return {
        name: match?.name || config.sourceName || '',
        unavailable: Boolean(config.sourceUuid && !match),
    }
}

/** Return the selected identity, or null if input cannot identify a valid choice. */
export function resolveSummonItemSelection(selection, previous, kind, choices) {
    const empty = { sourceUuid: '', sourceName: '' }
    if ((previous.sourceKind || 'waffe') !== kind) return empty
    const input = selection.trim()
    const current = getSummonItemSourceDisplay(previous, choices)
    if (previous.sourceUuid && input === current.name) {
        return { sourceUuid: previous.sourceUuid, sourceName: current.name }
    }
    if (!input) return empty
    const choice = choices.find(({ value }) => value === input)
    return choice ? { sourceUuid: choice.uuid, sourceName: choice.name } : null
}
