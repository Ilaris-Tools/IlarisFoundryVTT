const pendingBallisticResolutions = new Map()

export function createBallisticDefenseRoll(rollResult, target, onResolved, hitZone = null) {
    const resolutionId = foundry.utils.randomID(16)
    const initiatorUserId = game.user.id
    registerBallisticResolution({ resolutionId, initiatorUserId, onResolved })
    return {
        ...rollResult,
        ilarisBallisticSpell: {
            resolutionId,
            initiatorUserId,
            targetActorId: target?.actorId || target?.actor?.id || '',
            targetTokenId: target?.tokenId || target?.token?.id || '',
            targetSceneId: target?.sceneId || '',
            targetName: target?.name || '',
            hitZone,
        },
    }
}

export async function postBallisticOutcome(dialog, target, action, hitZone = '') {
    const escape = foundry.utils.escapeHTML
    const targetName = escape(target?.name || 'das Ziel')
    const spellName = escape(dialog.item.name)
    const safeAction = escape(action)
    const safeHitZone = escape(hitZone)
    await ChatMessage.create({
        speaker: dialog.speaker || ChatMessage.getSpeaker({ actor: dialog.actor }),
        content: `<p>${spellName} ${safeAction} ${targetName}${safeHitZone ? ` (Trefferzone: ${safeHitZone})` : ''}.</p>`,
        style: CONST.CHAT_MESSAGE_STYLES.OTHER,
    })
}

/** Register one target-specific ballistic completion on the initiating client. */
export function registerBallisticResolution({ resolutionId, initiatorUserId, onResolved } = {}) {
    if (!resolutionId || !initiatorUserId || typeof onResolved !== 'function') return false
    pendingBallisticResolutions.set(resolutionId, { initiatorUserId, onResolved })
    return true
}

/**
 * Consume a target-owned defense result exactly once. Socket listeners call
 * this on every connected client; only the initiating client owns the entry.
 */
export async function resolveBallisticDefenseOutcome(data = {}) {
    const { resolutionId, initiatorUserId } = data
    if (!resolutionId || initiatorUserId !== globalThis.game?.user?.id) return false
    const pending = pendingBallisticResolutions.get(resolutionId)
    if (!pending || pending.initiatorUserId !== initiatorUserId) return false

    pendingBallisticResolutions.delete(resolutionId)
    await pending.onResolved(data)
    return true
}

/** Broadcast a resolved outcome and apply it locally when this client initiated it. */
export async function dispatchBallisticDefenseOutcome(data = {}) {
    await resolveBallisticDefenseOutcome(data)
    globalThis.game?.socket?.emit('system.Ilaris', {
        type: 'resolveBallisticSpellDefense',
        data,
    })
}
