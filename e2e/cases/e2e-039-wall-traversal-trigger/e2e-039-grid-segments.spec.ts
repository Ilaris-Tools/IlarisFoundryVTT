/** Observe Foundry's native movement segments and wall traversal on each grid. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { createE2ESession, openChatSidebar } from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'

for (const gridType of ['SQUARE', 'HEXODDR', 'HEXODDQ', 'GRIDLESS'] as const) {
    test(`native wall traversal segments on ${gridType}`, async ({ browser }) => {
        test.setTimeout(120000)
        const session = await createE2ESession(browser)
        const page = session.page
        const diagnostics: string[] = []
        page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
        page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`${message.type()}: ${message.text()}`)
        })
        try {
            await assertE2EBaseline(page)
            const fixture = await page.evaluate(async (gridName) => {
                const previousSceneId = canvas.scene?.id
                const wasPaused = game.paused
                const caster = game.actors.getName('HatAlles') as any
                const actor = game.actors.getName('Testlauf-Held') as any
                const spell = (
                    await game.packs.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
                )?.find((item: any) => item.name === 'Wand aus Dornen') as any
                if (!previousSceneId || !caster || !actor || !spell)
                    throw new Error('Missing baseline fixture')
                const cleanup = {
                    previousSceneId,
                    wasPaused,
                    sceneId: '',
                    hook: 0,
                    messageHook: 0,
                    messageIds: [] as string[],
                    segments: [] as any[],
                }
                ;(window as any).__gridMovementCleanup = cleanup
                const scene = (await Scene.create({
                    name: `E2E-039 segments ${gridName}`,
                    width: 3000,
                    height: 3000,
                    padding: 0,
                    grid: {
                        type: (CONST.GRID_TYPES as any)[gridName],
                        size: 100,
                        distance: 1,
                        units: 'Schritt',
                    },
                })) as any
                cleanup.sceneId = scene.id
                await scene.view()
                if (game.paused) await game.togglePause(false, { broadcast: true })
                cleanup.messageHook = Hooks.on('createChatMessage', (message: any) =>
                    cleanup.messageIds.push(message.id),
                )
                const [token] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Segment Target',
                        actorId: actor.id,
                        actorLink: false,
                        x: 1000,
                        y: 800,
                        width: 1,
                        height: 1,
                    },
                ])
                await new Promise<void>((resolve) => {
                    if (canvas.tokens.get(token.id)) return resolve()
                    const hook = Hooks.on('drawToken', (placeable: any) => {
                        if (placeable.id === token.id) {
                            Hooks.off('drawToken', hook)
                            resolve()
                        }
                    })
                })
                const target = canvas.tokens.get(token.id) as any
                const { createPersistentZone } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
                const { createZoneRegionData } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                const zone = foundry.utils.deepClone(spell.system.zone)
                const placement = {
                    x: target.center.x - 200,
                    y: target.center.y + 200,
                    direction: 0,
                }
                const region = await createPersistentZone({
                    scene,
                    regionData: createZoneRegionData(zone, placement),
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
                })
                if (!region) throw new Error('Wall Region missing')
                cleanup.hook = Hooks.on('moveToken', (document: any, movement: any) => {
                    if (
                        document.id !== token.id ||
                        !movement.origin ||
                        !movement.passed?.waypoints?.length
                    )
                        return
                    const segments = document.segmentizeRegionMovementPath(region, [
                        movement.origin,
                        ...movement.passed.waypoints,
                    ])
                    cleanup.segments.push(
                        ...segments.map((segment: any) => ({
                            type: segment.type,
                            action: segment.action,
                        })),
                    )
                })
                await canvas.animatePan({ x: target.center.x, y: target.center.y + 200, scale: 1 })
                const transform = canvas.stage.worldTransform
                const start = transform.apply(target.center)
                const end = transform.apply({ x: target.center.x, y: target.center.y + 400 })
                return {
                    tokenId: token.id,
                    regionId: region.id,
                    start: { x: start.x, y: start.y },
                    end: { x: end.x, y: end.y },
                    segmentTypes: CONST.REGION_MOVEMENT_SEGMENTS,
                }
            }, gridType)
            await page.mouse.move(fixture.start.x, fixture.start.y)
            await page.mouse.down()
            await page.mouse.move(fixture.end.x, fixture.end.y, { steps: 12 })
            await page.mouse.up()
            await expect
                .poll(() =>
                    page.evaluate(() =>
                        (window as any).__gridMovementCleanup.segments.map(
                            (segment: any) => segment.type,
                        ),
                    ),
                )
                .toEqual(
                    expect.arrayContaining([fixture.segmentTypes.ENTER, fixture.segmentTypes.EXIT]),
                )
            await expect
                .poll(() =>
                    page.evaluate(
                        (regionId) =>
                            game.messages.contents.some((message: any) => {
                                const encoded = message.content.match(
                                    /data-pre-effect-data="([^"]+)"/,
                                )?.[1]
                                return (
                                    encoded &&
                                    JSON.parse(decodeURIComponent(encoded)).traversal?.regionId ===
                                        regionId
                                )
                            }),
                        fixture.regionId,
                    ),
                )
                .toBe(true)
            const messageId = await page.evaluate((regionId) => {
                return game.messages.contents.find((message: any) => {
                    const encoded = message.content.match(/data-pre-effect-data="([^"]+)"/)?.[1]
                    return (
                        encoded &&
                        JSON.parse(decodeURIComponent(encoded)).traversal?.regionId === regionId
                    )
                })?.id
            }, fixture.regionId)
            await openChatSidebar(page)
            await expect(
                page.locator(`#chat .chat-message[data-message-id="${messageId}"] .resist-button`),
            ).toBeVisible()
            expect(diagnostics).toEqual([])
        } finally {
            await runE2ECleanups([
                {
                    name: 'fixture and previous scene',
                    run: () =>
                        page.evaluate(async () => {
                            const data = (window as any).__gridMovementCleanup
                            if (!data) return
                            if (data.hook) Hooks.off('moveToken', data.hook)
                            if (data.messageHook) Hooks.off('createChatMessage', data.messageHook)
                            const messages = data.messageIds.filter((id: string) =>
                                game.messages.get(id),
                            )
                            if (messages.length) await ChatMessage.deleteDocuments(messages)
                            await game.scenes.get(data.previousSceneId)?.view()
                            await game.scenes.get(data.sceneId)?.delete()
                            if (game.paused !== data.wasPaused)
                                await game.togglePause(data.wasPaused, { broadcast: true })
                            if (
                                game.scenes.get(data.sceneId) ||
                                data.messageIds.some((id: string) => game.messages.get(id))
                            )
                                throw new Error('Movement fixture remains')
                            delete (window as any).__gridMovementCleanup
                        }),
                },
                { name: 'baseline', run: () => assertE2EBaseline(page) },
                { name: 'session', run: () => session.close() },
            ])
        }
    })
}
