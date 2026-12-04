import {
    IlarisGameSettingNames,
    ConfigureGameSettingsCategories,
} from '../settings/configure-game-settings.model.js'
import { targetFromMainAttributePath } from './utils/ilaris-modifier-constants.js'
import {
    isSupportedDotHealthKey,
    resolveDotDamageType,
} from '../combat/dialogs/shared-dialog-helpers.js'

/**
 * Custom ActiveEffect class for Ilaris system
 * Handles formula resolution in effect values with @ references
 *
 * DOT (Damage Over Time) Usage:
 * - Use the registered change type "dot".
 * - Target an exact wound or exhaustion health key.
 * - Set the value to a damage amount or dice formula and configure a matching damage type.
 */
export class IlarisActiveEffect extends ActiveEffect {
    /**
     * Direct native main-attribute changes are legacy data. Applying them
     * changes prepared attributes and can cascade into GS, carry capacity, or
     * other derived values. New effects are redirected by the config and
     * Pre-Effect processors; existing ones are safely ignored here.
     * @override
     */
    shouldApplyChange(change, options) {
        if (targetFromMainAttributePath(change?.key)) return false
        return super.shouldApplyChange(change, options)
    }

    /**
     * Resolves a formula string containing @ references using actor roll data
     * @param {string} formula - The formula string to resolve
     * @param {Object} actor - The actor to get roll data from
     * @returns {string|null} The resolved numeric value as a string, or null if resolution fails
     */
    resolveFormulaValue(formula, actor) {
        try {
            const rollData = actor.getRollData()
            const roll = new Roll(formula, rollData)
            roll.evaluateSync()

            // Use Roll.safeEval on the resolved formula to get the numeric result
            const resolvedValue = Roll.safeEval(roll.formula)

            console.log(
                `✓ Resolved effect formula: ${formula} → ${roll.formula} = ${resolvedValue}`,
            )

            return String(resolvedValue)
        } catch (error) {
            console.warn(`✗ Failed to resolve effect formula: ${formula}`, error)
            return null
        }
    }

    /**
     * Updates actor HP values when WS is modified and LEP system is enabled
     * @param {Object} actor - The actor to update
     * @param {string} changeKey - The key of the change being applied
     */
    recalculateHpIfNeeded(actor, changeKey) {
        if (changeKey !== 'system.abgeleitete.ws') {
            return
        }

        const useLepSystem = game.settings.get(
            ConfigureGameSettingsCategories.Ilaris,
            IlarisGameSettingNames.lepSystem,
        )

        if (useLepSystem) {
            actor.system.gesundheit.hp.max = actor.system.abgeleitete.ws
            actor.system.gesundheit.hp.value = actor.system.abgeleitete.ws
        }
    }

    /**
     * Get all DOT (Damage Over Time) effects from an actor
     * DOT effects are identified by:
     * - Change type "dot"
     * - Exact wound or exhaustion health key
     * @param {Actor} actor - The actor to check
     * @returns {Array} Array of {effect, change} objects with DOT mode
     */
    static getDotEffects(actor) {
        if (!actor) return []

        const dotEffects = []
        // Use .contents to iterate over the effects collection properly
        const effects = actor.appliedEffects || []

        console.log(`Checking actor ${actor.name} for DOT effects`, effects)
        for (const effect of effects) {
            if (effect.disabled || effect.isSuppressed) continue

            for (const change of effect.changes ?? []) {
                if (change.type === 'dot' && isSupportedDotHealthKey(change.key)) {
                    dotEffects.push({ effect, change })
                }
            }
        }
        return dotEffects
    }

