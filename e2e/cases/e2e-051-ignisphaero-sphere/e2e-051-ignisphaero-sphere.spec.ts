/** E2E-051 – Ignisphaero's deliberate and timed blasts, radial damage, and concentration loss. */
import { expect, test, type Page } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openChatSidebar,
    openMeleeAttackDialogForWeapon,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

async function clickSummaryWithFallback(page: import('@playwright/test').Page, selector: string) {
    const summary = page.locator(selector).last()
    await expect(summary).toBeVisible({ timeout: 10000 })
    const clickedNormally = await summary
        .click({ timeout: 2500 })
        .then(() => true)
        .catch(() => false)
    if (clickedNormally) return

    await summary.evaluate((element) => {
        element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
}

async function setCombatDialogMinimized(
    page: import('@playwright/test').Page,
    dialogId: string,
    minimized: boolean,
) {
    await page.evaluate(
        async ({ id, minimized: shouldMinimize }) => {
            const app = Array.from((window as any)._ilarisCombatDialogs?.values() ?? []).find(
                (candidate: any) => candidate.element?.id === id,
            ) as any
            if (!app) throw new Error(`Kampfdialog ${id} wurde nicht gefunden.`)
            if (shouldMinimize) await app.minimize()
            else await app.maximize()
        },
        { id: dialogId, minimized },
    )
    await expect
        .poll(() =>
            page.evaluate((id) => {
                const app = Array.from((window as any)._ilarisCombatDialogs?.values() ?? []).find(
                    (candidate: any) => candidate.element?.id === id,
                ) as any
                return Boolean(app?.minimized)
            }, dialogId),
        )
        .toBe(minimized)
}

async function placeCasterInBlast(gm: Page, casterTokenId: string, sphereId: string) {
    const before = await gm.evaluate(
        async ({ casterTokenId, sphereId }) => {
            const casterToken = canvas.scene?.tokens.get(casterTokenId) as any
            const sphere = game.actors?.get(sphereId) as any
            const sphereToken = canvas.scene?.tokens.get(
                sphere?.flags?.ilaris?.spellSphere?.tokenId,
            )
            if (!casterToken || !sphereToken) throw new Error('Zaubernde oder Kugel fehlen.')
            const before = {
                x: casterToken.x,
                y: casterToken.y,
                wounds: Number(casterToken.actor.system.gesundheit.wunden),
                actorName: casterToken.actor.name,
                messageIds: game.messages.contents.map((message: any) => message.id),
            }
            const dice = CONFIG.Dice as any
            ;(window as any).__ignisphaeroBaseline.blastRandomUniform = dice.randomUniform
            dice.randomUniform = () => 0.99
            await casterToken.update({ x: sphereToken.x, y: sphereToken.y })
            return before
        },
        { casterTokenId, sphereId },
    )
    await expect
        .poll(() =>
            gm.evaluate(
                async ({ casterTokenId, sphereId }) => {
                    const scene = canvas.scene as any
                    const sphere = game.actors?.get(sphereId) as any
                    const state = sphere?.flags?.ilaris?.spellSphere
                    const token = scene.tokens.get(state?.tokenId)
                    if (!token) return false
                    const { createZoneRegionData } =
                        await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                    const { sphereGridTargets, sphereTargets } =
                        await import('/systems/Ilaris/scripts/effects/pre-effects/spell-spheres.js')
                    const radius = state.diceCount * Number(state.profile.stepDistance)
                    const region = new CONFIG.Region.documentClass(
                        createZoneRegionData(
                            { shape: 'circle', distance: radius },
                            token.getCenterPoint(),
                            { grid: scene.grid },
                        ),
                        { parent: scene },
                    )
                    const caster = scene.tokens.get(casterTokenId)
                    const targets =
                        scene.grid?.isGridless === false
                            ? sphereGridTargets(scene.tokens, token, region, scene.grid, radius)
                            : sphereTargets(
                                  scene.tokens,
                                  token.getCenterPoint(),
                                  canvas.dimensions.distancePixels,
                                  radius,
                              ).filter(
                                  ({ token: target, point }: any) =>
                                      target.id !== token.id &&
                                      region.testPoint({
                                          ...point,
                                          elevation: target.elevation || 0,
                                      }),
                              )
                    return {
                        casterPosition: { x: caster.x, y: caster.y },
                        spherePosition: { x: token.x, y: token.y },
                        inside: caster.testInsideRegion(region),
                        casterOffsets: caster.getOccupiedGridSpaceOffsets(),
                        sphereOffsets: token.getOccupiedGridSpaceOffsets(),
                        targets: targets.map((entry: any) => entry.token.id),
                    }
                },
                { casterTokenId, sphereId },
            ),
        )
        .toMatchObject({ targets: expect.arrayContaining([casterTokenId]) })
    return before
}

async function restoreCasterAfterBlast(
    gm: Page,
    casterTokenId: string,
    before: { x: number; y: number; wounds: number },
) {
    await gm.evaluate(
        async ({ casterTokenId, x, y, wounds }) => {
            const casterToken = canvas.scene?.tokens.get(casterTokenId)
            await casterToken.update({ x, y })
            await casterToken.actor.update({ 'system.gesundheit.wunden': wounds })
            ;(CONFIG.Dice as any).randomUniform = (
                window as any
            ).__ignisphaeroBaseline.blastRandomUniform
        },
        { casterTokenId, ...before },
    )
}

async function expectCasterDamage(gm: Page, before: { actorName: string; messageIds: string[] }) {
    await expect
        .poll(() =>
            gm.evaluate(
                ({ actorName, messageIds }) =>
                    game.messages.contents
                        .filter((message: any) => !messageIds.includes(message.id))
                        .map((message: any) => message.content)
                        .filter((content: string) => content.includes(`${actorName} erleidet`)),
                before,
            ),
        )
        .toEqual(expect.arrayContaining([expect.stringContaining('Schaden')]))
}

function concentrationWindows(page: Page) {
    return page.locator('.window-title:visible').filter({
        hasText: /\(gegen Konzentration\)|Konzentrationsprobe: Probenwert/,
    })
}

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
            // Reserve the caster's position outside the blast for the follow-up cases.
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
        const actionOrder = await sphereSheet
            .locator('.spell-sphere-action')
            .evaluate((element) =>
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
        await gm.evaluate(
            (sphereId) => game.actors?.get(sphereId)?.sheet?.render(false),
            fixture.sphereId,
        )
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
                bounds: bounds && {
                    x: bounds.x,
                    y: bounds.y,
                    width: bounds.width,
                    height: bounds.height,
                },
                gridless: scene.grid.isGridless,
                labels:
                    graphic?.children.map((child: any) => ({
                        text: child.text,
                        x: child.position.x,
                        y: child.position.y,
                    })) || [],
                center,
                radius:
                    (Number(sphere?.flags?.ilaris?.spellSphere?.diceCount) *
                        Number(sphere?.flags?.ilaris?.spellSphere?.profile?.stepDistance) *
                        (canvas.scene as any).grid.size) /
                    (canvas.scene as any).grid.distance,
                templateCount: scene.templates.size,
            }
        }, fixture)
        expect(initialPreview.count).toBe(1)
        expect(initialPreview.bounds).not.toBeNull()
        if (initialPreview.gridless) {
            expect(
                Math.abs(
                    initialPreview.bounds!.x +
                        initialPreview.bounds!.width / 2 -
                        initialPreview.center.x,
                ),
            ).toBeLessThan(2)
            expect(
                Math.abs(
                    initialPreview.bounds!.y +
                        initialPreview.bounds!.height / 2 -
                        initialPreview.center.y,
                ),
            ).toBeLessThan(2)
            expect(Math.abs(initialPreview.bounds!.width - initialPreview.radius * 2)).toBeLessThan(
                8,
            )
        } else {
            expect(initialPreview.labels.length).toBeGreaterThan(0)
            expect(initialPreview.labels.map((entry: any) => entry.text)).toContain('4W6')
            expect(initialPreview.labels.every((entry: any) => /^[1-4]W6$/.test(entry.text))).toBe(
                true,
            )
        }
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
                    if (!bounds || !center) return null
                    if (scene.grid.isGridless)
                        return Math.abs(bounds.x + bounds.width / 2 - center.x)
                    const labels = graphic.children.map((child: any) => ({
                        text: child.text,
                        x: child.position.x,
                        y: child.position.y,
                    }))
                    const centerLabel = labels.find((label: any) => label.text === '4W6')
                    return centerLabel ? Math.abs(centerLabel.x - center.x) : null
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
        const gmCasterBeforeBlast = await placeCasterInBlast(
            gm,
            fixture.casterTokenId,
            fixture.sphereId,
        )
        await expect(concentrationWindows(gm)).toHaveCount(0)
        await button.click()
        await expect
            .poll(() => gm.evaluate((id) => Boolean(game.actors?.get(id)), fixture.sphereId))
            .toBe(false)
        await expect(concentrationWindows(gm)).toHaveCount(0)
        await expectCasterDamage(gm, gmCasterBeforeBlast)
        await restoreCasterAfterBlast(gm, fixture.casterTokenId, gmCasterBeforeBlast)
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
        const detailFor = (name: string) =>
            outcome.messages.find((text: string) =>
                text.includes(`E2E Ignisphaero ${name} erleidet`),
            )
        expect(detailFor('Mitte'), JSON.stringify(outcome)).toMatch(
            new RegExp(`Ignisphaero · 4 von 4W6 · ${damageFor('Mitte')} TP`),
        )
        expect(detailFor('Rand'), JSON.stringify(outcome)).toMatch(
            new RegExp(`Ignisphaero · 1 von 4W6 · ${damageFor('Rand')} TP`),
        )
        await openChatSidebar(gm)
        await gm
            .locator('.chat-message')
            .filter({
                hasText: /Ignisphaero · 1 von 4W6/,
            })
            .filter({
                hasText: 'E2E Ignisphaero Rand',
            })
            .last()
            .screenshot({ path: 'test-results/e2e-051-ignisphaero-chat.png' })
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
        expect(concentrationOutcome.sentinelDamageMessages[0]).toMatch(
            /Ignisphaero · \d+ von \d+W6 · \d+ TP/,
        )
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
        const independentConcentration = await gm.evaluate(async (casterId) => {
            const caster = game.actors?.get(casterId) as any
            const applicationId = foundry.utils.randomID()
            const [effect] = await caster.createEmbeddedDocuments('ActiveEffect', [
                {
                    name: 'E2E unabhängige Konzentration',
                    flags: {
                        ilaris: { concentration: { casterUuid: caster.uuid, applicationId } },
                    },
                },
            ])
            ;(window as any).__ignisphaeroBaseline.created.effectIds.push(effect.id)
            return { effectId: effect.id, applicationId }
        }, fixture.casterId)
        const playerCasterBeforeBlast = await placeCasterInBlast(
            gm,
            fixture.casterTokenId,
            playerSphereId,
        )
        await expect(concentrationWindows(gm)).toHaveCount(0)
        await playerDetonate.click()
        await expect(concentrationWindows(gm)).toHaveCount(1)
        await expect(concentrationWindows(player)).toHaveCount(0)
        const concentrationDialog = gm
            .locator('.application.ilaris.fertigkeit-dialog:visible')
            .filter({
                has: concentrationWindows(gm),
            })
        await expect(concentrationDialog).toBeVisible()
        const checkedApplications = await concentrationDialog.evaluate((element) => {
            const dialog = foundry.applications.instances.get(element.id) as any
            return dialog?._concentrationDisturbanceContext?.applicationIds
        })
        expect(checkedApplications).toEqual([independentConcentration.applicationId])
        await expectCasterDamage(gm, playerCasterBeforeBlast)
        await concentrationDialog.locator('.window-header [data-action="close"]').click()
        await expect
            .poll(() => gm.evaluate((id) => Boolean(game.actors?.get(id)), playerSphereId))
            .toBe(false)
        await restoreCasterAfterBlast(gm, fixture.casterTokenId, playerCasterBeforeBlast)
        await gm.evaluate(
            async ({ casterId, effectId }) => {
                await game.actors?.get(casterId).deleteEmbeddedDocuments('ActiveEffect', [effectId])
            },
            { casterId: fixture.casterId, effectId: independentConcentration.effectId },
        )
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
        expect(damageMessages('Ablauf Mitte')[0]).toMatch(/Ignisphaero · \d+ von \d+W6 · \d+ TP/)
        expect(damageMessages('Ablauf Rand'), JSON.stringify(timedOutcome)).toHaveLength(1)
        expect(damageMessages('Ablauf Rand')[0]).toMatch(/Ignisphaero · \d+ von \d+W6 · \d+ TP/)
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
        const visibleDisturbanceDialogs = gm
            .locator('.application.ilaris.fertigkeit-dialog:visible')
            .filter({
                has: gm.locator('.window-header .window-title', {
                    hasText: /^Widerstandsprobe: Selbstbeherrschung \(gegen Konzentration\)/,
                }),
            })
        const disturbanceDialogIdsBefore = await visibleDisturbanceDialogs.evaluateAll((dialogs) =>
            dialogs.map((dialog) => dialog.id),
        )
        await gm.evaluate(
            async ({ casterId, damage }) => {
                const caster = game.actors?.get(casterId) as any
                const { _applyDamageDirectly } =
                    await import('/systems/Ilaris/scripts/combat/dialogs/shared-dialog-helpers.js')
                await _applyDamageDirectly(caster, damage, 'PROFAN', true, {})
            },
            { casterId: fixture.casterId, damage: 0 },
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
            { casterId: fixture.casterId, damage: woundThreshold },
        )
        await expect(visibleDisturbanceDialogs).toHaveCount(disturbanceDialogIdsBefore.length + 1)
        // A second independently delivered positive hit must request its own
        // check even while the first disturbance dialog is still open.
        await gm.evaluate(
            async ({ casterId, damage }) => {
                const caster = game.actors?.get(casterId) as any
                const { _applyDamageDirectly } =
                    await import('/systems/Ilaris/scripts/combat/dialogs/shared-dialog-helpers.js')
                await _applyDamageDirectly(caster, damage, 'PROFAN', true, {})
            },
            { casterId: fixture.casterId, damage: 1 },
        )
        await expect(visibleDisturbanceDialogs).toHaveCount(disturbanceDialogIdsBefore.length + 2)
        const disturbanceDialogIdsAfter = await visibleDisturbanceDialogs.evaluateAll((dialogs) =>
            dialogs.map((dialog) => dialog.id),
        )
        const newDisturbanceDialogIds = disturbanceDialogIdsAfter.filter(
            (id) => !disturbanceDialogIdsBefore.includes(id),
        )
        expect(disturbanceDialogIdsAfter).toHaveLength(disturbanceDialogIdsBefore.length + 2)
        expect(newDisturbanceDialogIds).toHaveLength(2)
        // The second request is the topmost window; both independent
        // requests have already been asserted above.
        const disturbanceDialog = gm.locator(`[id="${newDisturbanceDialogIds[1]}"]`)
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
            .toBe(casterWoundsBefore)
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

