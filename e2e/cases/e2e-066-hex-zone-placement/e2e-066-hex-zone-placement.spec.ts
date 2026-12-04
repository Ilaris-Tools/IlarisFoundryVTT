/** E2E-066 – Visible ordinary Zone placement on isolated square and hex scenes. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline, E2E_BASELINE } from '../../shared/baseline'
import {
    createE2ESession,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openSpellDialog,
    enableTargetSelectionForTest,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

for (const variant of [
    'SQUARE',
    'HEXODDR',
    'HEXODDQ',
    'SQUARE_SCALE_2',
    'SQUARE_TOUCH',
    'HEXODDR_TOUCH',
    'SQUARE_WALL_GM',
    'SQUARE_WALL_PLAYER',
    'SQUARE_FORM_GM',
    'SQUARE_REJECT_PLAYER',
] as const) {
    for (const shape of ['circle', 'cone', 'rectangle'] as const) {
        const scaled = variant === 'SQUARE_SCALE_2'
        const touch = variant.endsWith('_TOUCH')
        const rejectCast = variant === 'SQUARE_REJECT_PLAYER'
        const wallCast = variant.startsWith('SQUARE_WALL_') || rejectCast
        const playerCast = variant === 'SQUARE_WALL_PLAYER' || rejectCast
        const formChange = variant === 'SQUARE_FORM_GM'
        if ((scaled || touch) && shape !== 'circle') continue
        if (wallCast && shape !== 'rectangle') continue
        if (formChange && shape !== 'circle') continue
        const orientation = variant.split('_')[0]
        test(`${shape} placement on ${variant}`, async ({ browser }, testInfo) => {
            test.setTimeout(120000)
            const session = await createE2ESession(browser)
            const gm = session.page
            let page = gm
            const playerContext = playerCast ? await browser.newContext() : undefined
            const diagnostics: string[] = []
            page.on('pageerror', (error) =>
                diagnostics.push(`pageerror: ${error.stack || error.message}`),
            )
            page.on('console', (message) => {
                if (['warning', 'error'].includes(message.type()))
                    diagnostics.push(`console ${message.type()}: ${message.text().trim()}`)
            })
            let setting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
            if (playerContext) {
                page = await playerContext.newPage()
                page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
                page.on('console', (message) => {
                    if (['warning', 'error'].includes(message.type()))
                        diagnostics.push(`console ${message.type()}: ${message.text().trim()}`)
                })
            }
            try {
                await assertE2EBaseline(gm)
                if (playerCast)
                    await loginAndJoinWorld(page, {
                        ...foundryConfig,
                        username: E2E_BASELINE.users.player,
                    })
                setting = await enableTargetSelectionForTest(gm)
                const fixture = await gm.evaluate(
                    async ({
                        orientation,
                        shape,
                        scaled,
                        touch,
                        wallCast,
                        formChange,
                        playerName,
                    }) => {
                        const previousSceneId = canvas.scene?.id
                        const base = game.actors?.getName('HatAlles') as any
                        const spell = (
                            await game.packs
                                ?.get('Ilaris.zauberspruche-und-rituale')
                                ?.getDocuments()
                        )?.find(
                            (entry: any) =>
                                entry.name ===
                                (touch
                                    ? 'Schutzkreis gegen Untote'
                                    : wallCast
                                      ? 'Wand aus Flammen'
                                      : 'Wand aus Dornen'),
                        ) as any
                        if (!previousSceneId || !base || !spell)
                            throw new Error('Missing baseline fixture')
                        const cleanup = {
                            previousSceneId,
                            previousActiveSceneId: game.scenes.active?.id,
                            sceneId: '',
                            actorId: '',
                            paused: game.paused,
                        }
                        ;(window as any).__hexPlacementCleanup = cleanup
                        const scene = (await Scene.create({
                            name: `E2E-066 Scene ${orientation} ${shape}`,
                            width: 3000,
                            height: 3000,
                            padding: 0,
                            tokenVision: false,
                            grid: {
                                type: (CONST.GRID_TYPES as any)[orientation],
                                size: 100,
                                distance: scaled ? 2 : 1,
                                units: 'Schritt',
                            },
                        })) as any
                        cleanup.sceneId = scene.id
                        const player = playerName && game.users?.getName(playerName)
                        if (playerName && !player) throw new Error('E2E owner is missing')
                        if (player) {
                            if (game.paused) await game.togglePause(false)
                            await scene.activate()
                        } else await scene.view()
                        const data = base.toObject()
                        delete data._id
                        data.name = `E2E-066 ${orientation} ${shape}`
                        if (player)
                            data.ownership = {
                                ...data.ownership,
                                [player.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER,
                            }
                        if (wallCast) data.system.abgeleitete.asp_stern = 20
                        data.items = data.items.filter(
                            (item: any) => !['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type),
                        )
                        const actor = (await Actor.create(data)) as any
                        cleanup.actorId = actor.id
                        const source = spell.toObject()
                        delete source._id
                        delete source._key
                        source.name = 'E2E-066 Zone'
                        if (wallCast) source.system.schwierigkeit = 'Manuell'
                        if (!touch && !wallCast)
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
                        if (formChange)
                            source.system.spellModifications = [
                                {
                                    id: 'alternate-zone',
                                    name: 'Andere Zone',
                                    group: '',
                                    effectMode: 'inherit',
                                    zone: { ...source.system.zone, distance: 6 },
                                    preEffects: [],
                                },
                            ]
                        const [item] = await actor.createEmbeddedDocuments('Item', [source])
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
                        return {
                            actorName: data.name,
                            tokenId: token.id,
                            sceneId: scene.id,
                            spellUuid: item.uuid,
                        }
                    },
                    {
                        orientation,
                        shape,
                        scaled,
                        touch,
                        wallCast,
                        formChange,
                        playerName: playerCast ? E2E_BASELINE.users.player : '',
                    },
                )
                if (playerCast) {
                    await page.waitForFunction(
                        ({ sceneId, tokenId }) =>
                            canvas.ready &&
                            canvas.scene?.id === sceneId &&
                            canvas.tokens.get(tokenId),
                        fixture,
                    )
                    await page.evaluate(async (tokenId) => {
                        const token = canvas.tokens.get(tokenId)
                        await canvas.animatePan({ x: token.x + 200, y: token.y, scale: 0.55 })
                    }, fixture.tokenId)
                }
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
                if (touch) {
                    const points = await page.evaluate((id) => {
                        const token = canvas.tokens.get(id) as any
                        const grid = canvas.scene.grid
                        const origin = token.document.getOccupiedGridSpaceOffsets()[0]
                        const selected = new Map<number, { x: number; y: number }>()
                        const observed = new Set<number>()
                        for (let dj = 1; dj <= 8; dj++) {
                            for (let di = -4; di <= 4; di++) {
                                const point = grid.getCenterPoint({
                                    i: origin.i + di,
                                    j: origin.j + dj,
                                })
                                const distance = grid.measurePath([token.center, point], {
                                    gridSpaces: true,
                                }).distance
                                observed.add(distance)
                                const screen = canvas.stage.worldTransform.apply(point)
                                const steps = Math.round(distance)
                                if (
                                    Math.abs(distance - steps) <= 0.01 &&
                                    steps >= 1 &&
                                    steps <= 3 &&
                                    !selected.has(steps) &&
                                    screen.x > 30 &&
                                    screen.x < window.innerWidth - 580 &&
                                    screen.y > 30 &&
                                    screen.y < window.innerHeight - 30
                                )
                                    selected.set(steps, screen)
                            }
                        }
                        const adjacent = selected.get(1)
                        const twoSteps = selected.get(2)
                        const threeSteps = selected.get(3)
                        if (!adjacent || !twoSteps || !threeSteps)
                            throw new Error(
                                `Missing placement point; observed distances ${JSON.stringify([...observed])}; on screen ${JSON.stringify([...selected.keys()])}.`,
                            )
                        return { adjacent, twoSteps, threeSteps }
                    }, fixture.tokenId)
                    const openPreview = async () => {
                        await place.click()
                        await page.waitForFunction(() =>
                            Boolean((canvas.regions as any)?._placementContext),
                        )
                    }
                    const clickPoint = async ({ x, y }: { x: number; y: number }) => {
                        await page.mouse.move(x, y)
                        await page.mouse.click(x, y)
                    }
                    const warning = page.locator('#notifications .notification.warning').filter({
                        hasText: 'außerhalb der zulässigen Reichweite',
                    })
                    await openPreview()
                    await clickPoint(points.twoSteps)
                    await expect(warning.last()).toBeVisible()
                    await expect(dialog.locator('.zone-placement-ready')).toBeHidden()
                    await clickPoint(points.adjacent)
                    await expect(dialog.locator('.zone-placement-ready')).toBeVisible()

                    await dialog.locator('.maneuver-header').click()
                    const rangeManeuver = dialog
                        .locator('.maneuver-item')
                        .filter({ hasText: 'Reichweite erhöhen (M)' })
                    const input = rangeManeuver.locator('input[type="number"]')
                    await expect(input).toBeVisible()
                    await input.fill('1')
                    await input.press('Tab')
                    await openPreview()
                    await clickPoint(points.threeSteps)
                    await expect
                        .poll(
                            () =>
                                diagnostics.filter((entry) =>
                                    entry.includes('außerhalb der zulässigen Reichweite'),
                                ).length,
                        )
                        .toBe(2)
                    await expect(dialog.locator('.zone-placement-ready')).toBeHidden()
                    await clickPoint(points.twoSteps)
                    await expect(dialog.locator('.zone-placement-ready')).toBeVisible()
                    const distance = await page.evaluate((id) => {
                        const token = canvas.tokens.get(id) as any
                        const region = canvas.scene.regions.find(
                            (entry: any) => entry.flags?.Ilaris?.zoneDraft,
                        )
                        return canvas.scene.grid.measurePath([token.center, region.shapes[0]], {
                            gridSpaces: true,
                        }).distance
                    }, fixture.tokenId)
                    expect(distance).toBeCloseTo(2, 2)
                    await page.screenshot({
                        path: testInfo.outputPath(`${orientation}-touch-placed.png`),
                    })
                    expect(diagnostics).toEqual(
                        Array(2).fill(
                            'console warning: Die Zone liegt außerhalb der zulässigen Reichweite.',
                        ),
                    )
                    return
                }
                const points =
                    scaled || wallCast
                        ? await page.evaluate(() => {
                              const token = canvas.tokens.placeables[0] as any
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
                try {
                    await page.waitForFunction(() =>
                        Boolean((canvas.regions as any)?._placementContext),
                    )
                } catch (error) {
                    await page.screenshot({
                        path: testInfo.outputPath(`${variant}-placement-failure.png`),
                    })
                    console.error(
                        'Placement diagnostics:',
                        diagnostics,
                        await page.locator('#notifications').innerText(),
                    )
                    throw error
                }
                if (scaled && points) {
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
                if (wallCast && points) {
                    // Rotate over the unobstructed canvas, not beneath the casting dialog.
                    await page.mouse.move(300, 380)
                    await page.keyboard.down('Shift')
                    await page.mouse.wheel(0, 100)
                    await page.keyboard.up('Shift')
                    await page.waitForFunction(() => {
                        const preview = (canvas.regions as any).preview.children[0]
                        return Number(preview?.document?.shapes?.[0]?.rotation) !== 0
                    })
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
                if (formChange) {
                    await dialog.locator('.spell-modification[value="alternate-zone"]').check()
                    await expect(dialog.locator('.zone-placement-ready')).toBeHidden()
                    await expect
                        .poll(() =>
                            page.evaluate(
                                () =>
                                    canvas.scene.regions.filter(
                                        (region: any) =>
                                            region.flags?.Ilaris?.zoneDraft ||
                                            region.flags?.Ilaris?.zone,
                                    ).length,
                            ),
                        )
                        .toBe(0)
                    await expect(page.locator('#notifications')).toContainText(
                        'Platziere die Zone erneut',
                    )
                    return
                }
                if (wallCast) {
                    let confirmedShapes = regions[0].shapes
                    expect(confirmedShapes[0].rotation).not.toBe(0)
                    if (rejectCast) {
                        // Fixture-only divergence models a GM seeing a draft that
                        // has become invalid after the player's confirmation.
                        await gm.evaluate(() => {
                            const draft = canvas.scene.regions.find(
                                (entry: any) => entry.flags?.Ilaris?.zoneDraft,
                            ) as any
                            if (!draft) throw new Error('GM draft missing')
                            draft.updateSource({
                                'flags.Ilaris.zoneDraft.dialogId': 'stale-fixture-dialog',
                            })
                        })
                        const cast = dialog.getByRole('button', { name: /Erfolgreich gewirkt/ })
                        await cast.click({ force: true })
                        await expect(page.locator('#notifications')).toContainText(
                            'Die Spielleitung hat die Zonenplatzierung abgelehnt.',
                        )
                        await expect
                            .poll(() =>
                                gm.evaluate(
                                    (spellUuid) =>
                                        canvas.scene.regions.filter(
                                            (region: any) =>
                                                region.flags?.Ilaris?.zone?.spellUuid === spellUuid,
                                        ).length,
                                    fixture.spellUuid,
                                ),
                            )
                            .toBe(0)
                        const expectedError =
                            'console error: Die Spielleitung hat die Zonenplatzierung abgelehnt.'
                        expect(diagnostics.filter((entry) => entry === expectedError)).toHaveLength(
                            1,
                        )
                        expect(
                            classifyUIRuntimeDiagnostics(
                                diagnostics
                                    .filter((entry) => entry !== expectedError)
                                    .map((entry) => entry.replace(/^console warning: /, '')),
                            ).unexpected,
                        ).toEqual([])
                        return
                    }
                    if (!playerCast) {
                        // Move the already confirmed Region draft through Foundry's Region controls.
                        await page.getByRole('tab', { name: 'Region Controls' }).click()
                        await page.evaluate((id) => {
                            const app = foundry.applications.instances.get(id) as any
                            app.setPosition({ left: 10, top: 60, width: 550 })
                        }, dialogId)
                        const drag = await page.evaluate(() => {
                            const draft = canvas.scene.regions.find(
                                (entry: any) => entry.flags?.Ilaris?.zoneDraft,
                            ) as any
                            const shape = draft.shapes[0]
                            const radians = (shape.rotation * Math.PI) / 180
                            const center = {
                                x:
                                    shape.x +
                                    (Math.cos(radians) * shape.width) / 2 -
                                    (Math.sin(radians) * shape.height) / 2,
                                y:
                                    shape.y +
                                    (Math.sin(radians) * shape.width) / 2 +
                                    (Math.cos(radians) * shape.height) / 2,
                            }
                            return {
                                start: canvas.clientCoordinatesFromCanvas(center),
                                end: canvas.clientCoordinatesFromCanvas({
                                    x: center.x - canvas.grid.size,
                                    y: center.y,
                                }),
                                previousX: shape.x,
                            }
                        })
                        await page.mouse.move(drag.start.x, drag.start.y)
                        await page.screenshot({
                            path: testInfo.outputPath('draft-before-edit.png'),
                        })
                        await page.mouse.click(drag.start.x, drag.start.y)
                        await expect
                            .poll(() =>
                                page.evaluate(() => {
                                    const draft = canvas.scene.regions.find(
                                        (entry: any) => entry.flags?.Ilaris?.zoneDraft,
                                    ) as any
                                    return draft?.object?.controlled === true
                                }),
                            )
                            .toBe(true)
                        await page.mouse.move(drag.start.x - 12, drag.start.y)
                        await page.mouse.down()
                        await page.mouse.move(drag.end.x - 12, drag.end.y, { steps: 12 })
                        await page.mouse.up()
                        await expect
                            .poll(() =>
                                page.evaluate(() => {
                                    const draft = canvas.scene.regions.find(
                                        (entry: any) => entry.flags?.Ilaris?.zoneDraft,
                                    ) as any
                                    return draft?.shapes[0]?.x
                                }),
                            )
                            .not.toBe(drag.previousX)
                        confirmedShapes = await page.evaluate(() => {
                            const draft = canvas.scene.regions.find(
                                (entry: any) => entry.flags?.Ilaris?.zoneDraft,
                            ) as any
                            return draft.shapes.map((shape: any) => shape.toObject())
                        })
                    }
                    const cast = dialog.getByRole('button', { name: /Erfolgreich gewirkt/ })
                    await expect(cast).toBeVisible()
                    await cast.click({ force: true })
                    await expect(dialog.locator('.zone-placement-ready')).toBeHidden()
                    await expect
                        .poll(async () =>
                            gm.evaluate(
                                (spellUuid) =>
                                    canvas.scene.regions
                                        .filter(
                                            (region: any) =>
                                                region.flags?.Ilaris?.zone?.spellUuid === spellUuid,
                                        )
                                        .map((region: any) =>
                                            region.shapes.map((entry: any) => entry.toObject()),
                                        ),
                                fixture.spellUuid,
                            ),
                        )
                        .toEqual([confirmedShapes])
                    await page.screenshot({ path: testInfo.outputPath(`${variant}-wall-cast.png`) })
                    const reloadContext = await browser.newContext({
                        storageState: await gm.context().storageState(),
                    })
                    try {
                        const reloaded = await reloadContext.newPage()
                        await reloaded.goto('/game')
                        await reloaded.waitForFunction(
                            ({ sceneId }) => game.ready && game.scenes.has(sceneId),
                            fixture,
                        )
                        const persisted = await reloaded.evaluate(
                            ({ sceneId, spellUuid }) =>
                                game.scenes
                                    .get(sceneId)
                                    .regions.filter(
                                        (region: any) =>
                                            region.flags?.Ilaris?.zone?.spellUuid === spellUuid,
                                    )
                                    .map((region: any) =>
                                        region.shapes.map((entry: any) => entry.toObject()),
                                    ),
                            fixture,
                        )
                        expect(persisted).toEqual([confirmedShapes])
                    } finally {
                        await reloadContext.close()
                    }
                }
                await page.screenshot({
                    path: testInfo.outputPath(`${orientation}-${shape}-placed.png`),
                })
                if (scaled)
                    expect(diagnostics.map((value) => value.trim())).toEqual([
                        'console warning: Die Zone liegt außerhalb der zulässigen Reichweite.',
                    ])
                else
                    expect(
                        classifyUIRuntimeDiagnostics(
                            diagnostics.map((entry) => entry.replace(/^console warning: /, '')),
                        ).unexpected,
                    ).toEqual([])
            } finally {
                await runE2ECleanups([
                    {
                        name: 'close fixture applications',
                        run: () =>
                            page.evaluate(async (actorName) => {
                                for (const app of foundry.applications.instances.values() as any)
                                    if (
                                        app.actor?.name === actorName ||
                                        app.document?.name === actorName
                                    )
                                        await app.close()
                            }, `E2E-066 ${orientation} ${shape}`),
                    },
                    {
                        name: 'restore scene',
                        run: () =>
                            gm.evaluate(async (playerCast) => {
                                const data = (window as any).__hexPlacementCleanup
                                if (!data) return
                                if (playerCast) {
                                    await game.scenes.get(data.previousActiveSceneId)?.activate()
                                    if (game.paused !== data.paused)
                                        await game.togglePause(data.paused)
                                }
                                await game.scenes.get(data.previousSceneId)?.view()
                            }, playerCast),
                    },
                    {
                        name: 'delete scene',
                        run: () =>
                            gm.evaluate(async () => {
                                const data = (window as any).__hexPlacementCleanup
                                if (data?.sceneId) await game.scenes.get(data.sceneId)?.delete()
                            }),
                    },
                    {
                        name: 'delete actor',
                        run: () =>
                            gm.evaluate(async () => {
                                const data = (window as any).__hexPlacementCleanup
                                if (!data?.actorId) return
                                const messages = game.messages.filter(
                                    (message: any) => message.speaker?.actor === data.actorId,
                                )
                                if (messages.length)
                                    await ChatMessage.deleteDocuments(
                                        messages.map((message: any) => message.id),
                                    )
                                await game.actors.get(data.actorId)?.delete()
                            }),
                    },
                    {
                        name: 'verify cleanup',
                        run: () =>
                            gm.evaluate(() => {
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
                            if (setting) await restoreFoundrySetting(gm, setting)
                        },
                    },
                    { name: 'baseline', run: () => assertE2EBaseline(gm) },
                    {
                        name: 'close player session',
                        run: async () => {
                            await playerContext?.close()
                        },
                    },
                    { name: 'session', run: () => session.close() },
                ])
            }
        })
    }
}
