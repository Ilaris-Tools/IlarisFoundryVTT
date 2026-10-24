import { DEFAULT_DAMAGE_TYPES, validateDamageTypeKey } from './damage-types.js'
import {
    DEFAULT_SIDE_EFFECT_DEFINITIONS,
    validateSideEffectDefinitions,
} from './side-effect-definitions.js'

const copy = (value) => structuredClone(value)

function validateDamageRegistry(types) {
    const keys = new Set()
    for (const type of types) {
        validateDamageTypeKey(type.value, [], type.value)
        if (keys.has(type.value))
            throw new Error(`Schadenstyp-Key ${type.value} ist bereits vorhanden.`)
        keys.add(type.value)
    }
    return types
}

/** Reset only built-in definitions still present in the working registry. */
export function resetPresentSideEffects(definitions = []) {
    const defaults = new Map(DEFAULT_SIDE_EFFECT_DEFINITIONS.map((item) => [item.id, item]))
    return validateSideEffectDefinitions(
        definitions.map((item) => copy(defaults.get(item.id) ?? item)),
    )
}

/** Append missing built-in definitions without changing any present entry. */
export function restoreMissingSideEffects(definitions = []) {
    const present = new Set(definitions.map((item) => item.id))
    return validateSideEffectDefinitions([
        ...definitions.map(copy),
        ...DEFAULT_SIDE_EFFECT_DEFINITIONS.filter((item) => !present.has(item.id)).map(copy),
    ])
}

/** Reset every field of each present built-in damage type. */
export function resetPresentDamageTypes(types = []) {
    const defaults = new Map(DEFAULT_DAMAGE_TYPES.map((item) => [item.value, item]))
    return validateDamageRegistry(types.map((item) => copy(defaults.get(item.value) ?? item)))
}

/** Append missing built-in types in their registered order. */
export function restoreMissingDamageTypes(types = []) {
    const present = new Set(types.map((item) => item.value))
    return validateDamageRegistry([
        ...types.map(copy),
        ...DEFAULT_DAMAGE_TYPES.filter((item) => !present.has(item.value)).map(copy),
    ])
}

/** Describe unresolved built-in mappings in the prospective damage registry. */
export function missingDefaultSideEffectDependencies(types = [], definitions = []) {
    const defined = new Set(definitions.map((item) => item.id))
    const defaults = new Map(DEFAULT_SIDE_EFFECT_DEFINITIONS.map((item) => [item.id, item]))
    return types.flatMap((type) => {
        const key = type.behavior?.elementalSideEffect
        const definition = defaults.get(key)
        return definition && !defined.has(key)
            ? [
                  {
                      damageType: type.label,
                      damageTypeKey: type.value,
                      sideEffect: definition.label,
                      sideEffectKey: key,
                  },
              ]
            : []
    })
}
