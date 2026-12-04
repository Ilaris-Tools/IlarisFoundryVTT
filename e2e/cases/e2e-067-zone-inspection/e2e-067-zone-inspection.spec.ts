/** E2E-067 – Zone inspection on the Token layer for a GM and a player. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { createE2ESession, foundryConfig, loginAndJoinWorld } from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'
import { dragSceneToken } from '../../shared/fixtures/token-movement'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

test('zone tooltip shows permitted overlaps and leaves token controls available', async ({
    browser,
}) => {
    const session = await createE2ESession(browser)
    const gm = session.page
    const playerContext = await browser.newContext()
    const player = await playerContext.newPage()
    const diagnostics: string[] = []
    for (const [label, page] of [
        ['GM', gm],
        ['Spieler', player],
    ] as const) {
        page.on('pageerror', (error) => diagnostics.push(`${label} pageerror: ${error.message}`))
        page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`${label} ${message.type()}: ${message.text()}`)
        })
    }

    try {
        await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
        const fixture = await gm.evaluate(async () => {
            const pack = game.packs?.get('Ilaris.zauberspruche-und-rituale')
            const spells = await pack?.getDocuments()
            const fire = spells?.find((item: any) => item.name === 'Wand aus Flammen') as any
            const thorns = spells?.find((item: any) => item.name === 'Wand aus Dornen') as any
            const actor = game.actors?.getName('Testlauf-Held')
            const previousSceneId = game.scenes?.active?.id
            if (!fire || !thorns || !actor || !previousSceneId)
                throw new Error('Grunddaten für Zoneninformationen fehlen.')

            const scene = (await Scene.create({
                name: 'E2E Zoneninformationen',
                width: 2000,
                height: 2000,
                padding: 0,
                tokenVision: false,
                grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 1, units: 'Schritt' },
            })) as any
            ;(window as any).__zoneInspectionFixture = {
                sceneId: scene.id,
                previousSceneId,
                paused: game.paused,
            }
            const [token] = await scene.createEmbeddedDocuments('Token', [
                {
                    actorId: actor.id,
                    actorLink: false,
                    x: 800,
                    y: 800,
                    width: 1,
                    height: 1,
                },
            ])
            const { resolveZoneProfile } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-profile.js')
            const center = token.getCenterPoint()
            const region = (name: string, spell: any, color: string, hidden = false) => ({
                name,
                color,
                hidden,
                visibility: CONST.REGION_VISIBILITY.ALWAYS,
                shapes: [{ type: 'circle', x: center.x, y: center.y, radius: 160 }],
                flags: {
                    Ilaris: {
                        zone: {
                            applicationId: foundry.utils.randomID(),
                            spellUuid: spell.uuid,
                            durationType: 'sceneRounds',
                            remaining: 256,
                            profile: resolveZoneProfile(spell.system.zone),
                            preEffects: spell.system.preEffects,
                        },
                    },
                },
            })
            await scene.createEmbeddedDocuments('Region', [
                region('Ilaris Zone', fire, '#cc5831'),
                region('Südliche Dornenwand', thorns, '#4fa36d'),
                region('Verborgene Wand', thorns, '#5c75d5', true),
            ])
            if (game.paused) await game.togglePause(false, { broadcast: true })
            await scene.activate()
            return { sceneId: scene.id, tokenId: token.id }
        })

        await expect
            .poll(() => player.evaluate(() => canvas.ready && canvas.scene?.id))
            .toBe(fixture.sceneId)
        await player.waitForFunction(() => !game.paused)
        await expect
            .poll(() => gm.evaluate(() => canvas.ready && canvas.scene?.id))
            .toBe(fixture.sceneId)
        for (const [role, page] of [
            ['gm', gm],
            ['spieler', player],
        ] as const) {
            // Center the isolated fixture for stable screen coordinates.
            const { point, outside } = await page.evaluate(async (id) => {
                const token = canvas.tokens.get(id)
                const { x, y } = token.document.getCenterPoint()
                await canvas.animatePan({ x, y, scale: 1 })
                return {
                    point: canvas.clientCoordinatesFromCanvas({ x, y }),
                    outside: canvas.clientCoordinatesFromCanvas({ x: x - 300, y }),
                }
            }, fixture.tokenId)

            const tooltip = page
                .getByRole('tooltip')
                .filter({ has: page.locator('.ilaris-zone-inspection-entry') })
            await page.mouse.move(point.x, point.y)
            await expect(tooltip).toBeVisible()
            const entries = tooltip.locator('.ilaris-zone-inspection-entry')
            await expect(entries).toHaveCount(role === 'gm' ? 3 : 2)
            for (const [name, summary] of [
                ['Wand aus Flammen', 'Beim Durchqueren: 4W6 Schaden'],
                ['Südliche Dornenwand', 'Beim Durchqueren: 2W6 Schaden'],
            ]) {
                const entry = entries.filter({ hasText: name })
                await expect(entry.locator('strong:first-child')).toHaveText(name)
                await expect(entry.locator('strong + p')).toHaveText(summary)
            }
            if (role === 'spieler') await expect(tooltip).not.toContainText('Verborgene Wand')
            await page.screenshot({ path: `test-results/e2e-067-zone-inspection-${role}.png` })
            await page.mouse.move(outside.x, outside.y)
            await expect(tooltip).toHaveCount(0)

            if (role === 'spieler') {
                await page.mouse.move(point.x, point.y)
                await expect(tooltip).toBeVisible()
                await dragSceneToken(page, fixture.tokenId, { x: 950, y: 850 })
                await page.screenshot({ path: 'test-results/e2e-067-after-drag.png' })
                await expect
                    .poll(() =>
                        page.evaluate((id) => canvas.tokens.get(id)?.controlled, fixture.tokenId),
                    )
                    .toBe(true)
                await expect
                    .poll(() =>
                        gm.evaluate((id) => canvas.scene?.tokens.get(id)?.x, fixture.tokenId),
                    )
                    .toBe(900)
            }
        }
        expect(
            classifyUIRuntimeDiagnostics(
                diagnostics.map((entry) => entry.replace(/^(GM|Spieler) warning: /, '').trim()),
            ).unexpected,
        ).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'restore scene and remove inspection fixtures',
                run: () =>
                    gm.evaluate(async () => {
                        const fixture = (window as any).__zoneInspectionFixture
                        if (!fixture) return
                        try {
                            await game.scenes?.get(fixture.previousSceneId)?.activate()
                            await game.scenes?.get(fixture.sceneId)?.delete()
                            if (game.paused !== fixture.paused)
                                await game.togglePause(fixture.paused, { broadcast: true })
                            if (game.scenes?.get(fixture.sceneId))
                                throw new Error('Die Zonen-Testszene wurde nicht entfernt.')
                        } finally {
                            delete (window as any).__zoneInspectionFixture
                        }
                    }),
            },
            { name: 'verify published baseline', run: () => assertE2EBaseline(gm) },
            { name: 'close player context', run: () => playerContext.close() },
            { name: 'close GM session', run: () => session.close() },
        ])
    }
})
