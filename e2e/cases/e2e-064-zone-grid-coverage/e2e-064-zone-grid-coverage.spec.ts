/** E2E-064 – Native grid coverage and Ignisphaero damage bands on a free hex grid. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import {
    captureDiceRandomUniform,
    createE2ESession,
    restoreDiceRandomUniform,
} from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'

for (const [orientation, gridDistance] of [
    ['SQUARE', 1],
    ['HEXODDR', 1],
    ['HEXODDQ', 1],
    ['SQUARE', 2],
] as const) {
    test(`native Zone coverage and sphere falloff on ${orientation} at grid distance ${gridDistance}`, async ({
        browser,
    }) => {
        test.setTimeout(120000)
        const session = await createE2ESession(browser)
        const gm = session.page
        const diagnostics: string[] = []
        gm.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
        gm.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`console ${message.type()}: ${message.text()}`)
        })
        try {
            await assertE2EBaseline(gm)
            await captureDiceRandomUniform(gm)
            const fixture = await gm.evaluate(
                async ({ gridName, gridDistance }) => {
                    const previousSceneId = canvas.scene?.id
                    const targetBase = game.actors?.getName('Testlauf-Npc') as any
                    if (!previousSceneId || !targetBase)
                        throw new Error('E2E baseline actor or scene missing')
                    const cleanup = {
                        previousSceneId,
                        sceneId: '',
                        actorIds: [] as string[],
                        tokenIds: [] as string[],
                        regionIds: [] as string[],
                        messageIds: [] as string[],
                        messageHookId: 0,
                    }
                    ;(window as any).__zoneGridCleanup = cleanup
                    const scene = (await Scene.create({
                        name: `E2E Grid Coverage ${gridName}`,
                        width: 3000,
                        height: 3000,
                        padding: 0,
                        grid: {
                            type: (CONST.GRID_TYPES as any)[gridName],
                            size: 100,
                            distance: gridDistance,
                            units: 'Schritt',
                        },
                    })) as any
                    cleanup.sceneId = scene.id
                    await scene.view()
                    const caster = (await Actor.create({
                        type: 'kreatur',
                        name: `E2E Coverage Caster ${gridName}`,
                    })) as any
                    cleanup.actorIds.push(caster.id)
                    const targetPrefix = `E2E Grid ${gridName} ${foundry.utils.randomID()}`
                    cleanup.messageHookId = Hooks.on('createChatMessage', (message: any) => {
                        if (
                            message.speaker?.actor === caster.id &&
                            message.content.includes(targetPrefix)
                        )
                            cleanup.messageIds.push(message.id)
                    })
                    const sphere = (await Actor.create({
                        type: 'kreatur',
                        name: `E2E Coverage Sphere ${gridName}`,
                    })) as any
                    cleanup.actorIds.push(sphere.id)
                    const grid = scene.grid
                    const origin = { i: 12, j: 12 }
                    const originPosition = grid.getTopLeftPoint(origin)
                    const [sphereToken] = await scene.createEmbeddedDocuments('Token', [
                        {
                            name: `E2E Coverage Sphere ${gridName}`,
                            actorId: sphere.id,
                            actorLink: true,
                            x: Math.round(originPosition.x),
                            y: Math.round(originPosition.y),
                            width: 1,
                            height: 1,
                        },
                    ])
                    cleanup.tokenIds.push(sphereToken.id)
                    await sphere.update({
                        'flags.ilaris.spellSphere': {
                            casterUuid: caster.uuid,
                            sceneId: scene.id,
                            tokenId: sphereToken.id,
                            applicationId: `e2e-${gridName}`,
                            diceCount: 4,
                            profile: { stepDistance: gridDistance, damageType: 'FEUER' },
                            spent: false,
                        },
                    })
                    const actualOrigin = sphereToken.getOccupiedGridSpaceOffsets()[0]
                    if (!actualOrigin) throw new Error('Sphere does not occupy a grid cell')
                    const selected: Record<string, any> = {}
                    for (let i = actualOrigin.i - 5; i <= actualOrigin.i + 5; i++) {
                        for (let j = actualOrigin.j - 5; j <= actualOrigin.j + 5; j++) {
                            const offset = { i, j }
                            const distance = grid.measurePath([actualOrigin, offset]).distance
                            const ring = distance / gridDistance
                            if ([2, 3, 4].includes(ring) && !selected[ring]) selected[ring] = offset
                        }
                    }
                    if (![2, 3, 4].every((distance) => selected[distance]))
                        throw new Error('Missing candidate grid rings')
                    const targets = [] as any[]
                    for (const distance of [2, 3, 4]) {
                        const position = grid.getTopLeftPoint(selected[distance])
                        const [token] = await scene.createEmbeddedDocuments('Token', [
                            {
                                name: `${targetPrefix} ${distance}`,
                                actorId: targetBase.id,
                                actorLink: false,
                                x: Math.round(position.x),
                                y: Math.round(position.y),
                                width: 1,
                                height: 1,
                            },
                        ])
                        cleanup.tokenIds.push(token.id)
                        const occupied = token.getOccupiedGridSpaceOffsets()[0]
                        const actualDistance = grid.measurePath([actualOrigin, occupied]).distance
                        const center = grid.getCenterPoint(occupied)
                        targets.push({ id: token.id, distance, actualDistance, center })
                    }
                    const { createZoneRegionData } =
                        await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                    const center = sphereToken.getCenterPoint()
                    const regions = [] as any[]
                    for (const shape of ['circle', 'cone', 'rectangle']) {
                        const sourceData = createZoneRegionData(
                            { shape, distance: 4, width: 2, angle: 90 },
                            { ...center, direction: 0 },
                            { grid },
                        )
                        const [region] = await scene.createEmbeddedDocuments('Region', [sourceData])
                        cleanup.regionIds.push(region.id)
                        await region.object.draw()
                        const covered = region.object._getCoveredGridSpaceOffsets()
                        const coveredKeys = new Set(covered.map(({ i, j }: any) => `${i},${j}`))
                        regions.push({
                            shape,
                            mode: region.highlightMode,
                            targets: targets.map(({ id }: any) => {
                                const token = scene.tokens.get(id)
                                const offset = token.getOccupiedGridSpaceOffsets()[0]
                                return {
                                    inside: token.testInsideRegion(region),
                                    covered: coveredKeys.has(`${offset.i},${offset.j}`),
                                }
                            }),
                        })
                    }
                    // Do not let the three coverage fixtures obscure the sphere preview.
                    await scene.deleteEmbeddedDocuments('Region', cleanup.regionIds)
                    await canvas.animatePan({ x: center.x + 250, y: center.y, scale: 1 })
                    // Foundry maps randomUniform 0.99 to a 1 on a W6.
                    ;(CONFIG.Dice as any).randomUniform = () => 0.99
                    sphere.sheet.render(true)
                    return {
                        sphereId: sphere.id,
                        sphereTokenId: sphereToken.id,
                        targetPrefix,
                        targets,
                        regions,
                    }
                },
                { gridName: orientation, gridDistance },
            )
            for (const region of fixture.regions) {
                expect(region.mode).toBe('coverage')
                for (const target of region.targets) expect(target.covered).toBe(target.inside)
            }
            expect(fixture.targets.map((target: any) => target.actualDistance)).toEqual(
                [2, 3, 4].map((value) => value * gridDistance),
            )
            const sheet = gm
                .locator('.application')
                .filter({ has: gm.locator('[data-action="toggleSpherePreview"]') })
                .last()
            await expect(sheet.locator('[data-action="toggleSpherePreview"]')).toBeVisible()
            await gm.evaluate((sphereId) => {
                const app = game.actors.get(sphereId)?.sheet
                if (!app) throw new Error('Sphere sheet missing')
                app.setPosition({
                    left: Math.max(0, window.innerWidth - app.position.width - 10),
                    top: 60,
                })
            }, fixture.sphereId)
            await sheet.locator('[data-action="toggleSpherePreview"]').click()
            await gm.screenshot({
                path: `test-results/e2e-064-preview-${orientation}-${gridDistance}.png`,
            })
            const labels = await gm.evaluate(() => {
                const graphic = canvas.interface.children.find(
                    (child: any) => child.name === 'ilaris-spell-sphere-blast-preview',
                ) as any
                return (
                    graphic?.children.map((child: any) => ({
                        text: child.text,
                        x: child.x,
                        y: child.y,
                    })) || []
                )
            })
            for (const [distance, band] of [
                [2, '2W6'],
                [3, '1W6'],
            ] as const) {
                const target = fixture.targets.find((entry: any) => entry.distance === distance)
                expect(
                    labels.some(
                        (label: any) =>
                            label.text === band &&
                            Math.abs(label.x - target.center.x) < 1 &&
                            Math.abs(label.y - target.center.y) < 1,
                    ),
                ).toBe(true)
            }
            const outside = fixture.targets.find((entry: any) => entry.distance === 4)
            expect(
                labels.some(
                    (label: any) =>
                        Math.abs(label.x - outside.center.x) < 1 &&
                        Math.abs(label.y - outside.center.y) < 1,
                ),
            ).toBe(false)
            await sheet.locator('[data-action="detonateSphere"]').click()
            await expect
                .poll(() => gm.evaluate((id) => Boolean(game.actors?.get(id)), fixture.sphereId))
                .toBe(false)
            const messages = await gm.evaluate(() => {
                const ids = (window as any).__zoneGridCleanup.messageIds
                return ids.map((id: string) => game.messages.get(id)?.content).filter(Boolean)
            })
            for (const [distance, expectedDamage] of [
                [2, 2],
                [3, 1],
            ] as const) {
                const message = messages.find((content: string) =>
                    content.includes(`${fixture.targetPrefix} ${distance} erleidet`),
                )
                const match = message?.match(/(?:Schaden: |Schaden \()(\d+)/)
                expect(match && Number(match[1])).toBe(expectedDamage)
            }
            expect(
                messages.some((content: string) =>
                    content.includes(`${fixture.targetPrefix} 4 erleidet`),
                ),
            ).toBe(false)
            expect(diagnostics).toEqual([])
        } finally {
            await runE2ECleanups([
                {
                    name: 'owned grid messages',
                    run: () =>
                        gm.evaluate(async () => {
                            const data = (window as any).__zoneGridCleanup
                            if (!data) return
                            if (data.messageHookId)
                                Hooks.off('createChatMessage', data.messageHookId)
                            const createdMessages = data.messageIds.filter((id: string) =>
                                game.messages.get(id),
                            )
                            if (createdMessages.length)
                                await ChatMessage.deleteDocuments(createdMessages)
                        }),
                },
                {
                    name: 'restore viewed scene',
                    run: () =>
                        gm.evaluate(async () => {
                            const data = (window as any).__zoneGridCleanup
                            if (!data) return
                            const previous = game.scenes.get(data.previousSceneId)
                            if (previous) await previous.view()
                        }),
                },
                {
                    name: 'owned grid scene',
                    run: () =>
                        gm.evaluate(async () => {
                            const data = (window as any).__zoneGridCleanup
                            if (!data) return
                            const scene = game.scenes.get(data.sceneId)
                            if (scene) await scene.delete()
                        }),
                },
                {
                    name: 'owned grid actors',
                    run: () =>
                        gm.evaluate(async () => {
                            const data = (window as any).__zoneGridCleanup
                            if (!data) return
                            const ids = data.actorIds.filter((id: string) => game.actors.get(id))
                            if (ids.length) await Actor.deleteDocuments(ids)
                        }),
                },
                { name: 'dice source', run: () => restoreDiceRandomUniform(gm) },
                {
                    name: 'verify owned documents removed',
                    run: () =>
                        gm.evaluate(() => {
                            const data = (window as any).__zoneGridCleanup
                            if (!data) return
                            if (
                                game.scenes.get(data.sceneId) ||
                                data.actorIds.some((id: string) => game.actors.get(id)) ||
                                data.messageIds.some((id: string) => game.messages.get(id))
                            )
                                throw new Error(
                                    `E2E grid fixture cleanup incomplete: ${JSON.stringify(data)}`,
                                )
                            delete (window as any).__zoneGridCleanup
                        }),
                },
                { name: 'canonical E2E baseline', run: () => assertE2EBaseline(gm) },
                { name: 'GM session', run: () => session.close() },
            ])
        }
    })
}
