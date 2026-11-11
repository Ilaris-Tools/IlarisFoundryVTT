import { resolveArmedAttack } from '../effects/pre-effects/armed-combat-effects.js'
import { applyArmedAttackResolutionToDialog } from './dialogs/combat-dialog.js'

const pendingArmedResolutions = new Map()

/** The attacker retains the Actor and effect snapshot; only opaque IDs travel in defense prompts. */
export function registerArmedAttackResolution({
    resolutionId = foundry.utils.randomID(16),
    initiatorUserId = game.user?.id,
    actor,
    context,
    dialogId,
} = {}) {
    if (
        !resolutionId ||
        !initiatorUserId ||
        initiatorUserId !== game.user?.id ||
        !actor ||
        actor.isOwner === false ||
        !context?.effects?.length
    )
        return null
    pendingArmedResolutions.set(resolutionId, { initiatorUserId, actor, context, dialogId })
    return { resolutionId, initiatorUserId }
}

/** Settle once on the initiating user's client, where the attacker's Actor can be updated. */
export async function resolveArmedDefenseOutcome(data = {}) {
    const { resolutionId, initiatorUserId, defended } = data
    if (!resolutionId || initiatorUserId !== game.user?.id || typeof defended !== 'boolean')
        return false
    const pending = pendingArmedResolutions.get(resolutionId)
    if (!pending || pending.initiatorUserId !== initiatorUserId) return false
    pendingArmedResolutions.delete(resolutionId)

    const armedDamage = await resolveArmedAttack(pending.actor, pending.context, {
        confirmedHit: !defended,
    })
    const payload = {
        dialogId: pending.dialogId,
        resolutionId,
        damageFormula: armedDamage,
    }
    applyArmedAttackResolutionToDialog(payload)
    game.socket.emit('system.Ilaris', { type: 'armedAttackResolved', data: payload })
    return true
}

/** A defender submits only the outcome; the attacker client owns the pending snapshot. */
export async function dispatchArmedDefenseOutcome(data = {}) {
    if (!data.resolutionId || !data.initiatorUserId || typeof data.defended !== 'boolean')
        return false
    await resolveArmedDefenseOutcome(data)
    game.socket.emit('system.Ilaris', { type: 'resolveArmedAttackDefense', data })
    return true
}
