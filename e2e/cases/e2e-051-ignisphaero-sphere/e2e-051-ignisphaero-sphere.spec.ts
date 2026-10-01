/** E2E-051 – Ignisphaero's visible sphere action, radial fire damage, and concentration loss. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    closeOpenApplications,
    createE2ESession,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
} from '../../shared/fixtures/foundry'

test('Ignisphaero detonates as owner and concentration removes an undetonated sphere', async ({
    browser,
}) => {
    test.setTimeout(180000)
    const session = await createE2ESession(browser)
    const gm = session.page
    const playerContext = await browser.newContext()
    const player = await playerContext.newPage()
    const diagnostics: string[] = []
    for (const page of [gm, player]) {
        page.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
        page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(`console: ${message.text()}`)
        })
    }
    let fixture: any = null
    let casterSnapshot: ActorDefaultSnapshot | null = null
    try {
        await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
        casterSnapshot = await captureActorDefaultSnapshot(gm, 'HatAlles')
        await captureDiceRandomUniform(gm)
        fixture = await gm.evaluate(async () => {
            const scene = canvas.scene as any
            const caster = game.actors?.getName('HatAlles') as any
            const target = game.actors?.getName('Testlauf-Held') as any
            const spell = (
                await game.packs?.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
            )?.find((item: any) => item.name === 'Ignisphaero') as any
            const other = game.users?.getName('e2e-player') as any
            if (!scene || !caster || !target || !spell?.system?.preEffects?.[0] || !other)
                throw new Error('Ignisphaero-E2E-Grunddaten fehlen.')
            const baseline = {
                ownership: foundry.utils.deepClone(caster.ownership),
                messageIds: game.messages.contents.map((message: any) => message.id),
                activeCombatIds: game.combats.contents
                    .filter((combat: any) => combat.active)
                    .map((combat: any) => combat.id),
                created: {
                    actorIds: [] as string[],
                    tokenIds: [] as string[],
                    effectIds: [] as string[],
                    itemIds: [] as string[],
                    combatId: '',
                },
                paused: game.paused,
            }
            ;(window as any).__ignisphaeroBaseline = baseline
            if (game.paused) await game.togglePause(false)
            await caster.update({ ownership: { ...caster.ownership, default: 0, [other.id]: 0 } })
            const grid = canvas.grid.size
            const x = canvas.dimensions.sceneX + grid * 10
            const y = canvas.dimensions.sceneY + grid * 10
            const [casterToken] = await scene.createEmbeddedDocuments('Token', [
                { actorId: caster.id, actorLink: true, x, y, width: 1, height: 1 },
            ])
            baseline.created.tokenIds.push(casterToken.id)
            if (baseline.activeCombatIds.length)
                await Combat.updateDocuments(
                    baseline.activeCombatIds.map((id: string) => ({ _id: id, active: false })),
                )
            const combat = (await Combat.create({
                name: 'E2E Ignisphaero-Kampf',
                scene: scene.id,
                active: true,
                round: 0,
                turn: null,
            })) as any
            baseline.created.combatId = combat.id
            await combat.createEmbeddedDocuments('Combatant', [
                { tokenId: casterToken.id, initiative: 10 },
            ])
            await canvas.ready
            canvas.tokens.get(casterToken.id)?.control()
            const spellData = spell.toObject()
            delete spellData._id
            const [ownedSpell] = await caster.createEmbeddedDocuments('Item', [spellData])
            baseline.created.itemIds.push(ownedSpell.id)
            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            await processor.applyPreEffects(
                { success: true },
                {
                    actor: caster,
                    item: ownedSpell,
                    speaker: {},
                    selectedActors: [{ actorId: caster.id }],
                    maechtigeMagieQs: 0,
                    maneuverDurationBonus: 0,
                },
            )
            const sphere = game.actors.contents.find(
                (actor: any) => actor.flags?.ilaris?.spellSphere?.spellUuid === ownedSpell.uuid,
            ) as any
            const sphereToken = scene.tokens.get(sphere?.flags?.ilaris?.spellSphere?.tokenId)
            if (!sphere || !sphereToken) throw new Error('Ignisphaero-Kugel wurde nicht erzeugt.')
            baseline.created.actorIds.push(sphere.id)
            baseline.created.tokenIds.push(sphereToken.id)
            baseline.created.effectIds.push(
                ...caster.effects
                    .filter(
                        (effect: any) =>
                            effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                            effect.flags?.ilaris?.summonedTokenId === sphereToken.id,
                    )
                    .map((effect: any) => effect.id),
            )
            // Keep the caster outside the blast; this case tests the sphere's
            // own concentration lifecycle, not a simultaneous wound check.
            await casterToken.update({ x: x + grid * 5, y: y + grid * 5 })
            const center = sphereToken.getCenterPoint()
            const pixels = canvas.dimensions.distancePixels
            const targets = [] as any[]
            for (const [name, steps] of [
                ['Mitte', 0],
                ['Rand', 3],
                ['Außen', 5],
            ] as const) {
                const [token] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: `E2E Ignisphaero ${name}`,
                        actorId: target.id,
                        actorLink: false,
                        x: center.x + steps * pixels - grid / 2,
                        y: center.y - grid / 2,
                        width: 1,
                        height: 1,
                    },
                ])
                targets.push({ id: token.id, name, before: token.actor.system.gesundheit.wunden })
                baseline.created.tokenIds.push(token.id)
            }
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
            return {
                sphereId: sphere.id,
                sphereTokenId: sphereToken.id,
                sphereItemIds: sphere.items.map((item: any) => item.id),
                sphereMarkerIds: caster.effects
                    .filter(
                        (effect: any) => effect.flags?.ilaris?.sourceType === 'spellSphereMarker',
                    )
                    .map((effect: any) => effect.id),
                casterTokenId: casterToken.id,
                casterId: caster.id,
                ownedSpellId: ownedSpell.id,
                otherUserId: other.id,
                targets,
            }
        })

        const unauthorized = await gm.evaluate(async ({ sphereId, otherUserId }) => {
            const { detonateSpellSphere } =
                await import('/systems/Ilaris/scripts/effects/pre-effects/spell-spheres.js')
            return detonateSpellSphere({ sphereActorId: sphereId, userId: otherUserId })
        }, fixture)
        expect(unauthorized).toBe(false)
        expect(await gm.evaluate((id) => Boolean(game.actors?.get(id)), fixture.sphereId)).toBe(
            true,
        )

        const sphereSheet = await openActorSheet(gm, 'Ignisphaero – Kugel')
        const button = sphereSheet.locator('[data-action="detonateSphere"]')
        await expect(button).toBeVisible()
        const headerBox = await sphereSheet.locator('.kreatur-header').boundingBox()
        const actionBox = await sphereSheet.locator('.spell-sphere-action').boundingBox()
        const statusBox = await sphereSheet.locator('.status.statblockreihe').first().boundingBox()
        expect(headerBox?.y).toBeLessThan(actionBox!.y)
        expect(actionBox?.y).toBeLessThan(statusBox!.y)
        await gm.screenshot({ path: 'test-results/e2e-051-ignisphaero-action.png' })
        await button.click()
        await expect
            .poll(() => gm.evaluate((id) => Boolean(game.actors?.get(id)), fixture.sphereId))
            .toBe(false)
        const outcome = await gm.evaluate(({ targets, sphereTokenId }) => {
            const scene = canvas.scene as any
            return {
                sphereTokenExists: Boolean(scene?.tokens.get(sphereTokenId)),
                targets: targets.map((entry: any) => ({
                    name: entry.name,
                    wounds: scene.tokens.get(entry.id)?.actor?.system?.gesundheit?.wunden,
                    before: entry.before,
                })),
                explosionRegions: scene.regions.filter(
                    (region: any) => region.flags?.ilaris?.spellSphereExplosion,
                ).length,
                messages: game.messages.contents.map((message: any) => message.content).slice(-12),
            }
        }, fixture)
        expect(outcome.sphereTokenExists).toBe(false)
        expect(outcome.explosionRegions).toBe(0)
        const damageFor = (name: string) => {
            const message = outcome.messages.find((text: string) =>
                text.includes(`E2E Ignisphaero ${name} erleidet`),
            )
            const match = message?.match(/(?:Schaden: |Schaden \()(\d+)/)
            return match ? Number(match[1]) : 0
        }
        expect(damageFor('Mitte'), JSON.stringify(outcome)).toBeGreaterThan(damageFor('Rand'))
        expect(damageFor('Rand'), JSON.stringify(outcome)).toBeGreaterThan(0)
        expect(damageFor('Außen')).toBe(0)
        expect(outcome.targets.find((entry: any) => entry.name === 'Außen').wounds).toBe(
            outcome.targets.find((entry: any) => entry.name === 'Außen').before,
        )
        expect(diagnostics, JSON.stringify(fixture)).toEqual([])
        const ordinaryCreature = await openActorSheet(gm, 'Testlauf-Npc')
        await expect(ordinaryCreature.locator('[data-action="detonateSphere"]')).toHaveCount(0)

        // A second sphere uses the same authored spell, then a visible ordinary
        // skill roll interrupts its concentration before any detonation.
        const secondSphere = await gm.evaluate(async ({ casterId, ownedSpellId }) => {
            const caster = game.actors?.get(casterId) as any
            const spell = caster.items.get(ownedSpellId)
            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            await processor.applyPreEffects(
                { success: true },
                {
                    actor: caster,
                    item: spell,
                    speaker: {},
                    selectedActors: [{ actorId: caster.id }],
                },
            )
            const sphere = game.actors.contents.find(
                (actor: any) => actor.flags?.ilaris?.spellSphere?.spellUuid === spell.uuid,
            ) as any
            const cleanup = (window as any).__ignisphaeroBaseline.created
            if (sphere) {
                cleanup.actorIds.push(sphere.id)
                cleanup.tokenIds.push(sphere.flags.ilaris.spellSphere.tokenId)
                cleanup.effectIds.push(
                    ...caster.effects
                        .filter(
                            (effect: any) =>
                                effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                                effect.flags?.ilaris?.summonedTokenId ===
                                    sphere.flags.ilaris.spellSphere.tokenId,
                        )
                        .map((effect: any) => effect.id),
                )
            }
            return {
                actorId: sphere?.id,
                tokenId: sphere?.flags?.ilaris?.spellSphere?.tokenId,
                markerIds: caster.effects
                    .filter(
                        (effect: any) => effect.flags?.ilaris?.sourceType === 'spellSphereMarker',
                    )
                    .map((effect: any) => effect.id),
            }
        }, fixture)
        expect(secondSphere.actorId).toBeTruthy()
        await closeOpenApplications(gm)
        const casterSheet = await openActorSheet(gm, 'HatAlles')
        await casterSheet.locator('nav [data-tab="fertigkeiten"]').click()
        await casterSheet
            .locator(
                'section.tab.fertigkeiten tbody tr.main-row td[data-action="rollable"][data-rolltype="fertigkeit_diag"]',
            )
            .first()
            .click()
        const skillDialog = gm.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(skillDialog).toBeVisible()
        await skillDialog.locator('[data-action="previewClick"]').click()
        await expect
            .poll(() => gm.evaluate((id) => Boolean(game.actors?.get(id)), secondSphere.actorId))
            .toBe(false)

        // Exercise the real player-to-GM socket path with a player-owned caster.
        const playerSphereId = await gm.evaluate(
            async ({ casterId, ownedSpellId, otherUserId }) => {
                const caster = game.actors?.get(casterId) as any
                await caster.update({ ownership: { ...caster.ownership, [otherUserId]: 3 } })
                const spell = caster.items.get(ownedSpellId)
                const processor =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                await processor.applyPreEffects(
                    { success: true },
                    {
                        actor: caster,
                        item: spell,
                        speaker: {},
                        selectedActors: [{ actorId: caster.id }],
                    },
                )
                const sphere = game.actors.contents.find(
                    (actor: any) => actor.flags?.ilaris?.spellSphere?.spellUuid === spell.uuid,
                ) as any
                if (!sphere) throw new Error('Spieler-Kugel konnte nicht erzeugt werden.')
                const cleanup = (window as any).__ignisphaeroBaseline.created
                cleanup.actorIds.push(sphere.id)
                cleanup.tokenIds.push(sphere.flags.ilaris.spellSphere.tokenId)
                cleanup.effectIds.push(
                    ...caster.effects
                        .filter(
                            (effect: any) =>
                                effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                                effect.flags?.ilaris?.summonedTokenId ===
                                    sphere.flags.ilaris.spellSphere.tokenId,
                        )
                        .map((effect: any) => effect.id),
                )
                return sphere.id
            },
            fixture,
        )
        await player.waitForFunction((id) => Boolean(game.actors?.get(id)?.isOwner), playerSphereId)
        const playerSphereSheet = await openActorSheet(player, 'Ignisphaero – Kugel')
        const playerDetonate = playerSphereSheet.locator('[data-action="detonateSphere"]')
        await expect(playerDetonate).toBeVisible()
        await playerDetonate.click()
        await expect
            .poll(() => gm.evaluate((id) => Boolean(game.actors?.get(id)), playerSphereId))
            .toBe(false)
        expect(diagnostics, JSON.stringify(secondSphere)).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'Ignisphaero fixture documents',
                run: () =>
                    gm.evaluate(async () => {
                        const baseline = (window as any).__ignisphaeroBaseline
                        if (!baseline) return
                        const scene = canvas.scene as any
                        const caster = game.actors?.getName('HatAlles') as any
                        try {
                            delete (CONFIG.Dice as any).randomUniform
                            const messageIds = game.messages.contents
                                .filter((entry: any) => !baseline.messageIds.includes(entry.id))
                                .map((entry: any) => entry.id)
                            if (messageIds.length) await ChatMessage.deleteDocuments(messageIds)
                            const created = baseline.created
                            if (created.combatId && game.combats.get(created.combatId))
                                await Combat.deleteDocuments([created.combatId])
                            if (baseline.activeCombatIds.length)
                                await Combat.updateDocuments(
                                    baseline.activeCombatIds.map((id: string) => ({
                                        _id: id,
                                        active: true,
                                    })),
                                )
                            const tokenIds = created.tokenIds.filter((id: string) =>
                                scene.tokens.get(id),
                            )
                            if (tokenIds.length)
                                await scene.deleteEmbeddedDocuments('Token', tokenIds)
                            const actorIds = created.actorIds.filter((id: string) =>
                                game.actors.get(id),
                            )
                            if (actorIds.length) await Actor.deleteDocuments(actorIds)
                            const effectIds = created.effectIds.filter((id: string) =>
                                caster.effects.get(id),
                            )
                            if (effectIds.length)
                                await caster.deleteEmbeddedDocuments('ActiveEffect', effectIds)
                            const itemIds = created.itemIds.filter((id: string) =>
                                caster.items.get(id),
                            )
                            if (itemIds.length)
                                await caster.deleteEmbeddedDocuments('Item', itemIds)
                            await caster.update({ ownership: baseline.ownership })
                            if (baseline.paused && !game.paused)
                                await game.togglePause(true, { broadcast: true })
                            if (
                                created.tokenIds.some((id: string) => scene.tokens.get(id)) ||
                                created.actorIds.some((id: string) => game.actors.get(id)) ||
                                created.itemIds.some((id: string) => caster.items.get(id)) ||
                                created.effectIds.some((id: string) => caster.effects.get(id)) ||
                                (created.combatId && game.combats.get(created.combatId))
                            )
                                throw new Error(
                                    'Ignisphaero-E2E konnte Fixture-Dokumente nicht bereinigen.',
                                )
                        } finally {
                            delete (window as any).__ignisphaeroBaseline
                        }
                    }),
            },
            {
                name: 'Ignisphaero caster Actor and Items',
                run: () =>
                    casterSnapshot
                        ? restoreActorFromDefaultSnapshot(gm, casterSnapshot)
                        : Promise.resolve(),
            },
            { name: 'dice source', run: () => restoreDiceRandomUniform(gm) },
            { name: 'canonical E2E baseline', run: () => assertE2EBaseline(gm) },
            { name: 'player context', run: () => playerContext.close() },
            { name: 'GM session', run: () => session.close() },
        ])
    }
})
