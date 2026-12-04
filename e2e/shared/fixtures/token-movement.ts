export async function dragSceneToken(
    page: import('@playwright/test').Page,
    tokenId: string,
    destination: { x: number; y: number },
) {
    const points = await page.evaluate(
        ({ id, target }) => {
            const token = canvas.tokens?.get(id)
            if (!token) throw new Error('Der Zieltoken ist auf dem Canvas nicht bereit.')
            const transform = canvas.stage.worldTransform
            const start = transform.apply(token.center)
            const end = transform.apply(target)
            return { start: { x: start.x, y: start.y }, end: { x: end.x, y: end.y } }
        },
        { id: tokenId, target: destination },
    )

    await page.mouse.move(points.start.x, points.start.y)
    await page.mouse.down()
    await page.mouse.move(points.end.x, points.end.y, { steps: 12 })
    await page.mouse.up()
}
