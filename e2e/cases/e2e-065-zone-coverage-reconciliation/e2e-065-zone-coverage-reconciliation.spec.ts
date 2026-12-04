/** E2E-065 – Reconcile coverage display on existing Ilaris Regions. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import {
    captureDiceRandomUniform,
    createE2ESession,
    restoreDiceRandomUniform,
} from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'

test('gridless sphere preview and strict-radius detonation use the visible sheet controls', async ({
    browser,
}) => {
    test.setTimeout(90000)
    const session = await createE2ESession(browser)
    const gm = session.page
    const diagnostics: string[] = []
    gm.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.stack || error.message}`))
    gm.on('console', (message) => {
        if (['warning', 'error'].includes(message.type()))
            diagnostics.push(`console ${message.type()}: ${message.text()}`)
    })
    try {
        await assertE2EBaseline(gm)
        await captureDiceRandomUniform(gm)
        const fixture = await gm.evaluate(async () => {
            const previousSceneId = canvas.scene?.id
            if (!previousSceneId) throw new Error('E2E baseline Scene missing')
            const scene = (await Scene.create({
                name: `E2E Gridless Sphere ${foundry.utils.randomID()}`,
                width: 2000,
                height: 2000,
                padding: 0,
                grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: 1, units: 'Schritt' },
            })) as any
            ;(window as any).__e2eGridlessSphere = {
                sceneId: scene.id,
                actorId: '',
                previousSceneId,
                tokenIds: [] as string[],
                messageIds: [] as string[],
                messageHookId: 0,
            }
            const sphere = (await Actor.create({
                type: 'kreatur',
                name: `E2E Gridless Sphere ${foundry.utils.randomID()}`,
            })) as any
            const caster = game.actors.getName('Testlauf-Npc') as any
            if (!caster) throw new Error('E2E baseline caster missing')
            ;(window as any).__e2eGridlessSphere.actorId = sphere.id
            const [token] = await scene.createEmbeddedDocuments('Token', [
                {
                    name: sphere.name,
                    actorId: sphere.id,
                    actorLink: true,
                    x: 800,
                    y: 800,
                    width: 1,
                    height: 1,
                },
            ])
            ;(window as any).__e2eGridlessSphere.tokenId = token.id
            ;(window as any).__e2eGridlessSphere.tokenIds.push(token.id)
            const targetBase = game.actors.getName('Testlauf-Npc') as any
            const targetPrefix = `E2E Gridless Blast ${foundry.utils.randomID()}`
            const targetSpecs = [
                { label: 'inside', x: 1199 },
                { label: 'outside', x: 1201 },
            ]
            const targetTokens = await scene.createEmbeddedDocuments(
                'Token',
                targetSpecs.map(({ label, x }) => ({
                    name: `${targetPrefix} ${label}`,
                    actorId: targetBase.id,
                    actorLink: false,
                    x,
                    y: 800,
                    width: 1,
                    height: 1,
                })),
            )
            ;(window as any).__e2eGridlessSphere.tokenIds.push(
                ...targetTokens.map((target: any) => target.id),
            )
            ;(window as any).__e2eGridlessSphere.messageHookId = Hooks.on(
                'createChatMessage',
                (message: any) => {
                    if (
                        message.speaker?.actor === caster.id &&
                        message.content.includes(targetPrefix)
                    )
                        (window as any).__e2eGridlessSphere.messageIds.push(message.id)
                },
            )
            await sphere.update({
                'flags.ilaris.spellSphere': {
                    casterUuid: caster.uuid,
                    sceneId: scene.id,
                    tokenId: token.id,
                    applicationId: 'e2e-gridless-preview',
                    diceCount: 4,
                    profile: { stepDistance: 1, damageType: 'FEUER' },
                    spent: false,
                },
            })
            await scene.view()
            ;(CONFIG.Dice as any).randomUniform = () => 0.99
            sphere.sheet.render(true)
            const center = token.getCenterPoint()
            return {
                sphereId: sphere.id,
                center,
                targetPrefix,
                targetOffsets: targetTokens.map((target: any) =>
                    Math.round(
                        Math.hypot(
                            target.getCenterPoint().x - center.x,
                            target.getCenterPoint().y - center.y,
                        ),
                    ),
                ),
            }
        })
        expect(fixture.targetOffsets).toEqual([399, 401])
        const sheet = gm
            .locator('.application')
            .filter({ has: gm.locator('[data-action="toggleSpherePreview"]') })
            .last()
        const toggle = sheet.locator('[data-action="toggleSpherePreview"]')
        await expect(toggle).toBeVisible()
        await gm.evaluate(({ sphereId, center }) => {
            const app = game.actors.get(sphereId)?.sheet as any
            if (!app) throw new Error('Gridless sphere sheet missing')
            app.setPosition({
                left: Math.max(0, window.innerWidth - app.position.width - 10),
                top: 60,
            })
            canvas.animatePan({ x: center.x, y: center.y, scale: 1 })
        }, fixture)
        await toggle.click()
        await expect
            .poll(() =>
                gm.evaluate(() => {
                    const graphic = canvas.interface.children.find(
                        (child: any) => child.name === 'ilaris-spell-sphere-blast-preview',
                    ) as any
                    const shape = graphic?.geometry?.graphicsData?.[0]?.shape
                    return shape ? { radius: shape.radius, labels: graphic.children.length } : null
                }),
            )
            .toEqual({ radius: 400, labels: 0 })
        await gm.screenshot({ path: 'test-results/e2e-065-gridless-preview.png' })
        await expect(sheet.locator('[data-action="detonateSphere"]')).toBeVisible()
        await sheet.locator('[data-action="detonateSphere"]').click()
        await expect
            .poll(() => gm.evaluate((sphereId) => !game.actors.get(sphereId), fixture.sphereId))
            .toBe(true)
        const messages = await gm.evaluate(() => {
            const data = (window as any).__e2eGridlessSphere
            return data.messageIds
                .map((id: string) => game.messages.get(id)?.content)
                .filter(Boolean)
        })
        const insideMessage = messages.find((content: string) =>
            content.includes(`${fixture.targetPrefix} inside erleidet`),
        )
        const damage = insideMessage?.match(/(?:Schaden: |Schaden \()(\d+)/)
        expect(damage && Number(damage[1])).toBeGreaterThan(0)
        expect(
            messages.some((content: string) =>
                content.includes(`${fixture.targetPrefix} outside erleidet`),
            ),
        ).toBe(false)
        const remainingTargets = await gm.evaluate(() => {
            const data = (window as any).__e2eGridlessSphere
            return data.tokenIds
                .filter((id: string) => id !== data.tokenId)
                .every((id: string) => Boolean(canvas.scene?.tokens?.get(id)))
        })
        expect(remainingTargets).toBe(true)
        expect(diagnostics).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'owned gridless sphere Scene and Actor',
                run: () =>
                    gm.evaluate(async () => {
                        const data = (window as any).__e2eGridlessSphere
                        if (!data) return
                        if (data.messageHookId) Hooks.off('createChatMessage', data.messageHookId)
                        const messageIds = data.messageIds.filter((id: string) =>
                            game.messages.get(id),
                        )
                        if (messageIds.length) await ChatMessage.deleteDocuments(messageIds)
                        const sphere = game.actors.get(data.actorId)
                        await sphere?.sheet?.close?.()
                        const previous = game.scenes.get(data.previousSceneId)
                        if (previous) await previous.view()
                        const scene = game.scenes.get(data.sceneId)
                        if (scene) await scene.delete()
                        if (game.actors.get(data.actorId))
                            await Actor.deleteDocuments([data.actorId])
                        const remainingTokenIds = data.tokenIds.filter((id: string) =>
                            Array.from(game.scenes).some((remainingScene: any) =>
                                remainingScene.tokens.get(id),
                            ),
                        )
                        if (
                            game.scenes.get(data.sceneId) ||
                            game.actors.get(data.actorId) ||
                            remainingTokenIds.length ||
                            data.messageIds.some((id: string) => game.messages.get(id))
                        )
                            throw new Error('Gridless sphere fixture cleanup incomplete')
                        delete (window as any).__e2eGridlessSphere
                    }),
            },
            { name: 'dice source', run: () => restoreDiceRandomUniform(gm) },
            { name: 'canonical E2E baseline', run: () => assertE2EBaseline(gm) },
            { name: 'GM session', run: () => session.close() },
        ])
    }
})

test('existing Zone and draft Regions gain coverage without changing their geometry or ownership', async ({
    browser,
}) => {
    test.setTimeout(90000)
    const session = await createE2ESession(browser)
    const gm = session.page
    const diagnostics: string[] = []
    gm.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.stack || error.message}`))
    gm.on('console', (message) => {
        if (['warning', 'error'].includes(message.type()))
            diagnostics.push(`console ${message.type()}: ${message.text()}`)
    })
    try {
        await assertE2EBaseline(gm)
        const fixture = await gm.evaluate(async () => {
            const previousSceneId = canvas.scene?.id
            if (!previousSceneId) throw new Error('E2E baseline Scene missing')
            const scene = (await Scene.create({
                name: `E2E Region Reconciliation ${foundry.utils.randomID()}`,
                width: 1800,
                height: 1800,
                padding: 0,
                grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 1, units: 'Schritt' },
            })) as any
            ;(window as any).__e2eRegionReconciliation = { sceneId: scene.id, previousSceneId }
            const { createZoneRegionData } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
            const data = createZoneRegionData(
                { shape: 'circle', distance: 3 },
                { x: 700, y: 700, direction: 0 },
                { grid: scene.grid },
            )
            data.highlightMode = 'shapes'
            const [legacyZone] = await scene.createEmbeddedDocuments('Region', [
                {
                    ...data,
                    flags: {
                        Ilaris: { zone: { applicationId: 'e2e-existing-zone' }, retained: 'zone' },
                    },
                    ownership: { default: 0 },
                },
            ])
            const [legacyDraft] = await scene.createEmbeddedDocuments('Region', [
                {
                    ...data,
                    flags: {
                        Ilaris: { zoneDraft: { draftId: 'e2e-existing-draft' }, retained: 'draft' },
                    },
                    ownership: { default: 1 },
                },
            ])
            const [foreign] = await scene.createEmbeddedDocuments('Region', [
                {
                    ...data,
                    flags: { other: { retained: true } },
                    ownership: { default: 2 },
                },
            ])
            ;(window as any).__e2eRegionReconciliation.regionIds = [
                legacyZone.id,
                legacyDraft.id,
                foreign.id,
            ]
            const before = [legacyZone, legacyDraft, foreign].map((region: any) => ({
                id: region.id,
                shapes: foundry.utils.deepClone(region.shapes),
                flags: foundry.utils.deepClone(region.flags),
                ownership: foundry.utils.deepClone(region.ownership),
            }))
            const { reconcileZoneCoverage } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
            await reconcileZoneCoverage(scene)
            await reconcileZoneCoverage(scene)
            return {
                before,
                after: [legacyZone, legacyDraft, foreign].map((region: any) => ({
                    id: region.id,
                    highlightMode: region.highlightMode,
                    shapes: foundry.utils.deepClone(region.shapes),
                    flags: foundry.utils.deepClone(region.flags),
                    ownership: foundry.utils.deepClone(region.ownership),
                })),
            }
        })
        expect(fixture.after.map((region: any) => region.highlightMode)).toEqual([
            'coverage',
            'coverage',
            'shapes',
        ])
        for (let index = 0; index < fixture.before.length; index++) {
            const before = fixture.before[index]
            const after = fixture.after[index]
            expect(after.id).toBe(before.id)
            expect(after.shapes).toEqual(before.shapes)
            expect(after.flags).toEqual(before.flags)
            expect(after.ownership).toEqual(before.ownership)
        }
        expect(diagnostics).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'owned reconciliation Scene',
                run: () =>
                    gm.evaluate(async () => {
                        const data = (window as any).__e2eRegionReconciliation
                        if (!data) return
                        const previous = game.scenes.get(data.previousSceneId)
                        if (previous) await previous.view()
                        const scene = game.scenes.get(data.sceneId)
                        if (scene) await scene.delete()
                        delete (window as any).__e2eRegionReconciliation
                    }),
            },
            { name: 'canonical E2E baseline', run: () => assertE2EBaseline(gm) },
            { name: 'GM session', run: () => session.close() },
        ])
    }
})
