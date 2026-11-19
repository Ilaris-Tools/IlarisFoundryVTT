import { getInspectableZones, getZoneInspectionEntry } from '../zone-inspection.js'

function zoneRegion(id, overrides = {}) {
    const { zone, ...properties } = overrides
    return {
        id,
        name: 'Ilaris Zone',
        flags: {
            Ilaris: {
                zone: {
                    applicationId: id,
                    spellUuid: 'Compendium.Ilaris.zauber.Item.spell',
                    durationType: 'sceneRounds',
                    profile: { lifecycle: 'persistent' },
                    ...zone,
                },
            },
        },
        elevation: { bottom: -Infinity, top: Infinity },
        includedInLevel: (level) => level.id === 'ground',
        testPoint: ({ x, y, elevation }) => x === 50 && y === 50 && elevation === 0,
        ...properties,
    }
}

function placeable(document, overrides = {}) {
    return { document, isVisible: true, ...overrides }
}

describe('zone map inspection', () => {
    beforeEach(() => {
        global.game = { user: { isGM: false } }
        global.foundry = { utils: { fromUuid: jest.fn() } }
        global.CONFIG = { statusEffects: [] }
    })

    it('includes every overlapping visible zone and respects the token layer and visibility', () => {
        const first = zoneRegion('first')
        const second = zoneRegion('second')
        const hidden = zoneRegion('hidden', { hidden: true })
        const unseen = zoneRegion('unseen')
        const upstairs = zoneRegion('upstairs', { includedInLevel: () => false })
        const outside = zoneRegion('outside', { testPoint: () => false })
        const regular = zoneRegion('regular', { flags: {} })
        const draft = zoneRegion('draft', { flags: { Ilaris: { zoneDraft: {} } } })
        const tokens = {}
        const view = {
            ready: true,
            activeLayer: tokens,
            tokens,
            level: { id: 'ground', elevation: { bottom: 0 } },
            regions: {
                placeables: [
                    placeable(first),
                    placeable(second),
                    placeable(hidden),
                    placeable(unseen, { isVisible: false }),
                    placeable(upstairs),
                    placeable(outside),
                    placeable(regular),
                    placeable(draft),
                ],
            },
            visibility: { tokenVision: true, testVisibility: jest.fn(() => true) },
        }
        const point = { x: 50, y: 50 }

        expect(getInspectableZones(view, point)).toEqual([first, second])
        view.visibility.testVisibility.mockReturnValue(false)
        expect(getInspectableZones(view, point)).toEqual([])
        view.visibility.tokenVision = false
        expect(getInspectableZones(view, point)).toEqual([first, second])
        view.activeLayer = view.regions
        expect(getInspectableZones(view, point)).toEqual([])
    })

    it('identifies a generic fire wall from its source and summarizes the resolved cast', async () => {
        foundry.utils.fromUuid.mockResolvedValue({ name: 'Wand aus Flammen', visible: true })
        const region = zoneRegion('fire', {
            zone: {
                maechtigeMagieQs: 1,
                profile: {
                    lifecycle: 'persistent',
                    trigger: { onTraverse: true },
                    proximity: {
                        enabled: true,
                        avoidTest: { attribut: 'KO', resistDifficulty: 12 },
                        elementalSideEffectIds: ['nachbrennen'],
                    },
                },
                preEffects: [
                    {
                        instant: true,
                        changes: [
                            {
                                value: '4W6',
                                amplifiedByMaechtigeMagie: true,
                                maechtigBonus: '+2W6',
                            },
                        ],
                    },
                ],
            },
        })

        await expect(getZoneInspectionEntry(region)).resolves.toMatchObject({
            name: 'Wand aus Flammen',
            summary: [
                'Beim Durchqueren: 4W6+2W6 Schaden',
                'Beim Betreten: KO 12 gegen Nachbrennen',
            ],
        })
        expect(foundry.utils.fromUuid).toHaveBeenCalledWith('Compendium.Ilaris.zauber.Item.spell')
    })

    it('preserves a deliberate rename and distinguishes the thorn wall effect', async () => {
        const region = zoneRegion('thorns', {
            name: 'Südliche Dornenwand',
            zone: {
                profile: {
                    lifecycle: 'persistent',
                    trigger: { onTraverse: true },
                    traversal: {
                        avoidTest: { enabled: true, attribut: 'GE', resistDifficulty: 16 },
                    },
                },
                preEffects: [{ instant: true, changes: [{ value: '2W6' }] }],
            },
        })
        await expect(getZoneInspectionEntry(region)).resolves.toMatchObject({
            name: 'Südliche Dornenwand',
            summary: ['Beim Durchqueren: 2W6 Schaden', 'Beim Durchqueren: Probe GE 16'],
        })
        expect(foundry.utils.fromUuid).not.toHaveBeenCalled()
    })

    it('keeps a neutral name when provenance is inaccessible', async () => {
        foundry.utils.fromUuid.mockResolvedValue({ name: 'Privater Zauber', visible: false })
        await expect(getZoneInspectionEntry(zoneRegion('legacy'))).resolves.toMatchObject({
            name: 'Ilaris Zone',
            summary: ['Anhaltende Zonenwirkung'],
        })
    })

    it('summarizes periodic damage and its movement resistance', async () => {
        const region = zoneRegion('pandemonium', {
            name: 'Pandämonium',
            zone: {
                profile: {
                    lifecycle: 'persistent',
                    effectMode: 'passive',
                    movementResistance: { enabled: true, attribut: 'GE', resistDifficulty: 16 },
                },
                preEffects: [{ instant: false, changes: [{ type: 'dot', value: '2W6' }] }],
            },
        })
        await expect(getZoneInspectionEntry(region)).resolves.toMatchObject({
            summary: [
                'Im Bereich: 2W6 Schaden pro Initiativephase',
                'Bei Bewegung im Bereich: Probe GE 16',
            ],
        })
    })
})
