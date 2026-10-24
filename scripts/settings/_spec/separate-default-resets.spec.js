import { DEFAULT_DAMAGE_TYPES } from '../damage-types.js'
import { DEFAULT_SIDE_EFFECT_DEFINITIONS } from '../side-effect-definitions.js'
import {
    resetPresentSideEffects,
    restoreMissingSideEffects,
    resetPresentDamageTypes,
    restoreMissingDamageTypes,
    missingDefaultSideEffectDependencies,
} from '../default-side-effect-reset.js'

describe('separate default registry actions', () => {
    const customEffect = { id: 'glut', label: 'Glut', attribute: 'MU', behaviorKind: 'nachbrennen' }
    const customType = { value: 'GLUT', label: 'Glut', behavior: { elementalSideEffect: 'glut' } }

    it('resets present side effects completely but does not restore deleted ones', () => {
        const input = [
            { ...DEFAULT_SIDE_EFFECT_DEFINITIONS[0], label: 'Brand', attribute: 'MU' },
            customEffect,
        ]
        const original = structuredClone(input)
        const result = resetPresentSideEffects(input)
        expect(result).toEqual([DEFAULT_SIDE_EFFECT_DEFINITIONS[0], customEffect])
        expect(resetPresentSideEffects(result)).toEqual(result)
        expect(input).toEqual(original)
    })

    it('restores only missing side effects after present entries and rejects duplicate labels', () => {
        const input = [{ ...DEFAULT_SIDE_EFFECT_DEFINITIONS[0], label: 'Brand' }, customEffect]
        const result = restoreMissingSideEffects(input)
        expect(result.slice(0, 2)).toEqual(input)
        expect(result.slice(2)).toEqual(DEFAULT_SIDE_EFFECT_DEFINITIONS.slice(1))
        expect(restoreMissingSideEffects(result)).toEqual(result)
        const conflict = [
            { ...DEFAULT_SIDE_EFFECT_DEFINITIONS[0], label: 'Brand' },
            { ...customEffect, label: 'Nachbrennen' },
        ]
        expect(() => resetPresentSideEffects(conflict)).toThrow(/Anzeigename Nachbrennen/)
        expect(conflict[0].label).toBe('Brand')
    })

    it('resets all fields of present built-in damage types, keeping custom entries and missing defaults', () => {
        const fire = {
            ...DEFAULT_DAMAGE_TYPES.find((type) => type.value === 'FEUER'),
            label: 'Flamme',
            behavior: { healing: true, elementalSideEffect: 'fesseln' },
        }
        const input = [fire, customType]
        const original = structuredClone(input)
        const result = resetPresentDamageTypes(input)
        expect(result).toEqual([
            DEFAULT_DAMAGE_TYPES.find((type) => type.value === 'FEUER'),
            customType,
        ])
        expect(resetPresentDamageTypes(result)).toEqual(result)
        expect(input).toEqual(original)
    })

    it('restores only missing damage types, preserving a rebound FEUER', () => {
        const fire = {
            ...DEFAULT_DAMAGE_TYPES.find((type) => type.value === 'FEUER'),
            behavior: { elementalSideEffect: 'fesseln' },
        }
        const result = restoreMissingDamageTypes([fire, customType])
        expect(result.slice(0, 2)).toEqual([fire, customType])
        expect(result.slice(2)).toEqual(
            DEFAULT_DAMAGE_TYPES.filter((type) => type.value !== 'FEUER'),
        )
        expect(restoreMissingDamageTypes(result)).toEqual(result)
    })

    it('reports missing standard definitions without preventing a damage reset', () => {
        const fire = DEFAULT_DAMAGE_TYPES.find((type) => type.value === 'FEUER')
        const dependencies = missingDefaultSideEffectDependencies([fire], [])
        expect(dependencies).toEqual([
            {
                damageType: 'Feuer',
                damageTypeKey: 'FEUER',
                sideEffect: 'Nachbrennen',
                sideEffectKey: 'nachbrennen',
            },
        ])
        expect(resetPresentDamageTypes([fire])).toEqual([fire])
    })

    it('rejects duplicate damage keys before replacing the staged registry', () => {
        const duplicate = [
            DEFAULT_DAMAGE_TYPES[0],
            { ...DEFAULT_DAMAGE_TYPES[0], label: 'Anderer Name' },
        ]
        const original = structuredClone(duplicate)
        expect(() => resetPresentDamageTypes(duplicate)).toThrow(/bereits vorhanden/)
        expect(duplicate).toEqual(original)
    })
})
