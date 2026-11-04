/** Return a spell sphere blast circle in scene pixel coordinates, or null when it cannot be drawn. */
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
    return { x: center.x, y: center.y, radius }
}
