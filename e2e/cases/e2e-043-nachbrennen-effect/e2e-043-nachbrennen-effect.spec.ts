/** E2E-043 – Ignifaxius creates and resolves the reusable Nachbrennen lifecycle. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    openActorSheet,
    openChatSidebar,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

const CASTER_NAME = 'HatAlles'
const TARGET_NAME = 'Testlauf-Held'
const COMPANION_NAME = 'Testlauf-Npc'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'
const SPELL_NAME = 'Ignifaxius Flammenstrahl'

type Fixture = {
    targetTokenId: string
    companionTokenId: string
    combatId?: string
    previousActiveCombatIds?: string[]
    wasPaused?: boolean
}

async function cleanup(page: import('@playwright/test').Page, fixture: Fixture | null) {
    await page.evaluate(
        async ({
            targetTokenId,
            companionTokenId,
            combatId,
            previousActiveCombatIds,
            wasPaused,
        }) => {
            const scene = canvas.scene as any
            // Release the layer's target-arrow ticker references before fixture deletion.
            canvas.tokens.setTargets([], { mode: 'replace' })
            const fixtureTokenIds = [targetTokenId, companionTokenId].filter(Boolean)
            if (
                Array.from(game.user.targets ?? []).some((token: any) =>
                    fixtureTokenIds.includes(token.id),
                )
            )
                throw new Error('Nachbrennen fixture remains targeted before cleanup')
            if (combatId && game.combats?.has(combatId)) await game.combats.get(combatId)?.delete()
            if (previousActiveCombatIds?.length)
                await Combat.updateDocuments(
                    previousActiveCombatIds.map((id: string) => ({ _id: id, active: true })),
                )
            if (wasPaused && !game.paused) await game.togglePause(true)
            const tokenIds = [targetTokenId, companionTokenId].filter((tokenId) =>
                scene?.tokens?.has(tokenId),
            )
            if (tokenIds.length) await scene.deleteEmbeddedDocuments('Token', tokenIds)
        },
        fixture || {},
    )
}

async function createTarget(page: import('@playwright/test').Page): Promise<Fixture> {
    const fixture = await page.evaluate(
        async ({ casterName, targetName, companionName }) => {
            const caster = game.actors.getName(casterName) as any
            const targetActor = game.actors.getName(targetName) as any
            const companionActor = game.actors.getName(companionName) as any
            const scene = canvas.scene as any
            const casterToken = canvas.tokens?.placeables?.find(
                (token: any) => token.actor?.id === caster?.id,
            )
            if (!caster || !targetActor || !companionActor || !scene || !casterToken)
                throw new Error('Nachbrennen-E2E fehlt.')

            const grid = canvas.grid.size
            const createdTokens = await scene.createEmbeddedDocuments('Token', [
                {
                    name: 'E2E Nachbrennen-Ziel',
                    actorId: targetActor.id,
                    actorLink: false,
                    x: casterToken.center.x + grid * 3 - grid / 2,
                    y: casterToken.center.y - grid / 2,
                    flags: { Ilaris: { e2eNachbrennen: true } },
                },
                {
                    name: 'E2E Nachbrennen-Begleiter',
                    actorId: companionActor.id,
                    actorLink: true,
                    x: casterToken.center.x + grid * 5 - grid / 2,
                    y: casterToken.center.y - grid / 2,
                    flags: { Ilaris: { e2eNachbrennen: true } },
                },
            ])
            const target = createdTokens.find((token: any) => token.name === 'E2E Nachbrennen-Ziel')
            const companion = createdTokens.find(
                (token: any) => token.name === 'E2E Nachbrennen-Begleiter',
            )
            if (!target || !companion)
                throw new Error('Nachbrennen-Ziel-Token wurden nicht erzeugt.')
            return { targetTokenId: target.id, companionTokenId: companion.id }
        },
        { casterName: CASTER_NAME, targetName: TARGET_NAME, companionName: COMPANION_NAME },
    )
    await page.waitForFunction((tokenId) => {
        const token = canvas.tokens?.get(tokenId)
        // Canvas collection insertion precedes asynchronous Token drawing.
        return Boolean(token?.targetArrows && token.targetPips && !token.destroyed)
    }, fixture.targetTokenId)
    await page.evaluate((tokenId) => {
        canvas.tokens?.get(tokenId)?.setTarget(true, { releaseOthers: true })
    }, fixture.targetTokenId)
    return fixture
}

async function closeScenarioApplications(page: import('@playwright/test').Page) {
    await closeOpenApplications(page)
    // The shared helper keeps core UI open. Verify scenario windows really
    // disappeared so a swallowed close failure cannot become a later click timeout.
    await expect(
        page.locator('.application.ilaris.combat-dialog, .application.ilaris.sheet'),
    ).toHaveCount(0)
}

async function showFixtureCombat(page: import('@playwright/test').Page) {
    // Casting and countercheck dialogs intentionally remain open after rolling.
    // Finish that UI step before moving to the visible combat tracker.
    await closeScenarioApplications(page)
    await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
    const tracker = page.locator('#sidebar .combat-tracker')
    const combatCount = await page.evaluate(() => game.combats?.size ?? 0)
    for (let index = 0; index < combatCount; index += 1) {
        if (await tracker.getByText('E2E Nachbrennen-Ziel').count()) break
        const previous = await page.locator('#sidebar').innerText()
        const nextCombat = page.getByRole('button', { name: 'Activate Next Combat' })
        await expect(nextCombat).toBeEnabled()
        await nextCombat.click()
        await expect.poll(() => page.locator('#sidebar').innerText()).not.toBe(previous)
    }
    await expect(tracker).toContainText('E2E Nachbrennen-Ziel')
}

test.describe('E2E-043 · Nachbrennen', () => {
    let fixture: Fixture | null = null
    let casterSnapshot: ActorDefaultSnapshot
    let companionSnapshot: ActorDefaultSnapshot
    let targetSelectionSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>>
    let damageTypesSetting: import('../../shared/fixtures/foundry').FoundrySettingSnapshot
    let targetEffectIdsBefore: string[] = []
    let diagnostics: string[] = []
    let manualEffect: { actorId: string; effectId: string } | null = null
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
        session.page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(`console: ${message.text()}`)
        })
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        await closeScenarioApplications(page)
        diagnostics = []
        await clearChatLog(page)
        await openChatSidebar(page)
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        damageTypesSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'damageTypes',
            await page.evaluate(() => {
                const types = JSON.parse(game.settings.get('Ilaris', 'damageTypes'))
                return JSON.stringify(
                    types.map((type: any) =>
                        type.value === 'FEUER'
                            ? {
                                  ...type,
                                  behavior: {
                                      ...(type.behavior || {}),
                                      elementalSideEffect: 'nachbrennen',
                                  },
                              }
                            : type,
                    ),
                )
            }),
        )
        casterSnapshot = await captureActorDefaultSnapshot(page, CASTER_NAME)
        companionSnapshot = await captureActorDefaultSnapshot(page, COMPANION_NAME)
        targetEffectIdsBefore = await page.evaluate(
            (actorName) =>
                Array.from(game.actors.getName(actorName)?.effects ?? [])
                    .map((effect: any) => effect.id)
                    .sort(),
            TARGET_NAME,
        )
        await page.evaluate(
            async ({ casterName, packId, spellName }) => {
                const caster = game.actors.getName(casterName) as any
                const spell = caster?.items.find((item: any) => item.name === spellName)
                const source = (await (game.packs?.get(packId) as any)?.getDocuments?.())?.find(
                    (item: any) => item.name === spellName,
                )
                if (!spell || !source)
                    throw new Error('Ignifaxius fehlt im E2E-Akteur oder Kompendium.')
                // Held spells spend asp_stern, not the Kreatur-only energien.asp.value.
                // Restore the published value through the captured Actor snapshot afterward.
                await caster.update({ 'system.abgeleitete.asp_stern': 20 })
                if (Number(caster.system.abgeleitete.asp_stern) !== 20)
                    throw new Error('Ignifaxius caster energy was not prepared for this test.')
                await spell.update({
                    'system.ballistic': foundry.utils.deepClone(source.system.ballistic),
                    'system.preEffects': foundry.utils.deepClone(source.system.preEffects),
                })
            },
            { casterName: CASTER_NAME, packId: SPELL_PACK, spellName: SPELL_NAME },
        )
    })

    test.afterEach(async () => {
        const page = session!.page
        const completedManualEffect = manualEffect
        manualEffect = null
        const completedFixture = fixture
        fixture = null
        await runE2ECleanups([
            { name: 'scenario applications', run: () => closeScenarioApplications(page) },
            {
                name: 'manual elemental effect',
                run: () =>
                    completedManualEffect
                        ? page.evaluate(async ({ actorId, effectId }) => {
                              const actor = game.actors?.get(actorId)
                              if (actor?.effects.get(effectId))
                                  await actor.deleteEmbeddedDocuments('ActiveEffect', [effectId])
                          }, completedManualEffect)
                        : Promise.resolve(),
            },
            {
                name: 'Nachbrennen fixture documents',
                run: async () => {
                    await cleanup(page, completedFixture)
                    if (!completedFixture) return
                    const remaining = await page.evaluate(
                        ({ targetTokenId, companionTokenId, combatId }) => ({
                            target: canvas.scene?.tokens?.has(targetTokenId) ?? false,
                            companion: canvas.scene?.tokens?.has(companionTokenId) ?? false,
                            combat: combatId ? (game.combats?.has(combatId) ?? false) : false,
                        }),
                        completedFixture,
                    )
                    expect(remaining).toEqual({ target: false, companion: false, combat: false })
                },
            },
            {
                name: 'caster Actor and Items',
                run: () => restoreActorFromDefaultSnapshot(page, casterSnapshot),
            },
            {
                name: 'linked companion Actor',
                run: () => restoreActorFromDefaultSnapshot(page, companionSnapshot),
            },
            {
                name: 'target selection setting',
                run: () => restoreFoundrySetting(page, targetSelectionSetting),
            },
            {
                name: 'damage types setting',
                run: () => restoreFoundrySetting(page, damageTypesSetting),
            },
            { name: 'chat log', run: () => clearChatLog(page) },
            {
                name: 'dice source',
                run: () => page.evaluate(() => delete (CONFIG.Dice as any).randomUniform),
            },
            { name: 'canonical E2E baseline', run: () => assertE2EBaseline(page) },
        ])
        expect(
            await page.evaluate(
                (actorName) =>
                    Array.from(game.actors.getName(actorName)?.effects ?? [])
                        .map((effect: any) => effect.id)
                        .sort(),
                TARGET_NAME,
            ),
        ).toEqual(targetEffectIdsBefore)
        expect(diagnostics).toEqual([])
    })

    test('a failed visible wound-scaled KO check creates a four-phase status and resolves once', async () => {
        const page = session!.page
        fixture = await createTarget(page)
        const woundsBeforeAttack = await page.evaluate(
            (tokenId) =>
                (canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ?? 0,
            fixture.targetTokenId,
        )
        const actorSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(actorSheet, SPELL_NAME)
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        await actorSheet.getByRole('button', { name: 'Close Window' }).click()
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await dialog.locator('[data-action="angreifen"]').click()
        await openChatSidebar(page)
        const decline = page.locator('.defend-button[data-weapon-id="no-defense"]').last()
        await expect(decline).toBeVisible({ timeout: 20000 })
        await decline.click()

        const elementalPrompt = page.locator('.chat-message .resist-button').last()
        await expect(elementalPrompt).toBeVisible({ timeout: 20000 })
        const promptData = await elementalPrompt.getAttribute('data-pre-effect-data')
        const elementalData = JSON.parse(decodeURIComponent(promptData || '{}'))
        const woundsAfterAttack = await page.evaluate(
            (tokenId) =>
                (canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ?? 0,
            fixture.targetTokenId,
        )
        const woundsFromAttack = woundsAfterAttack - woundsBeforeAttack
        expect(woundsFromAttack).toBeGreaterThanOrEqual(2)
        expect(elementalData.avoidTest).toMatchObject({
            attribut: 'KO',
            resistDifficulty: 20 + 4 * (woundsFromAttack - 2),
        })
        await elementalPrompt.click()

        const countercheck = page
            .locator('.application, .dialog')
            .filter({ hasText: /Widerstandsprobe: .*Nachbrennen/ })
            .last()
        await expect(countercheck).toBeVisible({ timeout: 20000 })
        // A FertigkeitDialog resolves through its rendered preview action, not an OK button.
        // Use the opposite deterministic roll from the successful Ignifaxius cast.
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.99
        })
        await countercheck.locator('[data-action="previewClick"]').click()
        await expect
            .poll(() =>
                page.evaluate((tokenId) => {
                    const actor = canvas.tokens?.get(tokenId)?.actor as any
                    return actor?.effects?.find((effect: any) =>
                        effect.statuses?.has?.('Nachbrennen'),
                    )?.system?.ilarisCondition?.sources?.[0]?.timing?.remaining
                }, fixture?.targetTokenId),
            )
            .toBe(4)
        await closeScenarioApplications(page)
        await page
            .locator('#sidebar')
            .screenshot({ path: 'test-results/e2e-043-nachbrennen-pending.png' })
        const woundsAfterInitialDamage = await page.evaluate((tokenId) => {
            return (canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ?? 0
        }, fixture.targetTokenId)

        const combatState = await page.evaluate(
            async ({ tokenId, companionTokenId }) => {
                const scene = canvas.scene as any
                const previousActiveCombatIds = Array.from(game.combats ?? [])
                    .filter((entry: any) => entry.active)
                    .map((entry: any) => entry.id)
                if (previousActiveCombatIds.length)
                    await Combat.updateDocuments(
                        previousActiveCombatIds.map((id) => ({ _id: id, active: false })),
                    )
                const combat = await Combat.create({
                    name: 'E2E Nachbrennen-Phasen',
                    scene: scene.id,
                    active: true,
                    round: 0,
                    turn: null,
                    flags: { Ilaris: { e2eNachbrennen: true } },
                })
                await combat.createEmbeddedDocuments('Combatant', [
                    { tokenId, initiative: 20 },
                    { tokenId: companionTokenId, initiative: 10 },
                ])
                return { combatId: combat.id, previousActiveCombatIds }
            },
            { tokenId: fixture.targetTokenId, companionTokenId: fixture.companionTokenId },
        )
        fixture.combatId = combatState.combatId
        fixture.previousActiveCombatIds = combatState.previousActiveCombatIds
        const wasPaused = await page.evaluate(async (combatId) => {
            const combat = game.combats?.get(combatId)
            if (!combat) throw new Error('Nachbrennen-Kampf fehlt.')
            const paused = game.paused
            if (paused) await game.togglePause(false)
            return paused
        }, fixture.combatId)
        fixture.wasPaused = wasPaused
        await showFixtureCombat(page)
        const combatControls = page.locator('#sidebar .combat-controls').last()
        await expect(combatControls.locator('button[data-action="startCombat"]')).toBeVisible()
        await combatControls.locator('button[data-action="startCombat"]').click()
        await expect
            .poll(() => page.evaluate((id) => game.combats?.get(id)?.round, fixture?.combatId))
            .toBe(1)
        const nextTurn = combatControls.locator('button[data-action="nextTurn"]').last()
        await expect(nextTurn).toBeVisible()
        // Four target-owned phases, interleaved with the companion's turns.
        for (let phase = 1; phase <= 4; phase += 1) {
            await nextTurn.click()
            await nextTurn.click()
            if (phase < 4)
                await expect
                    .poll(() =>
                        page.evaluate(
                            (tokenId) =>
                                (canvas.tokens?.get(tokenId)?.actor as any)?.effects
                                    ?.find((effect: any) => effect.statuses?.has?.('Nachbrennen'))
                                    ?.system?.ilarisCondition?.sources?.find(
                                        (source: any) => source.type === 'nachbrennen',
                                    )?.timing?.remaining,
                            fixture?.targetTokenId,
                        ),
                    )
                    .toBe(4 - phase)
        }
        await expect
            .poll(() => page.evaluate((id) => game.combats?.get(id)?.round, fixture?.combatId))
            .toBe(5)
        if (wasPaused) await page.evaluate(() => game.togglePause(true))
        await expect
            .poll(() =>
                page.evaluate(
                    ({ tokenId }) => {
                        const actor = canvas.tokens?.get(tokenId)?.actor as any
                        const effect = actor?.effects?.find((entry: any) =>
                            entry.statuses?.has?.('Nachbrennen'),
                        )
                        return {
                            wounds: actor?.system?.gesundheit?.wunden ?? 0,
                            pending: Boolean(effect),
                        }
                    },
                    { tokenId: fixture?.targetTokenId },
                ),
            )
            .toEqual({ wounds: woundsAfterInitialDamage + 1, pending: false })
        await openChatSidebar(page)
        await expect(
            page.locator('.chat-message').filter({ hasText: 'erleidet 1 Wunde' }).last(),
        ).toBeVisible()
        await page
            .locator('#sidebar')
            .screenshot({ path: 'test-results/e2e-043-nachbrennen-complete.png' })
    })

    for (const { id, attribute, label } of [
        { id: 'erfrieren', attribute: 'GE', label: 'Erfrieren' },
        { id: 'fesseln', attribute: 'GE', label: 'Fesseln' },
        { id: 'zurueckstossen', attribute: 'KK', label: 'Zurückstoßen' },
    ])
        test(`${label} follows one owner prompt and applies the configured outcome`, async () => {
            const page = session!.page
            await page.evaluate(
                async ({ effectId, checkAttribute }) => {
                    const types = JSON.parse(game.settings.get('Ilaris', 'damageTypes'))
                    await game.settings.set(
                        'Ilaris',
                        'damageTypes',
                        JSON.stringify(
                            types.map((type: any) =>
                                type.value === 'FEUER'
                                    ? {
                                          ...type,
                                          behavior: {
                                              ...(type.behavior || {}),
                                              elementalSideEffect: effectId,
                                              elementalSideEffectAttribute: checkAttribute,
                                          },
                                      }
                                    : type,
                            ),
                        ),
                    )
                },
                { effectId: id, checkAttribute: attribute },
            )
            fixture = await createTarget(page)
            const before = await page.evaluate((tokenId) => {
                const token = canvas.tokens?.get(tokenId) as any
                return {
                    x: token?.document?.x,
                    y: token?.document?.y,
                    exhaustion: token?.actor?.system?.gesundheit?.erschoepfung ?? 0,
                }
            }, fixture.targetTokenId)
            const actorSheet = await openActorSheet(page, CASTER_NAME)
            await openSpellDialog(actorSheet, SPELL_NAME)
            const dialog = page.locator('.application.uebernatuerlich-dialog').last()
            await expect(dialog).toBeVisible()
            await actorSheet.getByRole('button', { name: 'Close Window' }).click()
            await page.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.01
            })
            await dialog.locator('[data-action="angreifen"]').click()
            await openChatSidebar(page)
            const decline = page.locator('.defend-button[data-weapon-id="no-defense"]').last()
            await expect(decline).toBeVisible({ timeout: 20000 })
            await decline.click()
            const prompt = page.locator('.chat-message .resist-button').last()
            await expect(prompt).toBeVisible({ timeout: 20000 })
            const encoded = await prompt.getAttribute('data-pre-effect-data')
            expect(JSON.parse(decodeURIComponent(encoded || '{}'))).toMatchObject({
                elementalSideEffectIds: [id],
                avoidTest: { attribut: attribute },
            })
            await prompt.click()
            const countercheck = page
                .locator('.application, .dialog')
                .filter({ hasText: new RegExp(`Widerstandsprobe: .*${label}`) })
                .last()
            await expect(countercheck).toBeVisible({ timeout: 20000 })
            await page.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.99
            })
            await countercheck.locator('[data-action="previewClick"]').click()

            if (id === 'erfrieren') {
                await expect
                    .poll(() =>
                        page.evaluate(
                            (tokenId) =>
                                (canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit
                                    ?.erschoepfung,
                            fixture?.targetTokenId,
                        ),
                    )
                    .toBe(before.exhaustion + 1)
            } else if (id === 'fesseln') {
                await expect
                    .poll(() =>
                        page.evaluate(
                            (tokenId) =>
                                (canvas.tokens?.get(tokenId)?.actor as any)?.effects?.find(
                                    (effect: any) => effect.flags?.ilaris?.markerId === 'gefesselt',
                                )?.system?.ilarisTiming?.remaining,
                            fixture?.targetTokenId,
                        ),
                    )
                    .toBe(4)
                const combatState = await page.evaluate(
                    async ({ tokenId, companionTokenId }) => {
                        const previousActiveCombatIds = Array.from(game.combats ?? [])
                            .filter((entry: any) => entry.active)
                            .map((entry: any) => entry.id)
                        if (previousActiveCombatIds.length)
                            await Combat.updateDocuments(
                                previousActiveCombatIds.map((combatId) => ({
                                    _id: combatId,
                                    active: false,
                                })),
                            )
                        const combat = await Combat.create({
                            name: 'E2E Fesseln-Phasen',
                            scene: canvas.scene?.id,
                            active: true,
                            round: 0,
                            turn: null,
                            flags: { Ilaris: { e2eNachbrennen: true } },
                        })
                        await combat.createEmbeddedDocuments('Combatant', [
                            { tokenId, initiative: 20 },
                            { tokenId: companionTokenId, initiative: 10 },
                        ])
                        return { combatId: combat.id, previousActiveCombatIds }
                    },
                    { tokenId: fixture.targetTokenId, companionTokenId: fixture.companionTokenId },
                )
                fixture.combatId = combatState.combatId
                fixture.previousActiveCombatIds = combatState.previousActiveCombatIds
                const wasPaused = await page.evaluate(async () => {
                    const paused = game.paused
                    if (paused) await game.togglePause(false)
                    return paused
                })
                fixture.wasPaused = wasPaused
                await showFixtureCombat(page)
                const combatControls = page.locator('#sidebar .combat-controls').last()
                await combatControls.locator('button[data-action="startCombat"]').click()
                const nextTurn = combatControls.locator('button[data-action="nextTurn"]').last()
                await expect(nextTurn).toBeVisible()
                for (let phase = 1; phase <= 4; phase += 1) {
                    await nextTurn.click()
                    await nextTurn.click()
                    if (phase < 4)
                        await expect
                            .poll(() =>
                                page.evaluate(
                                    (tokenId) =>
                                        (canvas.tokens?.get(tokenId)?.actor as any)?.effects?.find(
                                            (effect: any) =>
                                                effect.flags?.ilaris?.markerId === 'gefesselt',
                                        )?.system?.ilarisTiming?.remaining,
                                    fixture?.targetTokenId,
                                ),
                            )
                            .toBe(4 - phase)
                }
                if (wasPaused) await page.evaluate(() => game.togglePause(true))
                await expect
                    .poll(() =>
                        page.evaluate(
                            (tokenId) =>
                                (canvas.tokens?.get(tokenId)?.actor as any)?.effects?.some(
                                    (effect: any) => effect.flags?.ilaris?.markerId === 'gefesselt',
                                ) ?? false,
                            fixture.targetTokenId,
                        ),
                    )
                    .toBe(false)
            } else {
                await expect(
                    page
                        .locator('.chat-message')
                        .filter({ hasText: '4 Schritt zurückgeworfen' })
                        .last(),
                ).toBeVisible()
                const after = await page.evaluate((tokenId) => {
                    const token = canvas.tokens?.get(tokenId) as any
                    return { x: token?.document?.x, y: token?.document?.y }
                }, fixture.targetTokenId)
                expect(after).toEqual({ x: before.x, y: before.y })
            }
            await closeScenarioApplications(page)
            await page
                .locator('#sidebar')
                .screenshot({ path: `test-results/e2e-043-${id}-outcome.png` })
        })

    test('the existing effect-row delete control extinguishes only Nachbrennen', async () => {
        const page = session!.page
        fixture = await createTarget(page)
        const state = await page.evaluate(async (targetName) => {
            const actor = game.actors?.getName(targetName) as any
            if (!actor) throw new Error('Nachbrennen-Ziel für das Löschen fehlt.')
            const { addConditionSource } =
                await import('/systems/Ilaris/scripts/effects/status-conditions.js')
            const effect = await addConditionSource(actor, 'Nachbrennen', {
                id: 'e2e-nachbrennen-pending',
                type: 'nachbrennen',
                timing: { durationType: 'ownerTurns', expiresOn: 'turnStart', remaining: 4 },
            })
            await addConditionSource(actor, 'Nachbrennen', { id: 'e2e-unrelated', type: 'manual' })
            actor.sheet.render(true)
            return {
                actorId: actor.id,
                effectId: effect.id,
                wounds: actor.system.gesundheit.wunden,
            }
        }, TARGET_NAME)
        manualEffect = { actorId: state.actorId, effectId: state.effectId }
        const targetSheet = page
            .locator('.application, .window-app')
            .filter({ hasText: TARGET_NAME })
            .last()
        await expect(targetSheet).toBeVisible()
        await targetSheet.locator('nav [data-tab="effekte"]').click()
        await expect(targetSheet.locator(`tr[data-itemid="${state.effectId}"]`)).toContainText(
            'Noch 4 eigene Züge',
        )
        await expect(targetSheet.locator(`tr[data-itemid="${state.effectId}"]`)).toContainText(
            '1 Wunde',
        )
        const deleteControl = targetSheet.locator(
            `[data-action="itemDelete"][data-itemclass="effect"][data-itemid="${state.effectId}"]`,
        )
        await expect(deleteControl).toBeVisible()
        await targetSheet.screenshot({ path: 'test-results/e2e-043-nachbrennen-extinguish.png' })
        await deleteControl.click()
        await expect
            .poll(() =>
                page.evaluate((actorId) => {
                    const effect = (game.actors?.get(actorId) as any)?.effects?.find((entry: any) =>
                        entry.statuses?.has?.('Nachbrennen'),
                    )
                    return (
                        effect?.system?.ilarisCondition?.sources?.map(
                            (source: any) => source.type,
                        ) ?? []
                    )
                }, state.actorId),
            )
            .toEqual(['manual'])
        const woundsAfterPhases = await page.evaluate(async (actorId) => {
            const actor = game.actors?.get(actorId) as any
            const { reduceConditionSourcesForCombatant } =
                await import('/systems/Ilaris/scripts/effects/status-conditions.js')
            for (let phase = 0; phase < 4; phase += 1)
                await reduceConditionSourcesForCombatant({ actor }, 'turnStart')
            return actor.system.gesundheit.wunden
        }, state.actorId)
        expect(woundsAfterPhases).toBe(state.wounds)
    })
})
