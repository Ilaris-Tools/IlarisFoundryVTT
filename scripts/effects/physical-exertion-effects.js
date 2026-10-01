function actorEffects(actor) {
    if (Array.isArray(actor?.effects)) return actor.effects
    return Array.from(actor?.effects?.values?.() || actor?.appliedEffects || [])
}

function qualifies(event) {
    return Boolean(
        event?.combat || (event?.skillCategory === 'koerperlich' && event?.physicalExertion),
    )
}

/** Advance each explicitly configured physical-exertion effect for one qualifying activity. */
export async function resolvePhysicalExertion(actor, event) {
    if (!actor || !qualifies(event)) return

    for (const effect of actorEffects(actor)) {
        if (effect.disabled || effect.isSuppressed) continue
        const data = effect.system?.ilarisPhysicalExertion
        const configuredInterval = Number(data?.interval)
        if (!data || !Number.isFinite(configuredInterval) || configuredInterval <= 0) continue
        const interval = Math.max(1, Math.floor(configuredInterval))

        const progress = Math.max(0, Math.floor(Number(data.progress) || 0)) + 1
        if (progress < interval) {
            effect.system.ilarisPhysicalExertion.progress = progress
            await effect.update({ 'system.ilarisPhysicalExertion.progress': progress })
            continue
        }

        const exhaustion = Number(actor.system?.gesundheit?.erschoepfung || 0)
        effect.system.ilarisPhysicalExertion.progress = 0
        actor.system.gesundheit.erschoepfung = exhaustion + 1
        await actor.update({ 'system.gesundheit.erschoepfung': exhaustion + 1 })
        await effect.update({ 'system.ilarisPhysicalExertion.progress': 0 })
    }
}

/** Register skill and combat completion listeners once per client. */
export function registerPhysicalExertionEffects() {
    if (window._ilarisPhysicalExertionRegistered) return
    window._ilarisPhysicalExertionRegistered = true
    Hooks.on('Ilaris.postSkillRoll', async (dialog, payload) =>
        Hooks.callAll('Ilaris.completedActivity', dialog?.actor, { ...payload, combat: false }),
    )
    Hooks.on('Ilaris.postAngriff', async (_rollResult, dialog) =>
        Hooks.callAll('Ilaris.completedActivity', dialog?.actor, { combat: true }),
    )
    Hooks.on('Ilaris.completedActivity', resolvePhysicalExertion)
}
