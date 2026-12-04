import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

test('an owned player cast creates one GM-owned spell sphere and cannot be replayed', async ({
    browser,
}) => {
    test.setTimeout(120000)
    const session = await createE2ESession(browser)
    const gm = session.page
    const playerContext = await browser.newContext()
    const player = await playerContext.newPage()
    const diagnostics: string[] = []
    for (const [label, page] of [
        ['GM', gm],
        ['player', player],
    ] as const) {
        page.on('pageerror', (error) =>
            diagnostics.push(`${label}: ${error.stack || error.message}`),
        )
        page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(`${label}: ${message.text()}`)
        })
    }
    let snapshot: Awaited<ReturnType<typeof captureActorDefaultSnapshot>> | null = null
    let fixture: any = null
    try {
        await assertE2EBaseline(gm)
        await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
        snapshot = await captureActorDefaultSnapshot(gm, 'HatAlles')
        await captureDiceRandomUniform(player)
        fixture = await gm.evaluate(async () => {
            const caster = game.actors?.getName('HatAlles') as any
            const owner = game.users?.getName('e2e-player') as any
            const spell = (
                await game.packs?.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
            )?.find((item: any) => item.name === 'Ignisphaero') as any
            const scene = canvas.scene as any
            if (!caster || !owner || !spell || !scene)
                throw new Error('Ignisphaero-Spielerfixture fehlt.')
            const token = scene.tokens.find((entry: any) => entry.actorId === caster.id)
            if (!token) throw new Error('Baseline-Zauber-Token fehlt.')
            const previousOwnership = foundry.utils.deepClone(caster.ownership)
            const previousPaused = game.paused
            const spellData = spell.toObject()
            delete spellData._id
            const [ownedSpell] = await caster.createEmbeddedDocuments('Item', [spellData])
            await caster.update({
                ownership: { ...caster.ownership, [owner.id]: 3 },
                'system.abgeleitete.asp_stern': 100,
            })
            if (game.paused) await game.togglePause(false)
            return {
                casterId: caster.id,
                spellId: ownedSpell.id,
                spellUuid: ownedSpell.uuid,
                tokenId: token.id,
                previousOwnership,
                previousPaused,
            }
        })
        await player.waitForFunction(
            (id) => Boolean(game.actors?.get(id)?.isOwner),
            fixture.casterId,
        )
        await player.evaluate((tokenId) => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.99
            canvas.tokens.get(tokenId)?.control()
        }, fixture.tokenId)
        const sheet = await openActorSheet(player, 'HatAlles')
        await openSpellDialog(sheet, 'Ignisphaero')
        const dialog = player.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        const rollButton = dialog.locator('[data-action="angreifen"]')
        await expect(rollButton).toBeVisible()
        await rollButton.click()
        await expect
            .poll(() =>
                player.evaluate(
                    (spellUuid) =>
                        game.messages.contents.some(
                            (message: any) =>
                                message.flags?.Ilaris?.spellCast?.spellUuid === spellUuid,
                        ),
                    fixture.spellUuid,
                ),
            )
            .toBe(true)
        await expect
            .poll(() =>
                gm.evaluate(
                    (spellUuid) =>
                        game.actors.contents.some(
                            (actor: any) =>
                                actor.flags?.ilaris?.spellSphere?.spellUuid === spellUuid,
                        ),
                    fixture.spellUuid,
                ),
            )
            .toBe(true)
        fixture.sphereId = await gm.evaluate(
            (spellUuid) =>
                game.actors.contents.find(
                    (actor: any) => actor.flags?.ilaris?.spellSphere?.spellUuid === spellUuid,
                )?.id,
            fixture.spellUuid,
        )
        const cast = await gm.evaluate((spellUuid) => {
            const message = game.messages.contents.find(
                (entry: any) => entry.flags?.Ilaris?.spellCast?.spellUuid === spellUuid,
            ) as any
            return {
                id: message?.id,
                success: message?.flags?.Ilaris?.spellCast?.success,
                consumed: Boolean(message?.flags?.Ilaris?.gmSpellRequestConsumed),
            }
        }, fixture.spellUuid)
        expect(cast.success).toBe(true)
        await expect
            .poll(() =>
                gm.evaluate(
                    (messageId) =>
                        Boolean(
                            game.messages.get(messageId)?.flags?.Ilaris?.gmSpellRequestConsumed,
                        ),
                    cast.id,
                ),
            )
            .toBe(true)
        await expect(
            player.locator('.chat-message').filter({ hasText: 'Ignisphaero' }).last(),
        ).toHaveCount(1)

        const replayId = await player.evaluate(
            async ({ casterId, spellUuid, castMessageId, tokenId }) => {
                const caster = game.actors?.get(casterId) as any
                const requestId = foundry.utils.randomID(16)
                await caster.unsetFlag('Ilaris', 'gmSpellRequest')
                await caster.update({
                    'flags.Ilaris.gmSpellRequest': {
                        requestId,
                        type: 'createSpellSphere',
                        data: {
                            spellUuid,
                            casterUuid: caster.uuid,
                            sceneId: canvas.scene?.id,
                            casterTokenId: tokenId,
                            applicationId: foundry.utils.randomID(16),
                            preEffectIndex: 0,
                            castMessageId,
                        },
                    },
                })
                return requestId
            },
            {
                casterId: fixture.casterId,
                spellUuid: fixture.spellUuid,
                castMessageId: cast.id,
                tokenId: fixture.tokenId,
            },
        )
        await expect
            .poll(() =>
                gm.evaluate(
                    (casterId) =>
                        game.actors.get(casterId)?.flags?.Ilaris?.gmSpellRequest?.requestId,
                    fixture.casterId,
                ),
            )
            .toBe(replayId)
        const count = await gm.evaluate(
            (spellUuid) =>
                game.actors.contents.filter(
                    (actor: any) => actor.flags?.ilaris?.spellSphere?.spellUuid === spellUuid,
                ).length,
            fixture.spellUuid,
        )
        expect(count).toBe(1)
        await gm.evaluate(() => {
            ;(window as any).__legacySphereRequests = 0
            ;(window as any).__legacySphereListener = (payload: any) => {
                if (payload?.type === 'createSpellSphere' && payload?.data?.legacyE2E)
                    (window as any).__legacySphereRequests += 1
            }
            game.socket.on('system.Ilaris', (window as any).__legacySphereListener)
        })
        await player.evaluate(
            ({ casterId, spellUuid, tokenId }) => {
                game.socket.emit('system.Ilaris', {
                    type: 'createSpellSphere',
                    data: {
                        legacyE2E: true,
                        casterUuid: game.actors.get(casterId)?.uuid,
                        spellUuid,
                        casterTokenId: tokenId,
                        sceneId: canvas.scene.id,
                        preEffectIndex: 0,
                        applicationId: foundry.utils.randomID(16),
                        userId: game.user.id,
                    },
                })
            },
            { casterId: fixture.casterId, spellUuid: fixture.spellUuid, tokenId: fixture.tokenId },
        )
        await expect.poll(() => gm.evaluate(() => (window as any).__legacySphereRequests)).toBe(1)
        expect(
            await gm.evaluate(
                (spellUuid) =>
                    game.actors.contents.filter(
                        (actor: any) => actor.flags?.ilaris?.spellSphere?.spellUuid === spellUuid,
                    ).length,
                fixture.spellUuid,
            ),
        ).toBe(1)
        expect(diagnostics).toEqual([])
    } finally {
        await runE2ECleanups([
            { name: 'close applications', run: () => closeOpenApplications(player) },
            {
                name: 'remove owned sphere and token',
                run: () =>
                    fixture
                        ? gm.evaluate(async ({ casterId, spellUuid }) => {
                              if ((window as any).__legacySphereListener)
                                  game.socket.off(
                                      'system.Ilaris',
                                      (window as any).__legacySphereListener,
                                  )
                              delete (window as any).__legacySphereListener
                              delete (window as any).__legacySphereRequests
                              const scene = canvas.scene as any
                              const caster = game.actors?.get(casterId) as any
                              const sphere = game.actors.contents.find(
                                  (actor: any) =>
                                      actor.flags?.ilaris?.spellSphere?.spellUuid === spellUuid,
                              ) as any
                              const sphereTokenId = sphere?.flags?.ilaris?.spellSphere?.tokenId
                              const markerIds = caster.effects
                                  .filter(
                                      (effect: any) =>
                                          effect.flags?.ilaris?.sourceType ===
                                              'spellSphereMarker' &&
                                          effect.flags?.ilaris?.summonedTokenId === sphereTokenId,
                                  )
                                  .map((effect: any) => effect.id)
                              if (markerIds.length)
                                  await caster.deleteEmbeddedDocuments('ActiveEffect', markerIds)
                              if (sphereTokenId && scene.tokens.has(sphereTokenId))
                                  await scene.deleteEmbeddedDocuments('Token', [sphereTokenId])
                              if (sphere && !sphereTokenId && game.actors.get(sphere.id))
                                  await sphere.delete()
                              if (caster.getFlag('Ilaris', 'gmSpellRequest'))
                                  await caster.unsetFlag('Ilaris', 'gmSpellRequest')
                          }, fixture)
                        : Promise.resolve(),
            },
            {
                name: 'restore caster source and ownership',
                run: async () => {
                    if (snapshot) await restoreActorFromDefaultSnapshot(gm, snapshot)
                    if (fixture)
                        await gm.evaluate(
                            async ({ casterId, previousOwnership, previousPaused }) => {
                                const caster = game.actors?.get(casterId) as any
                                await caster.update({ ownership: previousOwnership })
                                if (game.paused !== previousPaused)
                                    await game.togglePause(previousPaused)
                            },
                            fixture,
                        )
                },
            },
            { name: 'restore dice', run: () => restoreDiceRandomUniform(player) },
            { name: 'clear chat', run: () => clearChatLog(gm) },
            { name: 'verify baseline', run: () => assertE2EBaseline(gm) },
            { name: 'close player', run: () => playerContext.close() },
            { name: 'close GM', run: () => session.close() },
        ])
    }
})

