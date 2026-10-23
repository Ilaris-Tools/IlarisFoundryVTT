import { DEFAULT_DAMAGE_TYPES } from './damage-types.js'
import {
    DEFAULT_SIDE_EFFECT_DEFINITIONS,
    validateSideEffectDefinitions,
} from './side-effect-definitions.js'

/** Restore built-in definitions and bindings while retaining world-specific entries. */
export function resetDefaultSideEffectsAndMappings(sideEffectDefinitions = [], damageTypes = []) {
    const defaultsById = new Map(
        DEFAULT_SIDE_EFFECT_DEFINITIONS.map((definition) => [definition.id, definition]),
    )
    const configuredIds = new Set(sideEffectDefinitions.map((definition) => definition.id))
    const restoredDefinitions = [
        ...sideEffectDefinitions.map((definition) =>
            defaultsById.has(definition.id) ? { ...defaultsById.get(definition.id) } : definition,
        ),
        ...DEFAULT_SIDE_EFFECT_DEFINITIONS.filter(
            (definition) => !configuredIds.has(definition.id),
        ),
    ]

    // A custom entry may already use a restored label. Reject before returning either registry.
    validateSideEffectDefinitions(restoredDefinitions)

    const defaultElementalTypes = new Map(
        DEFAULT_DAMAGE_TYPES.filter((type) => type.behavior.elementalSideEffect).map((type) => [
            type.value,
            type.behavior,
        ]),
    )
    const restoredDamageTypes = damageTypes.map((type) => {
        const defaultBehavior = defaultElementalTypes.get(type.value)
        if (!defaultBehavior) return type
        return {
            ...type,
            behavior: {
                ...type.behavior,
                elementalSideEffect: defaultBehavior.elementalSideEffect,
                elementalSideEffectAttribute: defaultBehavior.elementalSideEffectAttribute,
            },
        }
    })

    return { sideEffectDefinitions: restoredDefinitions, damageTypes: restoredDamageTypes }
}
