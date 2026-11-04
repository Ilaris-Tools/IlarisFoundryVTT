/** E2E-051 – Ignisphaero's deliberate and timed blasts, radial damage, and concentration loss. */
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

test('Ignisphaero detonates by owner action, concentration loss, and duration expiry', async ({
    browser,
}) => {
    test.setTimeout(180000)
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
            diagnostics.push(`${label} pageerror: ${error.stack || error.message}`),
        )
        page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(`${label} console: ${message.text()}`)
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

        let sphereSheet = await openActorSheet(gm, 'Ignisphaero – Kugel')
        let button = sphereSheet.locator('[data-action="detonateSphere"]')
        let previewButton = sphereSheet.locator('[data-action="toggleSpherePreview"]')
        await expect(button).toBeVisible()
        await expect(previewButton).toBeVisible()
        await expect(previewButton).toBeEnabled()
        await expect(sphereSheet.locator('.spell-sphere-blast')).toContainText('4W6 · FEUER')
        await expect(sphereSheet.locator('.spell-sphere-blast')).toContainText('Radius')
        await expect(sphereSheet.locator('.status.statblockreihe')).toHaveCount(0)
        await expect(sphereSheet.locator('.kreatur-header')).toHaveCount(0)
        await expect(button).toHaveAttribute('data-tooltip', /Radius 4 Schritt/)
        const headerBox = await sphereSheet.locator('.spell-sphere-header').boundingBox()
        const blastBox = await sphereSheet.locator('.spell-sphere-blast').boundingBox()
        const actionBox = await sphereSheet.locator('.spell-sphere-action').boundingBox()
        expect(headerBox?.y).toBeLessThan(blastBox!.y)
        expect(blastBox?.y).toBeLessThan(actionBox!.y)
        const actionOrder = await sphereSheet.locator('.spell-sphere-action').evaluate((element) =>
            Array.from(element.querySelectorAll('button')).map((entry) => entry.dataset.action),
        )
        expect(actionOrder.indexOf('toggleSpherePreview')).toBeLessThan(
            actionOrder.indexOf('detonateSphere'),
        )
        const templateCountBeforePreview = await gm.evaluate(
            () => (canvas.scene as any).templates.size,
        )
        await previewButton.click()
        await expect(previewButton).toHaveAttribute('aria-pressed', 'true')
        await gm.evaluate((sphereId) => game.actors?.get(sphereId)?.sheet?.render(false), fixture.sphereId)
        await expect(previewButton).toHaveAttribute('aria-pressed', 'true')
        const initialPreview = await gm.evaluate(({ sphereId, sphereTokenId }) => {
            const scene = canvas.scene as any
            const token = scene.tokens.get(sphereTokenId)
            const graphic = canvas.interface.children.find(
                (child: any) => child.name === 'ilaris-spell-sphere-blast-preview',
            ) as any
            // Graphics are authored in scene/world pixels. getBounds() applies
            // the canvas transform and returns screen coordinates instead.
            const bounds = graphic?.getLocalBounds()
            const center = token?.getCenterPoint()
            const sphere = game.actors?.get(sphereId)
            return {
                count: canvas.interface.children.filter(
                    (child: any) => child.name === 'ilaris-spell-sphere-blast-preview',
                ).length,
                bounds: bounds && { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height },
                center,
                radius:
                    Number(sphere?.flags?.ilaris?.spellSphere?.diceCount) *
                    Number(sphere?.flags?.ilaris?.spellSphere?.profile?.stepDistance) *
                    (canvas.scene as any).grid.size /
                    (canvas.scene as any).grid.distance,
                templateCount: scene.templates.size,
            }
        }, fixture)
        expect(initialPreview.count).toBe(1)
        expect(initialPreview.bounds).not.toBeNull()
        expect(Math.abs(initialPreview.bounds!.x + initialPreview.bounds!.width / 2 - initialPreview.center.x)).toBeLessThan(2)
        expect(Math.abs(initialPreview.bounds!.y + initialPreview.bounds!.height / 2 - initialPreview.center.y)).toBeLessThan(2)
        expect(Math.abs(initialPreview.bounds!.width - initialPreview.radius * 2)).toBeLessThan(8)
        expect(initialPreview.templateCount).toBe(templateCountBeforePreview)
        await gm.screenshot({ path: 'test-results/e2e-051-ignisphaero-preview.png' })
        await previewButton.click()
        await expect(previewButton).toHaveAttribute('aria-pressed', 'false')
        await expect
            .poll(() =>
                gm.evaluate(
                    () =>
                        canvas.interface.children.filter(
                            (child: any) => child.name === 'ilaris-spell-sphere-blast-preview',
                        ).length,
                ),
            )
            .toBe(0)
        await previewButton.click()
        await expect(previewButton).toHaveAttribute('aria-pressed', 'true')
        await sphereSheet.locator('.window-header [data-action="close"]').click()
        await expect
            .poll(() =>
                gm.evaluate(
                    () =>
                        canvas.interface.children.filter(
                            (child: any) => child.name === 'ilaris-spell-sphere-blast-preview',
                        ).length,
                ),
            )
            .toBe(0)
        sphereSheet = await openActorSheet(gm, 'Ignisphaero – Kugel')
        button = sphereSheet.locator('[data-action="detonateSphere"]')
        previewButton = sphereSheet.locator('[data-action="toggleSpherePreview"]')
        await previewButton.click()
        await expect(previewButton).toHaveAttribute('aria-pressed', 'true')
        const centerLabel = sphereSheet.locator('.spell-sphere-blast dd').nth(4)
        const originalCenter = await centerLabel.textContent()
        const movement = await gm.evaluate(async ({ sphereTokenId }) => {
            const token = canvas.scene?.tokens?.get(sphereTokenId) as any
            const x = token.x
            const movedX = x - canvas.grid.size * 2
            if (movedX < canvas.dimensions.sceneRect.x)
                throw new Error('Kugel kann für den Bogen-Test nicht nach links bewegt werden.')
            await token.update({ x: movedX })
            return { originalX: x, movedX }
        }, fixture)
        await expect
            .poll(() =>
                gm.evaluate((id) => (canvas.scene as any).tokens.get(id)?.x, fixture.sphereTokenId),
            )
            .toBe(movement.movedX)
        await expect.poll(() => centerLabel.textContent()).not.toBe(originalCenter)
        await expect
            .poll(() =>
                gm.evaluate(({ sphereTokenId }) => {
                    const scene = canvas.scene as any
                    const token = scene.tokens.get(sphereTokenId)
                    const graphic = canvas.interface.children.find(
                        (child: any) => child.name === 'ilaris-spell-sphere-blast-preview',
                    ) as any
                    const bounds = graphic?.getLocalBounds()
                    const center = token?.getCenterPoint()
                    return bounds && center
                        ? Math.abs(bounds.x + bounds.width / 2 - center.x)
                        : null
                }, fixture),
            )
            .toBeLessThan(2)
        const movedCenter = await centerLabel.textContent()
        await expect.poll(() => button.getAttribute('data-tooltip')).toContain(movedCenter)
        await gm.evaluate(
            async ({ sphereTokenId, x }) => {
                const token = canvas.scene?.tokens?.get(sphereTokenId) as any
                await token.update({ x })
            },
            { ...fixture, x: movement.originalX },
        )
        await expect
            .poll(() =>
                gm.evaluate((id) => (canvas.scene as any).tokens.get(id)?.x, fixture.sphereTokenId),
            )
            .toBe(movement.originalX)
        await expect(centerLabel).toHaveText(originalCenter || '')
        await gm.screenshot({ path: 'test-results/e2e-051-ignisphaero-action.png' })
        await button.click()
        await expect
            .poll(() => gm.evaluate((id) => Boolean(game.actors?.get(id)), fixture.sphereId))
            .toBe(false)
        await expect
            .poll(() =>
                gm.evaluate(
                    () =>
                        canvas.interface.children.filter(
                            (child: any) => child.name === 'ilaris-spell-sphere-blast-preview',
                        ).length,
                ),
            )
            .toBe(0)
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

        // A second sphere uses the same authored spell. A visible ordinary
        // skill roll interrupts concentration and detonates it where it moved.
        const secondSphere = await gm.evaluate(async ({ casterId, ownedSpellId }) => {
            const scene = canvas.scene as any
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
            const sphereToken = scene.tokens.get(sphere?.flags?.ilaris?.spellSphere?.tokenId)
            const cleanup = (window as any).__ignisphaeroBaseline.created
            if (sphere && sphereToken) {
                cleanup.actorIds.push(sphere.id)
                cleanup.tokenIds.push(sphereToken.id)
                cleanup.effectIds.push(
                    ...caster.effects
                        .filter(
                            (effect: any) =>
                                effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                                effect.flags?.ilaris?.summonedTokenId === sphereToken.id,
                        )
                        .map((effect: any) => effect.id),
                )
            }
            if (!sphereToken) throw new Error('Konzentrations-Kugel-Token fehlt.')
            const grid = canvas.grid.size
            const initialPosition = { x: sphereToken.x, y: sphereToken.y }
            const initialCenter = sphereToken.getCenterPoint()
            const requestedPosition = {
                x: initialPosition.x - grid * 6,
                y: initialPosition.y - grid * 6,
            }
            const sceneRect = canvas.dimensions.sceneRect
            if (
                requestedPosition.x < sceneRect.x ||
                requestedPosition.y < sceneRect.y ||
                requestedPosition.x + grid > sceneRect.x + sceneRect.width ||
                requestedPosition.y + grid > sceneRect.y + sceneRect.height
            )
                throw new Error('Zielposition der Konzentrations-Kugel liegt außerhalb der Szene.')
            const updatedToken = await sphereToken.update(requestedPosition)
            const currentToken = scene.tokens.get(sphereToken.id)
            return {
                actorId: sphere?.id,
                tokenId: sphere?.flags?.ilaris?.spellSphere?.tokenId,
                markerIds: caster.effects
                    .filter(
                        (effect: any) => effect.flags?.ilaris?.sourceType === 'spellSphereMarker',
                    )
                    .map((effect: any) => effect.id),
                messageIdsBefore: [] as string[],
                sentinelId: '',
                sentinelWoundsBefore: 0,
                initialPosition,
                initialCenter,
                movedPosition: { x: currentToken.x, y: currentToken.y },
                movementEvidence: {
                    grid,
                    sceneRect: {
                        x: sceneRect.x,
                        y: sceneRect.y,
                        width: sceneRect.width,
                        height: sceneRect.height,
                    },
                    requestedPosition,
                    updatedPosition: { x: updatedToken?.x, y: updatedToken?.y },
                },
            }
        }, fixture)
        expect(secondSphere.actorId).toBeTruthy()
        expect({
            x: secondSphere.movementEvidence.requestedPosition.x,
            y: secondSphere.movementEvidence.requestedPosition.y,
        }).not.toEqual(secondSphere.initialPosition)
        await expect
            .poll(() =>
                gm.evaluate((tokenId) => {
                    const token = (canvas.scene as any).tokens.get(tokenId)
                    return { x: token?.x, y: token?.y }
                }, secondSphere.tokenId),
            )
            .toEqual({
                x: secondSphere.movementEvidence.requestedPosition.x,
                y: secondSphere.movementEvidence.requestedPosition.y,
            })
        await expect
            .poll(() =>
                gm.evaluate(({ tokenId, initialCenter }) => {
                    const center = (canvas.scene as any).tokens.get(tokenId)?.getCenterPoint()
                    return (
                        center && Math.hypot(center.x - initialCenter.x, center.y - initialCenter.y)
                    )
                }, secondSphere),
            )
            .toBeGreaterThan(1)
        Object.assign(
            secondSphere,
            await gm.evaluate(async ({ tokenId }) => {
                const scene = canvas.scene as any
                const center = scene.tokens.get(tokenId).getCenterPoint()
                const grid = canvas.grid.size
                const target = game.actors?.getName('Testlauf-Held') as any
                const [sentinel] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Ignisphaero Konzentration',
                        actorId: target.id,
                        actorLink: false,
                        x: center.x - grid / 2,
                        y: center.y - grid / 2,
                        width: 1,
                        height: 1,
                    },
                ])
                ;(window as any).__ignisphaeroBaseline.created.tokenIds.push(sentinel.id)
                return {
                    sentinelId: sentinel.id,
                    sentinelWoundsBefore: sentinel.actor.system.gesundheit.wunden,
                    messageIdsBefore: game.messages.contents.map((message: any) => message.id),
                }
            }, secondSphere),
        )
        await expect
            .poll(() =>
                gm.evaluate(({ tokenId, sentinelId }) => {
                    const scene = canvas.scene as any
                    const center = scene.tokens.get(tokenId)?.getCenterPoint()
                    const sentinelCenter = scene.tokens.get(sentinelId)?.getCenterPoint()
                    return center && sentinelCenter
                        ? Math.hypot(sentinelCenter.x - center.x, sentinelCenter.y - center.y) /
                              canvas.dimensions.distancePixels
                        : Infinity
                }, secondSphere),
            )
            .toBeLessThan(0.5)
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
        const concentrationBeforeRoll = await gm.evaluate(
            ({ actorId, tokenId, markerIds, sentinelId, casterId }) => {
                const scene = canvas.scene as any
                const caster = game.actors?.get(casterId) as any
                const sphere = game.actors?.get(actorId) as any
                const token = scene.tokens.get(tokenId)
                const marker = markerIds.map((id: string) => caster.effects.get(id)).filter(Boolean)
                const sentinel = scene.tokens.get(sentinelId)
                const center = token?.getCenterPoint()
                const sentinelCenter = sentinel?.getCenterPoint()
                return {
                    activeGM: game.users?.find((user: any) => user.isGM && user.active)?.id,
                    currentUserId: game.user.id,
                    casterUuid: caster?.uuid,
                    sphere: {
                        id: sphere?.id,
                        actorState: sphere?.flags?.ilaris?.spellSphere,
                        concentration: sphere?.flags?.ilaris?.concentration,
                    },
                    token: {
                        id: token?.id,
                        actorId: token?.actorId,
                        spellSphere: token?.flags?.ilaris?.spellSphere,
                        concentration: token?.flags?.ilaris?.concentration,
                        center,
                    },
                    marker: marker.map((effect: any) => ({
                        id: effect.id,
                        sourceType: effect.flags?.ilaris?.sourceType,
                        summonedTokenId: effect.flags?.ilaris?.summonedTokenId,
                        concentration: effect.flags?.ilaris?.concentration,
                    })),
                    sentinel: {
                        id: sentinel?.id,
                        center: sentinelCenter,
                        distance:
                            center && sentinelCenter
                                ? Math.hypot(
                                      sentinelCenter.x - center.x,
                                      sentinelCenter.y - center.y,
                                  ) / canvas.dimensions.distancePixels
                                : null,
                    },
                }
            },
            { ...secondSphere, casterId: fixture.casterId },
        )
        await skillDialog.locator('[data-action="previewClick"]').click()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ actorId, tokenId, markerIds, casterId }) => {
                        const caster = game.actors?.get(casterId) as any
                        return {
                            actor: Boolean(game.actors?.get(actorId)),
                            token: Boolean((canvas.scene as any).tokens.get(tokenId)),
                            markers: markerIds.filter((id: string) => caster.effects.get(id)),
                        }
                    },
                    { ...secondSphere, casterId: fixture.casterId },
                ),
            )
            .toEqual({ actor: false, token: false, markers: [] })
        const concentrationOutcome = await gm.evaluate(
            ({ tokenId, markerIds, messageIdsBefore, sentinelId, casterId }) => {
                const scene = canvas.scene as any
                const caster = game.actors?.get(casterId) as any
                return {
                    tokenExists: Boolean(scene.tokens.get(tokenId)),
                    survivingMarkerIds: markerIds.filter((id: string) => caster.effects.get(id)),
                    sentinelDamageMessages: game.messages.contents
                        .filter((message: any) => !messageIdsBefore.includes(message.id))
                        .map((message: any) => message.content)
                        .filter((content: string) =>
                            content.includes('E2E Ignisphaero Konzentration erleidet'),
                        ),
                    newMessages: game.messages.contents
                        .filter((message: any) => !messageIdsBefore.includes(message.id))
                        .map((message: any) => message.content),
                    sentinelWounds: scene.tokens.get(sentinelId)?.actor?.system?.gesundheit?.wunden,
                    explosionRegions: scene.regions.filter(
                        (region: any) => region.flags?.ilaris?.spellSphereExplosion,
                    ).length,
                }
            },
            { ...secondSphere, casterId: fixture.casterId },
        )
        expect(concentrationOutcome.tokenExists).toBe(false)
        expect(concentrationOutcome.survivingMarkerIds).toEqual([])
        expect(
            concentrationOutcome.sentinelDamageMessages,
            JSON.stringify({ concentrationBeforeRoll, concentrationOutcome, diagnostics }),
        ).toHaveLength(1)
        const concentrationDamage = concentrationOutcome.sentinelDamageMessages[0].match(
            /(?:Schaden: |Schaden \()(\d+)/,
        )
        expect(
            Number(concentrationDamage?.[1]),
            JSON.stringify(concentrationOutcome),
        ).toBeGreaterThan(0)
        expect(concentrationOutcome.sentinelWounds).toBeGreaterThan(
            secondSphere.sentinelWoundsBefore,
        )
        expect(concentrationOutcome.explosionRegions).toBe(0)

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

        // The player can also interrupt concentration. The GM resolves this
        // blast while the player's visible skill roll initiates the cleanup.
        const playerConcentrationSphere = await gm.evaluate(async ({ casterId, ownedSpellId }) => {
            const scene = canvas.scene as any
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
            const token = scene.tokens.get(sphere?.flags?.ilaris?.spellSphere?.tokenId)
            const marker = caster.effects.find(
                (effect: any) =>
                    effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                    effect.flags?.ilaris?.summonedTokenId === token?.id,
            ) as any
            if (!sphere || !token || !marker) throw new Error('Spieler-Konzentrations-Kugel fehlt.')
            const created = (window as any).__ignisphaeroBaseline.created
            created.actorIds.push(sphere.id)
            created.tokenIds.push(token.id)
            created.effectIds.push(marker.id)
            const grid = canvas.grid.size
            const initialPosition = { x: token.x, y: token.y }
            const initialCenter = token.getCenterPoint()
            const requestedPosition = {
                x: canvas.dimensions.sceneX + grid * 30,
                y: canvas.dimensions.sceneY + grid * 10,
            }
            await token.update(requestedPosition)
            return {
                actorId: sphere.id,
                tokenId: token.id,
                markerId: marker.id,
                sentinelId: '',
                sentinelWoundsBefore: 0,
                messageIdsBefore: [] as string[],
                initialPosition,
                initialCenter,
                requestedPosition,
            }
        }, fixture)
        expect({
            x: playerConcentrationSphere.requestedPosition.x,
            y: playerConcentrationSphere.requestedPosition.y,
        }).not.toEqual(playerConcentrationSphere.initialPosition)
        await expect
            .poll(() =>
                gm.evaluate((tokenId) => {
                    const token = (canvas.scene as any).tokens.get(tokenId)
                    return { x: token?.x, y: token?.y }
                }, playerConcentrationSphere.tokenId),
            )
            .toEqual({
                x: playerConcentrationSphere.requestedPosition.x,
                y: playerConcentrationSphere.requestedPosition.y,
            })
        await expect
            .poll(() =>
                gm.evaluate(({ tokenId, initialCenter }) => {
                    const center = (canvas.scene as any).tokens.get(tokenId)?.getCenterPoint()
                    return (
                        center && Math.hypot(center.x - initialCenter.x, center.y - initialCenter.y)
                    )
                }, playerConcentrationSphere),
            )
            .toBeGreaterThan(1)
        Object.assign(
            playerConcentrationSphere,
            await gm.evaluate(async ({ tokenId }) => {
                const scene = canvas.scene as any
                const center = scene.tokens.get(tokenId).getCenterPoint()
                const grid = canvas.grid.size
                const target = game.actors?.getName('Testlauf-Held') as any
                const [sentinel] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Ignisphaero Spieler-Konzentration',
                        actorId: target.id,
                        actorLink: false,
                        x: center.x - grid / 2,
                        y: center.y - grid / 2,
                        width: 1,
                        height: 1,
                    },
                ])
                ;(window as any).__ignisphaeroBaseline.created.tokenIds.push(sentinel.id)
                return {
                    sentinelId: sentinel.id,
                    sentinelWoundsBefore: sentinel.actor.system.gesundheit.wunden,
                    messageIdsBefore: game.messages.contents.map((message: any) => message.id),
                }
            }, playerConcentrationSphere),
        )
        await expect
            .poll(() =>
                gm.evaluate(({ tokenId, sentinelId }) => {
                    const scene = canvas.scene as any
                    const center = scene.tokens.get(tokenId)?.getCenterPoint()
                    const sentinelCenter = scene.tokens.get(sentinelId)?.getCenterPoint()
                    return center && sentinelCenter
                        ? Math.hypot(sentinelCenter.x - center.x, sentinelCenter.y - center.y) /
                              canvas.dimensions.distancePixels
                        : Infinity
                }, playerConcentrationSphere),
            )
            .toBeLessThan(0.5)
        await player.waitForFunction(
            (id) => Boolean(game.actors?.get(id)?.isOwner),
            fixture.casterId,
        )
        await closeOpenApplications(player)
        const playerCasterSheet = await openActorSheet(player, 'HatAlles')
        await playerCasterSheet.locator('nav [data-tab="fertigkeiten"]').click()
        await playerCasterSheet
            .locator(
                'section.tab.fertigkeiten tbody tr.main-row td[data-action="rollable"][data-rolltype="fertigkeit_diag"]',
            )
            .first()
            .click()
        const playerSkillDialog = player.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(playerSkillDialog).toBeVisible()
        await playerSkillDialog.locator('[data-action="previewClick"]').click()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ actorId, tokenId, markerId, casterId }) => {
                        const caster = game.actors?.get(casterId) as any
                        return {
                            actor: Boolean(game.actors?.get(actorId)),
                            token: Boolean((canvas.scene as any).tokens.get(tokenId)),
                            marker: Boolean(caster.effects.get(markerId)),
                        }
                    },
                    { ...playerConcentrationSphere, casterId: fixture.casterId },
                ),
            )
            .toEqual({ actor: false, token: false, marker: false })
        const playerConcentrationOutcome = await gm.evaluate(
            ({ actorId, tokenId, markerId, sentinelId, messageIdsBefore, casterId }) => {
                const scene = canvas.scene as any
                const caster = game.actors?.get(casterId) as any
                return {
                    actorExists: Boolean(game.actors?.get(actorId)),
                    tokenExists: Boolean(scene.tokens.get(tokenId)),
                    markerExists: Boolean(caster.effects.get(markerId)),
                    sentinelDamageMessages: game.messages.contents
                        .filter((message: any) => !messageIdsBefore.includes(message.id))
                        .map((message: any) => message.content)
                        .filter((content: string) =>
                            content.includes('E2E Ignisphaero Spieler-Konzentration erleidet'),
                        ),
                    sentinelWounds: scene.tokens.get(sentinelId)?.actor?.system?.gesundheit?.wunden,
                }
            },
            { ...playerConcentrationSphere, casterId: fixture.casterId },
        )
        expect(playerConcentrationOutcome.actorExists).toBe(false)
        expect(playerConcentrationOutcome.tokenExists).toBe(false)
        expect(playerConcentrationOutcome.markerExists).toBe(false)
        expect(
            playerConcentrationOutcome.sentinelDamageMessages,
            JSON.stringify(playerConcentrationOutcome),
        ).toHaveLength(1)
        expect(playerConcentrationOutcome.sentinelWounds).toBeGreaterThan(
            playerConcentrationSphere.sentinelWoundsBefore,
        )
        expect(diagnostics, JSON.stringify(playerConcentrationOutcome)).toEqual([])

        // The timer uses the caster's owner turns. Move this sphere before
        // advancing combat so the blast must use its current Token location.
        const timedSphere = await gm.evaluate(async ({ casterId, ownedSpellId }) => {
            const scene = canvas.scene as any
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
                    maechtigeMagieQs: 0,
                    maneuverDurationBonus: 0,
                },
            )
            const sphere = game.actors.contents.find(
                (actor: any) => actor.flags?.ilaris?.spellSphere?.spellUuid === spell.uuid,
            ) as any
            const sphereToken = scene.tokens.get(sphere?.flags?.ilaris?.spellSphere?.tokenId)
            const marker = caster.effects.find(
                (effect: any) =>
                    effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                    effect.flags?.ilaris?.summonedTokenId === sphereToken?.id,
            ) as any
            if (!sphere || !sphereToken || !marker)
                throw new Error('Zeitgesteuerte Ignisphaero-Kugel fehlt.')
            const created = (window as any).__ignisphaeroBaseline.created
            created.actorIds.push(sphere.id)
            created.tokenIds.push(sphereToken.id)
            created.effectIds.push(marker.id)
            const grid = canvas.grid.size
            const x = canvas.dimensions.sceneX + grid * 22
            const y = canvas.dimensions.sceneY + grid * 22
            await sphereToken.update({ x, y })
            const center = sphereToken.getCenterPoint()
            const pixels = canvas.dimensions.distancePixels
            const target = game.actors?.getName('Testlauf-Held') as any
            const targets = [] as any[]
            for (const [name, steps] of [
                ['Ablauf Mitte', 0],
                ['Ablauf Rand', 3],
                ['Ablauf Außen', 5],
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
                created.tokenIds.push(token.id)
                targets.push({ id: token.id, name, before: token.actor.system.gesundheit.wunden })
            }
            const [companion] = await scene.createEmbeddedDocuments('Token', [
                {
                    name: 'E2E Ignisphaero Zugbegleiter',
                    actorId: target.id,
                    actorLink: false,
                    x: canvas.dimensions.sceneX + grid * 32,
                    y: canvas.dimensions.sceneY + grid * 32,
                },
            ])
            created.tokenIds.push(companion.id)
            const combat = game.combats?.get(created.combatId) as any
            await combat.createEmbeddedDocuments('Combatant', [
                { tokenId: companion.id, initiative: 5 },
            ])
            ui.combat.viewed = combat
            ui.combat.render(true)
            return {
                actorId: sphere.id,
                tokenId: sphereToken.id,
                markerId: marker.id,
                combatId: combat.id,
                targets,
                messageIdsBefore: game.messages.contents.map((message: any) => message.id),
            }
        }, fixture)
        await player.waitForFunction((id) => Boolean(game.combats?.get(id)), timedSphere.combatId)
        await player.evaluate((id) => {
            const combat = game.combats?.get(id)
            if (!combat) throw new Error('Spieler-Kampfansicht fehlt.')
            ui.combat.viewed = combat
            ui.combat.render(true)
        }, timedSphere.combatId)
        await closeOpenApplications(gm)
        const combatTab = gm.locator('#sidebar-tabs [data-tab="combat"]').first()
        await expect(combatTab).toBeVisible()
        await combatTab.click()
        const combatControls = gm.locator('#sidebar .combat-controls').first()
        const startCombat = combatControls.locator('button[data-action="startCombat"]')
        await expect(startCombat).toBeVisible()
        await startCombat.click()
        await expect
            .poll(() => gm.evaluate((id) => game.combats?.get(id)?.round, timedSphere.combatId))
            .toBe(1)
        const nextTurn = combatControls.locator('button[data-action="nextTurn"]').last()
        await expect(nextTurn).toBeVisible()
        // Starting Combat selects the caster. Each visible transition completes
        // the prior owner's turn before entering the next owner's turn.
        await nextTurn.click()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ combatId, casterId, markerId }) => ({
                        round: game.combats?.get(combatId)?.round,
                        turn: game.combats?.get(combatId)?.turn,
                        remaining: game.actors?.get(casterId)?.effects.get(markerId)?.system
                            ?.ilarisTiming?.remaining,
                    }),
                    { ...timedSphere, casterId: fixture.casterId },
                ),
            )
            .toEqual({ round: 1, turn: 1, remaining: 2 })
        await nextTurn.click()
        await expect
            .poll(() =>
                gm.evaluate(
                    (id) => ({
                        round: game.combats?.get(id)?.round,
                        turn: game.combats?.get(id)?.turn,
                    }),
                    timedSphere.combatId,
                ),
            )
            .toEqual({ round: 2, turn: 0 })
        await nextTurn.click()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ combatId, casterId, markerId }) => ({
                        round: game.combats?.get(combatId)?.round,
                        turn: game.combats?.get(combatId)?.turn,
                        remaining: game.actors?.get(casterId)?.effects.get(markerId)?.system
                            ?.ilarisTiming?.remaining,
                    }),
                    { ...timedSphere, casterId: fixture.casterId },
                ),
            )
            .toEqual({ round: 2, turn: 1, remaining: 1 })
        await expect
            .poll(() => gm.evaluate((id) => Boolean(game.actors?.get(id)), timedSphere.actorId))
            .toBe(true)
        const preExpiryEvidence = await gm.evaluate(
            ({ actorId, tokenId, markerId, casterId, targets }) => {
                const scene = canvas.scene as any
                const caster = game.actors?.get(casterId) as any
                const sphere = game.actors?.get(actorId) as any
                const state = sphere?.flags?.ilaris?.spellSphere
                const token = scene?.tokens.get(tokenId)
                const marker = caster?.effects.get(markerId)
                const center = token?.getCenterPoint()
                const pixelsPerSchritt = canvas.dimensions.distancePixels
                return {
                    activeGM: game.users?.find((user: any) => user.isGM && user.active)?.id,
                    currentUserId: game.user.id,
                    casterUuid: caster?.uuid,
                    markerSceneUuid: marker?.flags?.ilaris?.summonedSceneUuid,
                    markerTokenId: marker?.flags?.ilaris?.summonedTokenId,
                    markerApplicationId: marker?.flags?.ilaris?.concentration?.applicationId,
                    state: {
                        casterUuid: state?.casterUuid,
                        sceneId: state?.sceneId,
                        tokenId: state?.tokenId,
                        applicationId: state?.applicationId,
                        spent: state?.spent,
                        diceCount: state?.diceCount,
                        stepDistance: state?.profile?.stepDistance,
                    },
                    sceneId: scene?.id,
                    sceneUuid: scene?.uuid,
                    sceneRect: {
                        x: canvas.dimensions.sceneX,
                        y: canvas.dimensions.sceneY,
                        width: scene?.width,
                        height: scene?.height,
                    },
                    tokenActorId: token?.actorId,
                    tokenSphereActorId: token?.flags?.ilaris?.spellSphere?.actorId,
                    tokenPosition: { x: token?.x, y: token?.y, center },
                    targets: targets.map((entry: any) => {
                        const target = scene?.tokens.get(entry.id)
                        const point = target?.getCenterPoint()
                        return {
                            name: entry.name,
                            point,
                            distance:
                                center && point
                                    ? Math.hypot(point.x - center.x, point.y - center.y) /
                                      pixelsPerSchritt
                                    : null,
                        }
                    }),
                }
            },
            { ...timedSphere, casterId: fixture.casterId },
        )
        await nextTurn.click()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ combatId, actorId, casterId, markerId }) => ({
                        round: game.combats?.get(combatId)?.round,
                        turn: game.combats?.get(combatId)?.turn,
                        actor: Boolean(game.actors?.get(actorId)),
                        marker: game.actors?.get(casterId)?.effects.get(markerId)?.system
                            ?.ilarisTiming?.remaining,
                    }),
                    { ...timedSphere, casterId: fixture.casterId },
                ),
            )
            .toEqual({ round: 3, turn: 0, actor: true, marker: 1 })
        await nextTurn.click()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ actorId, tokenId, markerId, casterId }) => {
                        const caster = game.actors?.get(casterId)
                        return {
                            actor: Boolean(game.actors?.get(actorId)),
                            token: Boolean(canvas.scene?.tokens.get(tokenId)),
                            marker: Boolean(caster?.effects.get(markerId)),
                        }
                    },
                    { ...timedSphere, casterId: fixture.casterId },
                ),
            )
            .toEqual({ actor: false, token: false, marker: false })
        const timedOutcome = await gm.evaluate(({ targets, messageIdsBefore }) => {
            const scene = canvas.scene as any
            return {
                targets: targets.map((entry: any) => ({
                    name: entry.name,
                    before: entry.before,
                    wounds: scene.tokens.get(entry.id)?.actor?.system?.gesundheit?.wunden,
                })),
                messages: game.messages.contents
                    .filter((message: any) => !messageIdsBefore.includes(message.id))
                    .map((message: any) => message.content),
                explosionRegions: scene.regions.filter(
                    (region: any) => region.flags?.ilaris?.spellSphereExplosion,
                ).length,
            }
        }, timedSphere)
        const damageMessages = (name: string) =>
            timedOutcome.messages.filter((text: string) =>
                text.includes(`E2E Ignisphaero ${name} erleidet`),
            )
        const damage = (name: string) => {
            const match = damageMessages(name)[0]?.match(/(?:Schaden: |Schaden \()(\d+)/)
            return match ? Number(match[1]) : 0
        }
        expect(
            damageMessages('Ablauf Mitte'),
            JSON.stringify({ preExpiryEvidence, timedOutcome }),
        ).toHaveLength(1)
        expect(damageMessages('Ablauf Rand'), JSON.stringify(timedOutcome)).toHaveLength(1)
        expect(damageMessages('Ablauf Außen'), JSON.stringify(timedOutcome)).toHaveLength(0)
        expect(damage('Ablauf Mitte')).toBeGreaterThan(damage('Ablauf Rand'))
        expect(damage('Ablauf Rand')).toBeGreaterThan(0)
        expect(
            timedOutcome.targets.find((entry: any) => entry.name === 'Ablauf Außen').wounds,
        ).toBe(timedOutcome.targets.find((entry: any) => entry.name === 'Ablauf Außen').before)
        expect(timedOutcome.explosionRegions).toBe(0)

        // A failed Willenskraft disturbance is another concentration-loss
        // trigger. Keep the caster away from the new sphere's blast center.
        const disturbanceSphere = await gm.evaluate(
            async ({ casterId, casterTokenId, ownedSpellId }) => {
                const scene = canvas.scene as any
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
                const token = scene.tokens.get(sphere?.flags?.ilaris?.spellSphere?.tokenId)
                const marker = caster.effects.find(
                    (effect: any) =>
                        effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                        effect.flags?.ilaris?.summonedTokenId === token?.id,
                ) as any
                if (!sphere || !token || !marker) throw new Error('Willenskraft-Kugel fehlt.')
                const created = (window as any).__ignisphaeroBaseline.created
                created.actorIds.push(sphere.id)
                created.tokenIds.push(token.id)
                created.effectIds.push(marker.id)
                const center = token.getCenterPoint()
                const grid = canvas.grid.size
                const target = game.actors?.getName('Testlauf-Held') as any
                const [sentinel] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Ignisphaero Willenskraft',
                        actorId: target.id,
                        actorLink: false,
                        x: center.x - grid / 2,
                        y: center.y - grid / 2,
                        width: 1,
                        height: 1,
                    },
                ])
                created.tokenIds.push(sentinel.id)
                const casterDestination = {
                    x: canvas.dimensions.sceneX + grid * 35,
                    y: canvas.dimensions.sceneY + grid * 5,
                }
                await scene.tokens.get(casterTokenId).update(casterDestination)
                return {
                    actorId: sphere.id,
                    tokenId: token.id,
                    markerId: marker.id,
                    sentinelId: sentinel.id,
                    sentinelWoundsBefore: sentinel.actor.system.gesundheit.wunden,
                    casterDestination,
                    messageIdsBefore: game.messages.contents.map((message: any) => message.id),
                }
            },
            fixture,
        )
        await expect
            .poll(() =>
                gm.evaluate((id) => {
                    const token = (canvas.scene as any).tokens.get(id)
                    return { x: token?.x, y: token?.y }
                }, fixture.casterTokenId),
            )
            .toEqual({
                x: disturbanceSphere.casterDestination.x,
                y: disturbanceSphere.casterDestination.y,
            })
        await expect
            .poll(() =>
                gm.evaluate(({ tokenId, sentinelId }) => {
                    const scene = canvas.scene as any
                    const center = scene.tokens.get(tokenId)?.getCenterPoint()
                    const sentinelCenter = scene.tokens.get(sentinelId)?.getCenterPoint()
                    return center && sentinelCenter
                        ? Math.hypot(sentinelCenter.x - center.x, sentinelCenter.y - center.y) /
                              canvas.dimensions.distancePixels
                        : Infinity
                }, disturbanceSphere),
            )
            .toBeLessThan(0.5)
        const woundThreshold = await gm.evaluate(
            (id) => Number((game.actors?.get(id) as any)?.system?.abgeleitete?.ws),
            fixture.casterId,
        )
        expect(woundThreshold).toBeGreaterThan(0)
        const casterWoundsBefore = await gm.evaluate(
            (id) => Number((game.actors?.get(id) as any)?.system?.gesundheit?.wunden),
            fixture.casterId,
        )
        const visibleDisturbanceDialogs = gm.locator(
            '.application.ilaris.fertigkeit-dialog:visible',
        ).filter({
            has: gm.locator('.window-header .window-title', {
                hasText: /^Widerstandsprobe: Selbstbeherrschung \(gegen Konzentration\)/,
            }),
        })
        const disturbanceDialogIdsBefore = await visibleDisturbanceDialogs.evaluateAll(
            (dialogs) => dialogs.map((dialog) => dialog.id),
        )
        await gm.evaluate(
            async ({ casterId, damage }) => {
                const caster = game.actors?.get(casterId) as any
                const { _applyDamageDirectly } =
                    await import('/systems/Ilaris/scripts/combat/dialogs/shared-dialog-helpers.js')
                await _applyDamageDirectly(caster, damage, 'PROFAN', true, {})
            },
            { casterId: fixture.casterId, damage: woundThreshold },
        )
        await expect
            .poll(() =>
                visibleDisturbanceDialogs.evaluateAll((dialogs) =>
                    dialogs.map((dialog) => dialog.id),
                ),
            )
            .toEqual(disturbanceDialogIdsBefore)
        await gm.evaluate(
            async ({ casterId, damage }) => {
                const caster = game.actors?.get(casterId) as any
                const { _applyDamageDirectly } =
                    await import('/systems/Ilaris/scripts/combat/dialogs/shared-dialog-helpers.js')
                await _applyDamageDirectly(caster, damage, 'PROFAN', true, {})
            },
            { casterId: fixture.casterId, damage: woundThreshold + 1 },
        )
        await expect(visibleDisturbanceDialogs).toHaveCount(
            disturbanceDialogIdsBefore.length + 1,
        )
        const disturbanceDialogIdsAfter = await visibleDisturbanceDialogs.evaluateAll((dialogs) =>
            dialogs.map((dialog) => dialog.id),
        )
        const newDisturbanceDialogIds = disturbanceDialogIdsAfter.filter(
            (id) => !disturbanceDialogIdsBefore.includes(id),
        )
        expect(disturbanceDialogIdsAfter).toHaveLength(disturbanceDialogIdsBefore.length + 1)
        expect(newDisturbanceDialogIds).toHaveLength(1)
        const disturbanceDialog = gm.locator(`[id="${newDisturbanceDialogIds[0]}"]`)
        await expect(disturbanceDialog).toBeVisible()
        await expect(disturbanceDialog.locator('.window-header .window-title')).toHaveText(
            /^Widerstandsprobe: Selbstbeherrschung \(gegen Konzentration\)/,
        )
        await expect
            .poll(() =>
                gm.evaluate(
                    (id) => Number((game.actors?.get(id) as any)?.system?.gesundheit?.wunden),
                    fixture.casterId,
                ),
            )
            .toBe(casterWoundsBefore + 1)
        await disturbanceDialog.locator('input[id^="modifikator-"]').fill('-100')
        await gm.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await disturbanceDialog.locator('[data-action="previewClick"]').click()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ actorId, tokenId, markerId, casterId }) => {
                        const caster = game.actors?.get(casterId) as any
                        return {
                            actor: Boolean(game.actors?.get(actorId)),
                            token: Boolean((canvas.scene as any).tokens.get(tokenId)),
                            marker: Boolean(caster.effects.get(markerId)),
                        }
                    },
                    { ...disturbanceSphere, casterId: fixture.casterId },
                ),
            )
            .toEqual({ actor: false, token: false, marker: false })
        const disturbanceOutcome = await gm.evaluate(({ sentinelId, messageIdsBefore }) => {
            const scene = canvas.scene as any
            return {
                wounds: scene.tokens.get(sentinelId)?.actor?.system?.gesundheit?.wunden,
                damageMessages: game.messages.contents
                    .filter((message: any) => !messageIdsBefore.includes(message.id))
                    .map((message: any) => message.content)
                    .filter((content: string) =>
                        content.includes('E2E Ignisphaero Willenskraft erleidet'),
                    ),
            }
        }, disturbanceSphere)
        expect(disturbanceOutcome.damageMessages, JSON.stringify(disturbanceOutcome)).toHaveLength(
            1,
        )
        expect(disturbanceOutcome.wounds).toBeGreaterThan(disturbanceSphere.sentinelWoundsBefore)
        expect(diagnostics, JSON.stringify(timedOutcome)).toEqual([])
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
