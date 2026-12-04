/**
 * E2E-054 · A typed exhaustion DOT resolves at the end of its owner's turn.
 * @spec openspec/changes/align-dot-health-target-and-result/specs/active-effects/spec.md
 * @scenario Exhaustion DOT uses matching type; source message reports rolled damage
 */

import { expect, test } from '@playwright/test'
import { E2E_BASELINE, assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    type ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    closeOpenApplications,
    createE2ESession,
    openChatSidebar,
    restoreActorFromDefaultSnapshot,
} from '../../shared/fixtures/foundry'

const TARGET_NAME = E2E_BASELINE.actors.npc
const EFFECT_NAME = 'E2E DOT Erschöpfung'
const DAMAGE_TYPE = 'STUMPF'
const DOT_KEY = 'system.gesundheit.erschoepfung'

type Fixture = {
    effectId: string
    companionActorId: string
    tokenIds: string[]
    targetTokenId: string
    companionTokenId: string
    combatId: string
    messageIdsBefore: string[]
    previousActiveCombatIds: string[]
    previousViewedCombatId: string | null
    wasPaused: boolean
    woundsBefore: number
    exhaustionBefore: number
    damage: number
    expectedExhaustionGain: number
    damageTypeLabel: string
}

test.describe('E2E-054 · typed exhaustion DOT', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let actorSnapshot: ActorDefaultSnapshot | undefined
    let fixture: Fixture
    let diagnostics: string[] = []

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('console', (message) => {
            if (['error', 'warning'].includes(message.type()))
                diagnostics.push(`console: ${message.text()}`)
        })
        session.page.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        const page = session!.page
        diagnostics = []
        fixture = {
            effectId: '',
            companionActorId: '',
            tokenIds: [],
            targetTokenId: '',
            companionTokenId: '',
            combatId: '',
            messageIdsBefore: [],
            previousActiveCombatIds: [],
            previousViewedCombatId: null,
            wasPaused: false,
            woundsBefore: 0,
            exhaustionBefore: 0,
            damage: 0,
            expectedExhaustionGain: 0,
            damageTypeLabel: '',
        }
        actorSnapshot = undefined
        await assertE2EBaseline(page)
        await closeOpenApplications(page)
        actorSnapshot = await captureActorDefaultSnapshot(page, TARGET_NAME)
        const baseline = await page.evaluate(
            ({ targetName, damageType }) => {
                const actor = game.actors?.getName(targetName) as any
                const types = JSON.parse(game.settings.get('Ilaris', 'damageTypes'))
                const configuredType = types.find((entry: any) => entry.value === damageType)
                if (!actor || !configuredType || configuredType.behavior?.healing)
                    throw new Error('The E2E world lacks a non-healing STUMPF damage type.')
                if (configuredType.behavior?.targetsErschoepfung !== true)
                    throw new Error('STUMPF does not target Erschöpfung in this E2E world.')
                const thresholds =
                    actor.type === 'kreatur' ? actor.system.kampfwerte : actor.system.abgeleitete
                const ws = Number(thresholds?.ws)
                const wsStern = Number(thresholds?.ws_stern ?? ws)
                if (!Number.isFinite(ws) || !Number.isFinite(wsStern) || ws <= 0 || wsStern <= 0)
                    throw new Error('The DOT target has no valid wound threshold.')
                const damage = Math.max(ws, wsStern) + 1
                return {
                    wounds: Number(actor.system.gesundheit.wunden),
                    exhaustion: Number(actor.system.gesundheit.erschoepfung),
                    damage,
                    expectedExhaustionGain: Math.floor((damage - 1) / wsStern),
                    damageTypeLabel: String(configuredType.label),
                    messageIds: game.messages.contents.map((message: any) => message.id),
                    activeCombatIds: game.combats.contents
                        .filter((combat: any) => combat.active)
                        .map((combat: any) => combat.id),
                    viewedCombatId: ui.combat?.viewed?.id ?? null,
                    paused: game.paused,
                }
            },
            { targetName: TARGET_NAME, damageType: DAMAGE_TYPE },
        )
        fixture.woundsBefore = baseline.wounds
        fixture.exhaustionBefore = baseline.exhaustion
        fixture.damage = baseline.damage
        fixture.expectedExhaustionGain = baseline.expectedExhaustionGain
        fixture.damageTypeLabel = baseline.damageTypeLabel
        fixture.messageIdsBefore = baseline.messageIds
        fixture.previousActiveCombatIds = baseline.activeCombatIds
        fixture.previousViewedCombatId = baseline.viewedCombatId
        fixture.wasPaused = baseline.paused
        expect(fixture.expectedExhaustionGain).toBeGreaterThan(0)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'test Encounter',
                run: () =>
                    page.evaluate(async (id) => {
                        const combat = game.combats?.get(id)
                        if (combat) await combat.delete()
                    }, fixture.combatId),
            },
            {
                name: 'test tokens',
                run: () =>
                    page.evaluate(async (ids) => {
                        const scene = canvas.scene
                        const existingIds = ids.filter((id) => scene?.tokens.get(id))
                        if (existingIds.length)
                            await scene.deleteEmbeddedDocuments('Token', existingIds)
                    }, fixture.tokenIds),
            },
            {
                name: 'test companion Actor',
                run: () =>
                    page.evaluate(async (id) => {
                        const actor = game.actors?.get(id)
                        if (actor) await actor.delete()
                    }, fixture.companionActorId),
            },
            {
                name: 'test DOT effect',
                run: () =>
                    page.evaluate(
                        async ({ actorName, id }) => {
                            const actor = game.actors?.getName(actorName)
                            if (id && actor?.effects.get(id))
                                await actor.deleteEmbeddedDocuments('ActiveEffect', [id])
                        },
                        { actorName: TARGET_NAME, id: fixture.effectId },
                    ),
            },
            {
                name: 'target Actor',
                run: () =>
                    actorSnapshot
                        ? restoreActorFromDefaultSnapshot(page, actorSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'prior Combat and pause state',
                run: () =>
                    page.evaluate(
                        async ({ activeIds, viewedId, paused }) => {
                            const existingIds = activeIds.filter((id) => game.combats?.has(id))
                            if (existingIds.length)
                                await Combat.updateDocuments(
                                    existingIds.map((id) => ({ _id: id, active: true })),
                                )
                            if (viewedId && game.combats?.has(viewedId))
                                ui.combat.viewed = game.combats.get(viewedId)
                            if (game.paused !== paused) await game.togglePause(paused)
                        },
                        {
                            activeIds: fixture.previousActiveCombatIds,
                            viewedId: fixture.previousViewedCombatId,
                            paused: fixture.wasPaused,
                        },
                    ),
            },
            {
                name: 'test chat messages',
                run: () =>
                    page.evaluate(async (previousIds) => {
                        const createdIds = game.messages.contents
                            .map((message: any) => message.id)
                            .filter((id: string) => !previousIds.includes(id))
                        if (createdIds.length) await ChatMessage.deleteDocuments(createdIds)
                    }, fixture.messageIdsBefore),
            },
            { name: 'published baseline', run: () => assertE2EBaseline(page) },
        ])
        expect(diagnostics).toEqual([])
    })

    test('applies one owner-turn tick to Erschöpfung and reports rolled typed damage', async () => {
        const page = session!.page
        fixture.effectId = await page.evaluate(
            async ({ actorName, effectName, key, damage, damageType }) => {
                const actor = game.actors?.getName(actorName)
                if (!actor) throw new Error('DOT target Actor is missing.')
                const [effect] = await actor.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: effectName,
                        changes: [
                            {
                                key,
                                type: 'dot',
                                value: String(damage),
                                priority: 20,
                            },
                        ],
                        system: {
                            ilarisTiming: {
                                durationType: 'ownerTurns',
                                expiresOn: 'turnEnd',
                                originalValue: 2,
                                remaining: 2,
                            },
                        },
                        flags: {
                            ilaris: { dotDamageTypes: [{ key, damageType }] },
                            Ilaris: { e2eDotExhaustion: true },
                        },
                    },
                ])
                if (!effect) throw new Error('Failed to create the DOT effect.')
                return effect.id
            },
            {
                actorName: TARGET_NAME,
                effectName: EFFECT_NAME,
                key: DOT_KEY,
                damage: fixture.damage,
                damageType: DAMAGE_TYPE,
            },
        )
        fixture.companionActorId = await page.evaluate(async () => {
            const actor = await Actor.create({
                name: 'E2E DOT companion Actor',
                type: 'kreatur',
                flags: { Ilaris: { e2eDotExhaustion: true } },
            })
            if (!actor) throw new Error('Failed to create the companion Actor.')
            return actor.id
        })
        const tokenFixture = await page.evaluate(
            async ({ targetName, companionActorId }) => {
                const target = game.actors?.getName(targetName)
                const companion = game.actors?.get(companionActorId)
                const scene = canvas.scene
                if (!target || !companion || !scene)
                    throw new Error('Encounter fixture is missing.')
                const size = canvas.grid.size
                const tokens = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E DOT target',
                        actorId: target.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + size * 14,
                        y: canvas.dimensions.sceneY + size * 14,
                        flags: { Ilaris: { e2eDotExhaustion: true } },
                    },
                    {
                        name: 'E2E DOT companion',
                        actorId: companion.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + size * 16,
                        y: canvas.dimensions.sceneY + size * 14,
                        flags: { Ilaris: { e2eDotExhaustion: true } },
                    },
                ])
                return {
                    tokenIds: tokens.map((token: any) => token.id),
                    targetTokenId: tokens.find((token: any) => token.name === 'E2E DOT target')?.id,
                    companionTokenId: tokens.find(
                        (token: any) => token.name === 'E2E DOT companion',
                    )?.id,
                }
            },
            { targetName: TARGET_NAME, companionActorId: fixture.companionActorId },
        )
        fixture.tokenIds = tokenFixture.tokenIds
        fixture.targetTokenId = tokenFixture.targetTokenId ?? ''
        fixture.companionTokenId = tokenFixture.companionTokenId ?? ''
        expect(fixture.tokenIds).toHaveLength(2)
        expect(fixture.targetTokenId).toBeTruthy()
        expect(fixture.companionTokenId).toBeTruthy()
        await page.waitForFunction(
            (ids) => ids.every((id) => Boolean(canvas.tokens?.get(id))),
            fixture.tokenIds,
        )
        fixture.combatId = await page.evaluate(
            async ({ activeIds }) => {
                if (game.paused) await game.togglePause(false)
                const existingIds = activeIds.filter((id) => game.combats?.has(id))
                if (existingIds.length)
                    await Combat.updateDocuments(
                        existingIds.map((id) => ({ _id: id, active: false })),
                    )
                const combat = await Combat.create({
                    name: 'E2E DOT Erschöpfung Encounter',
                    scene: canvas.scene?.id,
                    active: true,
                    round: 0,
                    turn: null,
                    flags: { Ilaris: { e2eDotExhaustion: true } },
                })
                if (!combat) throw new Error('Failed to create the DOT Encounter.')
                return combat.id
            },
            { activeIds: fixture.previousActiveCombatIds },
        )
        await page.evaluate(
            async ({ combatId, targetTokenId, companionTokenId }) => {
                const combat = game.combats?.get(combatId)
                if (!combat) throw new Error('DOT Encounter was not persisted.')
                await combat.createEmbeddedDocuments('Combatant', [
                    { tokenId: targetTokenId, initiative: 10 },
                    { tokenId: companionTokenId, initiative: 20 },
                ])
                ui.combat.viewed = combat
                ui.combat.render(true)
            },
            {
                combatId: fixture.combatId,
                targetTokenId: fixture.targetTokenId,
                companionTokenId: fixture.companionTokenId,
            },
        )

        await closeOpenApplications(page)
        const combatTab = page.locator('#sidebar-tabs [data-tab="combat"]').first()
        await expect(combatTab).toBeVisible()
        await combatTab.click()
        const tracker = page.locator('#sidebar .combat-tracker')
        await expect(tracker).toContainText('E2E DOT target')
        const controls = page.locator('#sidebar .combat-controls').last()
        const startCombat = controls.locator('button[data-action="startCombat"]')
        await expect(startCombat).toBeVisible()
        await startCombat.click()
        await expect
            .poll(() => page.evaluate((id) => game.combats?.get(id)?.round, fixture.combatId))
            .toBe(1)
        expect(
            await page.evaluate((actorName) => {
                const health = (game.actors?.getName(actorName) as any)?.system?.gesundheit
                return { wounds: health?.wunden, exhaustion: health?.erschoepfung }
            }, TARGET_NAME),
        ).toEqual({ wounds: fixture.woundsBefore, exhaustion: fixture.exhaustionBefore })

        const nextTurn = controls.locator('button[data-action="nextTurn"]').last()
        await expect(nextTurn).toBeVisible()
        await nextTurn.click()
        await expect
            .poll(() => page.evaluate((id) => game.combats?.get(id)?.turn, fixture.combatId))
            .toBe(1)
        expect(
            await page.evaluate((actorName) => {
                const health = (game.actors?.getName(actorName) as any)?.system?.gesundheit
                return { wounds: health?.wunden, exhaustion: health?.erschoepfung }
            }, TARGET_NAME),
        ).toEqual({ wounds: fixture.woundsBefore, exhaustion: fixture.exhaustionBefore })
        await nextTurn.click()
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorName, effectId, combatId }) => {
                        const actor = game.actors?.getName(actorName) as any
                        return {
                            wounds: Number(actor?.system?.gesundheit?.wunden),
                            exhaustion: Number(actor?.system?.gesundheit?.erschoepfung),
                            remaining:
                                actor?.effects.get(effectId)?.system?.ilarisTiming?.remaining,
                            turn: game.combats?.get(combatId)?.turn,
                        }
                    },
                    {
                        actorName: TARGET_NAME,
                        effectId: fixture.effectId,
                        combatId: fixture.combatId,
                    },
                ),
            )
            .toEqual({
                wounds: fixture.woundsBefore,
                exhaustion: fixture.exhaustionBefore + fixture.expectedExhaustionGain,
                remaining: 1,
                turn: 0,
            })

        await openChatSidebar(page)
        const sourceMessage = page.locator('.chat-message').filter({ hasText: EFFECT_NAME }).last()
        await expect(sourceMessage).toBeVisible()
        await expect(sourceMessage).toContainText(String(fixture.damage))
        await expect(sourceMessage).toContainText(fixture.damageTypeLabel)
        const text = await sourceMessage.innerText()
        expect(text).toMatch(/Schaden/i)
        expect(text).not.toMatch(
            new RegExp(
                `${fixture.damage}\\s+(?:Erschöpfung(?:spunkte)?|Wunden?|Einschränkungen?|Schadenspunkte)`,
                'i',
            ),
        )
    })
})
