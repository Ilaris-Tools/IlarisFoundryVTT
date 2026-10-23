import {
    DEFAULT_SIDE_EFFECT_DEFINITIONS,
    normalizeSideEffectDefinition,
    validateSideEffectDefinitions,
    resolveSideEffectSelection,
    itemReferencesSideEffect,
} from '../side-effect-definitions.js'
import { resetDefaultSideEffectsAndMappings } from '../default-side-effect-reset.js'

describe('side-effect definitions', () => {
    it('keeps six historical IDs with known behavior kinds', () => {
        expect(DEFAULT_SIDE_EFFECT_DEFINITIONS.map((entry) => entry.id)).toEqual([
            'nachbrennen',
            'erfrieren',
            'ertraenken',
            'fesseln',
            'niederschmettern',
            'zurueckstossen',
        ])
        expect(
            DEFAULT_SIDE_EFFECT_DEFINITIONS.every((entry) => entry.behaviorKind === entry.id),
        ).toBe(true)
    })

    it('accepts a custom label and ID only for an implemented behavior', () => {
        const alias = normalizeSideEffectDefinition({
            id: 'glut',
            label: 'Glut',
            attribute: 'MU',
            behaviorKind: 'nachbrennen',
        })
        expect(alias).toMatchObject({ id: 'glut', attribute: 'MU', behaviorKind: 'nachbrennen' })
        expect(() =>
            normalizeSideEffectDefinition({
                id: 'extra',
                label: 'Extra',
                attribute: 'KO',
                behaviorKind: 'extra',
            }),
        ).toThrow()
    })

    it('rejects duplicate labels, duplicate IDs, and invalid keys', () => {
        const defs = [
            ...DEFAULT_SIDE_EFFECT_DEFINITIONS,
            { id: 'glut', label: 'nachbrennen', attribute: 'KO', behaviorKind: 'nachbrennen' },
        ]
        expect(() => validateSideEffectDefinitions(defs)).toThrow(/Anzeigename/)
        expect(() =>
            normalizeSideEffectDefinition({
                id: 'Glut 2',
                label: 'Glut',
                attribute: 'KO',
                behaviorKind: 'nachbrennen',
            }),
        ).toThrow(/Key/)
    })

    it('resolves visible labels to stable IDs, rejects unknown text, and preserves an unchanged orphan', () => {
        expect(resolveSideEffectSelection('Nachbrennen', DEFAULT_SIDE_EFFECT_DEFINITIONS)).toBe(
            'nachbrennen',
        )
        expect(() =>
            resolveSideEffectSelection('Beliebiger Text', DEFAULT_SIDE_EFFECT_DEFINITIONS),
        ).toThrow(/Nebeneffekt/)
        expect(
            resolveSideEffectSelection(
                'Unbekannter Nebeneffekt (alt)',
                DEFAULT_SIDE_EFFECT_DEFINITIONS,
                'alt',
            ),
        ).toBe('alt')
    })

    it('finds references in base and named spell-form pre-effects', () => {
        expect(
            itemReferencesSideEffect(
                {
                    system: {
                        preEffects: [{ elementalSideEffectIds: ['nachbrennen'] }],
                    },
                },
                'nachbrennen',
            ),
        ).toBe(true)
        expect(
            itemReferencesSideEffect(
                {
                    system: {
                        spellModifications: [
                            { preEffects: [{ elementalSideEffectIds: ['glut'] }] },
                        ],
                    },
                },
                'glut',
            ),
        ).toBe(true)
        expect(itemReferencesSideEffect({ system: { preEffects: [] } }, 'glut')).toBe(false)
    })

    it('restores changed and missing built-in definitions while preserving custom definitions', () => {
        const custom = {
            id: 'glut',
            label: 'Glut',
            attribute: 'MU',
            behaviorKind: 'nachbrennen',
        }
        const definitions = [
            { ...DEFAULT_SIDE_EFFECT_DEFINITIONS[0], label: 'Brennend', attribute: 'MU' },
            ...DEFAULT_SIDE_EFFECT_DEFINITIONS.slice(2),
            custom,
        ]
        const original = structuredClone(definitions)

        const result = resetDefaultSideEffectsAndMappings(definitions, [])

        expect(result.sideEffectDefinitions).toEqual([
            DEFAULT_SIDE_EFFECT_DEFINITIONS[0],
            ...DEFAULT_SIDE_EFFECT_DEFINITIONS.slice(2),
            custom,
            DEFAULT_SIDE_EFFECT_DEFINITIONS[1],
        ])
        expect(definitions).toEqual(original)
        expect(result.sideEffectDefinitions.find((entry) => entry.id === 'glut')).toEqual(custom)
    })

    it('rejects a duplicate default label without altering either input registry', () => {
        const definitions = [
            { ...DEFAULT_SIDE_EFFECT_DEFINITIONS[0], label: 'Brennend' },
            ...DEFAULT_SIDE_EFFECT_DEFINITIONS.slice(1),
            { id: 'glut', label: 'Nachbrennen', attribute: 'MU', behaviorKind: 'nachbrennen' },
        ]
        const types = [{ value: 'FEUER', behavior: { elementalSideEffect: 'glut' } }]
        const before = structuredClone({ definitions, types })

        expect(() => resetDefaultSideEffectsAndMappings(definitions, types)).toThrow(
            /Anzeigename Nachbrennen/,
        )
        expect({ definitions, types }).toEqual(before)
    })
})
