import { expect, type Page } from '@playwright/test'

/** Move a previously cast circular Region with Foundry's visible Region controls. */
export async function moveShowcaseRegion(
    page: Page,
    regionId: string,
    delta: { x: number; y: number },
) {
    const before = await page.evaluate((id) => {
        const region = canvas.scene?.regions.get(id) as any
        const shape = region?.shapes?.[0]
        if (!region || !shape || shape.type !== 'circle') throw new Error('Circular Region missing')
        return { x: shape.x, y: shape.y, radius: shape.radius }
    }, regionId)
    await page.evaluate(async ({ x, y }) => canvas.animatePan({ x, y, scale: 1 }), before)
    await page.locator('#scene-controls button.layer[data-control="regions"]').first().click()
    const managerTool = page
        .locator('#scene-controls-tools button.tool[data-tool="ilarisZoneAdministration"]')
        .first()
    await expect(managerTool).toBeVisible()
    await managerTool.click()
    const manager = page.locator('.zone-administration-dialog').last()
    await expect(manager).toBeVisible()
    await manager.locator(`[data-zone-id="${regionId}"] [data-action="selectZone"]`).click()
    await expect
        .poll(() => page.evaluate((id) => canvas.regions?.get(id)?.controlled, regionId))
        .toBe(true)
    await manager.locator('.window-header [data-action="close"]').click()
    const points = await page.evaluate(
        ({ before, delta }) => {
            const transform = canvas.stage.worldTransform
            // Drag inside the circle away from the centre handle and boundary.
            const start = transform.apply({ x: before.x + before.radius / 2, y: before.y })
            const end = transform.apply({
                x: before.x + before.radius / 2 + delta.x,
                y: before.y + delta.y,
            })
            return { start: { x: start.x, y: start.y }, end: { x: end.x, y: end.y } }
        },
        { before, delta },
    )
    await page.mouse.move(points.start.x, points.start.y)
    await page.mouse.down()
    await page.mouse.move(points.end.x, points.end.y, { steps: 20 })
    await page.mouse.up()
    const readShape = () =>
        page.evaluate((id) => {
            const shape = (canvas.scene?.regions.get(id) as any)?.shapes?.[0]
            return shape ? { x: shape.x, y: shape.y, radius: shape.radius } : null
        }, regionId)
    await expect
        .poll(readShape)
        .toEqual({ x: before.x + delta.x, y: before.y + delta.y, radius: before.radius })
    const after = await readShape()
    await page.reload()
    await page.waitForFunction(() => game.ready && canvas.ready)
    await expect.poll(readShape).toEqual(after)
    return { before, after }
}
