/** E2E-048 – rotated Wand aus Flammen traversal and target-owned Nachbrennen. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    captureDiceRandomUniform,
    clickResistButton,
    createE2ESession,
    foundryConfig,
    loginAndJoinWorld,
    openChatSidebar,
    restoreDiceRandomUniform,
} from '../../shared/fixtures/foundry'

async function runFlameCase(
    browser: import('@playwright/test').Browser,
    belowThreshold: boolean,
    succeeds = false,
) {
    test.setTimeout(180000)
    const session = await createE2ESession(browser)
    const gm = session.page
    const playerContext = await browser.newContext()
    const player = await playerContext.newPage()
    const diagnostics: string[] = []
    for (const page of [gm, player]) {
        page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
        page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(`console: ${message.text()}`)
        })
    }
    let fixture: {
        regionId: string
        tokenId: string
        combatId: string
        activeCombatIds: string[]
        start: { x: number; y: number }
        end: { x: number; y: number }
        messageIds: string[]
        paused: boolean
    } | null = null
    try {
        await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
        await captureDiceRandomUniform(player)
        await captureDiceRandomUniform(gm)
        await openChatSidebar(gm)
        await openChatSidebar(player)
        fixture = await gm.evaluate(async (belowThreshold) => {
            const scene = canvas.scene as any
            const caster = game.actors?.getName('HatAlles') as any
            const targetActor = game.actors?.getName(
                belowThreshold ? 'HatAlles' : 'Testlauf-Held',
            ) as any
            const playerUser = game.users?.getName('e2e-player') as any
            const spell = (
                await game.packs?.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
            )?.find((item: any) => item.name === 'Wand aus Flammen') as any
            if (!scene || !caster || !targetActor || !playerUser || !spell?.system?.zone)
                throw new Error('Flammenwand-Testdaten fehlen.')
            const paused = game.paused
            const cleanup = {
                regionId: '',
                tokenId: '',
                combatId: '',
                activeCombatIds: [] as string[],
                messageIds: game.messages.contents.map((message: any) => message.id),
                paused,
                targetOwnership: belowThreshold
                    ? foundry.utils.deepClone(targetActor.ownership)
                    : null,
                targetActorId: targetActor.id,
            }
            ;(window as any).__e2eFlameCleanup = cleanup
            if (belowThreshold)
                await targetActor.update({
                    ownership: {
                        ...targetActor.ownership,
                        [playerUser.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER,
                    },
                })
            if (paused) await game.togglePause(false)
            const grid = canvas.grid.size
            const origin = {
                x: canvas.dimensions.sceneX + grid * 10,
                y: canvas.dimensions.sceneY + grid * 10,
            }
            const [token] = await scene.createEmbeddedDocuments('Token', [
                {
                    name: 'E2E Flammen-Ziel',
                    actorId: targetActor.id,
                    actorLink: false,
                    ownership: {
                        default: 0,
                        [playerUser.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER,
                    },
                    x: origin.x,
                    y: origin.y,
                },
            ])
            cleanup.tokenId = token.id
            const { materializeZoneGeometry } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-profile.js')
            const { createZoneRegionData } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
            const { createPersistentZone } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
            const zone = materializeZoneGeometry(spell.system.zone, 1)
            const start = { x: origin.x + grid / 2, y: origin.y + grid / 2 }
            const placement = { x: start.x + grid * 2, y: start.y - grid, direction: 90 }
            const region = (await createPersistentZone({
                scene,
                regionData: createZoneRegionData(zone, placement),
                dialog: {
                    item: spell,
                    actor: caster,
                    zoneCasterTokenId: '',
                    armedInputValues: {},
                    maneuverDurationBonus: 0,
                    maechtigeMagieQs: 1,
                    getSelectedSpellModificationId: () => '',
                },
                zone,
                preEffects: spell.system.preEffects,
            })) as any
            if (!region) throw new Error('Flammenwand-Region konnte nicht erzeugt werden.')
            cleanup.regionId = region.id
            const activeCombatIds = Array.from(game.combats ?? [])
                .filter((entry: any) => entry.active)
                .map((entry: any) => entry.id)
            cleanup.activeCombatIds = activeCombatIds
            if (activeCombatIds.length)
                await Combat.updateDocuments(
                    activeCombatIds.map((id) => ({ _id: id, active: false })),
                )
            const combat = (await Combat.create({
                name: 'E2E Flammenwand-Kampf',
                scene: scene.id,
                active: true,
                round: 0,
                turn: null,
            })) as any
            cleanup.combatId = combat.id
            await combat.createEmbeddedDocuments('Combatant', [
                { tokenId: token.id, initiative: 10 },
            ])
            await canvas.animatePan({ x: start.x + grid * 2, y: start.y })
            return {
                regionId: region.id,
                tokenId: token.id,
                combatId: combat.id,
                activeCombatIds,
                start,
                end: { x: start.x + grid * 4, y: start.y },
                messageIds: cleanup.messageIds,
                paused,
            }
        }, belowThreshold)
        if (belowThreshold)
            await gm.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.99
            })
        await player.evaluate(async ({ start }) => {
            if (game.paused) await game.togglePause(false)
            await canvas.animatePan({ x: start.x + canvas.grid.size * 2, y: start.y })
        }, fixture)
        const shape = await gm.evaluate((regionId) => {
            const region = canvas.scene?.regions.get(regionId) as any
            return {
                shape: region?.shapes?.[0]?.toObject(),
                profile: region?.flags?.Ilaris?.zone?.profile,
                distancePixels: canvas.dimensions.distancePixels,
            }
        }, fixture.regionId)
        expect(shape.shape).toMatchObject({ type: 'rectangle', rotation: 90 })
        expect(shape.profile).toMatchObject({ distance: 6, width: 1, height: 4 })
        expect(shape.shape.width).toBeCloseTo(6 * shape.distancePixels, 0)
        const points = await player.evaluate(({ tokenId, end }) => {
            const token = canvas.tokens?.get(tokenId) as any
            if (!token) throw new Error('Flammen-Ziel ist nicht sichtbar.')
            const transform = canvas.stage.worldTransform
            const from = transform.apply(token.center)
            const to = transform.apply(end)
            return { from, to }
        }, fixture)
        await player.mouse.move(points.from.x, points.from.y)
        await player.mouse.down()
        await player.mouse.move(points.to.x, points.to.y, { steps: 12 })
        await player.mouse.up()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ tokenId, start }) => (canvas.scene?.tokens.get(tokenId)?.x ?? 0) > start.x,
                    fixture!,
                ),
            )
            .toBe(true)
        const prompt = player.locator('.chat-message .resist-button').last()
        await expect(prompt).toBeVisible({ timeout: 20000 })
        const promptCard = prompt.locator('..')
        await expect(promptCard.locator('.ilaris-resist-success')).toContainText('keine Wirkung')
        await expect(promptCard.locator('.ilaris-resist-failure')).toContainText('Nachbrennen')
        await expect(promptCard.locator('.ilaris-resist-failure')).toBeVisible()
        await promptCard.screenshot({
            path: test
                .info()
                .outputPath(`flame-resistance-${succeeds ? 'success' : 'failure'}.png`),
        })
        const data = JSON.parse(
            decodeURIComponent((await prompt.getAttribute('data-pre-effect-data')) || '{}'),
        )
        expect(data.elementalSideEffectIds).toEqual(['nachbrennen'])
        expect(data.avoidTest).toMatchObject({ attribut: 'KO', resistDifficulty: 12 })
        expect(data.maechtigeQs).toBe(1)
        expect(
            await gm.evaluate(
                (messageIds) =>
                    game.messages.contents.filter(
                        (message: any) =>
                            !messageIds.includes(message.id) && message.flags?.ilaris?.resistPrompt,
                    ).length,
                fixture.messageIds,
            ),
        ).toBe(1)
        await expect
            .poll(() =>
                gm.evaluate(({ tokenId, messageIds }) => {
                    const actor = canvas.tokens?.get(tokenId)?.actor as any
                    const damageMessages = game.messages.contents.filter(
                        (message: any) =>
                            !messageIds.includes(message.id) &&
                            message.content.includes(`${actor?.name} erleidet`) &&
                            message.content.includes('Schaden'),
                    )
                    return {
                        wounds: actor?.system?.gesundheit?.wunden ?? 0,
                        messages: damageMessages.length,
                        source: damageMessages[0]?.flavor,
                        content: damageMessages[0]?.content,
                    }
                }, fixture!),
            )
            .toEqual(expect.objectContaining({ messages: 1, source: 'Wand aus Flammen' }))
        if (belowThreshold) {
            const message = await gm.evaluate(
                ({ messageIds }) =>
                    game.messages.contents.find(
                        (entry: any) =>
                            !messageIds.includes(entry.id) &&
                            entry.flavor === 'Wand aus Flammen' &&
                            entry.content.includes('erleidet'),
                    )?.content,
                fixture!,
            )
            expect(message).toContain('keine Einschränkungen')
            // The regular case below verifies the resisted side effect. This
            // variant isolates attribution when no wound is inflicted.
            expect(diagnostics).toEqual([])
            return
        }
        await clickResistButton(player)
        const countercheck = player.locator('.application.fertigkeit-dialog').last()
        await expect(countercheck).toBeVisible()
        await player.evaluate((shouldSucceed) => {
            ;(CONFIG.Dice as any).randomUniform = () => (shouldSucceed ? 0.01 : 0.99)
        }, succeeds)
        if (succeeds) {
            const modifier = countercheck.locator('input[id^="modifikator-"]')
            await modifier.fill('100')
            await modifier.dispatchEvent('change')
        }
        await countercheck.locator('[data-action="previewClick"]').click()
        const result = player.locator('.chat-message .ilaris-resist-result').last()
        await expect(result).toContainText(succeeds ? 'gelungen' : 'misslungen')
        if (succeeds) {
            await expect(result).not.toContainText('Nachbrennen')
            expect(
                await gm.evaluate((tokenId) => {
                    const actor = canvas.tokens?.get(tokenId)?.actor as any
                    return Array.from(actor?.effects ?? []).some((effect: any) =>
                        effect.statuses?.has?.('Nachbrennen'),
                    )
                }, fixture!.tokenId),
            ).toBe(false)
            expect(diagnostics).toEqual([])
            return
        }
        await expect(result).toContainText('Nachbrennen')
        await expect
            .poll(() =>
                gm.evaluate((tokenId) => {
                    const actor = canvas.tokens?.get(tokenId)?.actor as any
                    return Array.from(actor?.effects ?? []).some((effect: any) =>
                        effect.statuses?.has?.('Nachbrennen'),
                    )
                }, fixture!.tokenId),
            )
            .toBe(true)
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ tokenId, start }) => (canvas.scene?.tokens.get(tokenId)?.x ?? 0) > start.x,
                    fixture!,
                ),
            )
            .toBe(true)
        await player.screenshot({ path: 'test-results/e2e-048-wall-of-flames.png' })
        expect(diagnostics).toEqual([])
    } finally {
        await runE2ECleanups([
            { name: 'restore player dice source', run: () => restoreDiceRandomUniform(player) },
            { name: 'restore GM dice source', run: () => restoreDiceRandomUniform(gm) },
            {
                name: 'remove wall-of-flames documents',
                run: () =>
                    gm.evaluate(async () => {
                        const cleanup = (window as any).__e2eFlameCleanup
                        if (!cleanup) return
                        const { regionId, tokenId, combatId, activeCombatIds, messageIds, paused } =
                            cleanup
                        try {
                            const scene = canvas.scene as any
                            if (combatId && game.combats?.get(combatId))
                                await Combat.deleteDocuments([combatId])
                            if (activeCombatIds.length)
                                await Combat.updateDocuments(
                                    activeCombatIds.map((id) => ({ _id: id, active: true })),
                                )
                            if (regionId && scene?.regions.get(regionId))
                                await scene.deleteEmbeddedDocuments('Region', [regionId])
                            if (tokenId && scene?.tokens.get(tokenId))
                                await scene.deleteEmbeddedDocuments('Token', [tokenId])
                            if (cleanup.targetOwnership)
                                await game.actors
                                    .get(cleanup.targetActorId)
                                    .update(
                                        { ownership: cleanup.targetOwnership },
                                        { diff: false, recursive: false },
                                    )
                            const createdMessages = game.messages.contents
                                .filter((message: any) => !messageIds.includes(message.id))
                                .map((message: any) => message.id)
                            if (createdMessages.length)
                                await ChatMessage.deleteDocuments(createdMessages)
                            if (paused && !game.paused)
                                await game.togglePause(true, { broadcast: true })
                            if (
                                (regionId && scene?.regions.get(regionId)) ||
                                (tokenId && scene?.tokens.get(tokenId)) ||
                                (combatId && game.combats?.get(combatId)) ||
                                createdMessages.some((id: string) => game.messages.get(id))
                            )
                                throw new Error(
                                    'Flammenwand-E2E konnte Fixture-Dokumente nicht bereinigen.',
                                )
                        } finally {
                            delete (window as any).__e2eFlameCleanup
                        }
                    }),
            },
            { name: 'verify published baseline', run: () => assertE2EBaseline(gm) },
            { name: 'close player context', run: () => playerContext.close() },
            { name: 'close GM session', run: () => session.close() },
        ])
    }
}

test('a rotated scaled wall damages once and asks the target for KO-12 Nachbrennen', async ({
    browser,
}) => {
    await runFlameCase(browser, false)
})

test('fire wall identifies damage that causes no wound', async ({ browser }) => {
    await runFlameCase(browser, true)
})

test('successful KO resistance avoids Nachbrennen and reports success', async ({ browser }) => {
    await runFlameCase(browser, false, true)
})
