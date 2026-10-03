function actorEffects(actor) {
    if (Array.isArray(actor?.effects)) return actor.effects
    return Array.from(actor?.effects?.values?.() || actor?.appliedEffects || [])
}

/** Advance each explicitly configured Corpofesso effect for one owner initiative phase. */
export async function advancePhysicalExertionForPhase(actor) {
    if (!actor) return

    for (const effect of actorEffects(actor)) {
        if (effect.disabled || effect.isSuppressed) continue
        const data = effect.system?.ilarisPhysicalExertion
        const configuredInterval = Number(data?.interval)
        if (!data || !Number.isInteger(configuredInterval) || configuredInterval <= 0) continue
        const interval = configuredInterval

        const progress = Math.max(0, Math.floor(Number(data.progress) || 0)) + 1
        if (progress < interval) {
            effect.system.ilarisPhysicalExertion.progress = progress
            await effect.update({ 'system.ilarisPhysicalExertion.progress': progress })
            continue
        }

        const exhaustion = Number(actor.system?.gesundheit?.erschoepfung || 0)
        await actor.update({ 'system.gesundheit.erschoepfung': exhaustion + 1 })
        actor.system.gesundheit.erschoepfung = exhaustion + 1
        await effect.update({ 'system.ilarisPhysicalExertion.progress': 0 })
        effect.system.ilarisPhysicalExertion.progress = 0
    }
}