test('an owned player cast creates a source-bound persistent zone', async ({ browser }) => {
    test.setTimeout(180000)
    const session = await createE2ESession(browser)
    const gm = session.page
    const playerContext = await browser.newContext()
    const player = await playerContext.newPage()
    let snapshot: Awaited<ReturnType<typeof captureActorDefaultSnapshot>> | null = null
    let targetSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | null = null
    let fixture: any = null

    try {
        await assertE2EBaseline(gm)
        await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
        snapshot = await captureActorDefaultSnapshot(gm, 'HatAlles')
        targetSetting = await enableTargetSelectionForTest(gm)
        fixture = await gm.evaluate(async () => {
            const caster = game.actors.getName('HatAlles') as any
            const owner = game.users.getName('e2e-player') as any
            const source = (
                await game.packs.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
            )?.find((item: any) => item.name === 'Wand aus Dornen') as any
            const scene = canvas.scene as any
            if (!caster || !owner || !source || !scene)
                throw new Error('Spielerzone-Fixture fehlt.')
            const priorOwnership = foundry.utils.deepClone(caster.ownership)
            const priorPaused = game.paused
            const priorRegionIds = scene.regions.map((region: any) => region.id)
            const spellData = source.toObject()
            delete spellData._id
            spellData.name = 'E2E Spielerzone'
            spellData.system.zone = {
                shape: 'circle',
                distance: 3,
                placement: { anchor: 'caster', pivot: 'center' },
                lifecycle: 'persistent',
                duration: { remaining: 4, originalValue: 4 },
                targeting: { includeCaster: false },
                trigger: { triggerOnCreate: false },
            }
            spellData.system.preEffects = []
            const [spell] = await caster.createEmbeddedDocuments('Item', [spellData])
            await caster.update({
                ownership: { ...caster.ownership, [owner.id]: 3 },
                'system.abgeleitete.asp_stern': 100,
            })
            if (game.paused) await game.togglePause(false)
            return {
                casterId: caster.id,
                spellUuid: spell.uuid,
                tokenId: scene.tokens.find((entry: any) => entry.actorId === caster.id)?.id,
                priorOwnership,
                priorPaused,
                priorRegionIds,
            }
        })
        await player.waitForFunction(
            (id) => Boolean(game.actors.get(id)?.isOwner),
            fixture.casterId,
        )
        await player.evaluate((tokenId) => {
            canvas.tokens.get(tokenId)?.control()
            ;(CONFIG.Dice as any).randomUniform = () => 0.99
        }, fixture.tokenId)
        const sheet = await openActorSheet(player, 'HatAlles')
        await openSpellDialog(sheet, 'E2E Spielerzone')
        const dialog = player.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        await sheet.locator('.window-header button').last().click()
        await expect(sheet).toBeHidden()
        await dialog.locator('button[data-action="placeZone"]').click()
        await player.waitForFunction(() => Boolean((canvas.regions as any)?._placementContext))
        await player.mouse.move(120, 400)
        await player.mouse.click(120, 400)
        await expect(dialog).toContainText('Zone platziert')
        // Cast as soon as placement is confirmed; the dialog must await GM draft creation.
        await dialog.locator('[data-action="angreifen"]').click({ force: true })
        await expect
            .poll(() =>
                gm.evaluate(
                    (spellUuid) =>
                        canvas.scene.regions.some(
                            (region: any) => region.flags?.Ilaris?.zone?.spellUuid === spellUuid,
                        ),
                    fixture.spellUuid,
                ),
            )
            .toBe(true)
        const region = await gm.evaluate((spellUuid) => {
            const entry = canvas.scene.regions.find(
                (candidate: any) => candidate.flags?.Ilaris?.zone?.spellUuid === spellUuid,
            ) as any
            return {
                profile: entry?.flags?.Ilaris?.zone?.profile,
                preEffects: entry?.flags?.Ilaris?.zone?.preEffects,
                behaviors: entry?.behaviors?.size,
            }
        }, fixture.spellUuid)
        expect(region.profile.shape).toBe('circle')
        expect(region.profile.distance).toBe(3)
        expect(region.preEffects).toEqual([])
        expect(region.behaviors).toBe(0)
        const castRequest = await gm.evaluate(
            (casterId) => game.actors.get(casterId)?.flags?.Ilaris?.gmSpellRequest,
            fixture.casterId,
        )
        await expect
            .poll(() =>
                gm.evaluate(
                    (messageId) =>
                        Boolean(
                            game.messages.get(messageId)?.flags?.Ilaris?.gmSpellRequestConsumed,
                        ),
                    castRequest.data.castMessageId,
                ),
            )
            .toBe(true)
        const forgedDraftId = await player.evaluate(
            async ({ casterId, request }) => {
                const caster = game.actors.get(casterId) as any
                const draftId = foundry.utils.randomID(16)
                await caster.unsetFlag('Ilaris', 'gmSpellRequest')
                await caster.update({
                    'flags.Ilaris.gmSpellRequest': {
                        requestId: foundry.utils.randomID(16),
                        type: 'createZoneDraft',
                        data: {
                            sceneId: request.data.sceneId,
                            spellUuid: request.data.spellUuid,
                            casterTokenId: request.data.casterTokenId,
                            selectedSpellModificationIds: [],
                            maechtigeMagieQs: 0,
                            draftId,
                            dialogId: 'forged-e2e-dialog',
                            regionData: {
                                ...request.data.regionData,
                                name: 'Untrusted name',
                                behaviors: [
                                    {
                                        type: 'executeScript',
                                        system: { source: 'throw new Error("unsafe")' },
                                    },
                                ],
                            },
                        },
                    },
                })
                return draftId
            },
            { casterId: fixture.casterId, request: castRequest },
        )
        await expect
            .poll(() =>
                gm.evaluate((draftId) => {
                    const draft = canvas.scene.regions.get(draftId) as any
                    return draft ? { name: draft.name, behaviors: draft.behaviors.size } : null
                }, forgedDraftId),
            )
            .toEqual({ name: 'Ilaris Zone', behaviors: 0 })
    } finally {
        await runE2ECleanups([
            { name: 'close applications', run: () => closeOpenApplications(player) },
            {
                name: 'delete zone documents',
                run: () =>
                    fixture
                        ? gm.evaluate(async ({ priorRegionIds }) => {
                              const scene = canvas.scene as any
                              const created = scene.regions
                                  .filter((region: any) => !priorRegionIds.includes(region.id))
                                  .map((region: any) => region.id)
                              if (created.length)
                                  await scene.deleteEmbeddedDocuments('Region', created)
                          }, fixture)
                        : Promise.resolve(),
            },
            {
                name: 'restore caster and ownership',
                run: async () => {
                    if (snapshot) await restoreActorFromDefaultSnapshot(gm, snapshot)
                    if (fixture)
                        await gm.evaluate(async ({ casterId, priorOwnership, priorPaused }) => {
                            const caster = game.actors.get(casterId) as any
                            await caster.update({ ownership: priorOwnership })
                            if (game.paused !== priorPaused) await game.togglePause(priorPaused)
                        }, fixture)
                },
            },
            {
                name: 'restore target setting',
                run: () =>
                    targetSetting ? restoreFoundrySetting(gm, targetSetting) : Promise.resolve(),
            },
            { name: 'clear chat', run: () => clearChatLog(gm) },
            { name: 'verify baseline', run: () => assertE2EBaseline(gm) },
            { name: 'close player', run: () => playerContext.close() },
            { name: 'close GM', run: () => session.close() },
        ])
    }
})
