import { getVisibleZoneCircles } from '../zone-circle-outline.js'

describe('visible circle Zone outlines', () => {
    const circle = { type: 'circle', x: 50, y: 100, radius: 200 }
    const region = (flags, shapes = [circle]) => ({ isVisible: true, document: { flags, shapes } })

    it('uses the current positions and radii of Ilaris circles only', () => {
        const moved = { ...circle, x: 150 }
        const zone = region({ Ilaris: { zone: {} } }, [moved, { type: 'rectangle' }])
        expect(getVisibleZoneCircles(zone)).toEqual([moved])
        expect(getVisibleZoneCircles(region({}))).toEqual([])
    })

    it('includes drafts and local previews while respecting native visibility', () => {
        expect(getVisibleZoneCircles(region({ Ilaris: { zoneDraft: {} } }))).toEqual([circle])
        expect(getVisibleZoneCircles(region({}), true)).toEqual([circle])
        expect(getVisibleZoneCircles({ ...region({}), isVisible: false }, true)).toEqual([])
    })

    it('follows the same animated shapes as native coverage', () => {
        const zone = region({ Ilaris: { zone: {} } })
        const inFlight = { ...circle, x: 75 }
        zone.animationState = { shapes: [inFlight] }
        expect(getVisibleZoneCircles(zone)).toEqual([inFlight])
    })
})
