/** Shortest scene-unit distance between occupied grid spaces. */
export function sphereGridDistance(grid, originOffsets, targetOffsets) {
    let nearest = Infinity
    for (const origin of originOffsets) {
        for (const target of targetOffsets) {
            const distance = grid.measurePath([
                { i: origin.i, j: origin.j },
                { i: target.i, j: target.j },
            ]).distance
            if (Number.isFinite(distance)) nearest = Math.min(nearest, distance)
        }
    }
    return nearest
}

/** Enumerate positive-damage cells whose centres lie in the native circle Region. */
export function buildSphereGridCells({
    grid,
    token,
    region,
    center,
    radius,
    diceCount,
    stepDistance,
    position,
}) {
    if (
        !grid?.getOffsetRange ||
        !grid?.getVertices ||
        !grid?.measurePath ||
        !grid?.getCenterPoint ||
        !token?.getOccupiedGridSpaceOffsets ||
        !region?.testPoint
    )
        return null
    const origins = token.getOccupiedGridSpaceOffsets(position)
    if (!origins.length) return null
    const pixelRadius = (radius * grid.size) / grid.distance
    const [i0, j0, i1, j1] = grid.getOffsetRange({
        x: center.x - pixelRadius,
        y: center.y - pixelRadius,
        width: pixelRadius * 2,
        height: pixelRadius * 2,
    })
    const cells = []
    for (let i = i0; i < i1; i++) {
        for (let j = j0; j < j1; j++) {
            const offset = { i, j }
            const point = grid.getCenterPoint(offset)
            const dx = (grid.sizeX ?? grid.size) / 2
            const dy = (grid.sizeY ?? grid.size) / 2
            const testPoint = {
                x: Math.round(point.x - dx) + dx,
                y: Math.round(point.y - dy) + dy,
            }
            const distance = sphereGridDistance(grid, origins, [offset])
            const dice = diceCount - Math.floor(distance / stepDistance)
            const inside = region.polygonTree?.testPoint
                ? region.polygonTree.testPoint(testPoint, 0.75)
                : region.testPoint({ ...testPoint, elevation: token.elevation || 0 })
            if (dice <= 0 || !inside) continue
            cells.push({ offset, point, vertices: grid.getVertices(offset), dice })
        }
    }
    return cells
}
