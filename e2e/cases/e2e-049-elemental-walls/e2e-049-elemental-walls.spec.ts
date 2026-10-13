/** E2E-049 – authored elemental wall geometry and movement consequences. */
import { expect, test, type Page } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    captureDiceRandomUniform,
    clickResistButton,
    createE2ESession,
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openChatSidebar,
    openSpellDialog,
    restoreFoundrySetting,
    restoreDiceRandomUniform,
} from '../../shared/fixtures/foundry'

const spellPack = 'Ilaris.zauberspruche-und-rituale'
const fixtureFlag = 'e2eElementalWall'

async function dragToken(page: Page, tokenId: string, destination: { x: number; y: number }) {
    const points = await page.evaluate(
        ({ tokenId, destination }) => {
            const token = canvas.tokens?.get(tokenId)
            if (!token) throw new Error('E2E Wand-Ziel ist nicht auf dem Canvas bereit.')
            const transform = canvas.stage.worldTransform
            return {
                start: transform.apply(token.center),
                end: transform.apply(destination),
            }
        },
        { tokenId, destination },
    )
    await page.mouse.move(points.start.x, points.start.y)
    await page.mouse.down()
    await page.mouse.move(points.end.x, points.end.y, { steps: 12 })
    await page.mouse.up()
}

async function makeWallFixture(
    gm: Page,
    spellName: string,
    purchasedQs: number,
    initiallyInside = false,
) {
    return gm.evaluate(
        async ({ spellName, purchasedQs, initiallyInside, spellPack, fixtureFlag }) => {
            const scene = canvas.scene as any
            const caster = game.actors?.getName('HatAlles') as any
            const target = game.actors?.getName('Testlauf-Held') as any
            const owner = game.users?.getName('e2e-player') as any
            const spell = (await game.packs?.get(spellPack)?.getDocuments())?.find(
                (item: any) => item.name === spellName,
            ) as any
            if (!scene || !caster || !target || !owner || !spell?.system?.zone)
                throw new Error(`${spellName}: Zone, Szene oder Testdarsteller fehlt.`)
            const owned = caster.items.find((item: any) => item.name === spellName) as any
            const grid = canvas.grid.size
            const origin = {
                x: canvas.dimensions.sceneX + grid * 10,
                y: canvas.dimensions.sceneY + grid * 8,
            }
            const [token] = await scene.createEmbeddedDocuments('Token', [
                {
                    name: `E2E ${spellName} Ziel`,
                    actorId: target.id,
                    actorLink: false,
                    ownership: {
                        default: 0,
                        [owner.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER,
                    },
                    x: origin.x,
                    y: origin.y + (initiallyInside ? grid * 2.5 : 0),
                    flags: { Ilaris: { [fixtureFlag]: true } },
                },
            ])
            const { normalizeZoneProfile, materializeZoneGeometry } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-profile.js')
            const { createZoneRegionData } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
            const { createPersistentZone } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
            const zone = materializeZoneGeometry(
                normalizeZoneProfile(spell.system.zone),
                purchasedQs,
            )
            if (!zone) throw new Error(`${spellName}: Zonenprofil ist ungültig.`)
            const start = { x: origin.x + grid / 2, y: origin.y + grid / 2 }
            const region = (await createPersistentZone({
                scene,
                regionData: createZoneRegionData(
                    zone,
                    { x: start.x - grid * 2, y: start.y + grid * 2, direction: 0 },
                    { flags: { Ilaris: { [fixtureFlag]: true } } },
                ),
                dialog: {
                    item: spell,
                    actor: caster,
                    zoneCasterTokenId: '',
                    armedInputValues: {},
                    maneuverDurationBonus: 0,
                    maechtigeMagieQs: purchasedQs,
                    getSelectedSpellModificationId: () => '',
                },
                zone,
                preEffects: spell.system.preEffects,
            })) as any
            if (!region) throw new Error(`${spellName}: Region wurde nicht erzeugt.`)
            await canvas.animatePan({ x: start.x, y: start.y + grid * 2 })
            return {
                regionId: region.id,
                tokenId: token.id,
                start,
                inside: { x: start.x, y: start.y + grid * 2.5 },
                outside: { x: start.x, y: start.y + grid * 5 },
                originalToken: { x: origin.x, y: origin.y },
                exhaustion: Number(token.actor?.system?.gesundheit?.erschoepfung ?? 0),
                profile: region.flags?.Ilaris?.zone?.profile,
                shape: region.shapes?.[0]?.toObject(),
                distancePixels: canvas.dimensions.distancePixels,
                messageIds: game.messages.contents.map((message: any) => message.id),
                ownedCopy: owned
                    ? {
                          id: owned.id,
                          zoneMatchesPack:
                              JSON.stringify(owned.system.zone) ===
                              JSON.stringify(spell.system.zone),
                          preEffectsMatchPack:
                              JSON.stringify(owned.system.preEffects) ===
                              JSON.stringify(spell.system.preEffects),
                      }
                    : null,
            }
        },
        { spellName, purchasedQs, initiallyInside, spellPack, fixtureFlag },
    )
}

async function enterAsPlayer(
    gm: Page,
    player: Page,
    fixture: Awaited<ReturnType<typeof makeWallFixture>>,
    destination = fixture.outside,
) {
    await player.evaluate(async ({ start }) => {
        if (game.paused) await game.togglePause(false)
        await canvas.animatePan({ x: start.x, y: start.y + canvas.grid.size * 2 })
    }, fixture)
    await dragToken(player, fixture.tokenId, destination)
    await expect
        .poll(() =>
            gm.evaluate(({ tokenId, start }) => {
                const token = canvas.scene?.tokens.get(tokenId)
                return (token?.y ?? start.y) > start.y
            }, fixture),
        )
        .toBe(true)
}

async function resolveSideEffectFailure(player: Page) {
    await clickResistButton(player)
    const dialog = player.locator('.application.fertigkeit-dialog').last()
    await expect(dialog).toBeVisible()
    await player.evaluate(() => {
        ;(CONFIG.Dice as any).randomUniform = () => 0.99
    })
    await dialog.locator('[data-action="previewClick"]').click()
}

async function traversalPrompts(gm: Page, regionId: string, priorMessageIds: string[]) {
    return gm.evaluate(
        ({ regionId, priorMessageIds }) =>
            game.messages.contents
                .filter((message: any) => !priorMessageIds.includes(message.id))
                .filter((message: any) => {
                    const serialized = message.content.match(/data-pre-effect-data="([^"]+)"/)?.[1]
                    return (
                        serialized &&
                        JSON.parse(decodeURIComponent(serialized)).traversal?.regionId === regionId
                    )
                })
                .map((message: any) => message.id),
        { regionId, priorMessageIds },
    )
}

