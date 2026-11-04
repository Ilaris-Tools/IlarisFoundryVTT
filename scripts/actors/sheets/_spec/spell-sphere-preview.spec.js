import { buildSpellSpherePreviewGeometry } from '../spell-sphere-preview.js'

describe('spell sphere preview geometry', () => {
    const state = { diceCount: 5, profile: { stepDistance: 1.5 } }
    const scene = { id: 'scene-1', grid: { size: 100, distance: 2 } }
    const token = { getCenterPoint: jest.fn(() => ({ x: 250, y: 350 })) }

    beforeEach(() => token.getCenterPoint.mockClear())

    test('converts the stored blast radius to pixels and preserves the token center', () => {
        expect(buildSpellSpherePreviewGeometry({ state, scene, token })).toEqual({
            x: 250,
            y: 350,
            radius: 375,
        })
        expect(token.getCenterPoint).toHaveBeenCalledTimes(1)
    })

    test('uses the changed token position when deriving its center', () => {
        const position = { x: 400, y: 500 }
        buildSpellSpherePreviewGeometry({ state, scene, token, position })
        expect(token.getCenterPoint).toHaveBeenCalledWith(position)
    })

    test.each([
        [{ ...scene, grid: { size: 0, distance: 1 } }, token, state],
        [{ ...scene, grid: { size: 100, distance: 0 } }, token, state],
        [scene, null, state],
        [scene, token, { diceCount: 0, profile: { stepDistance: 1 } }],
        [scene, token, { diceCount: 5, profile: { stepDistance: Number.NaN } }],
    ])(
        'returns no geometry for invalid scene, token, or sphere profile',
        (inputScene, inputToken, inputState) => {
            expect(
                buildSpellSpherePreviewGeometry({
                    state: inputState,
                    scene: inputScene,
                    token: inputToken,
                }),
            ).toBeNull()
        },
    )
})
