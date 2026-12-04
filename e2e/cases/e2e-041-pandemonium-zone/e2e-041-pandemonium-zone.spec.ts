/** E2E-041 - Pandämonium passive Zone ownership and movement marker lifecycle. */
import { expect, test } from '@playwright/test'
import { clearChatLog, foundryConfig, loginAndJoinWorld } from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'

const FLAG_KEY = 'e2ePandemoniumZone'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'

async function cleanup(page: import('@playwright/test').Page) {
    await page.evaluate(async (flagKey) => {
        const scene = canvas.scene as any
        const regionIds = Array.from(scene?.regions ?? [])
            .filter((region: any) => region.flags?.Ilaris?.[flagKey] === true)
            .map((region: any) => region.id)
        if (regionIds.length) await scene.deleteEmbeddedDocuments('Region', regionIds)
        for (const actor of game.actors ?? []) {
            const effectIds = Array.from(actor.effects ?? [])
                .filter((effect: any) => effect.flags?.Ilaris?.[flagKey] === true)
                .map((effect: any) => effect.id)
            if (effectIds.length) await actor.deleteEmbeddedDocuments('ActiveEffect', effectIds)
        }
        const tokenIds = Array.from(scene?.tokens ?? [])
            .filter((token: any) => token.flags?.Ilaris?.[flagKey] === true)
            .map((token: any) => token.id)
        if (tokenIds.length) await scene.deleteEmbeddedDocuments('Token', tokenIds)
        for (const actor of game.actors ?? []) {
            const itemIds = Array.from(actor.items ?? [])
                .filter((item: any) => item.flags?.Ilaris?.[flagKey] === true)
                .map((item: any) => item.id)
            if (itemIds.length) await actor.deleteEmbeddedDocuments('Item', itemIds)
        }
    }, FLAG_KEY)
}

