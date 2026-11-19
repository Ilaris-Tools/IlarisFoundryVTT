/** Requests that make the active GM create spell-owned world documents. */
const pendingCasts = new Set()

function activeGM() {
    const users = Array.from(game.users?.values?.() || game.users || [])
    return users.find((user) => user.active && user.isGM)?.id === game.user?.id
}

export async function authorizeSpellSource(caster, spellUuid, userId) {
    const owner = game.users?.get?.(userId)
    if (
        !owner ||
        !caster?.uuid ||
        caster.testUserPermission?.(owner, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER) !== true
    )
        return null
    const spell = await foundry.utils.fromUuid(spellUuid)
    if (!spell?.uuid || spell.parent?.uuid !== caster.uuid) return null
    return { owner, spell }
}

export function authorizeCastEvidence(castMessageId, caster, spell, userId) {
    const message = game.messages?.get?.(castMessageId)
    const cast = message?.flags?.Ilaris?.spellCast
    if (
        !message?.id ||
        message.author?.id !== userId ||
        cast?.success !== true ||
        cast.casterUuid !== caster.uuid ||
        cast.spellUuid !== spell.uuid ||
        message.flags?.Ilaris?.gmSpellRequestConsumed
    )
        return null
    return message
}

export async function submitGMSpellRequest(caster, type, data) {
    if (!caster?.update) return null
    const requestId = foundry.utils.randomID?.(16) || globalThis.crypto?.randomUUID?.()
    if (!requestId) return null
    // Foundry merges flag objects and only reports changed nested keys to updateActor.
    // Clear the previous request so every submission carries its complete envelope.
    if (caster.getFlag?.('Ilaris', 'gmSpellRequest'))
        await caster.unsetFlag('Ilaris', 'gmSpellRequest')
    await caster.update({
        'flags.Ilaris.gmSpellRequest': { requestId, type, data },
    })
    return requestId
}

/** Wait for a delegated zone cast to be accepted or rejected by the active GM. */
export function waitForGMZoneCastResult(castMessageId, requestId, timeoutMs = 10000) {
    if (!castMessageId || !requestId) return Promise.resolve(null)
    const result = (message) => {
        const flags = message?.flags?.Ilaris
        if (flags?.gmSpellRequestConsumed === requestId) return true
        if (flags?.gmSpellRequestRejected === requestId) return false
        return null
    }
    const current = () => result(game.messages?.get(castMessageId))
    const previous = current()
    if (previous !== null) return Promise.resolve(previous)
    return new Promise((resolve) => {
        let timer
        const finish = (value) => {
            clearTimeout(timer)
            Hooks.off('updateChatMessage', onUpdate)
            resolve(value)
        }
        const onUpdate = (message) => {
            if (message.id !== castMessageId) return
            const value = result(message)
            if (value !== null) finish(value)
        }
        Hooks.on('updateChatMessage', onUpdate)
        timer = setTimeout(() => finish(null), timeoutMs)
        const value = current()
        if (value !== null) finish(value)
    })
}

export async function handleGMSpellRequest(caster, changed, userId) {
    if (!activeGM()) return null
    const request =
        foundry.utils.getProperty(changed, 'flags.Ilaris.gmSpellRequest') ||
        changed?.['flags.Ilaris.gmSpellRequest']
    if (!request?.requestId || !request?.type || !request?.data) return null
    const { owner, spell } =
        (await authorizeSpellSource(caster, request.data.spellUuid, userId)) || {}
    if (!owner || !spell) return null

    const { type, data } = request
    if (type === 'createZoneDraft' || type === 'deleteZoneDraft') {
        const { createZoneDraftRegionFromRequest, deleteZoneDraftRegionFromRequest } =
            await import('./zones/zone-lifecycle.js')
        const authorized = { ...data, ownerUserId: userId }
        return type === 'createZoneDraft'
            ? createZoneDraftRegionFromRequest(authorized, { caster, spell })
            : deleteZoneDraftRegionFromRequest(authorized)
    }

    if (type !== 'createPersistentZone' && type !== 'createSpellSphere') return null
    const castMessage = authorizeCastEvidence(data.castMessageId, caster, spell, userId)
    if (!castMessage || pendingCasts.has(castMessage.id)) return null
    pendingCasts.add(castMessage.id)
    try {
        const created =
            type === 'createPersistentZone'
                ? await (async () => {
                      const { createPersistentZoneFromRequest } =
                          await import('./zones/zone-lifecycle.js')
                      return createPersistentZoneFromRequest(data, {
                          caster,
                          spell,
                          owner,
                          castMessage,
                      })
                  })()
                : await (async () => {
                      const { createSpellSphereFromRequest } =
                          await import('../effects/pre-effects/spell-spheres.js')
                      return createSpellSphereFromRequest(data, { caster, spell, owner })
                  })()
        if (created)
            await castMessage.setFlag('Ilaris', 'gmSpellRequestConsumed', request.requestId)
        else if (type === 'createPersistentZone')
            await castMessage.setFlag('Ilaris', 'gmSpellRequestRejected', request.requestId)
        return created
    } finally {
        pendingCasts.delete(castMessage.id)
    }
}

export function registerGMSpellRequestHook() {
    Hooks.on('updateActor', (actor, changed, _options, userId) =>
        handleGMSpellRequest(actor, changed, userId),
    )
}
