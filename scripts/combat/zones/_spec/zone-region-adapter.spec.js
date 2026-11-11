import {
    createZoneRegionData,
    getCasterBoundaryPoint,
    validateZonePlacement,
} from '../zone-region-adapter.js'
import { resolveZoneTargets } from '../zone-targets.js'
import { materializeZoneGeometry } from '../zone-profile.js'

describe('zone Region adapter', () => {
    beforeEach(() => {
        global.game = { user: { id: 'user', color: '#ffffff' } }
        global.CONST = { REGION_VISIBILITY: { ALWAYS: 2 } }
        global.canvas = { dimensions: { distancePixels: 100 }, grid: { size: 100 } }
    })

    test('maps Ilaris rectangle zones to a v14 Region rectangle shape', () => {
        expect(
            createZoneRegionData(
                { shape: 'rectangle', distance: 4, width: 1 },
                { x: 100, y: 200, direction: 90 },
            ),
        ).toMatchObject({
            restriction: { enabled: false },
            shapes: [{ type: 'rectangle', width: 400, height: 100, rotation: 90 }],
        })
    })

    test.each(['circle', 'cone', 'rectangle'])(
        'shows the native grid coverage for the %s placement preview and committed Region',
        (shape) => {
            const source = createZoneRegionData(
                { shape, distance: 4, width: 1, angle: 60 },
                { x: 100, y: 200 },
            )
            expect(source.highlightMode).toBe('coverage')
        },
    )

    test('places scaled and rotated Wall geometry while retaining height only as profile metadata', () => {
        const profile = materializeZoneGeometry(
            {
                shape: 'rectangle',
                distance: 4,
                width: 1,
                height: 3,
                scaling: { distancePerQs: 2, heightPerQs: 1 },
            },
            2,
        )
        const region = createZoneRegionData(profile, { x: 100, y: 200, direction: 45 })
        expect(region.shapes).toEqual([
            expect.objectContaining({
                type: 'rectangle',
                width: 800,
                height: 100,
                rotation: 45,
            }),
        ])
        expect(region.shapes[0]).not.toHaveProperty('depth')
        expect(profile.height).toBe(5)
    })

    test.each([1, 2, 5])(
        'converts QS-scaled zone dimensions to pixels at grid distance %s',
        (distance) => {
            const profile = materializeZoneGeometry(
                { shape: 'rectangle', distance: 4, width: 2, scaling: { distancePerQs: 2 } },
                2,
            )
            const region = createZoneRegionData(
                profile,
                { x: 0, y: 0 },
                {
                    grid: { size: 100, distance },
                },
            )
            expect(region.shapes[0]).toMatchObject({
                width: 800 / distance,
                height: 200 / distance,
            })
        },
    )

    test.each([1, 2, 5])(
        'compares placement range in scene units at grid distance %s',
        (distance) => {
            const grid = {
                measurePath: jest.fn(([origin, destination]) => ({
                    distance: (Math.abs(destination.x - origin.x) / 100) * distance,
                })),
            }
            const caster = { center: { x: 0, y: 0 } }
            const placement = { x: 300, y: 0 }
            expect(
                validateZonePlacement(
                    { placement: { range: 3 * distance } },
                    caster,
                    placement,
                    0,
                    grid,
                ),
            ).toBe(true)
            expect(
                validateZonePlacement(
                    { placement: { range: 2 * distance } },
                    caster,
                    placement,
                    0,
                    grid,
                ),
            ).toBe(false)
            expect(grid.measurePath).toHaveBeenCalledWith([caster.center, placement], {
                gridSpaces: true,
            })
        },
    )

    test('measures free placement from the caster centre and includes maneuver range', () => {
        const grid = { measurePath: jest.fn(() => ({ distance: 10 })) }
        const profile = { placement: { range: 8 } }
        const token = { center: { x: 100, y: 100 } }
        expect(validateZonePlacement(profile, token, { x: 200, y: 100 }, 2, grid)).toBe(true)
        expect(validateZonePlacement(profile, token, { x: 200, y: 100 }, 1, grid)).toBe(false)
    })

    test('does not range-check a caster-anchored zone from its boundary pivot', () => {
        const grid = { measurePath: jest.fn(() => ({ distance: 1 })) }
        const profile = { placement: { anchor: 'caster', range: 0 } }
        const token = { center: { x: 100, y: 100 } }

        expect(validateZonePlacement(profile, token, { x: 151, y: 100 }, 0, grid)).toBe(true)
        expect(grid.measurePath).not.toHaveBeenCalled()
    })

    test('places a directional caster zone just outside the caster token boundary', () => {
        const token = {
            x: 10,
            y: 20,
            w: 100,
            h: 100,
            center: { x: 60, y: 70 },
            getShape: () => ({
                contains: (x, y) => x >= 0 && x <= 100 && y >= 0 && y <= 100,
            }),
        }

        expect(getCasterBoundaryPoint(token, 0).x).toBeCloseTo(111, 2)
        expect(getCasterBoundaryPoint(token, 0).y).toBeCloseTo(70, 2)
    })

    test('converts Foundry Region token documents into token-aware targets', () => {
        const targets = resolveZoneTargets({
            tokens: new Set([
                {
                    id: 'token-a',
                    name: 'A',
                    actor: { id: 'actor-a', name: 'Actor A' },
                    actorLink: false,
                },
            ]),
        })
        expect(targets).toEqual([
            {
                tokenId: 'token-a',
                actorId: 'actor-a',
                actorLink: false,
                name: 'Actor A',
                distance: 'Zone',
            },
        ])
    })

    test('uses native containment for unsnapped multi-cell unlinked tokens', () => {
        const region = { parent: { id: 'scene' }, tokens: new Set() }
        const inside = {
            id: 'inside',
            x: 25,
            y: 25,
            width: 2,
            height: 2,
            actorLink: false,
            actor: { id: 'base', name: 'Inside' },
            testInsideRegion: jest.fn(() => true),
        }
        const outside = {
            id: 'outside',
            x: 125,
            y: 25,
            width: 2,
            height: 2,
            actorLink: false,
            actor: { id: 'base', name: 'Outside' },
            testInsideRegion: jest.fn(() => false),
        }
        global.canvas.scene = { id: 'scene' }
        global.canvas.tokens = { placeables: [{ document: inside }, { document: outside }] }

        expect(resolveZoneTargets(region)).toEqual([
            {
                tokenId: 'inside',
                actorId: 'base',
                actorLink: false,
                name: 'Inside',
                distance: 'Zone',
            },
        ])
        expect(inside.testInsideRegion).toHaveBeenCalledWith(region)
        expect(outside.testInsideRegion).toHaveBeenCalledWith(region)
    })
})
