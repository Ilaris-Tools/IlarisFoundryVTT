/** Normalize the explicit cost shared by summoning and persistent Item effects. */
export function readBoundResourceCost(config) {
    const amount = Number(config?.amount)
    if (
        !config?.enabled ||
        !['gasp', 'gkap'].includes(config.resource) ||
        !Number.isFinite(amount) ||
        amount <= 0
    )
        return null
    return { resource: config.resource, amount }
}

export function boundResourcePool(caster, resource) {
    const values = caster.system?.abgeleitete
    const energyKey = resource === 'gasp' ? 'asp' : 'kap'
    return {
        bound: values?.[resource],
        available: values?.[energyKey],
        path: `system.abgeleitete.${resource}`,
    }
}
