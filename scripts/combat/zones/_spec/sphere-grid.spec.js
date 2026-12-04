import { sphereGridDistance, buildSphereGridCells } from '../sphere-grid.js'

describe('spell sphere grid bands', () => {
    const grid = {
        size: 100,
        getCenterPoint: ({ i, j }) => ({ x: j * 100, y: i * 100 }),
        getOffsetRange: () => [0, 0, 1, 5],
        getVertices: ({ i, j }) => [{ x: j * 100, y: i * 100 }],
        measurePath: ([a, b]) => ({ distance: Math.abs(a.j - b.j) * 2 }),
    }
    const token = { getOccupiedGridSpaceOffsets: () => [{ i: 0, j: 0 }] }
    const region = { testPoint: ({ x }) => x < 800 }

    it('shows the positive bands in scene units on a grid', () => {
        const cells = buildSphereGridCells({
            grid,
            token,
            region,
            center: { x: 0, y: 0 },
            radius: 8,
            diceCount: 4,
            stepDistance: 2,
        })
        expect(cells.map(({ dice }) => dice)).toEqual([4, 3, 2, 1])
    })

    it('uses the closest occupied token cell', () => {
        expect(
            sphereGridDistance(
                grid,
                [{ i: 0, j: 0 }],
                [
                    { i: 0, j: 3 },
                    { i: 0, j: 2 },
                ],
            ),
        ).toBe(4)
    })

    it.each([1, 2, 5])(
        'measures nearest cells of multi-cell origin and target in scene units at scale %s',
        (distance) => {
            const scaledGrid = {
                measurePath: ([a, b]) => ({ distance: Math.abs(a.j - b.j) * distance }),
            }
            const origin = [
                { i: 0, j: 0 },
                { i: 0, j: 1 },
            ]
            const target = [
                { i: 0, j: 4 },
                { i: 0, j: 3 },
            ]
            expect(sphereGridDistance(scaledGrid, origin, target)).toBe(2 * distance)
        },
    )

    it('uses Foundry coverage tolerance for a boundary cell', () => {
        const nativeRegion = {
            testPoint: () => false,
            polygonTree: {
                testPoint: jest.fn(({ x }, tolerance) => x <= 300 && tolerance === 0.75),
            },
        }
        const cells = buildSphereGridCells({
            grid,
            token,
            region: nativeRegion,
            center: { x: 0, y: 0 },
            radius: 8,
            diceCount: 4,
            stepDistance: 2,
        })
        expect(cells.map(({ dice }) => dice)).toEqual([4, 3, 2, 1])
        expect(nativeRegion.polygonTree.testPoint).toHaveBeenCalledWith(expect.any(Object), 0.75)
    })
})
