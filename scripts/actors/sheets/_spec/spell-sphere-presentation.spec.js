import { buildSpellSpherePresentation } from '../spell-sphere-presentation.js'

const state = {
    sceneId: 'scene-1',
    diceCount: 5,
    profile: { stepDistance: 1, damageType: 'FEUER' },
    spent: false,
}

describe('spell sphere sheet presentation', () => {
    test('uses the moved linked Token as the blast center', () => {
        const scene = { id: 'scene-1', name: 'Testszene', grid: { size: 100, distance: 1 } }
        const token = { getCenterPoint: jest.fn(() => ({ x: 250, y: 350 })) }

        const before = buildSpellSpherePresentation({
            state,
            scene,
            token,
            isOwner: true,
            activeSceneId: scene.id,
            canvasReady: true,
        })
        expect(before.centerLabel).toBe('X 2,5, Y 3,5 Schritt')
        expect(before.radius).toBe('5')
        expect(before.canDetonate).toBe(true)
        expect(before.canPreview).toBe(true)
        expect(before.detonateTooltip).toContain('Radius 5 Schritt')

        token.getCenterPoint.mockReturnValue({ x: 450, y: 150 })
        const after = buildSpellSpherePresentation({
            state,
            scene,
            token,
            isOwner: true,
            activeSceneId: scene.id,
            canvasReady: true,
        })
        expect(after.centerLabel).toBe('X 4,5, Y 1,5 Schritt')
        expect(after.detonateTooltip).toContain('X 4,5, Y 1,5 Schritt')
    })

    test('disables preview when the sphere scene is not active or its canvas is unavailable', () => {
        const scene = { id: 'scene-1', name: 'Testszene', grid: { size: 100, distance: 1 } }
        const token = { getCenterPoint: () => ({ x: 250, y: 350 }) }
        const otherScene = buildSpellSpherePresentation({
            state: { ...state, sceneId: scene.id },
            scene,
            token,
            isOwner: true,
            activeSceneId: 'scene-2',
            canvasReady: true,
        })
        const noCanvas = buildSpellSpherePresentation({
            state: { ...state, sceneId: scene.id },
            scene,
            token,
            isOwner: true,
            activeSceneId: scene.id,
            canvasReady: false,
        })

        expect(otherScene.canPreview).toBe(false)
        expect(noCanvas.canPreview).toBe(false)
    })

    test('never exposes stale coordinates or an enabled action without the linked Token', () => {
        const result = buildSpellSpherePresentation({
            state,
            scene: { name: 'Testszene', grid: { size: 100, distance: 1 } },
            token: null,
            isOwner: true,
        })
        expect(result.centerLabel).toBe('Kein verknüpfter Token vorhanden')
        expect(result.canDetonate).toBe(false)
        expect(result.disabledReason).toContain('Token fehlt')
    })

    test('uses changed Token coordinates before the document position catches up', () => {
        const scene = { name: 'Testszene', grid: { size: 100, distance: 1 } }
        const token = {
            x: 900,
            y: 900,
            getCenterPoint: jest.fn(({ x = 900, y = 900 } = {}) => ({ x: x + 50, y: y + 50 })),
        }

        const result = buildSpellSpherePresentation({
            state,
            scene,
            token,
            isOwner: true,
            position: { x: 700, y: 900 },
        })

        expect(token.x).toBe(900)
        expect(token.getCenterPoint).toHaveBeenCalledWith({ x: 700, y: 900 })
        expect(result.centerLabel).toBe('X 7,5, Y 9,5 Schritt')
        expect(result.detonateTooltip).toContain('X 7,5, Y 9,5 Schritt')
    })
})
