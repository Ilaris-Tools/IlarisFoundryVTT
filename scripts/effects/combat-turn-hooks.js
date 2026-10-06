/**
 * Owner-scoped turn timing hooks for Ilaris ActiveEffects.
 *
 * ## Architecture
 *
 * Effects with system.ilarisTiming.durationType === 'ownerTurns' are decremented
 * only on the owning combatant's turn. Core duration processing is suppressed for
 * these effects via IlarisActiveEffect.isExpiryEvent / updateDuration overrides.
 *
 * Two expiry modes (system.ilarisTiming.expiresOn):
 *
 *   turnStart — deleted immediately at the START of the owner's turn
 *               when remaining reaches 0. Handled entirely in
 *               reduceEffectDurationForCombatant.
 *
 *   turnEnd   — the effect still applies during the owner's current turn.
 *               Decrement and possible deletion are DEFERRED until the NEXT
 *               combatant's turn begins. This uses a two-phase flow:
 *
 *     Phase 1 (combatTurn / combatRound):
 *       reduceEffectDurationForCombatant computes newRemaining = remaining - 1
 *       but does NOT persist it. Instead it sets a flag:
 *         _pendingExpiry        → newRemaining <= 0 (will be deleted in Phase 2)
 *         _pendingDurationChange → newRemaining > 0  (will be decremented in Phase 2)
 *
 *     Phase 2 (updateCombat):
 *       When the combat turn index changes, all combatants are scanned for
 *       turnEnd effects with _pendingExpiry or _pendingDurationChange flags.
 *       The actual decrement (remaining - 1) or deletion happens here.
 *
 * ## Hooks used
 *
 *   combatTurn   — fires when the active turn changes. Decrements turnStart
 *                  effects immediately; flags turnEnd effects for Phase 2.
 *
 *   combatRound  — fires when the round advances. The last combatant in a round
 *                  may not receive a combatTurn event before the round rolls
 *                  over, so we also process them here.
 *
 *   updateCombat — Phase 2 for turnEnd effects. Scans all combatants for
 *                  flagged effects and applies the deferred decrement/expiry.
 */

import { IlarisActiveEffect } from './active-effect.js'
import { reduceConditionSourcesForCombatant } from './status-conditions.js'
import { reduceWeaponEnchantmentsForCombatant } from './pre-effects/weapon-enchantments.js'
import { detonateSpellSphere } from './pre-effects/spell-spheres.js'
import { advancePhysicalExertionForPhase } from './physical-exertion-effects.js'

// Transient turn windows intentionally avoid mutating infinite Zone timing.
const pendingInfiniteDotTicks = new Set()
const countedPhysicalExertionPhases = new WeakMap()

function isAuthoritativeGM() {
    if (!game.user?.isGM) return false
    if (!game.users) return true
    const firstActiveGM = Array.from(game.users.values?.() || game.users).find(
        (user) => user.isGM && user.active,
    )
    return firstActiveGM?.id === game.user.id
}

