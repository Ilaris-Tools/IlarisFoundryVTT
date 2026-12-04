const placementPreviews = new WeakSet()
const outlines = new WeakMap()

export function getVisibleZoneCircles(region, isPlacementPreview = false) {
    const flags = region.document.flags?.Ilaris
    if (!region.isVisible || !(isPlacementPreview || flags?.zone || flags?.zoneDraft)) return []
    const shapes = region.animationState?.shapes ?? region.document.shapes
    return shapes.filter((shape) => shape.type === 'circle' && shape.radius > 0)
}

function refreshZoneCircleOutline(region) {
    const circles = getVisibleZoneCircles(region, placementPreviews.has(region))
    let outline = outlines.get(region)
    if (!circles.length) {
        if (outline && !outline.destroyed) outline.clear()
        return
    }

    if (!outline || outline.destroyed) {
        outline = new PIXI.Graphics()
        outline.name = 'ilaris-zone-circle-outline'
        outline.eventMode = 'none'
        // Keep Foundry's measurement labels and editing handles above the outline.
        region.addChildAt(outline, 0)
        outlines.set(region, outline)
    }
    outline.clear()
    for (const { x, y, radius } of circles) {
        outline.lineStyle(5, 0x14111a, 0.85).drawCircle(x, y, radius)
        outline.lineStyle(2, 0xffffff, 0.95).drawCircle(x, y, radius)
    }
}

export function showZoneCirclePlacementOutline({ preview }) {
    placementPreviews.add(preview)
    refreshZoneCircleOutline(preview)
}

export function registerZoneCircleOutlineHooks() {
    Hooks.on('drawRegion', refreshZoneCircleOutline)
    Hooks.on('refreshRegion', refreshZoneCircleOutline)
    Hooks.on('destroyRegion', (region) => {
        const outline = outlines.get(region)
        if (outline && !outline.destroyed) outline.destroy()
        outlines.delete(region)
    })
}
