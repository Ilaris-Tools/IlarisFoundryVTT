/** E2E-066 – Visible ordinary Zone placement on isolated square and hex scenes. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import {
    createE2ESession,
    openActorSheet,
    openSpellDialog,
    enableTargetSelectionForTest,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'

for (const variant of ['SQUARE', 'HEXODDR', 'HEXODDQ', 'SQUARE_SCALE_2'] as const) {
    for (const shape of ['circle', 'cone', 'rectangle'] as const) {
        if (variant === 'SQUARE_SCALE_2' && shape !== 'circle') continue
        const scaled = variant === 'SQUARE_SCALE_2'
        const orientation = scaled ? 'SQUARE' : variant
        test(`${shape} placement on ${variant}`, async ({ browser }, testInfo) => {
            test.setTimeout(120000)
            const session = await createE2ESession(browser)
            const page = session.page
            const diagnostics: string[] = []
            page.on('pageerror', (error) =>
                diagnostics.push(`pageerror: ${error.stack || error.message}`),
            )
            page.on('console', (message) => {
                if (['warning', 'error'].includes(message.type()))
                    diagnostics.push(`console ${message.type()}: ${message.text()}`)
            })
            let setting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
            try {
                await assertE2EBaseline(page)
                setting = await enableTargetSelectionForTest(page)
                const fixture = await page.evaluate(
                    async ({ orientation, shape, scaled }) => {
                        const previousSceneId = canvas.scene?.id
                        const base = game.actors?.getName('HatAlles') as any
                        const spell = (
                            await game.packs
                                ?.get('Ilaris.zauberspruche-und-rituale')
                                ?.getDocuments()
                        )?.find((entry: any) => entry.name === 'Wand aus Dornen') as any
                        if (!previousSceneId || !base || !spell)
                            throw new Error('Missing baseline fixture')
                        const cleanup = { previousSceneId, sceneId: '', actorId: '' }
                        ;(window as any).__hexPlacementCleanup = cleanup
                        const scene = (await Scene.create({
                            name: `E2E-066 Scene ${orientation} ${shape}`,
                            width: 3000,
                            height: 3000,
                            padding: 0,
                            grid: {
                                type: (CONST.GRID_TYPES as any)[orientation],
                                size: 100,
                                distance: scaled ? 2 : 1,
                                units: 'Schritt',
                            },
                        })) as any
                        cleanup.sceneId = scene.id
                        await scene.view()
                        const data = base.toObject()
                        delete data._id
                        data.name = `E2E-066 ${orientation} ${shape}`
                        data.items = data.items.filter(
                            (item: any) => !['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type),
                        )
                        const actor = (await Actor.create(data)) as any
                        cleanup.actorId = actor.id
                        const source = spell.toObject()
                        delete source._id
                        delete source._key
                        source.name = 'E2E-066 Zone'
                        source.system.zone = {
                            shape,
                            distance: 4,
                            width: 2,
                            angle: 90,
                            placement: {
                                anchor: 'free',
                                pivot: shape === 'circle' ? 'center' : 'tip',
                                range: scaled ? 4 : 100,
                            },
                            scaling: { distancePerQs: scaled ? 2 : 0 },
                            lifecycle: 'persistent',
                            duration: { remaining: 4, originalValue: 4 },
                        }
                        await actor.createEmbeddedDocuments('Item', [source])
                        const point = scene.grid.getTopLeftPoint({ i: 12, j: 12 })
                        const [token] = await scene.createEmbeddedDocuments('Token', [
                            {
                                name: data.name,
                                actorId: actor.id,
                                actorLink: true,
                                x: Math.round(point.x),
                                y: Math.round(point.y),
                                width: 1,
                                height: 1,
                            },
                        ])
                        await canvas.animatePan({ x: token.x + 200, y: token.y, scale: 0.55 })
                        return { actorName: data.name }
                    },
                    { orientation, shape, scaled },
                )
                const actorWindow = await openActorSheet(page, fixture.actorName)
                await openSpellDialog(actorWindow, 'E2E-066 Zone')
                const dialog = page.locator('.application.uebernatuerlich-dialog').last()
                await expect(dialog).toBeVisible()
                if (scaled) {
                    await dialog.locator('.maneuver-header').click()
                    const maneuver = dialog
                        .locator('.maneuver-item')
                        .filter({ hasText: 'Mächtige Magie' })
                        .first()
                    await expect(maneuver).toBeVisible()
                    const input = maneuver.locator('input[type="number"]')
                    await input.fill('2')
                    await input.press('Tab')
                    await expect(input).toHaveValue('2')
                }
                await actorWindow.locator('.window-header button').last().click()
                await expect(actorWindow).toBeHidden()
                // Keep the map and the full Zone visible beside the spell dialog.
                const dialogId = await dialog.getAttribute('id')
                if (!dialogId) throw new Error('Spell dialog element has no ID')
                await page.evaluate((id) => {
                    const app = foundry.applications.instances.get(id) as any
                    if (!app) throw new Error('Spell dialog application missing')
                    app.setPosition({ left: window.innerWidth - 570, top: 60, width: 550 })
                }, dialogId)
                const place = dialog.locator('button[data-action="placeZone"]')
                await expect(place).toBeVisible()
                const points = scaled
                    ? await page.evaluate(() => {
                          const token = canvas.tokens.placeables.find(
                              (entry: any) => entry.actor?.name === 'E2E-066 SQUARE circle',
                          ) as any
                          const origin = token.document.getOccupiedGridSpaceOffsets()[0]
                          const at = (cells: number) =>
                              canvas.stage.worldTransform.apply(
                                  canvas.scene.grid.getCenterPoint({
                                      i: origin.i,
                                      j: origin.j + cells,
                                  }),
                              )
                          return { inside: at(2), outside: at(3) }
                      })
                    : null
                await place.click()
                await page.waitForFunction(() =>
                    Boolean((canvas.regions as any)?._placementContext),
                )
                if (points) {
                    await page.mouse.move(points.outside.x, points.outside.y)
                    await page.mouse.click(points.outside.x, points.outside.y)
                    await expect(
                        page.locator('#notifications .notification.warning'),
                    ).toContainText('außerhalb der zulässigen Reichweite')
                    await place.click()
                    await page.waitForFunction(() =>
                        Boolean((canvas.regions as any)?._placementContext),
                    )
                }
                await page.mouse.move(points?.inside.x ?? 300, points?.inside.y ?? 380)
                await page.screenshot({
                    path: testInfo.outputPath(`${orientation}-${shape}-preview.png`),
                })
                const preview = await page.evaluate(() => {
                    const layer = canvas.regions as any
                    return {
                        previewChildren: layer.preview?.children?.map((child: any) => ({
                            mode: child.document?.highlightMode,
                            shapes: child.document?.shapes?.map((s: any) => s.toObject()),
                            covered: child
                                ._getCoveredGridSpaceOffsets()
                                .map(({ i, j }: any) => `${i},${j}`)
                                .sort(),
                        })),
                    }
                })
                expect(preview.previewChildren).toHaveLength(1)
                expect(preview.previewChildren[0].mode).toBe('coverage')
                expect(preview.previewChildren[0].covered.length).toBeGreaterThan(0)
                if (scaled) expect(preview.previewChildren[0].shapes[0].radius).toBe(400)
                await page.mouse.click(points?.inside.x ?? 300, points?.inside.y ?? 380)
                await expect(dialog).toContainText('Zone platziert')
                await page.waitForFunction(() =>
                    Array.from(canvas.scene?.regions ?? []).some((region: any) => region.object),
                )
                const regions = await page.evaluate(() =>
                    Array.from(canvas.scene?.regions ?? []).map((region: any) => ({
                        mode: region.highlightMode,
                        shapes: region.shapes.map((s: any) => s.toObject()),
                        covered: region.object
                            ._getCoveredGridSpaceOffsets()
                            .map(({ i, j }: any) => `${i},${j}`)
                            .sort(),
                    })),
                )
                expect(regions).toHaveLength(1)
                expect(regions[0].mode).toBe('coverage')
                expect(regions[0].shapes).toEqual(preview.previewChildren[0].shapes)
                expect(regions[0].covered).toEqual(preview.previewChildren[0].covered)
                await page.screenshot({
                    path: testInfo.outputPath(`${orientation}-${shape}-placed.png`),
                })
                if (scaled)
                    expect(diagnostics.map((value) => value.trim())).toEqual([
                        'console warning: Die Zone liegt außerhalb der zulässigen Reichweite.',
                    ])
                else expect(diagnostics).toEqual([])
            } finally {
                await runE2ECleanups([
                    {
                        name: 'close fixture applications',
                        run: () =>
                            page.evaluate(async () => {
                                const data = (window as any).__hexPlacementCleanup
                                for (const app of foundry.applications.instances.values() as any)
                                    if (
                                        app.actor?.id === data?.actorId ||
                                        app.document?.id === data?.actorId
                                    )
                                        await app.close()
                            }),
                    },
                    {
                        name: 'restore scene',
                        run: () =>
                            page.evaluate(async () => {
                                const data = (window as any).__hexPlacementCleanup
                                if (data) await game.scenes.get(data.previousSceneId)?.view()
                            }),
                    },
                    {
                        name: 'delete scene',
                        run: () =>
                            page.evaluate(async () => {
                                const data = (window as any).__hexPlacementCleanup
                                if (data?.sceneId) await game.scenes.get(data.sceneId)?.delete()
                            }),
                    },
                    {
                        name: 'delete actor',
                        run: () =>
                            page.evaluate(async () => {
                                const data = (window as any).__hexPlacementCleanup
                                if (data?.actorId) await game.actors.get(data.actorId)?.delete()
                            }),
                    },
                    {
                        name: 'verify cleanup',
                        run: () =>
                            page.evaluate(() => {
                                const data = (window as any).__hexPlacementCleanup
                                if (
                                    data &&
                                    (game.scenes.get(data.sceneId) || game.actors.get(data.actorId))
                                )
                                    throw new Error(`Fixture remains: ${JSON.stringify(data)}`)
                                delete (window as any).__hexPlacementCleanup
                            }),
                    },
                    {
                        name: 'restore setting',
                        run: async () => {
                            if (setting) await restoreFoundrySetting(page, setting)
                        },
                    },
                    { name: 'baseline', run: () => assertE2EBaseline(page) },
                    { name: 'session', run: () => session.close() },
                ])
            }
        })
    }
}