for (const mode of ['normal', 'success', 'failure', 'cancel', 'multiple'] as const) {
    test(`visible melee damage below WS* concentration check: ${mode}`, async ({ browser }) => {
        test.setTimeout(120000)
        const session = await createE2ESession(browser)
        const page = session.page
        const diagnostics: string[] = []
        let diagnosticStage = 'login and fixture setup'
        page.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
        page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`${diagnosticStage}: console ${message.type()}: ${message.text()}`)
        })

        let attackerSnapshot: ActorDefaultSnapshot | null = null
        let defenderSnapshot: ActorDefaultSnapshot | null = null
        let targetSelectionSetting: Awaited<
            ReturnType<typeof enableTargetSelectionForTest>
        > | null = null
        let concentrationEffectId: string | null = null
        let targetTokenId: string | null = null
        try {
            await loginAndJoinWorld(page, foundryConfig)
            diagnosticStage = 'baseline and snapshots'
            await assertE2EBaseline(page)
            await clearChatLog(page)
            attackerSnapshot = await captureActorDefaultSnapshot(page, 'HatAlles')
            defenderSnapshot = await captureActorDefaultSnapshot(page, 'Testlauf-Held')
            await captureDiceRandomUniform(page)
            targetSelectionSetting = await enableTargetSelectionForTest(page)

            diagnosticStage = 'fixture creation'
            const fixture = await page.evaluate(async (fallback) => {
                const scene = canvas.scene as any
                const attacker = game.actors?.getName('HatAlles') as any
                const defender = game.actors?.getName('Testlauf-Held') as any
                const attackerToken = attacker?.getActiveTokens?.()[0] as any
                const weapon =
                    attacker?.items.find(
                        (item: any) =>
                            item.type === 'nahkampfwaffe' &&
                            (item.system?.schadenstyp ?? '').toUpperCase() !== 'STUMPF',
                    ) ?? attacker?.items.find((item: any) => item.type === 'nahkampfwaffe')
                const threshold = Number(
                    defender?.type === 'kreatur'
                        ? (defender.system?.kampfwerte?.ws_stern ?? defender.system?.kampfwerte?.ws)
                        : defender?.system?.abgeleitete?.ws_stern,
                )
                if (
                    !scene ||
                    !attacker ||
                    !attackerToken ||
                    !defender ||
                    !weapon ||
                    !(threshold > 1)
                )
                    throw new Error(
                        'Sichtbarer Konzentrations-Schadenstest benötigt Szene, Akteure, Waffe und WS* > 1.',
                    )

                // The canonical test-world actor has a legacy placeholder weapon
                // property named "Test". Remove that invalid source entry from its
                // melee weapons before preparing the damage fixture; the actor
                // snapshot restores the original Items during teardown.
                const weaponUpdates = attacker.items
                    .filter((item: any) => item.type === 'nahkampfwaffe')
                    .flatMap((item: any) => {
                        const eigenschaften = Array.isArray(item.system?.eigenschaften)
                            ? item.system.eigenschaften
                            : Object.values(item.system?.eigenschaften || {})
                        const filtered = eigenschaften.filter(
                            (eigenschaft: any) =>
                                (typeof eigenschaft === 'string'
                                    ? eigenschaft
                                    : eigenschaft?.key) !== 'Test',
                        )
                        const changes: any = {}
                        if (filtered.length !== eigenschaften.length)
                            changes['system.eigenschaften'] = filtered
                        if (item.id === weapon.id) changes['system.tp'] = '1'
                        return Object.keys(changes).length ? [{ _id: item.id, ...changes }] : []
                    })
                if (weaponUpdates.length)
                    await attacker.updateEmbeddedDocuments('Item', weaponUpdates)
                const expectedDamage =
                    Number(weapon.system?.tp) + Number(weapon.system?.computed?.schadenBonus ?? 0)
                const grid = canvas.grid.size
                const [targetToken] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Konzentrationsziel linked',
                        actorId: defender.id,
                        actorLink: true,
                        x: attackerToken.document.x + grid * 2,
                        y: attackerToken.document.y,
                        width: 1,
                        height: 1,
                    },
                ])
                await canvas.ready
                const linkedTargetActor = targetToken.actor as any
                if (!targetToken.actorLink || linkedTargetActor?.uuid !== defender.uuid)
                    throw new Error('E2E-Zieltoken ist nicht mit dem World-Actor verknüpft.')

                // Match E2E-048's Willenskraft setup. The derived profan skill list
                // requires both the parent Fertigkeit and its Willenskraft talent;
                // add only missing source Items so the actor snapshot can restore
                // the original embedded Item set in teardown.
                const skillPack = game.packs?.get('Ilaris.fertigkeiten-und-talente') as any
                const skillDocuments = (await skillPack?.getDocuments()) as any[] | undefined
                const willenskraftSource = skillDocuments?.find(
                    (item: any) => item.type === 'talent' && item.name === 'Willenskraft',
                )
                const skillName = willenskraftSource?.system?.fertigkeit
                const skillSource = skillDocuments?.find(
                    (item: any) => item.type === 'fertigkeit' && item.name === skillName,
                )
                if (!willenskraftSource || !skillName || !skillSource)
                    throw new Error(
                        'Kompendium benötigt Selbstbeherrschung mit Talent Willenskraft.',
                    )
                const missingSkillItems = [] as any[]
                if (
                    !linkedTargetActor.items.some(
                        (item: any) => item.type === 'fertigkeit' && item.name === skillName,
                    )
                ) {
                    const source = skillSource.toObject()
                    delete source._id
                    missingSkillItems.push(source)
                }
                if (
                    !linkedTargetActor.items.some(
                        (item: any) =>
                            item.type === 'talent' &&
                            item.name === 'Willenskraft' &&
                            item.system?.fertigkeit === skillName,
                    )
                ) {
                    const source = willenskraftSource.toObject()
                    delete source._id
                    missingSkillItems.push(source)
                }
                if (fallback) {
                    const ids = linkedTargetActor.items
                        .filter(
                            (item: any) => item.type === 'talent' && item.name === 'Willenskraft',
                        )
                        .map((item: any) => item.id)
                    if (ids.length) await linkedTargetActor.deleteEmbeddedDocuments('Item', ids)
                } else if (missingSkillItems.length)
                    await linkedTargetActor.createEmbeddedDocuments('Item', missingSkillItems)

                const applicationId = foundry.utils.randomID(16)
                const [effect] = await linkedTargetActor.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: 'E2E sichtbare Konzentration',
                        icon: 'icons/magic/control/silhouette-hold-change-blue.webp',
                        disabled: false,
                        flags: {
                            ilaris: {
                                concentration: {
                                    casterUuid: linkedTargetActor.uuid,
                                    applicationId,
                                },
                            },
                        },
                    },
                ])
                return {
                    weaponName: weapon.name,
                    defenderId: linkedTargetActor.id,
                    targetTokenId: targetToken.id,
                    targetActorUuid: linkedTargetActor.uuid,
                    damageFormula: weapon.getTp(),
                    expectedDamage,
                    threshold,
                    woundsBefore: Number(linkedTargetActor.system?.gesundheit?.wunden ?? 0),
                    effectId: effect.id,
                    tokenId: targetToken.id,
                }
            }, mode !== 'normal')
            concentrationEffectId = fixture.effectId
            targetTokenId = fixture.tokenId
            expect(fixture.threshold).toBeGreaterThan(1)
            diagnosticStage = 'visible attack and damage'
            expect(fixture.expectedDamage).toBeGreaterThan(0)
            expect(fixture.expectedDamage).toBeLessThanOrEqual(fixture.threshold)

            const actorSheet = await openActorSheet(page, 'HatAlles')
            await openMeleeAttackDialogForWeapon(actorSheet, fixture.weaponName)
            const attackDialog = page.locator('.application.angriff-dialog').last()
            await expect(attackDialog).toBeVisible()
            await actorSheet.locator('.window-header button[data-action="close"]').click()
            await expect(actorSheet).toBeHidden()
            const attackDialogId = await attackDialog.getAttribute('id')
            expect(attackDialogId).toBeTruthy()
            await attackDialog.locator('[data-action="showNearby"]').first().click()
            const targetDialog = page
                .locator('.target-selection-dialog, .window-app.target-sel, .dialog.target-sel')
                .last()
            await expect(targetDialog).toBeVisible({ timeout: 10000 })
            const targetRow = targetDialog
                .locator('.target-sel-row')
                .filter({ hasText: 'E2E Konzentrationsziel linked' })
                .first()
            await expect(targetRow).toBeVisible()
            await targetRow.click()
            await expect(targetRow).toHaveClass(/selected/)
            await targetDialog.locator('button.submit').click()
            await expect(targetDialog).toBeHidden()
            const targetResolution = await page.evaluate(
                async ({ dialogId, targetTokenId }) => {
                    const dialog = Array.from(
                        (window as any)._ilarisCombatDialogs?.values() ?? [],
                    ).find((candidate: any) => candidate.element?.id === dialogId) as any
                    const target = dialog?.selectedActors?.find(
                        (entry: any) => entry.tokenId === targetTokenId,
                    )
                    const { resolveTargetActorForDamage } =
                        await import('/systems/Ilaris/scripts/combat/dialogs/shared-dialog-helpers.js')
                    const resolved = resolveTargetActorForDamage(target)
                    return {
                        selectedTokenId: target?.tokenId,
                        selectedActorId: target?.actorId,
                        tokenActorLink:
                            resolved.targetToken?.document?.actorLink ??
                            resolved.targetToken?.actorLink ??
                            null,
                        resolvedActorId: resolved.targetActor?.id ?? null,
                        resolvedActorUuid: resolved.targetActor?.uuid ?? null,
                        effectId: resolved.targetActor?.effects?.find(
                            (effect: any) => effect.name === 'E2E sichtbare Konzentration',
                        )?.id,
                        concentration: resolved.targetActor?.effects?.find(
                            (effect: any) => effect.name === 'E2E sichtbare Konzentration',
                        )?.flags?.ilaris?.concentration,
                        hasWillenskraft: Boolean(
                            (
                                resolved.targetActor?.profan?.fertigkeiten ||
                                resolved.targetActor?.system?.profan?.fertigkeiten ||
                                []
                            ).find((skill: any) =>
                                skill?.name === 'Willenskraft'
                                    ? true
                                    : skill?.system?.talente?.some(
                                          (talent: any) => talent?.name === 'Willenskraft',
                                      ),
                            ),
                        ),
                    }
                },
                { dialogId: attackDialogId!, targetTokenId: fixture.targetTokenId },
            )
            expect(targetResolution).toMatchObject({
                selectedTokenId: fixture.targetTokenId,
                selectedActorId: fixture.defenderId,
                tokenActorLink: true,
                resolvedActorId: fixture.defenderId,
                resolvedActorUuid: fixture.targetActorUuid,
                effectId: fixture.effectId,
                concentration: {
                    casterUuid: fixture.targetActorUuid,
                },
                hasWillenskraft: mode === 'normal',
            })

            const messagesBeforeAttack = await page.evaluate(() => game.messages.contents.length)
            await page.evaluate(() => {
                CONFIG.Dice.randomUniform = () => 0.01
            })
            const messagesBeforeDefense = await page.evaluate(() => game.messages.contents.length)
            await clickSummaryWithFallback(
                page,
                '.application.angriff-dialog .modifier-summary.attack-summary.clickable-summary[data-action="angreifen"]',
            )
            await page.waitForFunction(
                ({ baseline, defenderId }) =>
                    game.messages.contents
                        .slice(baseline)
                        .some(
                            (message: any) =>
                                message.flags?.Ilaris?.defensePrompt &&
                                message.flags?.Ilaris?.targetActorId === defenderId,
                        ),
                { baseline: messagesBeforeAttack, defenderId: fixture.defenderId },
                { timeout: 20000 },
            )
            const defenseMessageId = await page.evaluate(
                ({ baseline, defenderId }) => {
                    const message = game.messages.contents
                        .slice(baseline)
                        .find(
                            (entry: any) =>
                                entry.flags?.Ilaris?.defensePrompt &&
                                entry.flags?.Ilaris?.targetActorId === defenderId,
                        ) as any
                    return message?.id ?? null
                },
                { baseline: messagesBeforeAttack, defenderId: fixture.defenderId },
            )
            expect(defenseMessageId).toBeTruthy()
            // The documented AppV2 minimize method collapses the overlapping attack
            // window while the visible defense control is used. Restore it after
            // the defense roll so damage is still applied through its visible UI.
            await setCombatDialogMinimized(page, attackDialogId!, true)
            await page.evaluate(() => {
                CONFIG.Dice.randomUniform = () => 0.99
            })
            const defensePrompt = page
                .locator(
                    `.chat-message[data-message-id="${defenseMessageId}"] .defend-button[data-attack-type="melee"]`,
                )
                .first()
            await expect(defensePrompt).toBeVisible()
            await defensePrompt.click()
            const defenseDialog = page
                .locator('.application.angriff-dialog')
                .filter({ hasText: 'Verteidigung gegen HatAlles' })
                .last()
            await expect(defenseDialog).toBeVisible({ timeout: 15000 })
            await clickSummaryWithFallback(
                page,
                '.application.angriff-dialog .modifier-summary.defense-summary.clickable-summary[data-action="verteidigen"]',
            )
            await openChatSidebar(page)
            await expect(
                page.locator('#chat .chat-message').filter({ hasText: 'Kampfergebnis' }).last(),
            ).toBeVisible({ timeout: 20000 })
            const resolutionContent = await page.evaluate((baseline) => {
                const resolution = game.messages.contents
                    .slice(baseline)
                    .reverse()
                    .find((message: any) =>
                        String(message.content ?? '').includes('attack-resolution'),
                    )
                return String(resolution?.content ?? '')
            }, messagesBeforeDefense)
            expect(resolutionContent).toContain('Kampfergebnis')
            expect(resolutionContent).toContain('durchbricht die Verteidigung')
            await setCombatDialogMinimized(page, attackDialogId!, false)

            const dialogs = page.locator('.application.ilaris.fertigkeit-dialog:visible').filter({
                has: page.locator('.window-header .window-title', {
                    hasText:
                        mode === 'normal'
                            ? /^Widerstandsprobe: Selbstbeherrschung \(gegen Konzentration\)/
                            : /^Widerstandsprobe: Willenskraft \(gegen Konzentration\)/,
                }),
            })
            const dialogIdsBeforeDamage = await dialogs.evaluateAll((elements) =>
                elements.map((element) => element.id),
            )
            const damageSummary = page
                .locator(
                    '.application.angriff-dialog .modifier-summary.damage-summary.clickable-summary[data-action="schaden"]',
                )
                .last()
            await expect(damageSummary).toBeVisible()
            const messagesBeforeDamage = await page.evaluate(() => game.messages.contents.length)
            await clickSummaryWithFallback(
                page,
                '.application.angriff-dialog .modifier-summary.damage-summary.clickable-summary[data-action="schaden"]',
            )
            await page.waitForFunction(
                (baseline) =>
                    game.messages.contents
                        .slice(baseline)
                        .some((message: any) => String(message.flavor ?? '').includes('Schaden (')),
                messagesBeforeDamage,
                { timeout: 20000 },
            )
            if (mode !== 'normal') {
                const fallbackDialog = page
                    .locator('.application')
                    .filter({
                        has: page.locator('input[name="pw"]'),
                    })
                    .last()
                await expect(fallbackDialog).toBeVisible()
                await expect(fallbackDialog).toContainText(
                    'Willenskraft ist für Testlauf-Held nicht verfügbar. Gib den Probenwert für die Konzentrationsprobe ein.',
                )
                if (mode === 'multiple') {
                    const firstId = await fallbackDialog.getAttribute('id')
                    if (!firstId) throw new Error('Fallback dialog has no ID')
                    await page.evaluate(async (id) => {
                        const app = foundry.applications.instances.get(id) as any
                        if (!app) throw new Error('Fallback application missing')
                        await app.minimize()
                    }, firstId)
                    await clickSummaryWithFallback(
                        page,
                        '.application.angriff-dialog .modifier-summary.damage-summary.clickable-summary[data-action="schaden"]',
                    )
                    const fallbacks = page
                        .locator('.application')
                        .filter({ has: page.locator('input[name="pw"]') })
                    await expect(fallbacks).toHaveCount(2)
                    const second = fallbacks.last()
                    await expect(second).toBeVisible()
                    expect(
                        await page.evaluate(
                            ({ defenderId, effectId }) =>
                                Boolean(game.actors.get(defenderId)?.effects.get(effectId)),
                            { defenderId: fixture.defenderId, effectId: fixture.effectId },
                        ),
                    ).toBe(true)
                    await second.locator('.window-header button[data-action="close"]').click()
                    await page.evaluate(async (id) => {
                        await (foundry.applications.instances.get(id) as any)?.maximize()
                    }, firstId)
                    await page
                        .locator(`[id="${firstId}"] .window-header button[data-action="close"]`)
                        .click()
                    await expect(fallbacks).toHaveCount(0)
                    await expect(dialogs).toHaveCount(dialogIdsBeforeDamage.length)
                    expect(
                        await page.evaluate(
                            ({ defenderId, effectId }) =>
                                Boolean(game.actors.get(defenderId)?.effects.get(effectId)),
                            { defenderId: fixture.defenderId, effectId: fixture.effectId },
                        ),
                    ).toBe(true)
                    expect(diagnostics.map((entry) => entry.trim())).toEqual([
                        'visible attack and damage: console warning: Die Konzentrationsprobe wurde nicht gewürfelt und muss manuell abgewickelt werden.',
                        'visible attack and damage: console warning: Die Konzentrationsprobe wurde nicht gewürfelt und muss manuell abgewickelt werden.',
                    ])
                    return
                }
                if (mode === 'cancel') {
                    await fallbackDialog
                        .locator('.window-header button[data-action="close"]')
                        .click()
                    await expect(fallbackDialog).toBeHidden()
                    await expect(
                        page.locator('#notifications .notification.warning'),
                    ).toContainText(
                        'Die Konzentrationsprobe wurde nicht gewürfelt und muss manuell abgewickelt werden.',
                    )
                    await expect(dialogs).toHaveCount(dialogIdsBeforeDamage.length)
                    expect(
                        await page.evaluate(
                            ({ defenderId, effectId }) =>
                                Boolean(game.actors.get(defenderId)?.effects.get(effectId)),
                            { defenderId: fixture.defenderId, effectId: fixture.effectId },
                        ),
                    ).toBe(true)
                    expect(diagnostics.map((entry) => entry.trim())).toEqual([
                        'visible attack and damage: console warning: Die Konzentrationsprobe wurde nicht gewürfelt und muss manuell abgewickelt werden.',
                    ])
                    return
                }
                if (mode === 'success')
                    await fallbackDialog.screenshot({
                        path: 'openspec/changes/trigger-concentration-check-on-any-damage/evidence/gm-pw-input.png',
                    })
                await fallbackDialog
                    .locator('input[name="pw"]')
                    .fill(mode === 'success' ? '100' : '-100')
                await fallbackDialog.getByRole('button', { name: 'Probe öffnen' }).click()
            }
            await expect(dialogs)
                .toHaveCount(dialogIdsBeforeDamage.length + 1, { timeout: 15000 })
                .catch(async (error) => {
                    const detail = await page.evaluate(
                        ({ dialogId, defenderId, baseline }) => {
                            const dialog = Array.from(
                                (window as any)._ilarisCombatDialogs?.values() ?? [],
                            ).find((candidate: any) => candidate.element?.id === dialogId) as any
                            const defender = game.actors?.get(defenderId) as any
                            return {
                                selectedActors: dialog?.selectedActors,
                                damageType: dialog?.damageType,
                                effects: defender?.effects?.map((effect: any) => ({
                                    id: effect.id,
                                    concentration: effect.flags?.ilaris?.concentration,
                                })),
                                messages: game.messages.contents
                                    .slice(baseline)
                                    .map((message: any) => ({
                                        flavor: message.flavor,
                                        total: message.rolls?.[0]?.total,
                                        content: message.content,
                                    })),
                            }
                        },
                        {
                            dialogId: attackDialogId,
                            defenderId: fixture.defenderId,
                            baseline: messagesBeforeDamage,
                        },
                    )
                    console.error('E2E visible damage diagnostics:', JSON.stringify(detail))
                    throw error
                })
            const disturbanceDialog = dialogs.last()
            await expect(disturbanceDialog).toBeVisible()
            await expect(disturbanceDialog.locator('.window-header .window-title')).toHaveText(
                mode === 'normal'
                    ? /^Widerstandsprobe: Selbstbeherrschung \(gegen Konzentration\)/
                    : /^Widerstandsprobe: Willenskraft \(gegen Konzentration\)/,
            )
            await expect(disturbanceDialog.locator('.modifier-item.difficulty')).toContainText('16')
            if (mode === 'success')
                await disturbanceDialog.screenshot({
                    path: 'openspec/changes/trigger-concentration-check-on-any-damage/evidence/gm-check.png',
                })

            const damageOutcome = await page.evaluate(
                ({ baseline, defenderId }) => {
                    const message = game.messages.contents
                        .slice(baseline)
                        .reverse()
                        .find((entry: any) =>
                            String(entry.flavor ?? '').includes('Schaden ('),
                        ) as any
                    const defender = game.actors?.get(defenderId) as any
                    return {
                        total: Number(message?.rolls?.[0]?.total),
                        formula: String(message?.rolls?.[0]?.formula ?? ''),
                        wounds: Number(defender?.system?.gesundheit?.wunden ?? 0),
                    }
                },
                { baseline: messagesBeforeDamage, defenderId: fixture.defenderId },
            )
            expect(damageOutcome.formula.replace(/\s/g, '')).toBe(
                fixture.damageFormula.replace(/\s/g, ''),
            )
            expect(damageOutcome.total).toBe(fixture.expectedDamage)
            expect(damageOutcome.total).toBeGreaterThan(0)
            expect(damageOutcome.total).toBeLessThanOrEqual(fixture.threshold)
            expect(damageOutcome.wounds).toBe(fixture.woundsBefore)
            if (mode !== 'normal') {
                const messagesBeforeCheck = await page.evaluate(() => game.messages.contents.length)
                await page.evaluate(() => {
                    CONFIG.Dice.randomUniform = () => 0.99
                })
                await disturbanceDialog.locator('[data-action="previewClick"]').click()
                await expect
                    .poll(() =>
                        page.evaluate(
                            (baseline) =>
                                game.messages.contents
                                    .slice(baseline)
                                    .some((message: any) => message.rolls?.length),
                            messagesBeforeCheck,
                        ),
                    )
                    .toBe(true)
                const total = await page.evaluate(
                    (baseline) =>
                        game.messages.contents
                            .slice(baseline)
                            .find((message: any) => message.rolls?.length)?.rolls[0].total,
                    messagesBeforeCheck,
                )
                if (mode === 'success') expect(total).toBeGreaterThanOrEqual(16)
                else expect(total).toBeLessThan(16)
                await expect
                    .poll(() =>
                        page.evaluate(
                            ({ defenderId, effectId }) =>
                                Boolean(game.actors.get(defenderId)?.effects.get(effectId)),
                            { defenderId: fixture.defenderId, effectId: fixture.effectId },
                        ),
                    )
                    .toBe(mode === 'success')
            }
            expect(diagnostics).toEqual([])
        } finally {
            await runE2ECleanups([
                {
                    name: 'concentration fixture effect',
                    run: () =>
                        concentrationEffectId
                            ? page.evaluate(async (id) => {
                                  const actor = game.actors?.getName('Testlauf-Held') as any
                                  if (actor?.effects.get(id))
                                      await actor.deleteEmbeddedDocuments('ActiveEffect', [id])
                              }, concentrationEffectId)
                            : Promise.resolve(),
                },
                {
                    name: 'linked concentration target token',
                    run: () =>
                        targetTokenId
                            ? page.evaluate(async (id) => {
                                  const scene = canvas.scene as any
                                  if (scene?.tokens.get(id))
                                      await scene.deleteEmbeddedDocuments('Token', [id])
                              }, targetTokenId)
                            : Promise.resolve(),
                },
                {
                    name: 'defender snapshot',
                    run: () =>
                        defenderSnapshot
                            ? restoreActorFromDefaultSnapshot(page, defenderSnapshot)
                            : Promise.resolve(),
                },
                {
                    name: 'attacker snapshot',
                    run: () =>
                        attackerSnapshot
                            ? restoreActorFromDefaultSnapshot(page, attackerSnapshot)
                            : Promise.resolve(),
                },
                {
                    name: 'target selection setting',
                    run: () =>
                        targetSelectionSetting
                            ? restoreFoundrySetting(page, targetSelectionSetting)
                            : Promise.resolve(),
                },
                { name: 'dice source', run: () => restoreDiceRandomUniform(page) },
                { name: 'open applications', run: () => closeOpenApplications(page) },
                { name: 'chat log', run: () => clearChatLog(page) },
                { name: 'canonical E2E baseline', run: () => assertE2EBaseline(page) },
                { name: 'GM session', run: () => session.close() },
            ])
        }
    })
}