function infiniteDotKey(actor, effect) {
    return `${actor?.uuid || actor?.id || ''}:${effect?.uuid || effect?.id || ''}`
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

export async function expireEffect(actor, effect, { naturalExpiry = false } = {}) {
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

Hooks.on('combatTurn', async (combat, updateData, updateOptions) => {
    // Only one active GM processes owner-turn effects across connected clients.
    if (!isAuthoritativeGM()) return
    // Only decrement on forward combat progression
    if (updateOptions?.direction === -1) return

    const combatant = combat.combatants.get(combat.turns[updateData.turn]._id)
    await reduceEffectDurationForCombatant(combatant)
    await reduceWeaponEnchantmentsForCombatant(combatant)
    await reduceConditionSourcesForCombatant(combatant, 'turnStart')
})

/**
 * Handles the last combatant in a round. When the round ends and wraps back to
 * the first combatant, the last combatant's combatTurn may not fire separately,
 * so we process them here to ensure their effects are evaluated.
 */
Hooks.on('combatRound', async (combat, updateData, updateOptions) => {
    if (!isAuthoritativeGM()) return
    if (updateOptions?.direction === -1) return

    // NOTE: combat.current reflects the round that just ended, not the previous.
    // This is expected V14 behavior — combat.current is updated before the hook fires.
    const combatant = combat.combatants.get(combat.turns[updateData.turn]._id)
    await reduceEffectDurationForCombatant(combatant)
    await reduceWeaponEnchantmentsForCombatant(combatant)
    await reduceConditionSourcesForCombatant(combatant, 'turnStart')
})

/**
 * Phase 2 for turnEnd effects: applies the deferred remaining decrement or
 * deletion that was flagged by reduceEffectDurationForCombatant in Phase 1.
 */
export async function processPendingTurnEndEffects(combat) {
    for (const combatant of combat.combatants) {
        const actor = combatant.actor
        if (!actor) continue

        const turnEndEffects = ownedTimedEffects(actor).filter(
            (e) =>
                e.system?.ilarisTiming?.expiresOn === 'turnEnd' &&
                (e.system?.ilarisTiming?._pendingExpiry ||
                    e.system?.ilarisTiming?._pendingDurationChange),
        )
        for (const effect of turnEndEffects) {
            if (
                effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                !isEffectStillEmbedded(actor, effect)
            )
                continue
            const timing = effect.system.ilarisTiming
            // @issue See DOUBLE_DECREMENT above — remaining was not updated in Phase 1.
            const newRemaining = timing.remaining - 1

            // Apply DOT damage at end of owner's turn (after flagging)
            if (effect.hasDotChanges) {
                for (const change of effect.dotChanges) {
                    await IlarisActiveEffect.applyDotDamage(actor, change, effect)
                }
            }

            if (newRemaining <= 0) {
                await expireEffect(actor, effect, { naturalExpiry: true })
                ChatMessage.create({
                    content: `<p><strong>${effect.name}</strong> auf ${actor.name} ist ausgelaufen.</p>`,
                })
            } else {
                await effect.update({
                    'system.ilarisTiming.remaining': newRemaining,
                    'system.ilarisTiming._pendingDurationChange': false,
                })
            }
        }
        await reduceConditionSourcesForCombatant(combatant, 'turnEnd')
    }
}

function isForwardTurn(previous, current) {
    if (!Number.isInteger(current?.round) || current.round < 1) return false
    if (!Number.isInteger(current?.turn) || current.turn < 0) return false
    if (!Number.isInteger(previous?.round)) return current.round === 1 && current.turn === 0
    if (current.round !== previous.round) return current.round > previous.round
    return current.turn > previous.turn
}

/** Count the new combatant's own initiative phase once before deferred effect expiry. */
export async function processPhysicalExertionPhase(combat) {
    if (!combat?.started || !isForwardTurn(combat.previous, combat.current)) return

    const combatant = combat.turns?.[combat.current.turn]
    if (!combatant?.actor) return

    let counted = countedPhysicalExertionPhases.get(combat)
    if (!counted) {
        counted = new Set()
        countedPhysicalExertionPhases.set(combat, counted)
    }
    const phase = `${combat.current.round}:${combatant.id}`
    if (counted.has(phase)) return
    counted.add(phase)
    try {
        await advancePhysicalExertionForPhase(combatant.actor)
    } catch (error) {
        counted.delete(phase)
        throw error
    }
}

Hooks.on('updateCombat', async (combat, changed, _options, _userId) => {
    if (!isAuthoritativeGM()) return
    if (!changed || !('turn' in changed)) return
    await processPhysicalExertionPhase(combat)
    await processPendingTurnEndEffects(combat)
})

/** Resolve each transient infinite Zone DOT window once at owner-turn end. */
export async function applyPendingInfiniteDotTicks(combat) {
    for (const combatant of combat.combatants) {
        const actor = combatant.actor
        if (!actor) continue
        for (const effect of actor.appliedEffects) {
            const key = infiniteDotKey(actor, effect)
            if (!pendingInfiniteDotTicks.has(key)) continue
            pendingInfiniteDotTicks.delete(key)
            for (const change of effect.dotChanges || [])
                await IlarisActiveEffect.applyDotDamage(actor, change, effect)
        }
    }
}

Hooks.on('updateCombat', async (combat, changed, _options, _userId) => {
    if (!isAuthoritativeGM() || !changed || !('turn' in changed)) return
    await applyPendingInfiniteDotTicks(combat)
})

/**
 * Phase 1: evaluates timing for a single combatant's Ilaris-timed effects.
 *
 * For turnStart: decrements remaining immediately. Deletes if <= 0.
 *
 * For turnEnd: computes newRemaining = remaining - 1 but does NOT persist it.
 *   Instead sets _pendingExpiry or _pendingDurationChange flag for Phase 2
 *   (updateCombat hook) to handle the actual update.
 */
export async function reduceEffectDurationForCombatant(combatant) {
    const actor = combatant?.actor
    if (!actor) return

    for (const effect of actor.appliedEffects.filter(
        (entry) =>
            !entry.disabled &&
            !entry.isSuppressed &&
            entry.system?.ilarisTiming?.durationType === 'infinite' &&
            entry.hasDotChanges,
    ))
        pendingInfiniteDotTicks.add(infiniteDotKey(actor, effect))

    const effects = ownedTimedEffects(actor).filter(
        (e) =>
            !e.disabled && !e.isSuppressed && e.system?.ilarisTiming?.durationType === 'ownerTurns',
    )

    for (const effect of effects) {
        const timing = effect.system.ilarisTiming
        const newRemaining = timing.remaining - 1

        if (timing.expiresOn === 'turnStart') {
            if (newRemaining <= 0) {
                await expireEffect(actor, effect)
                ChatMessage.create({
                    content: `<p><strong>${effect.name}</strong> auf ${actor.name} ist ausgelaufen.</p>`,
                })
            } else {
                await effect.update({ 'system.ilarisTiming.remaining': newRemaining })
            }
        } else if (timing.expiresOn === 'turnEnd') {
            // Flag for Phase 2 — actual decrement/expiry happens in updateCombat.
            await effect.update({
                'system.ilarisTiming._pendingDurationChange': newRemaining > 0,
                'system.ilarisTiming._pendingExpiry': newRemaining <= 0,
            })
        }
    }
}

console.log('Ilaris | Combat turn effect timing hooks registered')
