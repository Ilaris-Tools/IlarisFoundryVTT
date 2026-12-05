import { IlarisActiveEffect } from './active-effect.js'
import {
    planConditionSourcesForCombatant,
    applyConditionSourceCompletion,
    announceConditionSourceCompletion,
} from './status-conditions.js'
import { reduceWeaponEnchantmentsForCombatant } from './pre-effects/weapon-enchantments.js'
import { detonateSpellSphere } from './pre-effects/spell-spheres.js'
import { planPhysicalExertionForPhase } from './physical-exertion-effects.js'

function isAuthoritativeGM() {
    if (!game.user?.isGM) return false
    if (!game.users) return true
    const firstActiveGM = Array.from(game.users.values?.() || game.users).find(
        (user) => user.isGM && user.active,
    )
    return firstActiveGM?.id === game.user.id
}

function isEffectStillEmbedded(actor, effect) {
    if (!actor?.effects) return true
    return Boolean(
        actor.effects.get?.(effect.id) || actor.effects.find?.((entry) => entry.id === effect.id),
    )
}

function ownedTimedEffects(actor) {
    const actorEffects = Array.from(actor?.appliedEffects || [])
    const itemEffects = Array.from(actor?.items?.values?.() || actor?.items || []).flatMap((item) =>
        Array.from(item.effects?.values?.() || item.effects || []),
    )
    const seen = new Set()
    return [...actorEffects, ...itemEffects].filter((effect) => {
        const key = effect.uuid || `${effect.parent?.id || 'actor'}:${effect.id}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
    })
}

// Manual deletion and phase expiry can overlap on the same client. Share the
// in-flight operation; Foundry remains authoritative across clients.
const summonEndings = new WeakMap()
const SUMMON_END_QUERY = 'Ilaris.endSummonedItem'

function summonEndingWriter(actor) {
    return (
        game.users?.activeGM ||
        game.users?.getDesignatedUser?.(
            (user) => user.active && actor.testUserPermission(user, 'OWNER'),
        )
    )
}

export function registerSummonedItemEnding() {
    CONFIG.queries[SUMMON_END_QUERY] = async ({ actorUuid, effectId, applicationId }, { user }) => {
        const actor = await fromUuid(actorUuid)
        if (
            actor?.documentName !== 'Actor' ||
            actor.inCompendium ||
            !actor.testUserPermission(user, 'OWNER')
        )
            throw new Error('Für diese Beschwörung fehlt die Besitzberechtigung.')
        if (summonEndingWriter(actor)?.id !== game.user.id)
            throw new Error('Die zuständige Spielleitung hat gewechselt. Bitte erneut versuchen.')
        const effect = actor.effects.get(effectId)
        if (!effect) return true
        if (
            effect.flags?.ilaris?.sourceType !== 'summonItemMarker' ||
            effect.flags.ilaris.applicationId !== applicationId
        )
            throw new Error('Der Beschwörungseffekt hat sich geändert. Bitte erneut prüfen.')
        await endSummonedItemEffect(actor, effect, { authoritative: true })
        return true
    }
}

export async function endSummonedItemEffect(actor, effect, { authoritative = false } = {}) {
    if (effect.parent !== actor || effect.flags?.ilaris?.sourceType !== 'summonItemMarker')
        throw new Error('Der Beschwörungseffekt gehört nicht zu diesem Akteur.')
    if (actor.isOwner === false)
        throw new Error('Dir fehlt die Berechtigung, diese Beschwörung zu beenden.')
    if (!authoritative && game.users) {
        const writer = summonEndingWriter(actor)
        if (!writer)
            throw new Error(
                'Zum Beenden der Beschwörung muss die Spielleitung oder ein Besitzer angemeldet sein.',
            )
        if (writer.id !== game.user?.id)
            return writer.query(SUMMON_END_QUERY, {
                actorUuid: actor.uuid,
                effectId: effect.id,
                applicationId: effect.flags.ilaris.applicationId,
            })
    }
    let pending = summonEndings.get(actor)
    if (!pending) summonEndings.set(actor, (pending = new Map()))
    if (pending.has(effect.id)) return pending.get(effect.id)
    const operation = (async () => {
        if (!isEffectStillEmbedded(actor, effect)) return
        const source = effect.flags.ilaris
        if (!source.summonedItemId)
            throw new Error('Der Beschwörungseffekt enthält keine Gegenstandszuordnung.')
        const item =
            actor.items?.get?.(source.summonedItemId) ||
            actor.items?.find?.((entry) => entry.id === source.summonedItemId)
        if (item) {
            const provenance = item.flags?.ilaris
            if (
                !source.applicationId ||
                !source.sourceItemUuid ||
                !source.spellUuid ||
                provenance?.summon !== true ||
                provenance.applicationId !== source.applicationId ||
                provenance.sourceItemUuid !== source.sourceItemUuid ||
                provenance.spellUuid !== source.spellUuid ||
                (effect.origin && provenance.casterUuid !== effect.origin) ||
                (source.preEffectIndex != null &&
                    provenance.preEffectIndex !== source.preEffectIndex)
            )
                throw new Error(
                    'Der Gegenstand stimmt nicht mit dem Beschwörungseffekt überein. Bitte die Spielleitung prüfen lassen.',
                )
            try {
                await actor.deleteEmbeddedDocuments('Item', [item.id])
            } catch (error) {
                // A charge or concentration cleanup can remove this exact Item
                // concurrently, outside the sheet/expiry serialization.
                if (
                    actor.items?.get?.(item.id) ||
                    actor.items?.find?.((entry) => entry.id === item.id)
                )
                    throw error
            }
            if (actor.items?.get?.(item.id) || actor.items?.find?.((entry) => entry.id === item.id))
                throw new Error(
                    'Der beschworene Gegenstand konnte nicht entfernt werden. Der Effekt bleibt erhalten.',
                )
        }
        // Another supported ending may already have removed the marker.
        if (!isEffectStillEmbedded(actor, effect)) return
        await effect.delete()
        if (isEffectStillEmbedded(actor, effect))
            throw new Error(
                'Der Beschwörungseffekt konnte nicht entfernt werden. Bitte erneut versuchen.',
            )
    })()
    pending.set(effect.id, operation)
    try {
        return await operation
    } finally {
        pending.delete(effect.id)
    }
}

export async function expireEffect(actor, effect, { naturalExpiry = false } = {}) {
    if (effect.flags?.ilaris?.sourceType === 'summonItemMarker')
        return endSummonedItemEffect(actor, effect)
    const summonedTokenId = effect.flags?.ilaris?.summonedTokenId
    if (summonedTokenId) {
        const scene = await fromUuid(effect.flags?.ilaris?.summonedSceneUuid)
        const token =
            scene?.tokens?.get?.(summonedTokenId) ||
            scene?.tokens?.find?.((entry) => entry.id === summonedTokenId)
        if (naturalExpiry && effect.flags?.ilaris?.sourceType === 'spellSphereMarker') {
            // Concentration cleanup may have removed the marker while this
            // combat hook still holds an earlier appliedEffects snapshot.
            if (!isEffectStillEmbedded(actor, effect)) return
        }
        if (naturalExpiry && effect.flags?.ilaris?.sourceType === 'spellSphereMarker' && token) {
            const sphereActorId = token.flags?.ilaris?.spellSphere?.actorId
            const sphere = game.actors?.get?.(sphereActorId)
            const state = sphere?.flags?.ilaris?.spellSphere
            const markerConcentration = effect.flags?.ilaris?.concentration
            const sphereConcentration = sphere?.flags?.ilaris?.concentration
            if (
                token.actorId === sphereActorId &&
                state?.casterUuid === actor?.uuid &&
                state?.tokenId === token.id &&
                state?.sceneId === scene.id &&
                (!markerConcentration ||
                    (markerConcentration.casterUuid === actor.uuid &&
                        sphereConcentration?.casterUuid === markerConcentration.casterUuid &&
                        sphereConcentration?.applicationId ===
                            markerConcentration.applicationId)) &&
                (await detonateSpellSphere({ sphereActorId, userId: game.user.id }))
            )
                return
        }
        if (token) await scene.deleteEmbeddedDocuments('Token', [summonedTokenId])
    }
    const summonedItemId = effect.flags?.ilaris?.summonedItemId
    if (summonedItemId) {
        const exists =
            actor.items?.get?.(summonedItemId) ||
            actor.items?.find?.((item) => item.id === summonedItemId)
        if (exists) await actor.deleteEmbeddedDocuments('Item', [summonedItemId])
    }
    await effect.delete()
}

function isForwardTurn(previous, current) {
    if (!Number.isInteger(current?.round) || current.round < 1) return false
    if (!Number.isInteger(current?.turn) || current.turn < 0) return false
    if (!Number.isInteger(previous?.round)) return current.round === 1 && current.turn === 0
    if (current.round !== previous.round) return current.round > previous.round
    return current.turn > previous.turn
}

// Foundry does not await Hooks, so serialize each Combat's transitions.
const transitionStates = new WeakMap()

function combatantForHistory(combat, history) {
    if (!history?.combatantId) return null
    return (
        combat.combatants?.get?.(history.combatantId) ||
        Array.from(combat.combatants || []).find((entry) => entry.id === history.combatantId)
    )
}

function planOwnerPhase(combatant, phase) {
    const actor = combatant?.actor
    if (!actor) return []
    const effects = ownedTimedEffects(actor)
    const updates = new Map(),
        deletes = new Map(),
        actions = [],
        cleanup = [],
        messages = []
    const add = (map, parent, value) => {
        if (!map.has(parent)) map.set(parent, [])
        map.get(parent).push(value)
    }
    if (phase === 'turnEnd') {
        for (const effect of effects.filter(
            (entry) =>
                !entry.disabled &&
                !entry.isSuppressed &&
                entry.hasDotChanges &&
                entry.system?.ilarisTiming?.durationType === 'infinite',
        )) {
            for (const change of effect.dotChanges || [])
                actions.push(() => IlarisActiveEffect.applyDotDamage(actor, change, effect))
        }
    }
    for (const effect of effects) {
        const timing = effect.system?.ilarisTiming
        if (
            effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
            !isEffectStillEmbedded(actor, effect)
        )
            continue
        if (
            effect.disabled ||
            effect.isSuppressed ||
            timing?.durationType !== 'ownerTurns' ||
            timing.expiresOn !== phase ||
            !Number.isFinite(Number(timing.remaining))
        )
            continue
        const remaining = Number(timing.remaining) - 1
        const parent = effect.parent || actor
        if (phase === 'turnEnd' && effect.hasDotChanges) {
            for (const change of effect.dotChanges || [])
                actions.push(() => IlarisActiveEffect.applyDotDamage(actor, change, effect))
        }
        if (remaining > 0)
            add(updates, parent, { _id: effect.id, 'system.ilarisTiming.remaining': remaining })
        else {
            if (
                effect.flags?.ilaris?.summonedTokenId ||
                effect.flags?.ilaris?.summonedItemId ||
                effect.flags?.ilaris?.sourceType === 'spellSphereMarker'
            )
                cleanup.push(() => expireEffect(actor, effect, { naturalExpiry: true }))
            else add(deletes, parent, effect.id)
            messages.push(() =>
                ChatMessage.create({
                    content:
                        '<p><strong>' +
                        effect.name +
                        '</strong> auf ' +
                        actor.name +
                        ' ist ausgelaufen.</p>',
                }),
            )
        }
    }
    const conditions = planConditionSourcesForCombatant(combatant, phase)
    for (const update of conditions.updates) add(updates, actor, update)
    for (const id of conditions.deletions) add(deletes, actor, id)
    for (const [parent, entries] of updates)
        actions.push(() => parent.updateEmbeddedDocuments('ActiveEffect', entries))
    for (const [parent, ids] of deletes)
        actions.push(() => parent.deleteEmbeddedDocuments('ActiveEffect', ids))
    actions.push(...cleanup)
    for (const source of conditions.completions) {
        actions.push(() => applyConditionSourceCompletion(actor, source))
        actions.push(() => announceConditionSourceCompletion(actor, source))
    }
    return [...actions, ...messages]
}

async function runTransition(combat, prior, current, state, key) {
    let progress = state.transitions.get(key)
    if (!progress) {
        progress = { phases: [], index: 0 }
        const previous = combatantForHistory(combat, prior)
        const next = combatantForHistory(combat, current)
        if (previous) progress.phases.push({ combatant: previous, phase: 'turnEnd' })
        if (next) progress.phases.push({ combatant: next, phase: 'turnStart' })
        state.transitions.set(key, progress)
    }
    while (progress.index < progress.phases.length) {
        const phase = progress.phases[progress.index]
        if (!phase.actions) {
            phase.actions = []
            if (phase.phase === 'turnEnd')
                phase.actions.push(...planPhysicalExertionForPhase(phase.combatant.actor))
            if (phase.phase === 'turnStart') {
                phase.actions.push(() => reduceWeaponEnchantmentsForCombatant(phase.combatant))
            }
            phase.actions.push(...planOwnerPhase(phase.combatant, phase.phase))
            phase.index = 0
        }
        while (phase.index < phase.actions.length) {
            await phase.actions[phase.index]()
            phase.index++
        }
        progress.index++
    }
    progress.done = true
}

async function drainTransitions(combat, state) {
    while (state.pending.length) {
        const event = state.pending[0]
        if (event.backward) {
            if (state.lastRewind !== event.key) {
                state.transitions.clear()
                state.lastRewind = event.key
            }
        } else {
            state.lastRewind = null
            if (!state.transitions.get(event.key)?.done)
                await runTransition(combat, event.prior, event.current, state, event.key)
        }
        state.pending.shift()
    }
}

function scheduleTransitions(combat, state) {
    const result = state.queue.then(() => drainTransitions(combat, state))
    state.queue = result.catch((error) => {
        Hooks.onError?.('Ilaris.combatTurnChange', error, {
            msg: 'Kampfrunden-Effekte konnten nicht vollständig verarbeitet werden. Beim nächsten Zug wird erneut versucht.',
            log: 'error',
            notify: 'error',
        })
    })
    return result
}

// A GM macro can retry the last failed transition even if combat does not advance.
export function retryCombatTurnTransitions(combat) {
    const state = transitionStates.get(combat)
    if (!state || !isAuthoritativeGM()) return Promise.resolve()
    return scheduleTransitions(combat, state)
}

Hooks.on('combatTurnChange', (combat, prior, current) => {
    if (!isAuthoritativeGM() || !combat.started) return
    const forward = isForwardTurn(prior, current)
    const backward = isForwardTurn(current, prior)
    if (!forward && !backward) return
    let state = transitionStates.get(combat)
    if (!state) {
        state = { queue: Promise.resolve(), transitions: new Map(), pending: [] }
        transitionStates.set(combat, state)
    }
    const key = JSON.stringify([
        prior?.round,
        prior?.turn,
        prior?.combatantId,
        current?.round,
        current?.turn,
        current?.combatantId,
    ])
    if (state.pending.at(-1)?.key !== key) state.pending.push({ key, prior, current, backward })
    return scheduleTransitions(combat, state)
})

console.log('Ilaris | Combat turn effect timing hooks registered')
