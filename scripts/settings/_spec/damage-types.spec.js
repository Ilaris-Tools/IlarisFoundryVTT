import {
    DEFAULT_DAMAGE_TYPES,
    normalizeDamageType,
    prepareDamageTypeRows,
    serializeDefaultDamageTypes,
    validateDamageTypeKey,
    restoreMissingDefaultSideEffects,
    getMappedSideEffectDamageTypes,
} from '../damage-types.js'
import { ELEMENTAL_SIDE_EFFECTS } from '../../effects/elemental-side-effects.js'
import { DEFAULT_SIDE_EFFECT_DEFINITIONS } from '../side-effect-definitions.js'
import { resetDefaultSideEffectsAndMappings } from '../default-side-effect-reset.js'

describe('damage-type defaults and editing', () => {
    it('validates unique technical keys and repairs missing defaults without replacing custom choices', () => {
        expect(() => validateDamageTypeKey('FEUER', DEFAULT_DAMAGE_TYPES, 'FEUER')).not.toThrow()
        expect(() => validateDamageTypeKey('A B', DEFAULT_DAMAGE_TYPES)).toThrow(/Key/)
        expect(() => validateDamageTypeKey('PROFAN', DEFAULT_DAMAGE_TYPES)).toThrow(/bereits/)
        const custom = DEFAULT_DAMAGE_TYPES.map((type) => ({
            ...type,
            behavior: { ...type.behavior },
        }))
        custom.find((type) => type.value === 'FEUER').behavior.elementalSideEffect = null
        custom.find((type) => type.value === 'EIS').behavior.elementalSideEffect = 'nachbrennen'
        const repaired = restoreMissingDefaultSideEffects(custom)
        expect(repaired.find((type) => type.value === 'FEUER').behavior.elementalSideEffect).toBe(
            'nachbrennen',
        )
        expect(repaired.find((type) => type.value === 'EIS').behavior.elementalSideEffect).toBe(
            'nachbrennen',
        )
        expect(
            custom.find((type) => type.value === 'FEUER').behavior.elementalSideEffect,
        ).toBeNull()
        expect(
            getMappedSideEffectDamageTypes(repaired, { nachbrennen: { label: 'Nachbrennen' } }).map(
                (type) => type.value,
            ),
        ).toEqual(['FEUER', 'EIS'])
        expect(
            getMappedSideEffectDamageTypes(
                [{ value: 'INVALID', behavior: { elementalSideEffect: 'toString' } }],
                {},
            ),
        ).toEqual([])
    })
    it('prepares all default rows with separate behavior chips and six localized elemental effects', () => {
        const persistedDefaults = serializeDefaultDamageTypes()
        const rows = prepareDamageTypeRows(DEFAULT_DAMAGE_TYPES, ELEMENTAL_SIDE_EFFECTS)

        expect(rows).toHaveLength(14)
        expect(rows.map((row) => row.value)).toEqual(DEFAULT_DAMAGE_TYPES.map((type) => type.value))
        expect(rows.find((row) => row.value === 'PROFAN').behaviorChips).toEqual([
            'Schaden',
            'Wunden',
        ])
        expect(rows.find((row) => row.value === 'TRUE_DAMAGE').behaviorChips).toEqual([
            'Schaden',
            'Wunden',
            'Rüstung ignorieren',
        ])
        expect(rows.find((row) => row.value === 'HEALING_EXHAUSTION').behaviorChips).toEqual([
            'Heilung',
            'Erschöpfung',
        ])
        expect(
            rows
                .filter((row) => row.sideEffectLabel)
                .map((row) => [row.sideEffectLabel, row.sideEffectAttribute]),
        ).toEqual([
            ['Nachbrennen', 'KO'],
            ['Erfrieren', 'KO'],
            ['Niederschmettern', 'KK'],
            ['Fesseln', 'GE'],
            ['Zurückstoßen', 'KK'],
            ['Ertränken', 'GE'],
        ])
        expect(serializeDefaultDamageTypes()).toBe(persistedDefaults)
        expect(rows[0]).not.toBe(DEFAULT_DAMAGE_TYPES[0])
    })

    it('keeps an unknown custom side-effect key visible without changing saved registry data', () => {
        const custom = normalizeDamageType({
            value: 'CUSTOM',
            label: 'Eigener Typ',
            elementalSideEffect: 'custom-effect',
            elementalSideEffectAttribute: 'MU',
        })
        const serialized = JSON.stringify(custom)

        expect(prepareDamageTypeRows([custom], ELEMENTAL_SIDE_EFFECTS)).toEqual([
            expect.objectContaining({
                value: 'CUSTOM',
                label: 'Eigener Typ',
                sideEffectLabel: 'Unbekannter Nebeneffekt (custom-effect)',
                sideEffectAttribute: 'MU',
            }),
        ])
        expect(JSON.stringify(custom)).toBe(serialized)
    })
    it('authors every default elemental side effect explicitly', () => {
        const expected = {
            FEUER: ['nachbrennen', 'KO'],
            EIS: ['erfrieren', 'KO'],
            WASSER: ['ertraenken', 'GE'],
            HUMUS: ['fesseln', 'GE'],
            ERZ: ['niederschmettern', 'KK'],
            LUFT: ['zurueckstossen', 'KK'],
        }
        for (const type of DEFAULT_DAMAGE_TYPES) {
            expect(type.behavior).toHaveProperty('elementalSideEffect')
            expect(type.behavior).toHaveProperty('elementalSideEffectAttribute')
            if (expected[type.value]) {
                expect([
                    type.behavior.elementalSideEffect,
                    type.behavior.elementalSideEffectAttribute,
                ]).toEqual(expected[type.value])
            } else {
                expect(type.behavior.elementalSideEffect).toBeNull()
            }
        }
    })

    it('preserves a named side effect and clears an empty editor value to null', () => {
        expect(
            normalizeDamageType({ value: 'FEUER', label: 'Feuer', elementalSideEffect: 'frost' }),
        ).toEqual(
            expect.objectContaining({
                behavior: expect.objectContaining({ elementalSideEffect: 'frost' }),
            }),
        )
        expect(
            normalizeDamageType({ value: 'FEUER', label: 'Feuer', elementalSideEffect: '  ' }),
        ).toEqual(
            expect.objectContaining({
                behavior: expect.objectContaining({ elementalSideEffect: null }),
            }),
        )
    })

    it('persists a GM-selected check attribute independently of the effect id', () => {
        expect(
            normalizeDamageType({
                value: 'LUFT',
                label: 'Luft',
                elementalSideEffect: 'zurueckstossen',
                elementalSideEffectAttribute: 'GE',
            }).behavior,
        ).toEqual(
            expect.objectContaining({
                elementalSideEffect: 'zurueckstossen',
                elementalSideEffectAttribute: 'GE',
            }),
        )
    })

    it('resets only existing elemental mappings and preserves custom data and other behavior', () => {
        const types = DEFAULT_DAMAGE_TYPES.map((type) => ({
            ...type,
            behavior: { ...type.behavior },
        })).filter((type) => type.value !== 'WASSER')
        types.find((type) => type.value === 'FEUER').behavior = {
            ...types.find((type) => type.value === 'FEUER').behavior,
            elementalSideEffect: null,
            elementalSideEffectAttribute: 'MU',
            bypassesArmor: true,
        }
        types.find((type) => type.value === 'EIS').behavior.elementalSideEffect = 'nachbrennen'
        types.find((type) => type.value === 'ERZ').label = 'Mein Erz'
        types.push({
            value: 'CUSTOM',
            label: 'Eigener Typ',
            behavior: { elementalSideEffect: 'erfrieren', healing: true },
        })
        const original = structuredClone(types)

        const result = resetDefaultSideEffectsAndMappings(DEFAULT_SIDE_EFFECT_DEFINITIONS, types)

        for (const defaultType of DEFAULT_DAMAGE_TYPES.filter(
            (type) => type.behavior.elementalSideEffect && type.value !== 'WASSER',
        )) {
            const restored = result.damageTypes.find((type) => type.value === defaultType.value)
            expect(restored.behavior).toMatchObject({
                elementalSideEffect: defaultType.behavior.elementalSideEffect,
                elementalSideEffectAttribute: defaultType.behavior.elementalSideEffectAttribute,
            })
        }
        expect(
            result.damageTypes.find((type) => type.value === 'FEUER').behavior.bypassesArmor,
        ).toBe(true)
        expect(result.damageTypes.find((type) => type.value === 'ERZ').label).toBe('Mein Erz')
        expect(result.damageTypes.find((type) => type.value === 'WASSER')).toBeUndefined()
        expect(result.damageTypes.find((type) => type.value === 'CUSTOM')).toEqual(
            types.find((type) => type.value === 'CUSTOM'),
        )
        expect(types).toEqual(original)
        expect(
            resetDefaultSideEffectsAndMappings(result.sideEffectDefinitions, result.damageTypes),
        ).toEqual(result)
    })
})
