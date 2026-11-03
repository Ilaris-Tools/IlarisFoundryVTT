/** Load configured skill and talent indexes into a compact resistance allowlist. */
export async function loadConfiguredSkillCatalog(gameRef = globalThis.game) {
    const skillNames = new Set()
    const talentsBySkill = new Map()
    const readPackIds = (settingName) => {
        try {
            const value = gameRef.settings.get('Ilaris', settingName)
            const parsed = typeof value === 'string' ? JSON.parse(value || '[]') : value
            return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []
        } catch {
            return []
        }
    }

    for (const packId of readPackIds('fertigkeitenPacks')) {
        const pack = gameRef.packs.get(packId)
        if (!pack) continue
        try {
            await pack.getIndex({ fields: ['type'] })
            for (const entry of pack.index || []) {
                if (entry.type === 'fertigkeit' && typeof entry.name === 'string')
                    skillNames.add(entry.name)
            }
        } catch {
            // A missing or unreadable configured pack must not prevent other packs loading.
        }
    }

    for (const packId of readPackIds('talentePacks')) {
        const pack = gameRef.packs.get(packId)
        if (!pack) continue
        try {
            await pack.getIndex({ fields: ['type', 'system.fertigkeit'] })
            for (const entry of pack.index || []) {
                if (entry.type !== 'talent' || typeof entry.name !== 'string') continue
                const skill = entry.system?.fertigkeit
                if (typeof skill !== 'string' || !skillNames.has(skill)) continue
                const talents = talentsBySkill.get(skill) || new Set()
                talents.add(entry.name)
                talentsBySkill.set(skill, talents)
            }
        } catch {
            // Keep a partial catalog so available, configured pairs remain usable.
        }
    }

    return [...skillNames]
        .sort((a, b) => a.localeCompare(b, 'de'))
        .map((fertigkeit) => ({
            fertigkeit,
            talente: [...(talentsBySkill.get(fertigkeit) || [])].sort((a, b) =>
                a.localeCompare(b, 'de'),
            ),
        }))
}