test.describe('E2E-041 · Pandämonium passive Zone', () => {
    let diagnostics: string[] = []

    test.beforeEach(async ({ page }) => {
        diagnostics = []
        page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
        page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(`console: ${message.text()}`)
        })
        await loginAndJoinWorld(page, foundryConfig)
        await cleanup(page)
        await clearChatLog(page)
    })

    test.afterEach(async ({ page }) => {
        await runE2ECleanups([
            { name: 'Pandämonium documents', run: () => cleanup(page) },
            { name: 'chat', run: () => clearChatLog(page) },
        ])
        expect(diagnostics).toEqual([])
    })

    test('creates a Region-owned DOT and a source-linked table-managed movement marker', async ({
        page,
    }) => {
        const result = await page.evaluate(
            async ({ flagKey, packId }) => {
                const caster = game.actors?.getName('HatAlles') as any
                const normalActor = game.actors?.getName('Testlauf-Held') as any
                const unholyActor = game.actors?.getName('Testlauf-Npc') as any
                const scene = canvas.scene as any
                const spell = (await game.packs?.get(packId)?.getDocuments())?.find(
                    (entry: any) => entry.name === 'Pandämonium',
                ) as any
                if (!caster || !normalActor || !unholyActor || !scene || !spell)
                    throw new Error('Pandämonium-E2E-Grundlage fehlt.')
                const origin = {
                    x: canvas.dimensions.sceneX + canvas.grid.size * 12,
                    y: canvas.dimensions.sceneY + canvas.grid.size * 12,
                }
                const [unholyItem] = await unholyActor.createEmbeddedDocuments('Item', [
                    {
                        name: 'Unheilig',
                        type: 'vorteil',
                        flags: { Ilaris: { [flagKey]: true } },
                    },
                ])
                const createdTokens = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Pandämonium normales Ziel',
                        actorId: normalActor.id,
                        x: origin.x,
                        y: origin.y,
                        flags: { Ilaris: { [flagKey]: true } },
                    },
                    {
                        name: 'E2E Pandämonium Unheilig',
                        actorId: unholyActor.id,
                        x: origin.x,
                        y: origin.y,
                        flags: { Ilaris: { [flagKey]: true } },
                    },
                ])
                const normalTokenDocument = createdTokens.find(
                    (token: any) => token.name === 'E2E Pandämonium normales Ziel',
                )
                const unholyTokenDocument = createdTokens.find(
                    (token: any) => token.name === 'E2E Pandämonium Unheilig',
                )
                if (!normalTokenDocument || !unholyTokenDocument)
                    throw new Error('Pandämonium-Ziel-Token wurden nicht erzeugt.')
                await new Promise((resolve) => setTimeout(resolve, 250))
                const normalToken = canvas.tokens?.get(normalTokenDocument.id) as any
                const unholyToken = canvas.tokens?.get(unholyTokenDocument.id) as any
                if (!normalToken?.actor || !unholyToken?.actor || !unholyItem)
                    throw new Error('Pandämonium-Ziele sind nicht auf dem Canvas.')
                const { createZoneRegionData } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                const { createPersistentZone, resolveZoneMovementResistance } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
                const zone = foundry.utils.deepClone(spell.system.zone)
                const region = (await createPersistentZone({
                    scene,
                    regionData: createZoneRegionData(
                        zone,
                        { ...normalToken.center, direction: 0 },
                        {
                            flags: { Ilaris: { [flagKey]: true } },
                        },
                    ),
                    dialog: {
                        item: spell,
                        actor: caster,
                        zoneCasterTokenId: '',
                        armedInputValues: {},
                        maneuverDurationBonus: 0,
                        maechtigeMagieQs: 0,
                        getSelectedSpellModificationId: () => '',
                    },
                    zone,
                    preEffects: spell.system.preEffects,
                })) as any
                if (!region) throw new Error('Pandämonium-Region wurde nicht erzeugt.')
                const renderedRegion = canvas.regions?.get(region.id) as any
                if (!renderedRegion) throw new Error('Pandämonium-Region ist nicht gerendert.')
                const outline = renderedRegion.getChildByName('ilaris-zone-circle-outline')
                const outlineBounds = outline?.getLocalBounds()
                const circleDisplay = {
                    outlineRadiusMatches:
                        Math.abs((outlineBounds?.width ?? 0) - 2 * region.shapes[0].radius) < 10,
                    highlightMode: region.highlightMode,
                }
                const ownership = region.flags?.Ilaris?.zone
                const normalDot = Array.from(normalToken.actor.effects ?? []).find(
                    (effect: any) => effect.flags?.ilaris?.zoneRegionId === region.id,
                ) as any
                await resolveZoneMovementResistance(
                    normalToken.actor,
                    {
                        sceneId: scene.id,
                        regionId: region.id,
                        tokenId: normalTokenDocument.id,
                        applicationId: ownership.applicationId,
                        spellUuid: spell.uuid,
                        spellName: spell.name,
                        casterUuid: caster.uuid,
                        failureMarkerName: 'Bewegung fehlgeschlagen',
                        origin: { x: origin.x, y: origin.y },
                    },
                    false,
                )
                const marker = Array.from(normalToken.actor.effects ?? []).find(
                    (effect: any) => effect.flags?.ilaris?.zoneMovementResistanceMarker === true,
                ) as any
                const tokenPositionAfterFailure = {
                    x: normalTokenDocument.x,
                    y: normalTokenDocument.y,
                }
                await resolveZoneMovementResistance(
                    normalToken.actor,
                    {
                        sceneId: scene.id,
                        regionId: region.id,
                        tokenId: normalTokenDocument.id,
                        applicationId: ownership.applicationId,
                        spellUuid: spell.uuid,
                    },
                    true,
                )
                await region.delete()
                await new Promise((resolve) => setTimeout(resolve, 250))
                return {
                    normalDot: normalDot && {
                        type: normalDot.changes?.[0]?.type,
                        value: normalDot.changes?.[0]?.value,
                        damageType: normalDot.flags?.ilaris?.dotDamageTypes?.[0]?.damageType,
                        durationType: normalDot.system?.ilarisTiming?.durationType,
                    },
                    unholyDot: Array.from(unholyToken.actor.effects ?? []).some(
                        (effect: any) => effect.flags?.ilaris?.zoneRegionId === region.id,
                    ),
                    marker: marker && {
                        regionId: marker.flags?.ilaris?.zoneRegionId,
                        spellUuid: marker.flags?.ilaris?.spellUuid,
                        origin: marker.flags?.ilaris?.zoneMovementOrigin,
                    },
                    tokenPositionAfterFailure,
                    tokenPositionBeforeFailure: origin,
                    markerRemaining: Array.from(normalToken.actor.effects ?? []).some(
                        (effect: any) =>
                            effect.flags?.ilaris?.zoneMovementResistanceMarker === true,
                    ),
                    dotRemaining: Array.from(normalToken.actor.effects ?? []).some(
                        (effect: any) => effect.flags?.ilaris?.zoneRegionId === region.id,
                    ),
                    circleDisplay,
                    notices: game.messages.contents.filter((message: any) =>
                        message.content.includes('Bewegungsursprung'),
                    ).length,
                    regionId: region.id,
                }
            },
            { flagKey: FLAG_KEY, packId: SPELL_PACK },
        )

        expect(result.normalDot).toEqual({
            type: 'dot',
            value: '2W6',
            damageType: 'PROFAN',
            durationType: 'infinite',
        })
        expect(result.unholyDot).toBe(false)
        expect(result.marker).toEqual({
            regionId: result.regionId,
            spellUuid: expect.stringContaining('veNTD1rnQURhqGjs'),
            origin: result.tokenPositionBeforeFailure,
        })
        expect(result.tokenPositionAfterFailure).toEqual(result.tokenPositionBeforeFailure)
        expect(result.notices).toBe(1)
        expect(result.markerRemaining).toBe(false)
        expect(result.dotRemaining).toBe(false)
        expect(result.circleDisplay).toEqual({
            outlineRadiusMatches: true,
            highlightMode: 'coverage',
        })
    })

    test('draws only visible Ilaris circles on hex and gridless scenes', async ({ page }) => {
        const fixture = await page.evaluate(async () => {
            const sceneData = {
                name: 'E2E circle outline display',
                width: 1200,
                height: 1000,
                grid: { type: CONST.GRID_TYPES.HEXODDR, size: 100, distance: 1 },
            }
            const originalSceneId = canvas.scene.id
            const scene = await Scene.create(sceneData)
            return { originalSceneId, sceneId: scene.id }
        })
        try {
            const ids = await page.evaluate(async ({ sceneId }) => {
                const scene = game.scenes.get(sceneId)
                await scene.view()
                const { createZoneRegionData } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                const placement = { x: 550, y: 450, direction: 0 }
                const flags = { Ilaris: { zoneDraft: { ownerUserId: game.user.id } } }
                const circle = createZoneRegionData({ shape: 'circle', distance: 2 }, placement, {
                    flags,
                    grid: scene.grid,
                })
                const cone = createZoneRegionData(
                    { shape: 'cone', distance: 2, angle: 90 },
                    placement,
                    { flags, grid: scene.grid },
                )
                const [circleDoc, coneDoc] = await scene.createEmbeddedDocuments('Region', [
                    { ...circle, name: 'Circle under test' },
                    { ...cone, name: 'Cone comparison' },
                ])
                return { circle: circleDoc.id, cone: coneDoc.id }
            }, fixture)
            const readDisplay = () =>
                page.evaluate(({ circle, cone }) => {
                    const outlineWidth = (id: string) =>
                        canvas.regions
                            .get(id)
                            ?.getChildByName('ilaris-zone-circle-outline')
                            ?.getLocalBounds().width ?? 0
                    return {
                        gridless: canvas.grid.isGridless,
                        hex: canvas.grid.isHexagonal,
                        circleDrawn: outlineWidth(circle) > 400,
                        coneDrawn: outlineWidth(cone) > 0,
                    }
                }, ids)
            await expect.poll(readDisplay).toEqual({
                gridless: false,
                hex: true,
                circleDrawn: true,
                coneDrawn: false,
            })
            await page.evaluate(async ({ sceneId }) => {
                await game.scenes.get(sceneId).update({ 'grid.type': CONST.GRID_TYPES.GRIDLESS })
            }, fixture)
            await expect.poll(readDisplay).toEqual({
                gridless: true,
                hex: false,
                circleDrawn: true,
                coneDrawn: false,
            })
            await page.evaluate(
                async ({ circle, sceneId }) => {
                    await game.scenes.get(sceneId).regions.get(circle).update({
                        visibility: CONST.REGION_VISIBILITY.LAYER,
                    })
                },
                { circle: ids.circle, sceneId: fixture.sceneId },
            )
            await page
                .locator('#scene-controls button.layer[data-control="tokens"]')
                .first()
                .click()
            await expect.poll(readDisplay).toEqual({
                gridless: true,
                hex: false,
                circleDrawn: false,
                coneDrawn: false,
            })
        } finally {
            await page.evaluate(async ({ originalSceneId, sceneId }) => {
                await game.scenes.get(originalSceneId).view()
                await game.scenes.get(sceneId)?.delete()
            }, fixture)
        }
    })

    test('keeps the circle and native square-grid coverage together through placement and drag', async ({
        page,
    }, testInfo) => {
        const fixture = await page.evaluate(async () => {
            const originalSceneId = canvas.scene.id
            const activeSceneId = game.scenes.active.id
            const scene = await Scene.create({
                name: 'E2E Pandämonium square coverage',
                width: 1800,
                height: 1400,
                padding: 0,
                grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 1, units: 'Schritt' },
            })
            return { originalSceneId, activeSceneId, sceneId: scene.id }
        })
        try {
            await page.evaluate((id) => game.scenes.get(id).activate(), fixture.sceneId)
            await page.waitForFunction(
                (id) => canvas.ready && canvas.scene.id === id,
                fixture.sceneId,
            )
            await page.evaluate(() => canvas.animatePan({ x: 800, y: 600, scale: 1 }))
            const pointer = ({ x, y }: { x: number; y: number }) =>
                page.evaluate(
                    (point) => {
                        const { x, y } = canvas.stage.worldTransform.apply(point)
                        return { x, y }
                    },
                    { x, y },
                )
            const origin = await pointer({ x: 800, y: 600 })

            // Start the real adapter's placement with the packed spell profile. Pointer
            // input and Escape drive Foundry's preview, confirmation, and cancellation.
            const beginPlacement = () =>
                page.evaluate(async (packId) => {
                    const pack = game.packs.get(packId)
                    const spell = (await pack.getDocument('veNTD1rnQURhqGjs')) as any
                    const { placeZonePreview } =
                        await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                    delete (window as any).__e2eCirclePlacement
                    void placeZonePreview(spell.system.zone, { center: { x: 800, y: 600 } }).then(
                        (result) => {
                            ;(window as any).__e2eCirclePlacement = result
                        },
                    )
                }, SPELL_PACK)
            const readDisplay = (regionId?: string) =>
                page.evaluate((id) => {
                    // The native renderer consumes these exact cell offsets. Inspect them
                    // directly instead of duplicating Foundry's coverage algorithm.
                    const preview = canvas.regions.preview.children.find(
                        (child: any) => child.document?.shapes?.[0]?.type === 'circle',
                    ) as any
                    const region = id ? (canvas.regions.get(id) as any) : preview
                    const shape = region?.animationState?.shapes?.[0]
                    const outline = region
                        ?.getChildByName('ilaris-zone-circle-outline')
                        ?.getLocalBounds()
                    if (!shape || !outline || outline.width <= 0) return null
                    const offsets = region._getCoveredGridSpaceOffsets() as Array<{
                        i: number
                        j: number
                    }>
                    const keys = offsets.map(({ i, j }) => `${i},${j}`).sort()
                    const partial = offsets.find((offset) => {
                        const center = canvas.grid.getCenterPoint(offset)
                        const dx = Math.abs(center.x - shape.x)
                        const dy = Math.abs(center.y - shape.y)
                        return (
                            Math.hypot(dx, dy) < shape.radius &&
                            Math.hypot(dx + 50, dy + 50) > shape.radius
                        )
                    })
                    const excluded = canvas.grid.getOffset({ x: shape.x + 300, y: shape.y })
                    return {
                        x: shape.x,
                        y: shape.y,
                        radius: shape.radius,
                        outlineX: outline.x + outline.width / 2,
                        outlineY: outline.y + outline.height / 2,
                        outlineWidth: outline.width,
                        mode: region.document.highlightMode,
                        selected: region.controlled,
                        partialIncluded: Boolean(partial),
                        excludedAbsent: !keys.includes(`${excluded.i},${excluded.j}`),
                        keys,
                    }
                }, regionId)
            const expectCircle = async (regionId?: string) => {
                await expect
                    .poll(() => readDisplay(regionId))
                    .toMatchObject({
                        radius: 200,
                        mode: 'coverage',
                        partialIncluded: true,
                        excludedAbsent: true,
                    })
                const display = (await readDisplay(regionId))!
                expect(display.outlineWidth).toBeGreaterThanOrEqual(400)
                expect(display.outlineWidth).toBeLessThan(410)
                expect(display.outlineX).toBeCloseTo(display.x)
                expect(display.outlineY).toBeCloseTo(display.y)
                return display
            }
            await beginPlacement()
            await page.waitForFunction(() => Boolean((canvas.regions as any)._placementContext))
            await page.mouse.move(origin.x, origin.y)
            await expectCircle()
            await page.keyboard.press('Escape')
            await expect
                .poll(() => page.evaluate(() => (window as any).__e2eCirclePlacement))
                .toBeNull()
            await expect.poll(() => readDisplay()).toBeNull()

            await page.mouse.move(origin.x - 100, origin.y)
            await beginPlacement()
            await page.waitForFunction(() => Boolean((canvas.regions as any)._placementContext))
            await page.mouse.move(origin.x, origin.y)
            const placed = await expectCircle()
            await page.mouse.click(origin.x, origin.y)
            await page.waitForFunction(() =>
                Boolean((window as any).__e2eCirclePlacement?.regionData),
            )
            const regionId = await page.evaluate(async (packId) => {
                const { regionData } = (window as any).__e2eCirclePlacement
                const spell = (await game.packs.get(packId).getDocument('veNTD1rnQURhqGjs')) as any
                const [region] = await canvas.scene.createEmbeddedDocuments('Region', [
                    {
                        ...regionData,
                        name: 'E2E Pandämonium coverage',
                        flags: {
                            Ilaris: {
                                zone: {
                                    spellUuid: spell.uuid,
                                    profile: spell.system.zone,
                                    applicationId: 'e2e-circle-coverage',
                                    durationType: 'sceneRounds',
                                    remaining: 4,
                                },
                            },
                        },
                    },
                ])
                return region.id
            }, SPELL_PACK)
            await page
                .locator('#scene-controls button.layer[data-control="regions"]')
                .first()
                .click()
            await page
                .locator('#scene-controls-tools [data-tool="ilarisZoneAdministration"]')
                .click()
            const manager = page.locator('.zone-administration-dialog').last()
            await manager.locator(`[data-zone-id="${regionId}"] [data-action="selectZone"]`).click()
            await expect.poll(() => readDisplay(regionId)).toMatchObject({ selected: true })
            await manager.locator('.window-header [data-action="close"]').click()
            await expect(manager).toBeHidden()
            const original = await expectCircle(regionId)
            expect(original.keys).toEqual(placed.keys)
            await page.screenshot({ path: testInfo.outputPath('selected-circle-coverage.png') })

            const end = await pointer({ x: placed.x + 200, y: placed.y })
            const start = await pointer({ x: placed.x + 100, y: placed.y })
            const startDrag = async () => {
                await page.mouse.move(start.x, start.y)
                await page.mouse.down()
                await page.mouse.move(end.x, end.y, { steps: 20 })
                await expect
                    .poll(() => readDisplay())
                    .toMatchObject({ x: original.x + 100, y: original.y })
                const moving = await expectCircle()
                expect(moving.keys).not.toEqual(original.keys)
                return moving
            }
            await startDrag()
            await page.keyboard.press('Escape')
            await page.mouse.up()
            await expect.poll(() => readDisplay()).toBeNull()
            await expect
                .poll(() => readDisplay(regionId))
                .toMatchObject({
                    x: original.x,
                    y: original.y,
                    keys: original.keys,
                })
            const moving = await startDrag()
            await page.mouse.up()
            await expect
                .poll(() => readDisplay(regionId))
                .toMatchObject({
                    x: moving.x,
                    y: moving.y,
                    keys: moving.keys,
                })
            await page.reload()
            await page.waitForFunction(
                (id) => game.ready && canvas.ready && canvas.scene.id === id,
                fixture.sceneId,
            )
            await expect
                .poll(() => readDisplay(regionId))
                .toMatchObject({
                    x: moving.x,
                    y: moving.y,
                    keys: moving.keys,
                })
            await expectCircle(regionId)
        } finally {
            await page.mouse.up()
            await page.evaluate(async ({ originalSceneId, activeSceneId, sceneId }) => {
                await game.scenes.get(activeSceneId)?.activate()
                await game.scenes.get(originalSceneId)?.view()
                await game.scenes.get(sceneId)?.delete()
                delete (window as any).__e2eCirclePlacement
            }, fixture)
        }
    })
})
