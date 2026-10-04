function actorEffects(actor) {
    if (Array.isArray(actor?.effects)) return actor.effects
    return Array.from(actor?.effects?.values?.() || actor?.appliedEffects || [])
}

const warnedInvalidSources = new WeakSet()

function resolveInterval(actor, effect, data) {
    if (data.intervalSource == null) {
        const stored = Number(data.interval)
        return Number.isInteger(stored) && stored > 0 ? stored : null
    }

    const path = data.intervalSource
    const pathIsSystemProperty =
        typeof path === 'string' && /^system\.[A-Za-z0-9_$]+(?:\.[A-Za-z0-9_$]+)*$/.test(path)
    const value = pathIsSystemProperty ? foundry.utils.getProperty(actor, path) : undefined
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        return Math.max(1, Math.floor(value))
    }

    if (!warnedInvalidSources.has(effect)) {
        console.warn('Ilaris: invalid physical-exertion interval source', {
            actor: actor.uuid || actor.id,
            effect: effect.uuid || effect.id,
            path,
            value,
        })
        warnedInvalidSources.add(effect)
    }
    return null
}

/** Advance each explicitly configured Corpofesso effect for one owner initiative phase. */
export async function advancePhysicalExertionForPhase(actor) {
    if (!actor) return

    for (const effect of actorEffects(actor)) {
        if (effect.disabled || effect.isSuppressed) continue
        const data = effect.system?.ilarisPhysicalExertion
        if (!data) continue
        const interval = resolveInterval(actor, effect, data)
        if (interval === null) continue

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
