import { getConfiguredIlarisSituations } from './ilaris-roll-situations.js'

function configuredPackIds(settings, settingName) {
    try {
        const value = settings.get('Ilaris', settingName)
        return Array.isArray(value) ? value : JSON.parse(value || '[]')
    } catch (error) {
        console.warn(`Ilaris | Could not read ${settingName} for modifier selectors:`, error)
        return []
    }
}

function uniqueSortedOptions(options) {
    const unique = new Map()
    for (const option of options) {
        const value = String(option?.value || '').trim()
        if (value && !unique.has(value)) unique.set(value, { value, label: option.label || value })
    }
    return Array.from(unique.values()).sort((a, b) => a.label.localeCompare(b.label, 'de'))
}

async function readItemOptions(settings, packs, settingName, type) {
    const options = []
    for (const packId of configuredPackIds(settings, settingName)) {
        const pack = packs.get(packId)
        if (!pack || pack.metadata?.type !== 'Item') continue
        try {
            await pack.getIndex({ fields: ['type', 'name'] })
            for (const entry of pack.index) {
                if (entry.type === type && entry.name) {
                    options.push({ value: entry.name, label: entry.name })
                }
            }
        } catch (error) {
            console.warn(`Ilaris | Could not read selector options from ${packId}:`, error)
        }
    }
    return uniqueSortedOptions(options)
}

/** Load only configured catalogs; situation IDs come from the shared roll registry. */
export async function loadIlarisModifierSelectorOptions({
    settings = game.settings,
    packs = game.packs,
} = {}) {
    const [fertigkeit, talent] = await Promise.all([
        readItemOptions(settings, packs, 'fertigkeitenPacks', 'fertigkeit'),
        readItemOptions(settings, packs, 'talentePacks', 'talent'),
    ])
    return {
        fertigkeit,
        talent,
        situation: uniqueSortedOptions(
            getConfiguredIlarisSituations().map(({ id, label }) => ({ value: id, label })),
        ),
    }
}

/** Accept a catalog value or its visible label, never arbitrary new text. */
export function resolveSelectorOption(input, options) {
    const text = String(input || '')
        .trim()
        .toLocaleLowerCase('de')
    if (!text) return null
    return (
        options.find(
            ({ value, label }) =>
                value.toLocaleLowerCase('de') === text || label.toLocaleLowerCase('de') === text,
        ) || null
    )
}

/** Show stored values as chips, including values from packs no longer selected. */
export function decorateSelectorValues(values, options) {
    return (Array.isArray(values) ? values : []).map((value) => {
        const option = options.find((entry) => entry.value === value)
        return { value, label: option?.label || value, unknown: !option }
    })
}
