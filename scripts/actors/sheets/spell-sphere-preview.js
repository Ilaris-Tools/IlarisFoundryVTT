import { createZoneRegionData } from '../../combat/zones/zone-region-adapter.js'
import { buildSphereGridCells } from '../../combat/zones/sphere-grid.js'

/** Return a spell sphere blast geometry, or null when it cannot be drawn. */
export function buildSpellSpherePreviewGeometry({ state, scene, token, position } = {}) {
    const diceCount = Number(state?.diceCount)
    const stepDistance = Number(state?.profile?.stepDistance)
    const gridSize = Number(scene?.grid?.size)
    const gridDistance = Number(scene?.grid?.distance)
    const radius = diceCount * stepDistance * (gridSize / gridDistance)
    if (
        !token?.getCenterPoint ||
        !Number.isFinite(diceCount) ||
        diceCount <= 0 ||
        !Number.isFinite(stepDistance) ||
        stepDistance <= 0 ||
        !Number.isFinite(gridSize) ||
        gridSize <= 0 ||
        !Number.isFinite(gridDistance) ||
        gridDistance <= 0 ||
        !Number.isFinite(radius) ||
        radius <= 0
    )
        return null

    const center = token.getCenterPoint(position)
    if (!Number.isFinite(center?.x) || !Number.isFinite(center?.y)) return null
    if (scene.grid.isGridless !== false) return { x: center.x, y: center.y, radius }
    if (!globalThis.CONFIG?.Region?.documentClass) return null
    const region = new CONFIG.Region.documentClass(
        createZoneRegionData({ shape: 'circle', distance: diceCount * stepDistance }, center, {
            grid: scene.grid,
        }),
        { parent: scene },
    )
    const cells = buildSphereGridCells({
        grid: scene.grid,
        token,
        region,
        center,
        radius: diceCount * stepDistance,
        diceCount,
        stepDistance,
        position,
    })
    return cells ? { x: center.x, y: center.y, radius, cells } : null
}