test.describe('E2E-049 · elemental walls', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let priorPause = false
    let originalMessageIds: string[] = []
    let diagnostics: string[] = []
    let targetSelectionSnapshot: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | null =
        null
    let casterAsPBaseline: number | null = null

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        const gm = session!.page
        await gm.evaluate(async (fixtureFlag) => {
            const scene = canvas.scene as any
            const caster = game.actors?.getName('HatAlles') as any
            const temporaryItems = Array.from(caster?.items ?? []).filter(
                (item: any) => item.flags?.Ilaris?.[fixtureFlag],
            ) as any[]
            const temporaryItemUuids = new Set(temporaryItems.map((item) => item.uuid))
            const regions = Array.from(scene?.regions ?? [])
                .filter(
                    (region: any) =>
                        region.flags?.Ilaris?.[fixtureFlag] ||
                        temporaryItemUuids.has(region.flags?.Ilaris?.zone?.spellUuid),
                )
                .map((region: any) => region.id)
            if (regions.length) await scene.deleteEmbeddedDocuments('Region', regions)
            const tokens = Array.from(scene?.tokens ?? [])
                .filter((token: any) => token.flags?.Ilaris?.[fixtureFlag])
                .map((token: any) => token.id)
            if (tokens.length) await scene.deleteEmbeddedDocuments('Token', tokens)
            if (temporaryItems.length)
                await caster.deleteEmbeddedDocuments(
                    'Item',
                    temporaryItems.map((item) => item.id),
                )
        }, fixtureFlag)
        await assertE2EBaseline(gm)
        diagnostics = []
        targetSelectionSnapshot = null
        casterAsPBaseline = null
        gm.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
        gm.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(`console: ${message.text()}`)
        })
        const initial = await gm.evaluate(async () => {
            for (const application of foundry.applications?.instances?.values?.() ?? [])
                await application.close?.({ animate: false })
            const paused = game.paused
            if (paused) await game.togglePause(false, { broadcast: true })
            return { paused, messageIds: game.messages.contents.map((message: any) => message.id) }
        })
        priorPause = initial.paused
        originalMessageIds = initial.messageIds
        await openChatSidebar(gm)
    })

    test.afterEach(async () => {
        const gm = session!.page
        await runE2ECleanups([
            {
                name: 'remove elemental wall fixtures',
                run: () =>
                    gm.evaluate(
                        async ({ fixtureFlag, originalMessageIds }) => {
                            const scene = canvas.scene as any
                            const caster = game.actors?.getName('HatAlles') as any
                            const temporaryItems = Array.from(caster?.items ?? []).filter(
                                (item: any) => item.flags?.Ilaris?.[fixtureFlag],
                            ) as any[]
                            const temporaryItemUuids = new Set(
                                temporaryItems.map((item) => item.uuid),
                            )
                            const regionIds = Array.from(scene?.regions ?? [])
                                .filter(
                                    (region: any) =>
                                        region.flags?.Ilaris?.[fixtureFlag] ||
                                        temporaryItemUuids.has(
                                            region.flags?.Ilaris?.zone?.spellUuid,
                                        ),
                                )
                                .map((region: any) => region.id)
                            if (regionIds.length)
                                await scene.deleteEmbeddedDocuments('Region', regionIds)
                            const tokenIds = Array.from(scene?.tokens ?? [])
                                .filter((token: any) => token.flags?.Ilaris?.[fixtureFlag])
                                .map((token: any) => token.id)
                            if (tokenIds.length)
                                await scene.deleteEmbeddedDocuments('Token', tokenIds)
                            if (temporaryItems.length)
                                await caster.deleteEmbeddedDocuments(
                                    'Item',
                                    temporaryItems.map((item) => item.id),
                                )
                            const messageIds = game.messages.contents
                                .filter((message: any) => !originalMessageIds.includes(message.id))
                                .map((message: any) => message.id)
                            if (messageIds.length) await ChatMessage.deleteDocuments(messageIds)
                        },
                        { fixtureFlag, originalMessageIds },
                    ),
            },
            {
                name: 'verify elemental wall fixtures are gone',
                run: () =>
                    gm.waitForFunction((fixtureFlag) => {
                        const owned = (document: any) => document.flags?.Ilaris?.[fixtureFlag]
                        return (
                            !Array.from(canvas.scene?.regions ?? []).some(owned) &&
                            !Array.from(canvas.scene?.tokens ?? []).some(owned) &&
                            !Array.from(game.actors?.getName('HatAlles')?.items ?? []).some(
                                owned,
                            ) &&
                            !Array.from(canvas.regions?.placeables ?? []).some((region: any) =>
                                owned(region.document),
                            ) &&
                            !Array.from(canvas.tokens?.placeables ?? []).some((token: any) =>
                                owned(token.document),
                            )
                        )
                    }, fixtureFlag),
            },
            {
                name: 'restore pause state',
                run: () =>
                    priorPause
                        ? gm.evaluate(async () => {
                              if (!game.paused) await game.togglePause(true, { broadcast: true })
                          })
                        : Promise.resolve(),
            },
            {
                name: 'restore target selection',
                run: () =>
                    targetSelectionSnapshot
                        ? restoreFoundrySetting(gm, targetSelectionSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'restore caster AsP',
                run: () =>
                    casterAsPBaseline !== null
                        ? gm.evaluate(async (value) => {
                              const caster = game.actors?.getName('HatAlles') as any
                              await caster.update({ 'system.abgeleitete.asp_stern': value })
                              if (Number(caster.toObject().system.abgeleitete.asp_stern) !== value)
                                  throw new Error(
                                      'Erzwand-Zauberenergie wurde nicht wiederhergestellt.',
                                  )
                          }, casterAsPBaseline)
                        : Promise.resolve(),
            },
            { name: 'runtime diagnostics', run: () => expect(diagnostics).toEqual([]) },
            { name: 'verify published baseline', run: () => assertE2EBaseline(gm) },
        ])
    })

    test('Orkanwand crossing adds exactly three exhaustion and prompts KK 16', async ({
        browser,
    }, testInfo) => {
        const gm = session!.page
        const playerContext = await browser.newContext()
        const player = await playerContext.newPage()
        try {
            const fixture = await makeWallFixture(gm, 'Orkanwand', 1)
            console.info('Orkanwand owned copy:', fixture.ownedCopy)
            expect(fixture.profile).toMatchObject({ distance: 6, height: 12 })
            expect(fixture.shape.width).toBeCloseTo(6 * fixture.distancePixels, 0)
            await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
            await captureDiceRandomUniform(player)
            await openChatSidebar(player)
            await enterAsPlayer(gm, player, fixture)
            await expect
                .poll(() =>
                    gm.evaluate(
                        (tokenId) =>
                            Number(
                                canvas.scene?.tokens.get(tokenId)?.actor?.system?.gesundheit
                                    ?.erschoepfung,
                            ),
                        fixture.tokenId,
                    ),
                )
                .toBe(fixture.exhaustion + 3)
            const button = player.locator('.chat-message .resist-button').last()
            await expect(button).toBeVisible()
            const data = JSON.parse(
                decodeURIComponent((await button.getAttribute('data-pre-effect-data')) || '{}'),
            )
            expect(data.elementalSideEffectIds).toEqual(['zurueckstossen'])
            expect(data.avoidTest).toMatchObject({ attribut: 'KK', resistDifficulty: 16 })
            await resolveSideEffectFailure(player)
            await expect
                .poll(() =>
                    gm.evaluate(
                        (messageIds) =>
                            game.messages.contents.filter(
                                (message: any) =>
                                    !messageIds.includes(message.id) &&
                                    message.content.includes('wird 4 Schritt zurückgeworfen'),
                            ).length,
                        fixture.messageIds,
                    ),
                )
                .toBe(1)
            expect(
                await gm.evaluate(
                    (tokenId) =>
                        Number(
                            canvas.scene?.tokens.get(tokenId)?.actor?.system?.gesundheit
                                ?.erschoepfung,
                        ),
                    fixture.tokenId,
                ),
            ).toBe(fixture.exhaustion + 3)
            await player.screenshot({ path: testInfo.outputPath('orkanwand-result.png') })
        } finally {
            await restoreDiceRandomUniform(player)
            await playerContext.close()
        }
    })

    test('Wasserwand ignores ordinary exit and checks KO 16 on entry without exhaustion', async ({
        browser,
    }, testInfo) => {
        const gm = session!.page
        const playerContext = await browser.newContext()
        const player = await playerContext.newPage()
        try {
            const fixture = await makeWallFixture(gm, 'Wasserwand', 0, true)
            console.info('Wasserwand owned copy:', fixture.ownedCopy)
            expect(fixture.profile).toMatchObject({
                distance: 4,
                height: 3,
                traversal: { event: 'enter' },
            })
            await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
            await captureDiceRandomUniform(player)
            await openChatSidebar(player)
            await expect
                .poll(() =>
                    gm.evaluate(({ tokenId, regionId }) => {
                        const token = canvas.scene?.tokens.get(tokenId)
                        const region = canvas.scene?.regions.get(regionId)
                        return token && region ? token.testInsideRegion(region) : false
                    }, fixture),
                )
                .toBe(true)
            await player.evaluate(async ({ start }) => {
                if (game.paused) await game.togglePause(false)
                await canvas.animatePan({ x: start.x, y: start.y + canvas.grid.size * 2 })
            }, fixture)
            await dragToken(player, fixture.tokenId, fixture.outside)
            await expect
                .poll(() =>
                    gm.evaluate(({ tokenId, regionId, outside }) => {
                        const token = canvas.scene?.tokens.get(tokenId)
                        const region = canvas.scene?.regions.get(regionId)
                        return token && region
                            ? !token.testInsideRegion(region) &&
                                  token.y >= outside.y - canvas.grid.size * 0.75
                            : false
                    }, fixture),
                )
                .toBe(true)
            expect(await traversalPrompts(gm, fixture.regionId, fixture.messageIds)).toEqual([])
            await player.evaluate(async ({ inside, outside }) => {
                await canvas.animatePan({ x: inside.x, y: outside.y })
            }, fixture)
            await dragToken(player, fixture.tokenId, fixture.inside)
            await expect
                .poll(() =>
                    gm.evaluate(({ tokenId, regionId }) => {
                        const token = canvas.scene?.tokens.get(tokenId)
                        const region = canvas.scene?.regions.get(regionId)
                        return Boolean(token && region && token.testInsideRegion(region))
                    }, fixture),
                )
                .toBe(true)
            const buttons = player.locator('.chat-message .resist-button')
            await expect
                .poll(() => traversalPrompts(gm, fixture.regionId, fixture.messageIds))
                .toHaveLength(1)
            await expect(buttons.last()).toBeVisible()
            const data = JSON.parse(
                decodeURIComponent(
                    (await buttons.last().getAttribute('data-pre-effect-data')) || '{}',
                ),
            )
            expect(data.avoidTest).toMatchObject({ attribut: 'KO', resistDifficulty: 16 })
            await resolveSideEffectFailure(player)
            await expect
                .poll(() =>
                    gm.evaluate(({ tokenId, regionId }) => {
                        const actor = canvas.scene?.tokens.get(tokenId)?.actor as any
                        return Array.from(actor?.effects ?? []).filter(
                            (effect: any) =>
                                effect.flags?.ilaris?.zoneTraversalMarker === true &&
                                effect.flags?.ilaris?.zoneRegionId === regionId,
                        ).length
                    }, fixture),
                )
                .toBe(1)
            await expect
                .poll(() =>
                    gm.evaluate(
                        ({ regionId }) =>
                            game.messages.contents.some(
                                (message: any) =>
                                    message.flags?.ilaris?.zoneTraversalFailure?.regionId ===
                                    regionId,
                            ),
                        fixture,
                    ),
                )
                .toBe(true)
            const notice = await gm.evaluate(
                ({ regionId }) =>
                    game.messages.contents.find(
                        (message: any) =>
                            message.flags?.ilaris?.zoneTraversalFailure?.regionId === regionId,
                    )?.content || '',
                fixture,
            )
            expect(notice).toContain('Token vor der Wand')
            expect(notice).not.toMatch(/GE 16|2W6|Initiativephase/)
            expect(
                await gm.evaluate(
                    (tokenId) =>
                        Number(
                            canvas.scene?.tokens.get(tokenId)?.actor?.system?.gesundheit
                                ?.erschoepfung,
                        ),
                    fixture.tokenId,
                ),
            ).toBe(fixture.exhaustion)
            await player.screenshot({ path: testInfo.outputPath('wasserwand-entry.png') })
        } finally {
            await restoreDiceRandomUniform(player)
            await playerContext.close()
        }
    })

    test('Gletscherwand applies Erfrieren and scaled Dornen retains its wall profile', async ({
        browser,
    }, testInfo) => {
        const gm = session!.page
        const playerContext = await browser.newContext()
        const player = await playerContext.newPage()
        try {
            const gletscher = await makeWallFixture(gm, 'Gletscherwand', 1)
            console.info('Gletscherwand owned copy:', gletscher.ownedCopy)
            expect(gletscher.profile).toMatchObject({ distance: 6, height: 4 })
            await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
            await captureDiceRandomUniform(player)
            await openChatSidebar(player)
            await enterAsPlayer(gm, player, gletscher)
            const button = player.locator('.chat-message .resist-button').last()
            await expect(button).toBeVisible()
            const data = JSON.parse(
                decodeURIComponent((await button.getAttribute('data-pre-effect-data')) || '{}'),
            )
            expect(data.elementalSideEffectIds).toEqual(['erfrieren'])
            expect(data.avoidTest).toMatchObject({ attribut: 'KO', resistDifficulty: 12 })
            await resolveSideEffectFailure(player)
            await expect
                .poll(() =>
                    gm.evaluate(
                        (tokenId) =>
                            Number(
                                canvas.scene?.tokens.get(tokenId)?.actor?.system?.gesundheit
                                    ?.erschoepfung,
                            ),
                        gletscher.tokenId,
                    ),
                )
                .toBe(gletscher.exhaustion + 1)
            const dornen = await makeWallFixture(gm, 'Wand aus Dornen', 2)
            console.info('Wand aus Dornen owned copy:', dornen.ownedCopy)
            const ownedCopies = await gm.evaluate(async (packId) => {
                const caster = game.actors?.getName('HatAlles') as any
                const spells = (await game.packs?.get(packId)?.getDocuments()) as any[]
                return Object.fromEntries(
                    [
                        'Gletscherwand',
                        'Orkanwand',
                        'Wasserwand',
                        'Wand aus Erz',
                        'Wand aus Dornen',
                        'Wand aus Flammen',
                    ].map((name) => {
                        const owned = caster.items.find((item: any) => item.name === name) as any
                        const packed = spells.find((item: any) => item.name === name)
                        return [
                            name,
                            owned
                                ? {
                                      id: owned.id,
                                      zoneMatchesPack:
                                          JSON.stringify(owned.system.zone) ===
                                          JSON.stringify(packed?.system.zone),
                                      preEffectsMatchPack:
                                          JSON.stringify(owned.system.preEffects) ===
                                          JSON.stringify(packed?.system.preEffects),
                                  }
                                : null,
                        ]
                    }),
                )
            }, spellPack)
            console.info('Six wall owned-copy audit:', ownedCopies)
            expect(dornen.profile).toMatchObject({
                distance: 8,
                height: 5,
                traversal: { avoidTest: { attribut: 'GE', resistDifficulty: 16 } },
            })
            expect(dornen.shape.width).toBeCloseTo(8 * dornen.distancePixels, 0)
            await player.screenshot({ path: testInfo.outputPath('gletscherwand-dornen.png') })
        } finally {
            await restoreDiceRandomUniform(player)
            await playerContext.close()
        }
    })

    test('Wand aus Erz can be placed from the spell sheet as a visible Region', async ({}, testInfo) => {
        const gm = session!.page
        targetSelectionSnapshot = await enableTargetSelectionForTest(gm)
        casterAsPBaseline = await gm.evaluate(() =>
            Number(game.actors?.getName('HatAlles')?.toObject()?.system?.abgeleitete?.asp_stern),
        )
        const setup = await gm.evaluate(
            async ({ spellPack, fixtureFlag }) => {
                const caster = game.actors?.getName('HatAlles') as any
                const spell = (await game.packs?.get(spellPack)?.getDocuments())?.find(
                    (item: any) => item.name === 'Wand aus Erz',
                ) as any
                const casterToken = canvas.tokens?.placeables.find(
                    (token: any) => token.actor?.id === caster?.id,
                ) as any
                if (!caster || !spell || !casterToken)
                    throw new Error('Erzwand, Zauberer oder dessen Szenen-Token fehlt.')
                await caster.update({ 'system.abgeleitete.asp_stern': 20 })
                const source = spell.toObject()
                delete source._id
                delete source._key
                source.name = 'E2E Wand aus Erz'
                source.flags = { ...(source.flags || {}), Ilaris: { [fixtureFlag]: true } }
                const [owned] = await caster.createEmbeddedDocuments('Item', [source])
                await canvas.animatePan({ x: casterToken.center.x, y: casterToken.center.y })
                return { itemUuid: owned.uuid, casterCenter: casterToken.center }
            },
            { spellPack, fixtureFlag },
        )

        await gm.evaluate(() => game.actors?.getName('HatAlles')?.sheet?.render(true))
        const actorWindow = gm
            .locator('.window-app, .application')
            .filter({ hasText: 'HatAlles' })
            .last()
        await expect(actorWindow).toBeVisible()
        await openSpellDialog(actorWindow, 'E2E Wand aus Erz')
        const spellDialog = gm.locator('.application.uebernatuerlich-dialog').last()
        await expect(spellDialog).toBeVisible()
        await actorWindow.locator('.window-header button').last().click()
        await expect(actorWindow).toBeHidden()
        const casterScreen = await gm.evaluate(async ({ casterCenter }) => {
            await canvas.animatePan({
                x: casterCenter.x + canvas.grid.size * 5.5,
                y: casterCenter.y,
            })
            const point = canvas.stage.worldTransform.apply(casterCenter)
            return { x: point.x, y: point.y, gridSize: canvas.grid.size }
        }, setup)
        expect(casterScreen.x).toBeGreaterThan(40)
        expect(casterScreen.y).toBeGreaterThan(100)
        const dialogBox = await spellDialog.boundingBox()
        if (!dialogBox) throw new Error('Erzwand-Zauberdialog fehlt auf dem Bildschirm.')
        await gm.mouse.move(dialogBox.x + 120, dialogBox.y + 18)
        await gm.mouse.down()
        await gm.mouse.move(dialogBox.x + 420, dialogBox.y + 18, { steps: 10 })
        await gm.mouse.up()
        await expect
            .poll(async () => (await spellDialog.boundingBox())?.x ?? 0)
            .toBeGreaterThan(casterScreen.x + 20)
        const placementButton = spellDialog.locator('button[data-action="placeZone"]')
        await expect(placementButton).toBeVisible()
        await placementButton.click()
        await gm.waitForFunction(() => Boolean((canvas.regions as any)?._placementContext))
        // Avoid the caster Token itself: Foundry's hidden Combat Tracker hover
        // handler dereferences a missing DOM node when a Token is hovered here.
        const placementPoint = {
            x: casterScreen.x - casterScreen.gridSize,
            y: casterScreen.y,
        }
        await gm.mouse.move(placementPoint.x, placementPoint.y)
        await gm.mouse.click(placementPoint.x, placementPoint.y)
        await expect(spellDialog).toContainText('Zone platziert')

        await captureDiceRandomUniform(gm)
        try {
            await gm.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.01
            })
            const rollButton = spellDialog.locator(
                '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
            )
            await expect(rollButton).toBeVisible()
            await rollButton.click({ force: true })
            await expect
                .poll(() =>
                    gm.evaluate((itemUuid) => {
                        const region = Array.from(canvas.scene?.regions ?? []).find(
                            (entry: any) => entry.flags?.Ilaris?.zone?.spellUuid === itemUuid,
                        ) as any
                        return region
                            ? {
                                  id: region.id,
                                  shape: region.shapes?.[0]?.toObject(),
                                  profile: region.flags?.Ilaris?.zone?.profile,
                              }
                            : null
                    }, setup.itemUuid),
                )
                .toMatchObject({
                    shape: { type: 'rectangle' },
                    profile: { distance: 4, width: 1, height: 3 },
                })
            await gm.screenshot({ path: testInfo.outputPath('erzwand-visible-placement.png') })
        } finally {
            await restoreDiceRandomUniform(gm)
        }
    })
})