    /**
     * Apply a DOT effect to an actor (called from combat hook)
     * @param {Actor} actor - The actor to apply DOT to
     * @param {Object} change - The change object with DOT configuration
     * @returns {Promise<void>}
     */
    static async applyDotDamage(actor, change, effect) {
        const configuredDamageType = effect?.flags?.ilaris?.dotDamageTypes?.find(
            (entry) => entry.key === change?.key,
        )?.damageType
        const resolvedDamageType = resolveDotDamageType(change?.key, configuredDamageType)
        if (!resolvedDamageType.valid) {
            console.warn(`Ilaris | ${resolvedDamageType.error}`)
            ui?.notifications?.warn(resolvedDamageType.error)
            return
        }

        let roll
        try {
            roll = new Roll(
                String(change.value || '').replace(/[Ww]/g, 'd'),
                actor.getRollData?.() || {},
            )
            await roll.evaluate()
            if (!Number.isFinite(roll.total)) throw new TypeError('DOT roll total is not finite')
        } catch (error) {
            console.warn('Ilaris | DOT formula is invalid:', change?.value, error)
            ui?.notifications?.warn(
                'Der Schaden-ueber-Zeit-Wert ist ungueltig und wurde nicht angewendet.',
            )
            return
        }
        const { _applyDamageDirectly } = await import('../combat/dialogs/shared-dialog-helpers.js')
        await _applyDamageDirectly(
            actor,
            roll.total,
            resolvedDamageType.damageType,
            false,
            ChatMessage.getSpeaker({ actor }),
        )
        const effectName = foundry.utils.escapeHTML(effect?.name || 'Schaden über Zeit')
        const actorName = foundry.utils.escapeHTML(actor.name)
        const damageTypeLabel = foundry.utils.escapeHTML(resolvedDamageType.label)
        await ChatMessage.create({
            speaker: ChatMessage.getSpeaker({ actor }),
            content: `<div class="ilaris-chat-card">
                <h3>${effectName}</h3>
                <p>Schadenswurf für ${actorName}: ${roll.total} Schaden (${damageTypeLabel}).</p>
            </div>`,
        })
    }

    /**
     * Does this effect have any DOT (type === "dot") changes?
     * @returns {boolean}
     */
    get hasDotChanges() {
        return (this.changes ?? []).some((c) => c.type === 'dot')
    }

    /**
     * All DOT changes on this effect.
     * @returns {Array<{key: string, mode: number, value: string, type: string, priority: number, phase: string}>}
     */
    get dotChanges() {
        return (this.changes ?? []).filter((c) => c.type === 'dot')
    }

    /**
     * Override apply method to resolve formulas with @ references before applying
     * @override
     */
    apply(actor, change) {
        if (targetFromMainAttributePath(change?.key)) return {}

        // If change value contains @ references, resolve it as a formula
        if (typeof change.value === 'string' && change.value.includes('@')) {
            const resolvedValue = this.resolveFormulaValue(change.value, actor)

            if (resolvedValue !== null) {
                // Create a modified change with the resolved numeric value
                const modifiedChange = {
                    ...change,
                    value: resolvedValue,
                }
                const result = super.apply(actor, modifiedChange)
                this.recalculateHpIfNeeded(actor, change.key)
                return result
            }
        }

        const result = super.apply(actor, change)
        this.recalculateHpIfNeeded(actor, change.key)
        return result
    }

    /**
     * Prevent core from expiring Ilaris-timed effects.
     * Owner-scoped expiry is handled by combat-turn-hooks.js instead.
     * @override
     */
    isExpiryEvent(event, context) {
        // Condition sources have their own owner-phase timing in the condition
        // ledger. Their shared ActiveEffect is deliberately durationless, so it
        // must never enter Foundry's duration registry (whose context is optional).
        if (
            this.system?.ilarisTiming?.durationType === 'ownerTurns' ||
            this.system?.ilarisCondition
        )
            return false
        return super.isExpiryEvent(event, context)
    }

    /**
     * Return Foundry's derived duration record so the v14 ActiveEffect registry
     * remains valid. isExpiryEvent above prevents native expiry; Ilaris owns the
     * owner-turn counter in system.ilarisTiming.
     * @override
     */
    updateDuration(context = {}) {
        // Foundry v14 documents this context as optional. Supplying the empty
        // object keeps durationless ledger effects out of the combat-duration
        // path when Foundry refreshes them without contextual turn data.
        return super.updateDuration(context)
    }
}
