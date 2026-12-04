const ATTACK_SCOPES = new Set(['melee', 'ranged', 'any'])

/** Whether an ActiveEffect has enough armed-combat data to warrant a summary. */
export function hasMeaningfulArmedCombat(armed) {
    if (!armed || typeof armed !== 'object') return false
    if (armed.trigger !== 'nextSuccessfulAttack' || !ATTACK_SCOPES.has(armed.scope)) return false

    const attackBonus = Number(armed.attackBonus)
    const charges = Number(armed.remainingCharges)
    const damageUnits = Number(armed.damage?.units)
    return (
        (Number.isFinite(attackBonus) && attackBonus !== 0) ||
        (Number.isFinite(charges) && charges > 0) ||
        (Number.isFinite(damageUnits) && damageUnits > 0 && Boolean(armed.damage?.perInput))
    )
}
