import { expect, test, type Page } from '@playwright/test'
import { assertE2EBaseline, E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    closeOpenApplications,
    foundryConfig,
    loginAndJoinWorld,
} from '../../shared/fixtures/foundry'

test('GM and player concurrently end one summon on an unlinked Token without touching another', async ({
    page: gm,
    browser,
}, testInfo) => {
    const playerContext = await browser.newContext()
    const player = await playerContext.newPage()
    const diagnostics: string[] = []
    let actorId = ''
    let tokenId = ''
    let sceneId = ''
    try {
        await loginAndJoinWorld(gm)
        await assertE2EBaseline(gm)
        await loginAndJoinWorld(player, { ...foundryConfig, username: E2E_BASELINE.users.player })
        for (const page of [gm, player]) {
            page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
            page.on('console', (message) => {
                if (['warning', 'error'].includes(message.type()))
                    diagnostics.push(`${message.type()}: ${message.text()}`)
            })
        }
        const ids = await gm.evaluate(() => [foundry.utils.randomID(), foundry.utils.randomID()])
        ;[actorId, tokenId] = ids
        sceneId = await gm.evaluate(() => canvas.scene.id)
        const fixture = await gm.evaluate(
            async ({ actorId, tokenId, heroName, playerName }) => {
                const scene = canvas.scene
                const hero = game.actors.getName(heroName) as any
                const owner = game.users.getName(playerName)
                const pack = game.packs.get('Ilaris.liturgien-und-mirakel')
                const spell = (await pack.getDocuments()).find(
                    (item: any) => item.name === 'Segen der Heiligen Ardare',
                )
                if (!scene || !hero || !owner || !spell)
                    throw new Error('Missing synthetic fixture')
                const data = hero.toObject()
                data._id = actorId
                data.name = `E2E unlinked summon ${actorId}`
                data.ownership = { default: 0, [owner.id]: 3 }
                data.effects = []
                await game.actors.documentClass.create(data, {
                    keepId: true,
                    keepEmbeddedIds: true,
                })
                const [token] = await scene.createEmbeddedDocuments(
                    'Token',
                    [
                        {
                            _id: tokenId,
                            name: data.name,
                            actorId,
                            actorLink: false,
                            x: canvas.dimensions.sceneX + canvas.grid.size * 5,
                            y: canvas.dimensions.sceneY + canvas.grid.size * 5,
                        },
                    ],
                    { keepId: true },
                )
                const synthetic = token.actor
                if (!synthetic?.isToken || synthetic.uuid === game.actors.get(actorId)?.uuid)
                    throw new Error('Expected an unlinked synthetic Actor')
                const { summonItemFromPreEffect } =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/summoned-items.js')
                const pairs = []
                for (let index = 0; index < 2; index++) {
                    const applicationId = foundry.utils.randomID()
                    const item = await summonItemFromPreEffect({
                        targetActor: synthetic,
                        caster: synthetic,
                        spellItem: spell,
                        preEffect: spell.system.preEffects[0],
                        effectiveDuration: 16,
                        maechtigeQs: 0,
                        preEffectIndex: 0,
                        applicationId,
                    })
                    const marker = synthetic.effects.find(
                        (effect: any) => effect.flags?.ilaris?.applicationId === applicationId,
                    )
                    if (!item || !marker) throw new Error('Could not prepare the linked summons')
                    pairs.push({ itemId: item.id, markerId: marker.id })
                }
                const resolved = await fromUuid(synthetic.uuid)
                if (resolved?.uuid !== synthetic.uuid)
                    throw new Error('Synthetic UUID did not resolve')
                return { name: data.name, sceneId: scene.id, actorUuid: synthetic.uuid, pairs }
            },
            {
                actorId,
                tokenId,
                heroName: E2E_BASELINE.actors.allCapabilities,
                playerName: E2E_BASELINE.users.player,
            },
        )
        sceneId = fixture.sceneId
        const [first, second] = fixture.pairs
        await expect
            .poll(() =>
                player.evaluate(
                    ({ sceneId, tokenId }) => {
                        const token = game.scenes.get(sceneId)?.tokens.get(tokenId)
                        return Boolean(token?.actor?.isToken && token.actor.isOwner)
                    },
                    { sceneId, tokenId },
                ),
            )
            .toBe(true)

        // Open the actual unlinked token sheet on each client through the canvas.
        const openTokenEffects = async (page: Page) => {
            const screen = await page.evaluate(async (tokenId) => {
                const token = canvas.tokens.get(tokenId)
                if (!token) throw new Error('Synthetic token is not visible on the canvas')
                await canvas.animatePan({ x: token.center.x, y: token.center.y })
                const point = canvas.stage.worldTransform.apply(token.center)
                return { x: point.x, y: point.y }
            }, tokenId)
            await page.mouse.dblclick(screen.x, screen.y)
            const sheet = page
                .locator('.application.sheet')
                .filter({ hasText: fixture.name })
                .last()
            await expect(sheet).toBeVisible()
            await sheet.locator('nav [data-tab="effekte"]').click()
            await expect(sheet.locator('section.tab.effekte')).toBeVisible()
            return sheet
        }
        const gmSheet = await openTokenEffects(gm)
        const playerSheet = await openTokenEffects(player)
        const deleteButton = (sheet: import('@playwright/test').Locator) =>
            sheet.locator(
                `[data-action="itemDelete"][data-itemclass="effect"][data-itemid="${first.markerId}"]`,
            )
        await expect(deleteButton(gmSheet)).toBeVisible()
        await expect(deleteButton(playerSheet)).toBeVisible()
        await gmSheet.screenshot({ path: testInfo.outputPath('synthetic-markers-before.png') })

        // Hold only the fixture Actor's first real Item deletion. This deterministic
        // barrier lets the second client's actual UI request reach the authority
        // while the first request is in flight; no action or response is simulated.
        await gm.evaluate(
            ({ sceneId, tokenId, itemId }) => {
                const actor = game.scenes.get(sceneId).tokens.get(tokenId).actor
                const original = actor.deleteEmbeddedDocuments.bind(actor)
                let release: () => void
                const gate = new Promise<void>((resolve) => {
                    release = resolve
                })
                ;(window as any).__e2eSummonGate = { started: false, release: () => release() }
                actor.deleteEmbeddedDocuments = async (
                    type: string,
                    ids: string[],
                    ...args: any[]
                ) => {
                    if (type === 'Item' && ids.includes(itemId)) {
                        ;(window as any).__e2eSummonGate.started = true
                        await gate
                    }
                    return original(type, ids, ...args)
                }
            },
            { sceneId, tokenId, itemId: first.itemId },
        )
        await player.evaluate(() => {
            const writer = game.users.activeGM
            if (!writer) throw new Error('GM must be active for this test')
            const original = writer.query.bind(writer)
            ;(window as any).__e2eSummonQuerySent = false
            writer.query = (...args: any[]) => {
                if (args[0] === 'Ilaris.endSummonedItem')
                    (window as any).__e2eSummonQuerySent = true
                return original(...args)
            }
        })
        await deleteButton(gmSheet).click()
        await gm.waitForFunction(() => (window as any).__e2eSummonGate?.started === true)
        await deleteButton(playerSheet).click()
        await player.waitForFunction(() => (window as any).__e2eSummonQuerySent === true)
        await gm.evaluate(() => (window as any).__e2eSummonGate.release())
        await expect(deleteButton(gmSheet)).toHaveCount(0)
        await expect(deleteButton(playerSheet)).toHaveCount(0)
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ sceneId, tokenId, actorId, first, second }) => {
                        const synthetic = game.scenes.get(sceneId).tokens.get(tokenId).actor
                        const base = game.actors.get(actorId)
                        return {
                            firstItem: synthetic.items.has(first.itemId),
                            firstMarker: synthetic.effects.has(first.markerId),
                            secondItem: synthetic.items.has(second.itemId),
                            secondMarker: synthetic.effects.has(second.markerId),
                            leakedIntoBase:
                                base.items.has(first.itemId) || base.items.has(second.itemId),
                        }
                    },
                    { sceneId, tokenId, actorId, first, second },
                ),
            )
            .toEqual({
                firstItem: false,
                firstMarker: false,
                secondItem: true,
                secondMarker: true,
                leakedIntoBase: false,
            })
        await expect(
            gmSheet.locator(`tr.effekt-row[data-itemid="${second.markerId}"]`),
        ).toBeVisible()
        await expect(
            playerSheet.locator(`tr.effekt-row[data-itemid="${second.markerId}"]`),
        ).toBeVisible()
        await gmSheet.screenshot({ path: testInfo.outputPath('synthetic-markers-after.png') })
    } finally {
        await runE2ECleanups([
            {
                name: 'release fixture barrier',
                run: () => gm.evaluate(() => (window as any).__e2eSummonGate?.release()),
            },
            { name: 'close player sheets', run: () => closeOpenApplications(player) },
            { name: 'close GM sheets', run: () => closeOpenApplications(gm) },
            {
                name: 'remove exact Token and Actor',
                run: () =>
                    gm.evaluate(
                        async ({ sceneId, tokenId, actorId }) => {
                            const scene = game.scenes.get(sceneId)
                            if (scene?.tokens.has(tokenId))
                                await scene.deleteEmbeddedDocuments('Token', [tokenId])
                            if (actorId) await game.actors.get(actorId)?.delete()
                        },
                        { sceneId, tokenId, actorId },
                    ),
            },
            { name: 'close player session', run: () => playerContext.close() },
            {
                name: 'browser diagnostics',
                run: () => {
                    const warnings = diagnostics
                        .filter((entry) => entry.startsWith('warning: '))
                        .map((entry) => entry.slice(9))
                    expect([
                        ...diagnostics.filter((entry) => !entry.startsWith('warning: ')),
                        ...classifyUIRuntimeDiagnostics(warnings).unexpected,
                    ]).toEqual([])
                },
            },
        ])
    }
})
