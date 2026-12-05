import { expect, test } from '@playwright/test'
import { E2E_BASELINE } from '../../shared/baseline'
import { foundryConfig, loginAndJoinWorld, openChatSidebar } from '../../shared/fixtures/foundry'
import { dragSceneToken } from '../../shared/fixtures/token-movement'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

test('Pandämonium asks the owner exactly once per internal move, exit and re-entry', async ({
    page: gm,
    browser,
}, testInfo) => {
    const playerContext = await browser.newContext()
    const player = await playerContext.newPage()
    const diagnostics: string[] = []
    let paused: boolean | undefined
    const runId = crypto.randomUUID()
    try {
        await loginAndJoinWorld(gm, foundryConfig)
        await loginAndJoinWorld(player, { ...foundryConfig, username: E2E_BASELINE.users.player })
        for (const client of [gm, player]) {
            client.on('pageerror', (error) => diagnostics.push(error.message))
            client.on('console', (message) => {
                if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
            })
        }
        paused = await gm.evaluate(() => game.paused)
        if (paused) await gm.evaluate(() => game.togglePause(false, { broadcast: true }))
        await player.waitForFunction(() => !game.paused)
        await openChatSidebar(player)

        const setup = await gm.evaluate(
            async ({ runId, names }) => {
                const scene = canvas.scene as any
                const caster = game.actors.getName(names.allCapabilities)
                const target = game.actors.getName(names.hero)
                const pack = game.packs.get('Ilaris.zauberspruche-und-rituale') as any
                const spell = (await pack.getDocuments()).find(
                    (item: any) => item.name === 'Pandämonium',
                )
                if (!spell || !caster || !target) throw new Error('Pandämonium-Testdaten fehlen.')
                const { createPersistentZone } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
                const { createZoneRegionData } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                const { materializeZoneGeometry } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-profile.js')
                const cells = canvas.grid.size
                // Use the authored amplification when the scene grid represents more than one Schritt.
                const qs = Math.max(
                    0,
                    Math.ceil(
                        (2 * scene.grid.distance - spell.system.zone.distance) /
                            spell.system.zone.scaling.distancePerQs,
                    ),
                )
                const zone = materializeZoneGeometry(spell.system.zone, qs)
                const radiusCells = Math.ceil(zone.distance / scene.grid.distance)
                const { sceneX, sceneY, sceneWidth, sceneHeight } = canvas.dimensions
                const flags = { Ilaris: { e2ePandemoniumMovement: runId } }
                // Choose space away from existing actors so the passive DOT only affects the fixture.
                let start: { x: number; y: number } | undefined
                for (
                    let row = radiusCells + 1;
                    !start && row < sceneHeight / cells - radiusCells - 1;
                    row++
                ) {
                    for (
                        let col = radiusCells + 1;
                        col < sceneWidth / cells - radiusCells - 3;
                        col++
                    ) {
                        const center = {
                            x: sceneX + (col + 0.5) * cells,
                            y: sceneY + (row + 0.5) * cells,
                        }
                        if (
                            Array.from(scene.tokens).every((token: any) => {
                                const point = token.getCenterPoint()
                                return (
                                    Math.hypot(point.x - center.x, point.y - center.y) >
                                    (radiusCells + Math.max(token.width, token.height) + 2) * cells
                                )
                            })
                        ) {
                            start = center
                            break
                        }
                    }
                }
                if (!start) throw new Error('Kein freier Platz für die Pandämonium-Testzone.')
                const [token] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Pandämonium Bewegung',
                        actorId: target.id,
                        actorLink: false,
                        width: 1,
                        height: 1,
                        x: start.x - cells / 2,
                        y: start.y - cells / 2,
                        flags,
                    },
                ])
                const region = await createPersistentZone({
                    scene,
                    regionData: createZoneRegionData(zone, { ...start, direction: 0 }, { flags }),
                    dialog: { actor: caster, item: spell, maechtigeMagieQs: qs },
                    zone,
                    preEffects: spell.system.preEffects,
                })
                if (!region || !token.testInsideRegion(region))
                    throw new Error('Testtoken muss innerhalb der Zone beginnen.')
                const requests: any[] = []
                const handler = (packet: any) => {
                    if (
                        packet.type === 'dispatchZoneMovementResistance' &&
                        packet.data?.tokenId === token.id &&
                        packet.data?.userId === game.users.getName('e2e-player')?.id
                    )
                        requests.push(packet.data)
                }
                const scope = window as any
                scope.__e2ePandemoniumMovement = { requests, handler }
                game.socket.on('system.Ilaris', handler)
                return {
                    tokenId: token.id,
                    regionId: region.id,
                    start,
                    cells,
                    outside: radiusCells + 2,
                }
            },
            { runId, names: E2E_BASELINE.actors },
        )

        await player.waitForFunction(
            ({ tokenId, regionId }) =>
                Boolean(canvas.tokens.get(tokenId)?.isOwner && canvas.scene.regions.has(regionId)),
            setup,
        )
        await player.evaluate(async ({ start, outside, cells }) => {
            await canvas.animatePan({
                x: start.x + (outside * cells) / 2,
                y: start.y,
                scale: Math.min(1, 380 / (outside * cells)),
            })
        }, setup)

        const prompt = player.locator(
            `.resist-button[data-pre-effect-data*="${setup.regionId}"][data-pre-effect-data*="${setup.tokenId}"]`,
        )
        await expect(prompt).toHaveCount(0)
        const offsets = [1, setup.outside, 0]
        for (const [index, offset] of offsets.entries()) {
            const destination = { x: setup.start.x + offset * setup.cells, y: setup.start.y }
            const origin = await gm.evaluate((id) => {
                const token = canvas.scene.tokens.get(id)
                return { x: token.x, y: token.y }
            }, setup.tokenId)
            await dragSceneToken(player, setup.tokenId, destination)
            await expect
                .poll(() =>
                    gm.evaluate(
                        ({ tokenId, regionId, destination }) => {
                            const token = canvas.scene.tokens.get(tokenId)
                            return {
                                arrived: Math.abs(token.getCenterPoint().x - destination.x) <= 12,
                                inside: token.testInsideRegion(canvas.scene.regions.get(regionId)),
                                dot: Array.from(token.actor.effects).some(
                                    (effect: any) =>
                                        effect.flags?.ilaris?.zoneRegionId === regionId &&
                                        effect.changes.some((change: any) => change.type === 'dot'),
                                ),
                            }
                        },
                        { ...setup, destination },
                    ),
                )
                .toEqual({ arrived: true, inside: index !== 1, dot: index !== 1 })
            await expect(prompt.nth(index)).toBeVisible()
            await expect(prompt.nth(index)).toHaveText('Widerstand leisten (GE)')
            await gm.waitForFunction(
                (n) => (window as any).__e2ePandemoniumMovement.requests.length >= n,
                index + 1,
            )

            // Re-deliver the actual forwarded packet after the owner's visible prompt.
            // Waiting for the receiver to finish makes a late duplicate deterministic.
            const messages = await gm.evaluate(
                async ({ index, tokenId, regionId }) => {
                    const { requests } = (window as any).__e2ePandemoniumMovement
                    const { dispatchPersistentZoneMovementResistanceFromRequest } =
                        await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
                    await dispatchPersistentZoneMovementResistanceFromRequest(requests[index])
                    const prompts = game.messages.contents.flatMap((message: any) => {
                        const encoded = message.content.match(/data-pre-effect-data="([^"]+)"/)?.[1]
                        if (!encoded) return []
                        const data = JSON.parse(decodeURIComponent(encoded))
                        const movement = data.zoneMovementResistance
                        if (movement?.regionId !== regionId || movement.tokenId !== tokenId)
                            return []
                        return [
                            {
                                origin: movement.origin,
                                attribute: data.avoidTest.attribut,
                                difficulty: data.avoidTest.resistDifficulty,
                            },
                        ]
                    })
                    return { prompts, ids: requests.map((request: any) => request.movement.id) }
                },
                { index, tokenId: setup.tokenId, regionId: setup.regionId },
            )
            expect(new Set(messages.ids).size).toBe(index + 1)
            expect(messages.prompts).toHaveLength(index + 1)
            expect(messages.prompts[index]).toEqual({
                origin,
                attribute: 'GE',
                difficulty: 16,
            })
            await expect(prompt).toHaveCount(index + 1)
        }
        await testInfo.attach('GE-Proben nach Bewegung, Austritt und Wiedereintritt', {
            body: await player.screenshot(),
            contentType: 'image/png',
        })
        expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'remove owned movement prompts, Region and Token',
                run: () =>
                    gm.evaluate(async (runId) => {
                        const scope = window as any
                        if (scope.__e2ePandemoniumMovement) {
                            game.socket.off('system.Ilaris', scope.__e2ePandemoniumMovement.handler)
                            delete scope.__e2ePandemoniumMovement
                        }
                        const scene = canvas.scene as any
                        const owned = (doc: any) =>
                            doc.flags?.Ilaris?.e2ePandemoniumMovement === runId
                        const regionIds = scene.regions.filter(owned).map((r: any) => r.id)
                        const tokenIds = scene.tokens.filter(owned).map((t: any) => t.id)
                        const messages = game.messages.filter((message: any) => {
                            const encoded = message.content.match(
                                /data-pre-effect-data="([^"]+)"/,
                            )?.[1]
                            const movement =
                                encoded &&
                                JSON.parse(decodeURIComponent(encoded)).zoneMovementResistance
                            return (
                                movement &&
                                regionIds.includes(movement.regionId) &&
                                tokenIds.includes(movement.tokenId)
                            )
                        })
                        if (messages.length)
                            await ChatMessage.deleteDocuments(messages.map((m: any) => m.id))
                        if (regionIds.length)
                            await scene.deleteEmbeddedDocuments('Region', regionIds)
                        if (tokenIds.length) await scene.deleteEmbeddedDocuments('Token', tokenIds)
                    }, runId),
            },
            {
                name: 'restore original pause state',
                run: () =>
                    paused
                        ? gm.evaluate(() => game.togglePause(true, { broadcast: true }))
                        : Promise.resolve(),
            },
            { name: 'close player client', run: () => playerContext.close() },
        ])
    }
})
