import { DEFAULT_DAMAGE_TYPES, normalizeDamageType } from '../damage-types.js'

describe('damage-type defaults and editing', () => {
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
})
