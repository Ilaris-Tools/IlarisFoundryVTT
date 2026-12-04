/** E2E-038 - Structured spell-zone resolution and persistent scene duration. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline, E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    captureDiceRandomUniform,
    clickResistButton,
    clearChatLog,
    clearTestOwnedSceneDocuments,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openChatSidebar,
    openSpellDialog,
    openItemSheet,
    restoreFoundrySetting,
    restoreDiceRandomUniform,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'

async function clearE2EZoneDocuments(page: import('@playwright/test').Page) {
    const regionIds = await page.evaluate(async () => {
        const scene = canvas.scene
        const ids = Array.from(scene?.regions ?? [])
            .filter((region: any) => region.flags?.Ilaris?.e2eZone === true)
            .map((region: any) => region.id)
        if (ids.length && scene) await scene.deleteEmbeddedDocuments('Region', ids)
        return ids
    })
    if (regionIds.length) {
        // deleteRegion hooks are asynchronous. Keep synthetic Actor parents alive
        // until effects owned by these exact Regions have finished being deleted.
        await page.waitForFunction((deletedIds) => {
            const actors = [
                ...Array.from(game.actors ?? []),
                ...Array.from(canvas.scene?.tokens ?? []).map((token: any) => token.actor),
            ]
            return actors.every((actor: any) =>
                Array.from(actor?.effects ?? []).every(
                    (effect: any) =>
                        !effect.flags?.ilaris?.passiveZone ||
                        !deletedIds.includes(effect.flags?.ilaris?.zoneRegionId),
                ),
            )
        }, regionIds)
    }
    await clearTestOwnedSceneDocuments(page, 'Ilaris', 'e2eZone')
}

async function deleteTemporaryWorldItem(page: import('@playwright/test').Page, id: string) {
    await runE2ECleanups([
        {
            name: `close item ${id}`,
            run: () =>
                page.evaluate(async (itemId) => {
                    await game.items.get(itemId)?.sheet?.close()
                }, id),
        },
        {
            name: `delete item ${id}`,
            run: () =>
                page.evaluate(async (itemId) => {
                    const item = game.items.get(itemId)
                    if (item) await item.delete()
                    if (game.items.has(itemId))
                        throw new Error(`Item ${itemId} remains after cleanup`)
                }, id),
        },
    ])
}

test.describe('E2E-038 · Spell zone lifecycle', () => {
    let templateDeprecations: string[] = []
    let runtimeDiagnostics: string[] = []
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let sessionBrowser: import('@playwright/test').Browser | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        sessionBrowser = browser
        // Console listener einmalig pro Session (nicht pro Test, sonst stapeln sie sich).
        session.page.on('console', (message) => {
            const text = message.text()
            if (['warning', 'error'].includes(message.type()))
                runtimeDiagnostics.push(`${message.type()}: ${text}`)
            if (
                /MeasuredTemplate|Scene#templates|MEASURED_TEMPLATE_TYPES|core\.gridTemplates/.test(
                    text,
                )
            )
                templateDeprecations.push(text)
        })
        session.page.on('pageerror', (error) =>
            runtimeDiagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
    })

    test.afterAll(() => {
        session?.close()
    })

    test.beforeEach(async () => {
        const page = session!.page
        await assertE2EBaseline(page)
        templateDeprecations = []
        runtimeDiagnostics = []
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page).catch(() => {})
        // A failed or externally terminated earlier run may not reach afterEach.
        // The isolated E2E world must therefore start without stale Ilaris zones.
        await clearE2EZoneDocuments(page)
        await clearChatLog(page)
    })

    test.afterEach(async ({}, testInfo) => {
        const page = session!.page
        await runE2ECleanups([
            { name: 'remove zone documents', run: () => clearE2EZoneDocuments(page) },
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            { name: 'clear chat', run: () => clearChatLog(page) },
            { name: 'template deprecations', run: () => expect(templateDeprecations).toEqual([]) },
            {
                name: 'runtime diagnostics',
                run: async () => {
                    const warnings = runtimeDiagnostics
                        .filter((diagnostic) => diagnostic.startsWith('warning: '))
                        .map((diagnostic) => diagnostic.replace(/^warning: /, ''))
                    const classified = classifyUIRuntimeDiagnostics(warnings)
                    await testInfo.attach('accepted-runtime-diagnostics', {
                        body: JSON.stringify(classified.accepted, null, 2),
                        contentType: 'application/json',
                    })
                    expect([
                        ...runtimeDiagnostics.filter(
                            (diagnostic) => !diagnostic.startsWith('warning: '),
                        ),
                        ...classified.unexpected,
                    ]).toEqual([])
                },
            },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
    })

    test('zone authoring reveals applicable fields and preserves inactive alternatives', async ({}, testInfo) => {
        const page = session!.page
        const name = 'E2E-038 Zonenprofil-Editor'
        const itemId = await page.evaluate(async (name) => {
            const item = await Item.create({
                name,
                type: 'zauber',
                system: {
                    zone: {
                        shape: 'cone',
                        distance: 8,
                        angle: 60,
                        width: 3,
                        placement: { anchor: 'free', range: 16 },
                        lifecycle: 'persistent',
                        duration: { source: 'fixed', remaining: 7, attribute: 'MU' },
                        trigger: { onEnter: true },
                        movementResistance: { enabled: false, attribut: 'KK' },
                    },
                    spellModifications: [
                        {
                            id: 'zone-form-key',
                            name: 'Kreisform',
                            group: '',
                            effectMode: 'inherit',
                            zone: {
                                shape: 'cone',
                                angle: 45,
                                width: 2,
                                lifecycle: 'persistent',
                                duration: { source: 'fixed', remaining: 9, attribute: 'KL' },
                                movementResistance: { enabled: false },
                            },
                            preEffects: [],
                        },
                    ],
                },
            })
            if (!item?.id) throw new Error('Failed to create zone editor fixture')
            return item.id
        }, name)
        try {
            const itemWindow = await openItemSheet(page, name)
            const zone = itemWindow.locator('.zone-card')
            await expect(zone.locator('input[name="system.zone.angle"]')).toBeVisible()
            await expect(zone.locator('input[name="system.zone.width"]')).toHaveCount(0)
            await expect(zone.locator('input[name="system.zone.duration.remaining"]')).toHaveValue(
                '7',
            )
            await expect(zone.locator('select[name="system.zone.duration.attribute"]')).toHaveCount(
                0,
            )
            await zone.locator('select[name="system.zone.shape"]').selectOption('rectangle')
            await expect(zone.locator('input[name="system.zone.width"]')).toHaveValue('3')
            await expect(zone.locator('input[name="system.zone.angle"]')).toHaveCount(0)
            await zone.locator('select[name="system.zone.lifecycle"]').selectOption('instant')
            await expect(zone.locator('.zone-duration-group')).toHaveCount(0)
            await zone.locator('select[name="system.zone.lifecycle"]').selectOption('persistent')
            await expect(zone.locator('input[name="system.zone.duration.remaining"]')).toHaveValue(
                '7',
            )
            await zone
                .locator('select[name="system.zone.duration.source"]')
                .selectOption('casterAttribute')
            await expect(zone.locator('select[name="system.zone.duration.attribute"]')).toHaveValue(
                'MU',
            )
            await expect(zone.locator('input[name="system.zone.duration.remaining"]')).toHaveCount(
                0,
            )
            await zone.locator('select[name="system.zone.duration.source"]').selectOption('fixed')
            await expect(zone.locator('input[name="system.zone.duration.remaining"]')).toHaveValue(
                '7',
            )
            await zone.locator('input[name="system.zone.movementResistance.enabled"]').check()
            const difficulty = zone.locator(
                'input[name="system.zone.movementResistance.resistDifficulty"]',
            )
            await expect(difficulty).toHaveValue('12')
            await difficulty.fill('17')
            await difficulty.dispatchEvent('change')
            await expect
                .poll(() =>
                    page.evaluate(
                        (id) =>
                            (game.items.get(id) as any)?.system.zone.movementResistance
                                .resistDifficulty,
                        itemId,
                    ),
                )
                .toBe(17)
            await zone.locator('input[name="system.zone.movementResistance.enabled"]').uncheck()
            await expect(difficulty).toHaveCount(0)
            await zone.locator('input[name="system.zone.movementResistance.enabled"]').check()
            await expect(difficulty).toHaveValue('17')
            await expect(zone.locator('.zone-movement-resistance .hint')).toContainText(
                'bei Misserfolg wird die Bewegung gestoppt',
            )
            await expect(zone.locator('[data-tooltip*="<div"]')).toHaveCount(0)
            expect(
                await zone.evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
            ).toBe(true)
            await itemWindow.screenshot({ path: testInfo.outputPath('zone-profile-editor.png') })
            await itemWindow.locator('.modifications-area > summary').click()
            const form = itemWindow.locator('.spell-modification-card')
            await expect(form.locator('input[name$=".zone.angle"]')).toHaveValue('45')
            await form.locator('select[name$=".zone.shape"]').selectOption('rectangle')
            await expect(form.locator('input[name$=".zone.width"]')).toHaveValue('2')
            await expect(itemWindow.locator('.modifications-area')).toHaveAttribute('open', '')
            await expect(form.locator('input[name$=".zone.width"]')).toBeVisible()
            await expect(form.locator('input[name$=".zone.angle"]')).toHaveCount(0)
            await expect(form.locator('select[name$=".zone.duration.source"]')).toBeVisible()
            await form
                .locator('select[name$=".zone.duration.source"]')
                .selectOption('casterAttribute')
            await expect(form.locator('select[name$=".zone.duration.attribute"]')).toHaveValue('KL')
            await expect(itemWindow.locator('.modifications-area')).toHaveAttribute('open', '')
            await expect(form.locator('select[name$=".zone.duration.attribute"]')).toBeVisible()
            await expect(form.locator('input[name$=".zone.duration.remaining"]')).toHaveCount(0)
            await itemWindow.screenshot({
                path: testInfo.outputPath('structured-zone-profile-editor.png'),
            })
            await page.evaluate((id) => game.items.get(id)?.sheet?.close(), itemId)
            const reopened = await openItemSheet(page, name)
            await expect(reopened.locator('input[name="system.zone.width"]')).toHaveValue('3')
            await reopened.locator('select[name="system.zone.shape"]').selectOption('cone')
            await expect(reopened.locator('input[name="system.zone.angle"]')).toHaveValue('60')
            await expect(
                reopened.locator('input[name="system.zone.movementResistance.resistDifficulty"]'),
            ).toHaveValue('17')
            const saved = await page.evaluate(
                (id) => (game.items.get(id) as any)?.system.zone,
                itemId,
            )
            expect(saved).toMatchObject({
                width: 3,
                angle: 60,
                duration: { remaining: 7, attribute: 'MU' },
                movementResistance: { enabled: true, resistDifficulty: 17 },
            })
        } finally {
            await deleteTemporaryWorldItem(page, itemId)
        }
    })

    test('resolves the cone, circular form, and non-zone Faxius form', async () => {
        const page = session!.page
        const result = await page.evaluate(async (packId) => {
            const pack = game.packs?.get(packId)
            const spell = (await pack?.getDocuments())?.find(
                (entry: any) => entry.name === 'Tlalucs Odem Pestgestank',
            )
            if (!spell) throw new Error('Tlalucs Odem Pestgestank fehlt.')
            const { resolveSpellModificationContext } =
                await import('/systems/Ilaris/scripts/items/data/spell-modifications.js')
            return {
                base: resolveSpellModificationContext(spell, []).zone,
                sphere: resolveSpellModificationContext(spell, ['miasmasphaero']).zone,
                faxius: resolveSpellModificationContext(spell, ['miasmafaxius']).zone,
            }
        }, SPELL_PACK)

        expect(result.base).toMatchObject({ shape: 'cone', distance: 8, angle: 45 })
        expect(result.sphere).toMatchObject({
            shape: 'circle',
            placement: { anchor: 'caster', pivot: 'center' },
        })
        expect(result.faxius).toBeNull()
    })

    test('resolves Aeolitus forms and snapshots Langer Atem KO into the created Region', async () => {
        const page = session!.page
        const result = await page.evaluate(
            async ({ actorName, packId }) => {
                const actor = game.actors?.getName(actorName) as any
                const scene = canvas.scene as any
                const pack = game.packs?.get(packId)
                const spell = (await pack?.getDocuments())?.find(
                    (entry: any) => entry.name === 'Aeolitus Windgebraus',
                ) as any
                if (!actor || !scene || !spell)
                    throw new Error('Aeolitus, HatAlles oder Szene fehlt.')
                const { resolveSpellModificationContext } =
                    await import('/systems/Ilaris/scripts/items/data/spell-modifications.js')
                const { createZoneRegionData } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                const { createPersistentZone } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
                const langerAtem = resolveSpellModificationContext(spell, ['langer-atem'])
                const sturm = resolveSpellModificationContext(spell, ['sturm'])
                if (!langerAtem.valid || !langerAtem.zone)
                    throw new Error(langerAtem.errors.join(' ') || 'Langer Atem ist ungültig.')
                const regionData = createZoneRegionData(
                    langerAtem.zone,
                    {
                        x: canvas.dimensions.sceneX + canvas.grid.size * 10,
                        y: canvas.dimensions.sceneY + canvas.grid.size * 10,
                        direction: 0,
                    },
                    { flags: { Ilaris: { e2eZone: true } } },
                )
                const region = await createPersistentZone({
                    scene,
                    regionData,
                    dialog: {
                        item: spell,
                        actor,
                        zoneCasterTokenId: '',
                        armedInputValues: {},
                        maneuverDurationBonus: 0,
                        maechtigeMagieQs: 0,
                        getSelectedSpellModificationId: () => 'langer-atem',
                    },
                    zone: langerAtem.zone,
                    preEffects: langerAtem.preEffects,
                })
                const zone = region?.flags?.Ilaris?.zone as any
                return {
                    base: resolveSpellModificationContext(spell, []).zone,
                    langerAtem: langerAtem.zone,
                    sturmSideEffects: sturm.preEffects[0]?.elementalSideEffectIds,
                    sturmLegacyFailure: sturm.preEffects[0]?.resistanceOutcomes?.failure,
                    casterKO: actor.system.attribute.KO.wert,
                    remaining: zone?.remaining,
                    originalValue: zone?.originalValue,
                    duration: zone?.profile?.duration,
                }
            },
            { actorName: ACTOR_NAME, packId: SPELL_PACK },
        )

        expect(result.base).toMatchObject({ shape: 'cone', distance: 16, angle: 45 })
        expect(result.langerAtem).toMatchObject({
            lifecycle: 'persistent',
            duration: { source: 'casterAttribute', attribute: 'KO' },
            trigger: { triggerOnCreate: true, onEnter: true, onRoundStart: true },
        })
        expect(result.remaining).toBe(result.casterKO)
        expect(result.originalValue).toBe(result.casterKO)
        expect(result.duration).toEqual({
            type: 'sceneRounds',
            remaining: result.casterKO,
            originalValue: result.casterKO,
        })
        expect(result.sturmSideEffects).toEqual(['niederschmettern', 'zurueckstossen'])
        expect(result.sturmLegacyFailure).toBeUndefined()
    })

    test('Aeolitus base and Sturm resolve explicit ids after one visible failed target check', async () => {
        const page = session!.page
        const ids = await page.evaluate(async () => {
            const scene = canvas.scene as any
            const target = game.actors?.getName('Testlauf-Held') as any
            if (!scene || !target) throw new Error('Aeolitus-Testziel fehlt.')
            const tokens = await scene.createEmbeddedDocuments('Token', [
                {
                    name: 'E2E Aeolitus Basisziel',
                    actorId: target.id,
                    actorLink: false,
                    x: canvas.dimensions.sceneX + canvas.grid.size * 5,
                    y: canvas.dimensions.sceneY + canvas.grid.size * 5,
                    flags: { Ilaris: { e2eZone: true } },
                },
                {
                    name: 'E2E Aeolitus Sturmziel',
                    actorId: target.id,
                    actorLink: false,
                    x: canvas.dimensions.sceneX + canvas.grid.size * 7,
                    y: canvas.dimensions.sceneY + canvas.grid.size * 5,
                    flags: { Ilaris: { e2eZone: true } },
                },
            ])
            for (const token of tokens) await token.actor.update({ 'system.gesundheit.wunden': 6 })
            return tokens.map((token: any) => token.id)
        })
        try {
            for (const [index, formIds] of [[], ['sturm']].entries()) {
                const promptCountBefore = await page.locator('.chat-message .resist-button').count()
                await page.evaluate(
                    async ({ tokenId, selectedForms }) => {
                        const caster = game.actors?.getName('HatAlles') as any
                        const token = canvas.tokens?.get(tokenId) as any
                        const spell = (
                            await game.packs
                                ?.get('Ilaris.zauberspruche-und-rituale')
                                ?.getDocuments()
                        )?.find((entry: any) => entry.name === 'Aeolitus Windgebraus') as any
                        if (!caster || !token?.actor || !spell)
                            throw new Error('Aeolitus-Fixture fehlt.')
                        const { resolveSpellModificationContext } =
                            await import('/systems/Ilaris/scripts/items/data/spell-modifications.js')
                        const { applyPreEffects } =
                            await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                        const form = resolveSpellModificationContext(spell, selectedForms)
                        if (!form.valid) throw new Error(form.errors.join(' '))
                        await applyPreEffects(
                            { success: true, roll: { total: 16 } },
                            {
                                item: spell,
                                actor: caster,
                                speaker: ChatMessage.getSpeaker({ actor: caster }),
                                maneuverDurationBonus: 0,
                                maechtigeMagieQs: 0,
                            },
                            {},
                            {
                                sourceItem: spell,
                                sourceActor: caster,
                                preEffects: form.preEffects,
                                targets: [{ actorId: token.actor.id, tokenId, actorLink: false }],
                            },
                        )
                    },
                    { tokenId: ids[index], selectedForms: formIds },
                )
                await openChatSidebar(page)
                await expect(page.locator('.chat-message .resist-button')).toHaveCount(
                    promptCountBefore + 1,
                )
                const prompt = page.locator('.chat-message .resist-button').last()
                await expect(prompt).toBeVisible()
                const promptCard = prompt.locator('..')
                await expect(promptCard.locator('.ilaris-resist-failure')).toContainText(
                    'Niederschmettern',
                )
                if (index === 0) {
                    await expect(promptCard.locator('.ilaris-resist-failure')).not.toContainText(
                        'Zurückstoßen',
                    )
                } else {
                    await expect(promptCard.locator('.ilaris-resist-failure')).toContainText(
                        'Zurückstoßen',
                    )
                    await expect(promptCard.locator('.ilaris-resist-failure')).toContainText(
                        'manuell',
                    )
                }
                const serialized = JSON.parse(
                    decodeURIComponent((await prompt.getAttribute('data-pre-effect-data')) || '{}'),
                )
                expect(serialized.elementalSideEffectIds).toEqual(
                    index === 0 ? ['niederschmettern'] : ['niederschmettern', 'zurueckstossen'],
                )
                expect(serialized.avoidTest).toMatchObject({ attribut: 'KK', resistDifficulty: 16 })
                await clickResistButton(page)
                const countercheck = page
                    .locator('.application, .dialog')
                    .filter({ hasText: /Widerstandsprobe: .*Aeolitus/ })
                    .last()
                await expect(countercheck).toBeVisible()
                await page.evaluate(() => {
                    ;(CONFIG.Dice as any).randomUniform = () => 0.99
                })
                await countercheck.locator('[data-action="previewClick"]').click()
                const outcome = page.locator('.chat-message .ilaris-resist-result').last()
                await expect(outcome).toContainText('misslungen')
                await expect(outcome).toContainText('Niederschmettern')
                await expect
                    .poll(() =>
                        page.evaluate(
                            (tokenId) =>
                                (canvas.tokens?.get(tokenId)?.actor as any)?.effects
                                    ?.find((effect: any) => effect.statuses?.has?.('Position4'))
                                    ?.system?.ilarisCondition?.sources?.filter(
                                        (source: any) => source.type === 'elementalSideEffect',
                                    ).length ?? 0,
                            ids[index],
                        ),
                    )
                    .toBe(1)
                if (index === 1)
                    await expect(
                        page
                            .locator('.chat-message')
                            .filter({ hasText: '4 Schritt zurückgeworfen' }),
                    ).toHaveCount(1)
            }
            await page
                .locator('#sidebar')
                .screenshot({ path: 'test-results/e2e-038-aeolitus-elemental-outcomes.png' })
        } finally {
            await page.evaluate(async (tokenIds) => {
                const existing = tokenIds.filter((id: string) => canvas.scene?.tokens?.has(id))
                if (existing.length) await canvas.scene.deleteEmbeddedDocuments('Token', existing)
            }, ids)
        }
    })

    test('the player owner rolls the Aeolitus elemental countercheck', async () => {
        const page = session!.page
        const playerContext = await sessionBrowser!.newContext()
        const playerPage = await playerContext.newPage()
        let targetTokenId: string | undefined
        try {
            await loginAndJoinWorld(playerPage, {
                ...foundryConfig,
                username: E2E_BASELINE.users.player,
            })
            await captureDiceRandomUniform(playerPage)
            await openChatSidebar(playerPage)
            targetTokenId = await page.evaluate(async (targetName) => {
                const target = game.actors?.getName(targetName) as any
                if (!target) throw new Error('Aeolitus-Spielerziel fehlt.')
                const [token] = await canvas.scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Aeolitus Spielerziel',
                        actorId: target.id,
                        actorLink: false,
                        x: canvas.dimensions.sceneX + canvas.grid.size * 9,
                        y: canvas.dimensions.sceneY + canvas.grid.size * 5,
                        flags: { Ilaris: { e2eZone: true } },
                    },
                ])
                return token.id
            }, E2E_BASELINE.ownership.actor)
            await page.evaluate(async (tokenId) => {
                const token = canvas.tokens?.get(tokenId) as any
                const caster = game.actors?.getName('HatAlles') as any
                const spell = (
                    await game.packs?.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
                )?.find((entry: any) => entry.name === 'Aeolitus Windgebraus') as any
                if (!token?.actor || !caster || !spell) throw new Error('Aeolitus-Fixture fehlt.')
                const { applyPreEffects } =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                await applyPreEffects(
                    { success: true, roll: { total: 16 } },
                    {
                        item: spell,
                        actor: caster,
                        speaker: ChatMessage.getSpeaker({ actor: caster }),
                        maneuverDurationBonus: 0,
                        maechtigeMagieQs: 0,
                    },
                    {},
                    {
                        sourceItem: spell,
                        sourceActor: caster,
                        preEffects: spell.system.preEffects,
                        targets: [{ actorId: token.actor.id, tokenId: token.id, actorLink: false }],
                    },
                )
            }, targetTokenId)
            const playerPrompt = playerPage.locator('.chat-message .resist-button').last()
            await expect(playerPrompt).toBeVisible({ timeout: 15000 })
            const prompt = JSON.parse(
                decodeURIComponent(
                    (await playerPrompt.getAttribute('data-pre-effect-data')) || '{}',
                ),
            )
            expect(prompt.elementalSideEffectIds).toEqual(['niederschmettern'])
            await clickResistButton(playerPage)
            const countercheck = playerPage.locator('.application.fertigkeit-dialog').last()
            await expect(countercheck).toBeVisible()
            await countercheck.screenshot({
                path: 'test-results/e2e-038-aeolitus-player-countercheck.png',
            })
            await playerPage.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.99
            })
            await countercheck.locator('[data-action="previewClick"]').click()
            await expect
                .poll(() =>
                    page.evaluate(
                        (tokenId) =>
                            (canvas.tokens?.get(tokenId)?.actor as any)?.effects?.some(
                                (effect: any) =>
                                    effect.statuses?.has?.('Position4') &&
                                    effect.system?.ilarisCondition?.sources?.some(
                                        (source: any) => source.type === 'elementalSideEffect',
                                    ),
                            ) ?? false,
                        targetTokenId,
                    ),
                )
                .toBe(true)
        } finally {
            await runE2ECleanups([
                {
                    name: 'restore player dice source',
                    run: () => restoreDiceRandomUniform(playerPage),
                },
                { name: 'close player applications', run: () => closeOpenApplications(playerPage) },
                { name: 'close player context', run: () => playerContext.close() },
                {
                    name: 'remove target token',
                    run: () =>
                        targetTokenId
                            ? page.evaluate(async (tokenId) => {
                                  if (canvas.scene?.tokens?.has(tokenId))
                                      await canvas.scene.deleteEmbeddedDocuments('Token', [tokenId])
                              }, targetTokenId)
                            : Promise.resolve(),
                },
            ])
        }
    })

    test('renders Aeolitus Zone authoring controls in the concrete sheet order', async () => {
        const page = session!.page
        const itemId = await page.evaluate(async (packId) => {
            const pack = game.packs?.get(packId)
            const source = (await pack?.getDocuments())?.find(
                (entry: any) => entry.name === 'Aeolitus Windgebraus',
            ) as any
            if (!source) throw new Error('Aeolitus Windgebraus fehlt.')
            const data = source.toObject()
            delete data._id
            data.name = 'E2E Aeolitus-Autorenschaft'
            const [item] = await Item.createDocuments([data])
            item.sheet.render(true)
            return item.id
        }, SPELL_PACK)
        const itemWindow = page
            .locator('.window-app, .application')
            .filter({ hasText: 'E2E Aeolitus-Autorenschaft' })
            .last()

        try {
            await expect(itemWindow).toBeVisible({ timeout: 15000 })
            const baseZoneCard = itemWindow.locator('.automation-area .zone-card')
            const formEditor = itemWindow.locator('.spell-modification-editor')
            const preEffects = itemWindow.locator('.pre-effects-section')
            expect(await itemWindow.locator('.sheet-area > summary').allTextContents()).toEqual([
                'Regeltext',
                'Automatisierung',
                'Strukturierte Zaubermodifikationen',
                'Erweitert',
            ])
            await itemWindow.locator('.modifications-area > summary').click()
            await expect(baseZoneCard).toBeVisible()
            await expect(formEditor).toBeVisible()
            await expect(preEffects).toBeVisible()
            await expect(baseZoneCard.locator('select[name="system.zone.lifecycle"]')).toHaveValue(
                'instant',
            )
            // Instant base zones have no duration authoring; Langer Atem remains persistent.
            await expect(
                baseZoneCard.locator('select[name="system.zone.duration.source"]'),
            ).toHaveCount(0)
            await expect(formEditor.locator('select[name$=".zone.duration.source"]')).toHaveCount(1)
            await expect(formEditor.locator('select[name$=".zone.duration.source"]')).toBeVisible()
            await expect(
                formEditor.locator('select[name$=".zone.duration.attribute"]'),
            ).toHaveValue('KO')

            const failure = preEffects.locator('.outcome-payload[data-outcome="failure"]').first()
            await failure.locator('input[name$=".resistanceOutcomes.failure.enabled"]').check()
            await expect(failure.getByText('Zurückstoßen (Spielleitung)')).toBeVisible()
            await itemWindow.screenshot({ path: 'test-results/aeolitus-zone-authoring-light.png' })

            const uiConfig = await page.evaluate(() =>
                foundry.utils.deepClone(game.settings.get('core', 'uiConfig')),
            )
            try {
                await page.evaluate(async (config) => {
                    await game.settings.set('core', 'uiConfig', {
                        ...config,
                        colorScheme: { ...(config.colorScheme ?? {}), applications: 'dark' },
                    })
                }, uiConfig)
                await expect(page.locator('body.theme-dark')).toBeVisible()
                await itemWindow.screenshot({
                    path: 'test-results/aeolitus-zone-authoring-dark.png',
                })
            } finally {
                await page.evaluate(
                    (config) => game.settings.set('core', 'uiConfig', config),
                    uiConfig,
                )
            }
        } finally {
            await deleteTemporaryWorldItem(page, itemId)
        }
    })

    test('toggling a spell-modification resistance checkbox does not add a pre-effect', async () => {
        const page = session!.page
        const itemId = await page.evaluate(async (packId) => {
            const pack = game.packs?.get(packId)
            const source = (await pack?.getDocuments())?.find(
                (entry: any) => entry.name === 'Aeolitus Windgebraus',
            ) as any
            if (!source) throw new Error('Aeolitus Windgebraus fehlt.')
            const data = source.toObject()
            delete data._id
            data.name = 'E2E Aeolitus-Widerstandsprobe'
            const [item] = await Item.createDocuments([data])
            item.sheet.render(true)
            return item.id
        }, SPELL_PACK)
        const itemWindow = page
            .locator('.window-app, .application')
            .filter({ hasText: 'E2E Aeolitus-Widerstandsprobe' })
            .last()

        try {
            await expect(itemWindow).toBeVisible({ timeout: 15000 })
            const formEditor = itemWindow.locator('.spell-modification-editor')
            await itemWindow.locator('.modifications-area > summary').click()
            await expect(formEditor).toBeVisible()

            const preEffectCards = formEditor.locator('.pre-effect-card')
            const initialCount = await preEffectCards.count()
            expect(initialCount).toBeGreaterThan(0)

            const magicResistance = formEditor
                .locator('input[name$=".profile.magicResistance.enabled"]')
                .first()
            await expect(magicResistance).toBeVisible()
            await magicResistance.check()
            await expect(preEffectCards).toHaveCount(initialCount)

            await page.waitForFunction(
                (id) => {
                    const item = game.items.get(id) as any
                    const mods = Array.isArray(item?.system?.spellModifications)
                        ? item.system.spellModifications
                        : Object.values(item?.system?.spellModifications ?? {})
                    const form = mods.find((entry: any) => entry?.id === 'sturm')
                    return Array.isArray(form?.preEffects) && form.preEffects.length === 1
                },
                itemId,
                { timeout: 10000 },
            )
        } finally {
            await deleteTemporaryWorldItem(page, itemId)
        }
    })

    test('resolves a placed Pestgestank cone against only its contained token', async () => {
        const page = session!.page
        let created: {
            regionId: string
            tokenIds: string[]
            insideId: string
            outsideId: string
        } | null = null
        try {
            created = await page.evaluate(async (actorName) => {
                const actor = game.actors?.getName(actorName) as any
                const scene = canvas.scene as any
                const gridSize = canvas.grid.size
                if (!actor || !scene || !gridSize) throw new Error('Akteur, Szene oder Grid fehlt.')
                const origin = {
                    x: canvas.dimensions.sceneX + gridSize * 6,
                    y: canvas.dimensions.sceneY + gridSize * 6,
                }
                const createdTokens = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Zonen-Ziel innen',
                        actorId: actor.id,
                        x: origin.x + gridSize * 2 - gridSize / 2,
                        y: origin.y - gridSize / 2,
                        flags: { Ilaris: { e2eZone: true } },
                    },
                    {
                        name: 'E2E Zonen-Ziel außen',
                        actorId: actor.id,
                        x: origin.x - gridSize * 3 - gridSize / 2,
                        y: origin.y - gridSize / 2,
                        flags: { Ilaris: { e2eZone: true } },
                    },
                ])
                const inside = createdTokens.find(
                    (token: any) => token.name === 'E2E Zonen-Ziel innen',
                )
                const outside = createdTokens.find(
                    (token: any) => token.name === 'E2E Zonen-Ziel außen',
                )
                if (!inside || !outside)
                    throw new Error('Die beiden Pestgestank-Testziele wurden nicht erzeugt.')
                const { createZoneRegionData } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                const [region] = await scene.createEmbeddedDocuments('Region', [
                    createZoneRegionData(
                        {
                            shape: 'cone',
                            distance: 4,
                            angle: 45,
                            placement: { anchor: 'free', pivot: 'tip', range: 8 },
                            targeting: { includeCaster: true },
                        },
                        { ...origin, direction: 0 },
                        { flags: { Ilaris: { e2eZone: true } } },
                    ),
                ])
                if (!region) throw new Error('Pestgestank-Region wurde nicht erzeugt.')
                return {
                    insideId: inside.id,
                    outsideId: outside.id,
                    regionId: region.id,
                    tokenIds: [inside.id, outside.id],
                }
            }, ACTOR_NAME)
            await expect
                .poll(() =>
                    page.evaluate(
                        ({ regionId, tokenIds }) => ({
                            regionReady: Boolean(canvas.scene?.regions?.get(regionId)),
                            tokenPlaceablesReady: tokenIds.every((id) =>
                                Boolean(canvas.tokens?.get(id)),
                            ),
                        }),
                        created!,
                    ),
                )
                .toEqual({ regionReady: true, tokenPlaceablesReady: true })
            const result = await page.evaluate(async ({ regionId, insideId, outsideId }) => {
                const scene = canvas.scene as any
                const region = scene.regions.get(regionId)
                const inside = scene.tokens.get(insideId)
                const outside = scene.tokens.get(outsideId)
                const { resolveZoneTargets } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-targets.js')
                return {
                    targetIds: resolveZoneTargets(region).map((target: any) => target.tokenId),
                    diagnostics: {
                        sceneId: scene.id,
                        canvasSceneId: canvas.scene?.id,
                        sceneTokenIds: scene.tokens.map((token: any) => token.id),
                        placeableTokenIds: (canvas.tokens?.placeables ?? []).map(
                            (token: any) => token.id,
                        ),
                        regionTokenIds: Array.from(region.tokens ?? []).map(
                            (token: any) => token.id,
                        ),
                        shape: region.shapes?.[0]?.toObject?.(),
                        gridSize: canvas.grid.size,
                        distancePixels: canvas.dimensions.distancePixels,
                        insidePosition: { x: inside.x, y: inside.y },
                        outsidePosition: { x: outside.x, y: outside.y },
                        insideGeometry: inside.testInsideRegion(region),
                        outsideGeometry: outside.testInsideRegion(region),
                    },
                }
            }, created)

            expect(result.diagnostics.insideGeometry, JSON.stringify(result.diagnostics)).toBe(true)
            expect(result.diagnostics.outsideGeometry, JSON.stringify(result.diagnostics)).toBe(
                false,
            )
            expect(result.targetIds, JSON.stringify(result.diagnostics)).toContain(created.insideId)
            expect(result.targetIds, JSON.stringify(result.diagnostics)).not.toContain(
                created.outsideId,
            )
        } finally {
            if (created)
                await page.evaluate(async ({ regionId, tokenIds }) => {
                    const scene = canvas.scene as any
                    if (scene?.regions?.has(regionId))
                        await scene.deleteEmbeddedDocuments('Region', [regionId])
                    const ownedTokenIds = tokenIds.filter((id) => scene?.tokens?.has(id))
                    if (ownedTokenIds.length)
                        await scene.deleteEmbeddedDocuments('Token', ownedTokenIds)
                }, created)
        }
    })

    test('cancels a draft Region and creates only its replacement before a cast', async () => {
        const page = session!.page
        const result = await page.evaluate(async () => {
            const scene = canvas.scene as any
            const { createZoneDraftRegion, deleteZoneDraftRegion } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
            const { createZoneRegionData } =
                await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
            const profile = {
                shape: 'circle',
                distance: 2,
                placement: { anchor: 'free', pivot: 'center', range: 8 },
            }
            const regionData = createZoneRegionData(
                profile,
                {
                    x: canvas.dimensions.sceneX + canvas.grid.size * 4,
                    y: canvas.dimensions.sceneY + canvas.grid.size * 4,
                },
                { flags: { Ilaris: { e2eZone: true } } },
            )
            const ownerUserId = game.user.id
            const first = await createZoneDraftRegion({
                scene,
                regionData,
                draftId: foundry.utils.randomID(16),
                ownerUserId,
                dialogId: 'e2e-zone-dialog',
            })
            if (!first) throw new Error('Erste Zonenplatzierung wurde nicht erzeugt.')
            const cancelled = await deleteZoneDraftRegion({
                scene,
                draftId: first.id,
                ownerUserId,
                dialogId: 'e2e-zone-dialog',
            })
            const replacement = await createZoneDraftRegion({
                scene,
                regionData,
                draftId: foundry.utils.randomID(16),
                ownerUserId,
                dialogId: 'e2e-zone-dialog',
            })
            return {
                cancelled,
                firstStillExists: Boolean(scene.regions.get(first.id)),
                replacementId: replacement?.id,
                draftIds: Array.from(scene.regions ?? [])
                    .filter(
                        (region: any) =>
                            region.flags?.Ilaris?.zoneDraft?.dialogId === 'e2e-zone-dialog',
                    )
                    .map((region: any) => region.id),
            }
        })

        expect(result.cancelled).toBe(true)
        expect(result.firstStillExists).toBe(false)
        expect(result.draftIds).toEqual([result.replacementId])
    })

    test('keeps zone spells on the manual path when target automation is disabled', async () => {
        const page = session!.page
        const result = await page.evaluate(async () => {
            const previous = game.settings.get('Ilaris', 'useTargetSelection')
            try {
                await game.settings.set('Ilaris', 'useTargetSelection', false)
                const { UebernatuerlichDialog } =
                    await import('/systems/Ilaris/scripts/combat/dialogs/uebernatuerlich.js')
                const dialog = Object.create(UebernatuerlichDialog.prototype) as any
                dialog.getEffectiveSpellModificationContext = () => ({ zone: { shape: 'cone' } })
                dialog.zonePlacement = null
                return {
                    requiresPlacement: dialog._hasZonePlacementRequirement(),
                    placementMissing: dialog._isZonePlacementMissing(),
                }
            } finally {
                await game.settings.set('Ilaris', 'useTargetSelection', previous)
            }
        })

        expect(result).toEqual({ requiresPlacement: false, placementMissing: false })
    })

    test('places and casts opt-in turn-start and round-start Zone triggers through Combat Tracker controls', async () => {
        const page = session!.page
        const browser = sessionBrowser!
        test.setTimeout(180000)
        const playerContext = await browser.newContext()
        const playerPage = await playerContext.newPage()
        let targetSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | null = null
        let casterAspBefore: number | null = null
        let created: {
            itemId: string
            itemUuid: string
            targetTokenId: string
            combatId: string
            activeCombatIds: string[]
            messageIdsAtStart: string[]
            regionId?: string
        } | null = null
        let wasPaused = false
        try {
            await loginAndJoinWorld(playerPage, {
                ...foundryConfig,
                username: E2E_BASELINE.users.player,
            })
            await openChatSidebar(playerPage)
            targetSetting = await enableTargetSelectionForTest(page)
            casterAspBefore = await page.evaluate(async (actorName) => {
                const caster = game.actors?.getName(actorName) as any
                if (!caster) throw new Error('E2E turn-start caster is missing.')
                const previous = Number(caster.toObject().system.abgeleitete.asp_stern)
                await caster.update({ 'system.abgeleitete.asp_stern': 20 })
                if (Number(caster.system.abgeleitete.asp_stern) !== 20)
                    throw new Error('E2E turn-start caster energy was not prepared.')
                return previous
            }, ACTOR_NAME)
            created = await page.evaluate(
                async ({ actorName, packId, targetActorName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    const targetActor = game.actors?.getName(targetActorName) as any
                    const scene = canvas.scene as any
                    const pack = game.packs?.get(packId)
                    const sourceSpell = (await pack?.getDocuments())?.find(
                        (entry: any) => entry.name === 'Wand aus Dornen',
                    ) as any
                    if (!actor || !targetActor || !scene || !sourceSpell)
                        throw new Error('E2E source data for the turn-start Zone is missing.')

                    const source = sourceSpell.toObject()
                    delete source._id
                    source.name = 'E2E Turnstart-Zone'
                    source.system.zone = {
                        shape: 'circle',
                        distance: 3,
                        placement: { anchor: 'caster', pivot: 'center' },
                        lifecycle: 'persistent',
                        duration: { remaining: 4, originalValue: 4 },
                        targeting: { includeCaster: false },
                        trigger: {
                            triggerOnCreate: false,
                            onEnter: false,
                            onTurnStart: true,
                            onRoundStart: true,
                        },
                    }
                    source.system.preEffects = [
                        {
                            baseDuration: 1,
                            instant: false,
                            changes: [],
                            avoidTest: { enabled: true, attribut: 'KO', diminishedOnly: false },
                        },
                    ]
                    const [item] = await actor.createEmbeddedDocuments('Item', [source])
                    // Match getCasterToken's actor-token selection so the temporary
                    // target is actually inside the Zone that the player places.
                    const casterToken = canvas.tokens?.placeables?.find(
                        (token: any) => token.actor?.id === actor.id,
                    )
                    if (!casterToken) throw new Error('The E2E caster has no active Scene Token.')
                    const origin = {
                        x: casterToken.document.x,
                        y: casterToken.document.y,
                    }
                    const [targetToken] = await scene.createEmbeddedDocuments('Token', [
                        {
                            name: 'E2E Turnstart Target',
                            actorId: targetActor.id,
                            actorLink: false,
                            x: origin.x + canvas.grid.size,
                            y: origin.y,
                            flags: { Ilaris: { e2eZone: true } },
                        },
                    ])
                    const activeCombatIds = Array.from(game.combats ?? [])
                        .filter((entry: any) => entry.active)
                        .map((entry: any) => entry.id)
                    if (activeCombatIds.length)
                        await Combat.updateDocuments(
                            activeCombatIds.map((id) => ({ _id: id, active: false })),
                        )
                    const combat = await Combat.create({
                        name: 'E2E Turnstart Combat',
                        scene: scene.id,
                        active: true,
                        round: 0,
                        turn: null,
                        flags: { Ilaris: { e2eZone: true } },
                    })
                    await combat.createEmbeddedDocuments('Combatant', [
                        { tokenId: casterToken.id, initiative: 20 },
                        { tokenId: targetToken.id, initiative: 10 },
                    ])
                    return {
                        itemId: item.id,
                        itemUuid: item.uuid,
                        targetTokenId: targetToken.id,
                        combatId: combat.id,
                        activeCombatIds,
                        messageIdsAtStart: (game.messages?.contents || []).map(
                            (message: any) => message.id,
                        ),
                    }
                },
                {
                    actorName: ACTOR_NAME,
                    packId: SPELL_PACK,
                    targetActorName: E2E_BASELINE.ownership.actor,
                },
            )

            const actorWindow = await openActorSheet(page, ACTOR_NAME)
            await openSpellDialog(actorWindow, 'E2E Turnstart-Zone')
            const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
            await expect(spellDialog).toBeVisible({ timeout: 15000 })
            // The actor sheet stays open behind the spell dialog and covers the
            // map. Close it through its rendered header control so the following
            // placement click reaches Foundry's Pixi canvas.
            await actorWindow.locator('.window-header button').last().click()
            await expect(actorWindow).toBeHidden()
            await expect(spellDialog).toBeVisible()
            const placementButton = spellDialog.locator('button[data-action="placeZone"]')
            await expect(placementButton).toBeVisible()
            await placementButton.click()
            await page.waitForFunction(
                () => Boolean((canvas.regions as any)?._placementContext),
                undefined,
                { timeout: 10000 },
            )
            // A caster-anchored circle snaps to the caster in the Region
            // placement callback. Confirm it through the uncovered canvas
            // margin because the spell dialog deliberately stays visible.
            await page.mouse.move(120, 400)
            await page.mouse.click(120, 400)
            await expect(spellDialog).toContainText('Zone platziert', { timeout: 10000 })

            await page.evaluate(() => {
                ;(window as any).__e2eZoneRandom = CONFIG.Dice.randomUniform
                CONFIG.Dice.randomUniform = () => 0.01
            })
            const beforeCast = await page.evaluate(() => game.messages.contents.length)
            const rollButton = spellDialog.locator(
                '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
            )
            await expect(rollButton).toBeVisible()
            // AppV2 rerenders the roll summary while placement state changes,
            // leaving this visible control perpetually "unstable" to a normal
            // Playwright click. Force still delivers a browser click to the
            // rendered player control; it does not invoke the cast API.
            await rollButton.click({ force: true })
            await page.waitForFunction(
                (baseline) => game.messages.contents.length > baseline,
                beforeCast,
                { timeout: 15000 },
            )
            await page.waitForFunction(
                (itemUuid) =>
                    Array.from(canvas.scene?.regions ?? []).some(
                        (region: any) => region.flags?.Ilaris?.zone?.spellUuid === itemUuid,
                    ),
                created.itemUuid,
                { timeout: 15000 },
            )
            created.regionId = await page.evaluate(
                (itemUuid) =>
                    Array.from(canvas.scene?.regions ?? []).find(
                        (region: any) => region.flags?.Ilaris?.zone?.spellUuid === itemUuid,
                    )?.id ?? '',
                created.itemUuid,
            )
            await expect
                .poll(() =>
                    page.evaluate(
                        async ({ tokenId, regionId }) => {
                            const { resolveZoneTargets } =
                                await import('/systems/Ilaris/scripts/combat/zones/zone-targets.js')
                            const region = canvas.scene?.regions?.get(regionId)
                            return Boolean(
                                region?.flags?.Ilaris?.zone?.profile?.trigger?.onTurnStart &&
                                region?.flags?.Ilaris?.zone?.profile?.trigger?.onRoundStart &&
                                resolveZoneTargets(region).some(
                                    (target: any) => target.tokenId === tokenId,
                                ),
                            )
                        },
                        { tokenId: created.targetTokenId, regionId: created.regionId },
                    ),
                )
                .toBe(true)

            // Foundry's Zone-placement confirmation is a transient UI toast;
            // remove it after asserting the rendered placement label so it
            // cannot cover the visible Combat Tracker tab.
            await page
                .locator('#notifications .notification.info')
                .evaluateAll((notifications) =>
                    notifications.forEach((notification) => notification.remove()),
                )
            wasPaused = await page.evaluate(async (combatId) => {
                const combat = game.combats?.get(combatId)
                if (!combat) throw new Error('The temporary E2E combat is missing.')
                const paused = game.paused
                if (paused) await game.togglePause(false)
                ui.combat.viewed = combat
                ui.combat.render(true)
                return paused
            }, created.combatId)
            const combatTab = page.locator('#sidebar-tabs [data-tab="combat"]').first()
            await expect(combatTab).toBeVisible()
            await combatTab.click()
            await page.evaluate((combatId) => {
                const combat = game.combats?.get(combatId)
                if (!combat) throw new Error('The temporary E2E combat is missing.')
                ui.combat.viewed = combat
                ui.combat.render(true)
            }, created.combatId)
            const combatControls = page.locator('#sidebar .combat-controls').first()
            await expect(combatControls.locator('button[data-action="startCombat"]')).toBeVisible()
            await combatControls.locator('button[data-action="startCombat"]').click()
            await expect(
                combatControls.locator('button[data-action="nextTurn"]').last(),
            ).toBeVisible()
            // The Zone can also contain other Tokens owned by the same
            // player. Count only prompts addressed to this fixture Token.
            const targetTokenFragment = encodeURIComponent(
                `"targetTokenId":"${created.targetTokenId}"`,
            )
            const targetPrompts = playerPage.locator(
                `.resist-button[data-pre-effect-data*="${targetTokenFragment}"]`,
            )
            const promptsBeforeTurn = await targetPrompts.count()
            await combatControls.locator('button[data-action="nextTurn"]').last().click()
            await expect
                .poll(() => targetPrompts.count(), { timeout: 15000 })
                .toBe(promptsBeforeTurn + 1)

            await combatControls.locator('button[data-action="previousTurn"]').click()
            await expect
                .poll(() => targetPrompts.count(), { timeout: 5000 })
                .toBe(promptsBeforeTurn + 1)

            await combatControls.locator('button[data-action="nextTurn"]').last().click()
            await page.waitForFunction(
                (combatId) => {
                    const combat = game.combats?.get(combatId)
                    return combat?.round === 1 && combat?.turn === 1
                },
                created.combatId,
                { timeout: 15000 },
            )
            await expect
                .poll(() => targetPrompts.count(), { timeout: 5000 })
                .toBe(promptsBeforeTurn + 1)

            await combatControls.locator('button[data-action="nextTurn"]').last().click()
            await page.waitForFunction(
                (combatId) => {
                    const combat = game.combats?.get(combatId)
                    return combat?.round === 2 && combat?.turn === 0
                },
                created.combatId,
                { timeout: 15000 },
            )
            await combatControls.locator('button[data-action="nextTurn"]').last().click()
            await page.waitForFunction(
                (combatId) => {
                    const combat = game.combats?.get(combatId)
                    return combat?.round === 2 && combat?.turn === 1
                },
                created.combatId,
                { timeout: 15000 },
            )
            await expect
                .poll(() => targetPrompts.count(), { timeout: 15000 })
                .toBe(promptsBeforeTurn + 3)
                .catch(async (error) => {
                    const prompts = await playerPage.evaluate(() =>
                        (game.messages?.contents ?? [])
                            .filter((message: any) => message.flags?.ilaris?.resistPrompt)
                            .map((message: any) => {
                                const button = new DOMParser()
                                    .parseFromString(message.content, 'text/html')
                                    .querySelector('.resist-button') as HTMLElement | null
                                const encoded = button?.dataset.preEffectData
                                const data = encoded ? JSON.parse(decodeURIComponent(encoded)) : {}
                                return {
                                    id: message.id,
                                    applicationId: data.applicationId,
                                    targetTokenId: data.targetTokenId,
                                    spellName: data.spellName,
                                }
                            }),
                    )
                    console.error('E2E turn/round prompt diagnostics:', JSON.stringify(prompts))
                    throw error
                })
            const promptTimeline: Array<Record<string, unknown>> = []
            const recordPromptState = async (stage: string) => {
                const player = await playerPage.evaluate(() => ({
                    promptIds: (game.messages?.contents ?? [])
                        .filter((message: any) => message.flags?.ilaris?.resistPrompt)
                        .map((message: any) => message.id),
                    visibleCount: document.querySelectorAll('.resist-button').length,
                }))
                const gm = await page.evaluate(
                    ({ combatId, regionId, tokenId }) => {
                        const combat = game.combats?.get(combatId)
                        const region = canvas.scene?.regions?.get(regionId)
                        const token = canvas.scene?.tokens?.get(tokenId)
                        return {
                            round: combat?.round,
                            turn: combat?.turn,
                            tokenX: token?.x,
                            tokenY: token?.y,
                            regionMembers: Array.from(region?.tokens ?? []).map(
                                (entry: any) => entry.id,
                            ),
                            lastRoundStartWindow: region?.flags?.Ilaris?.zone?.lastRoundStartWindow,
                            lastTurnStartWindow: region?.flags?.Ilaris?.zone?.lastTurnStartWindow,
                        }
                    },
                    {
                        combatId: created!.combatId,
                        regionId: created!.regionId,
                        tokenId: created!.targetTokenId,
                    },
                )
                promptTimeline.push({ stage, player, gm })
            }
            await recordPromptState('after-round-2-target-turn')

            // Move the target out through the visible canvas before its next
            // turn. Its next turn must not dispatch a new Zone prompt.
            await spellDialog.locator('.window-header button').last().click()
            await expect(spellDialog).toBeHidden()
            const positions = await page.evaluate(
                ({ tokenId, regionId }) => {
                    const token = canvas.tokens?.get(tokenId)
                    const region = canvas.scene?.regions?.get(regionId)
                    const shape = region?.shapes?.[0]
                    if (!token || !region || !shape)
                        throw new Error('E2E Zone target or Region is missing.')
                    return {
                        outside: {
                            x: shape.x + shape.radius + canvas.grid.size * 4,
                            y: shape.y,
                        },
                    }
                },
                { tokenId: created.targetTokenId, regionId: created.regionId },
            )
            // Token dragging through Pixi is not deterministic in headless
            // Chromium. Casting, placement, and combat advancement above stay
            // UI-driven; this is the narrow document-level setup required to
            // prove that a Token which left before the next tick is skipped.
            await page.evaluate(
                async ({ tokenId, outside }) => {
                    const token = canvas.scene?.tokens?.get(tokenId)
                    if (!token) throw new Error('E2E Zone target is missing before leave setup.')
                    await token.update(outside)
                },
                { tokenId: created.targetTokenId, outside: positions.outside },
            )
            await page.waitForFunction(
                async ({ tokenId, regionId }) => {
                    const region = canvas.scene?.regions?.get(regionId)
                    const { resolveZoneTargets } =
                        await import('/systems/Ilaris/scripts/combat/zones/zone-targets.js')
                    return !resolveZoneTargets(region).some(
                        (target: any) => target.tokenId === tokenId,
                    )
                },
                { tokenId: created.targetTokenId, regionId: created.regionId },
                { timeout: 15000 },
            )
            await recordPromptState('after-moving-target-outside')
            await combatControls.locator('button[data-action="nextTurn"]').last().click()
            await page.waitForFunction(
                (combatId) => {
                    const combat = game.combats?.get(combatId)
                    return combat?.round === 3 && combat?.turn === 0
                },
                created.combatId,
                { timeout: 15000 },
            )
            await recordPromptState('after-round-3-start')
            await combatControls.locator('button[data-action="nextTurn"]').last().click()
            await page.waitForFunction(
                (combatId) => {
                    const combat = game.combats?.get(combatId)
                    return combat?.round === 3 && combat?.turn === 1
                },
                created.combatId,
                { timeout: 15000 },
            )
            await recordPromptState('after-round-3-target-turn')
            const finalTurnState = await page.evaluate(
                async ({ combatId, tokenId, regionId }) => {
                    const { resolveZoneTargets } =
                        await import('/systems/Ilaris/scripts/combat/zones/zone-targets.js')
                    const combat = game.combats?.get(combatId)
                    const region = canvas.scene?.regions?.get(regionId)
                    return {
                        round: combat?.round,
                        turn: combat?.turn,
                        active: combat?.active,
                        targetInside: resolveZoneTargets(region).some(
                            (target: any) => target.tokenId === tokenId,
                        ),
                        lastTurnStartWindow: region?.flags?.Ilaris?.zone?.lastTurnStartWindow,
                        lastRoundStartWindow: region?.flags?.Ilaris?.zone?.lastRoundStartWindow,
                    }
                },
                {
                    combatId: created.combatId,
                    tokenId: created.targetTokenId,
                    regionId: created.regionId,
                },
            )
            expect(finalTurnState).toMatchObject({
                round: 3,
                turn: 1,
                active: true,
                targetInside: false,
                lastTurnStartWindow: expect.stringContaining(':2:1:'),
                lastRoundStartWindow: expect.stringContaining(':3:'),
            })
            await expect
                .poll(() => targetPrompts.count(), {
                    timeout: 5000,
                    message: JSON.stringify(promptTimeline),
                })
                .toBe(promptsBeforeTurn + 3)
        } finally {
            await runE2ECleanups([
                {
                    name: 'turn-start Zone documents and dice',
                    run: async () => {
                        const teardownResult = await page.evaluate(async (state) => {
                            if ((window as any).__e2eZoneRandom) {
                                CONFIG.Dice.randomUniform = (window as any).__e2eZoneRandom
                                delete (window as any).__e2eZoneRandom
                            }
                            if (!state) return null
                            const scene = canvas.scene as any
                            const actor = game.actors?.getName('HatAlles') as any
                            if (game.combats?.get(state.combatId))
                                await Combat.deleteDocuments([state.combatId])
                            const activeCombatIds = state.activeCombatIds.filter((id) =>
                                game.combats?.has(id),
                            )
                            if (activeCombatIds.length)
                                await Combat.updateDocuments(
                                    activeCombatIds.map((id) => ({ _id: id, active: true })),
                                )
                            if (state.regionId && scene?.regions?.has(state.regionId))
                                await scene.deleteEmbeddedDocuments('Region', [state.regionId])
                            const tokenIds = [state.targetTokenId].filter((id) =>
                                scene?.tokens?.has(id),
                            )
                            if (tokenIds.length)
                                await scene.deleteEmbeddedDocuments('Token', tokenIds)
                            if (actor?.items?.get(state.itemId))
                                await actor.deleteEmbeddedDocuments('Item', [state.itemId])
                            const chatMessageIds = (game.messages?.contents || [])
                                .map((message: any) => message.id)
                                .filter((id: string) => !state.messageIdsAtStart.includes(id))
                            if (chatMessageIds.length)
                                await ChatMessage.deleteDocuments(chatMessageIds)
                            return {
                                combatRemoved: !game.combats?.has(state.combatId),
                                regionRemoved: !scene?.regions?.has(state.regionId),
                                tokenRemoved: !scene?.tokens?.has(state.targetTokenId),
                                itemRemoved: !actor?.items?.has(state.itemId),
                                chatMessagesRemoved: chatMessageIds.every(
                                    (id: string) => !game.messages?.get(id),
                                ),
                                originalCombatsRestored: state.activeCombatIds.every(
                                    (id) => !game.combats?.has(id) || game.combats.get(id)?.active,
                                ),
                            }
                        }, created)
                        if (created)
                            expect(teardownResult).toEqual({
                                combatRemoved: true,
                                regionRemoved: true,
                                tokenRemoved: true,
                                itemRemoved: true,
                                chatMessagesRemoved: true,
                                originalCombatsRestored: true,
                            })
                    },
                },
                {
                    name: 'caster AsP',
                    run: () =>
                        casterAspBefore === null
                            ? Promise.resolve()
                            : page.evaluate(
                                  async ({ actorName, value }) => {
                                      const caster = game.actors?.getName(actorName) as any
                                      await caster.update({ 'system.abgeleitete.asp_stern': value })
                                      if (
                                          Number(caster.toObject().system.abgeleitete.asp_stern) !==
                                          value
                                      )
                                          throw new Error(
                                              'E2E turn-start caster energy was not restored.',
                                          )
                                  },
                                  { actorName: ACTOR_NAME, value: casterAspBefore },
                              ),
                },
                {
                    name: 'pause state',
                    run: () =>
                        wasPaused
                            ? page.evaluate(async () => {
                                  if (!game.paused) await game.togglePause(true)
                              })
                            : Promise.resolve(),
                },
                {
                    name: 'target selection setting',
                    run: async () => {
                        if (!targetSetting) return
                        await restoreFoundrySetting(page, targetSetting)
                        await expect
                            .poll(() =>
                                page.evaluate(
                                    ({ namespace, key }) => game.settings.get(namespace, key),
                                    targetSetting,
                                ),
                            )
                            .toBe(targetSetting.value)
                    },
                },
                { name: 'player browser context', run: () => playerContext.close() },
            ])
        }
    })

    test('sends one resistance prompt to the player-owned target on creation and re-entry', async () => {
        const page = session!.page
        const browser = sessionBrowser!
        const playerContext = await browser.newContext()
        const playerPage = await playerContext.newPage()
        try {
            await loginAndJoinWorld(playerPage, {
                ...foundryConfig,
                username: E2E_BASELINE.users.player,
            })
            await expect
                .poll(() => playerPage.evaluate(() => game.user.name))
                .toBe(E2E_BASELINE.users.player)
            const result = await page.evaluate(
                async ({ casterName, targetName, packId }) => {
                    const caster = game.actors?.getName(casterName) as any
                    const target = game.actors?.getName(targetName) as any
                    const scene = canvas.scene as any
                    const pack = game.packs?.get(packId)
                    const spell = (await pack?.getDocuments())?.find(
                        (entry: any) => entry.name === 'Wand aus Dornen',
                    )
                    if (!caster || !target || !scene || !spell)
                        throw new Error('E2E-Zonenquellen fehlen.')
                    const { resolveSpellModificationContext } =
                        await import('/systems/Ilaris/scripts/items/data/spell-modifications.js')
                    const { createPersistentZone } =
                        await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
                    const { createZoneRegionData } =
                        await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                    const origin = {
                        x: canvas.dimensions.sceneX + canvas.grid.size * 12,
                        y: canvas.dimensions.sceneY + canvas.grid.size * 12,
                    }
                    const [targetToken] = await scene.createEmbeddedDocuments('Token', [
                        {
                            name: 'E2E Dornentarget',
                            actorId: target.id,
                            x: origin.x,
                            y: origin.y,
                            flags: { Ilaris: { e2eZone: true } },
                        },
                    ])
                    const context = resolveSpellModificationContext(spell, [])
                    // This verifies generic create/re-entry resistance prompts.
                    // Wand aus Dornen itself is intentionally traversal-only.
                    const zone = {
                        ...context.zone,
                        trigger: {
                            ...context.zone.trigger,
                            triggerOnCreate: true,
                            onEnter: true,
                            onTraverse: false,
                        },
                    }
                    const region = await createPersistentZone({
                        scene,
                        regionData: createZoneRegionData(
                            zone,
                            { ...origin, direction: 0 },
                            { flags: { Ilaris: { e2eZone: true } } },
                        ),
                        dialog: {
                            item: spell,
                            actor: caster,
                            zoneCasterTokenId: '',
                            armedInputValues: {},
                            maneuverDurationBonus: 0,
                            maechtigeMagieQs: 0,
                            getSelectedSpellModificationId: () => '',
                        },
                        zone,
                        preEffects: [
                            {
                                baseDuration: 1,
                                instant: false,
                                changes: [
                                    { key: 'system.attribute.KO.pw', type: 'add', value: '-1' },
                                ],
                                avoidTest: { enabled: true, attribut: 'KO', diminishedOnly: false },
                            },
                        ],
                    })
                    if (!region) throw new Error('Dornengrenze wurde nicht erzeugt.')
                    return {
                        regionId: region.id,
                        tokenId: targetToken.id,
                        origin,
                        effectIds: Array.from(targetToken.actor?.effects ?? []).map(
                            (effect: any) => effect.id,
                        ),
                    }
                },
                {
                    casterName: ACTOR_NAME,
                    targetName: E2E_BASELINE.ownership.actor,
                    packId: SPELL_PACK,
                },
            )

            const promptCountForTarget = (tokenId: string) =>
                playerPage.evaluate((targetTokenId) => {
                    return game.messages.contents.filter((message: any) => {
                        const serialized = message.content.match(
                            /data-pre-effect-data="([^"]+)"/,
                        )?.[1]
                        if (!serialized) return false
                        const data = JSON.parse(decodeURIComponent(serialized))
                        return data.target?.tokenId === targetTokenId
                    }).length
                }, tokenId)
            await expect.poll(() => promptCountForTarget(result.tokenId)).toBe(1)

            // This Token is explicitly unlinked. Opening the real player-visible
            // Widerstandsprobe proves the prompt click retains its synthetic Actor.
            await clickResistButton(playerPage)
            const resistDialog = playerPage.locator('.application.fertigkeit-dialog').last()
            await expect(resistDialog).toBeVisible({ timeout: 15000 })
            await resistDialog.screenshot({
                path: 'test-results/unlinked-zone-resistance-dialog.png',
            })
            await playerPage.evaluate(() => {
                const dialog = Array.from(
                    (foundry.applications as any).instances?.values() ?? [],
                ).find((app: any) => app._resistContext) as any
                if (!dialog) throw new Error('Widerstandsdialog für unlinked Zone-Token fehlt.')
                Hooks.callAll('Ilaris.postSkillRoll', dialog, { rollResult: { success: false } })
            })
            await expect
                .poll(() =>
                    playerPage.evaluate(({ tokenId, effectIds }) => {
                        const actor = canvas.tokens?.get(tokenId)?.actor as any
                        return Array.from(actor?.effects ?? []).some(
                            (effect: any) => !effectIds.includes(effect.id),
                        )
                    }, result),
                )
                .toBe(true)

            await page.evaluate(async ({ tokenId, origin }) => {
                const token = canvas.scene?.tokens.get(tokenId) as any
                if (!token) throw new Error('E2E Dornentarget fehlt.')
                await token.update({ x: origin.x + canvas.grid.size * 20 })
                await new Promise((resolve) => setTimeout(resolve, 250))
                await token.update({ x: origin.x })
            }, result)

            await expect.poll(() => promptCountForTarget(result.tokenId)).toBe(2)
        } finally {
            await playerContext.close()
        }
    })

    test('creates a GM-owned thorn-wall Region and decrements it once per round', async () => {
        const page = session!.page
        const created = await page.evaluate(
            async ({ actorName, packId }) => {
                const actor = game.actors?.getName(actorName) as any
                const scene = canvas.scene as any
                const pack = game.packs?.get(packId)
                const spell = (await pack?.getDocuments())?.find(
                    (entry: any) => entry.name === 'Wand aus Dornen',
                )
                if (!actor || !scene || !spell) throw new Error('Wand, Akteur oder Szene fehlt.')
                const { resolveSpellModificationContext } =
                    await import('/systems/Ilaris/scripts/items/data/spell-modifications.js')
                const { createPersistentZone, reducePersistentZoneDurations } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
                const { createZoneRegionData, validateZonePlacement } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                const context = resolveSpellModificationContext(spell, [])
                const [casterDocument] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Wand-Caster',
                        actorId: actor.id,
                        x: canvas.dimensions.sceneX + canvas.grid.size * 8,
                        y: canvas.dimensions.sceneY + canvas.grid.size * 8,
                        flags: { Ilaris: { e2eZone: true } },
                    },
                ])
                await new Promise((resolve) => setTimeout(resolve, 250))
                const casterToken = canvas.tokens?.get(casterDocument.id)
                if (!casterToken) throw new Error('Wand-Caster-Token fehlt.')
                const placement = {
                    x: casterToken.center.x,
                    y: casterToken.center.y,
                    direction: 0,
                }
                if (!validateZonePlacement(context.zone, casterToken, placement))
                    throw new Error('Wand aus Dornen liegt außerhalb der Zauberreichweite.')
                const region = (await createPersistentZone({
                    scene,
                    regionData: createZoneRegionData(context.zone, placement, {
                        flags: { Ilaris: { e2eZone: true } },
                    }),
                    dialog: {
                        item: spell,
                        actor,
                        zoneCasterTokenId: casterDocument.id,
                        armedInputValues: {},
                        maneuverDurationBonus: 0,
                        maechtigeMagieQs: 0,
                        getSelectedSpellModificationId: () => '',
                    },
                    zone: context.zone,
                    preEffects: [],
                })) as any
                if (!region) throw new Error('Persistente Zone wurde nicht erzeugt.')
                await new Promise((resolve) => setTimeout(resolve, 250))
                await reducePersistentZoneDurations({ scene }, {})
                await new Promise((resolve) => setTimeout(resolve, 250))
                return {
                    id: region.id,
                    shape: region.shapes[0]?.type,
                    sceneRegionIds: Array.from(scene.regions ?? []).map((entry: any) => entry.id),
                }
            },
            { actorName: ACTOR_NAME, packId: SPELL_PACK },
        )

        expect(created.id).toBeTruthy()
        expect(created.shape).toBe('rectangle')
        expect(created.sceneRegionIds).toContain(created.id)

        // Foundry receives its own embedded-document updates asynchronously.
        // Reloading verifies persistence rather than this client's stale cache.
        await page.reload()
        await loginAndJoinWorld(page, foundryConfig)
        const persisted = await page.evaluate((regionId) => {
            const region = canvas.scene?.regions.get(regionId) as any
            return {
                remaining: region?.flags?.Ilaris?.zone?.remaining,
                durationType: region?.flags?.Ilaris?.zone?.durationType,
            }
        }, created.id)

        expect(persisted.durationType).toBe('sceneRounds')
        expect(persisted.remaining).toBe(255)
    })

    test('applies, removes, reapplies, and isolates passive Zone effects', async () => {
        const page = session!.page
        const result = await page.evaluate(
            async ({ actorName, packId }) => {
                const actor = game.actors?.getName(actorName) as any
                const scene = canvas.scene as any
                const pack = game.packs?.get(packId)
                const spell = (await pack?.getDocuments())?.find(
                    (entry: any) => entry.name === 'Dunkelheit',
                ) as any
                if (!actor || !scene || !spell)
                    throw new Error('Akteur, Szene oder Dunkelheit fehlt.')
                const {
                    createPersistentZone,
                    reconcilePersistentPassiveZones,
                    reducePersistentZoneDurations,
                } = await import('/systems/Ilaris/scripts/combat/zones/zone-lifecycle.js')
                const { createZoneRegionData } =
                    await import('/systems/Ilaris/scripts/combat/zones/zone-region-adapter.js')
                const origin = {
                    x: canvas.dimensions.sceneX + canvas.grid.size * 16,
                    y: canvas.dimensions.sceneY + canvas.grid.size * 16,
                }
                const waitForState = (predicate: () => boolean, message: string) =>
                    new Promise<void>((resolve, reject) => {
                        const deadline = Date.now() + 15000
                        const check = () => {
                            if (predicate()) return resolve()
                            if (Date.now() >= deadline) return reject(new Error(message))
                            setTimeout(check, 50)
                        }
                        check()
                    })
                const [targetToken] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Passivzonen-Ziel',
                        actorId: actor.id,
                        x: origin.x,
                        y: origin.y,
                        flags: { Ilaris: { e2eZone: true } },
                    },
                ])
                await waitForState(
                    () => !!canvas.tokens?.get(targetToken.id)?.actor,
                    'E2E Passivzonen-Ziel ist nicht auf dem Canvas bereit.',
                )
                const targetActor = canvas.tokens?.get(targetToken.id)?.actor as any
                if (!targetActor)
                    throw new Error('E2E Passivzonen-Ziel ist nicht auf dem Canvas bereit.')

                const makeRegion = async (zone = spell.system.zone) =>
                    createPersistentZone({
                        scene,
                        regionData: createZoneRegionData(zone, origin, {
                            flags: { Ilaris: { e2eZone: true } },
                        }),
                        dialog: {
                            item: spell,
                            actor,
                            zoneCasterTokenId: '',
                            armedInputValues: {},
                            maneuverDurationBonus: 0,
                            maechtigeMagieQs: 0,
                            getSelectedSpellModificationId: () => '',
                        },
                        zone,
                        preEffects: spell.system.preEffects,
                    })
                const first = (await makeRegion()) as any
                const second = (await makeRegion()) as any
                if (!first || !second)
                    throw new Error('Passive Dunkelheit-Zone wurde nicht erzeugt.')
                const baselineMemberships = [first, second].map((region: any) =>
                    (region.flags?.Ilaris?.zone?.membership ?? [])
                        .filter((tokenId: string) => tokenId !== targetToken.id)
                        .sort(),
                )
                const baselineTokenIds = Array.from(new Set(baselineMemberships.flat()))
                const unrelatedEffects = () =>
                    baselineTokenIds
                        .flatMap((tokenId) =>
                            Array.from(scene.tokens.get(tokenId)?.actor?.effects ?? [])
                                .filter(
                                    (effect: any) =>
                                        effect.flags?.ilaris?.passiveZone &&
                                        effect.flags?.ilaris?.targetTokenId === tokenId &&
                                        [first.id, second.id].includes(
                                            effect.flags?.ilaris?.zoneRegionId,
                                        ),
                                )
                                .map((effect: any) => ({
                                    tokenId,
                                    effectId: effect.id,
                                    regionId: effect.flags.ilaris.zoneRegionId,
                                })),
                        )
                        .sort((left, right) => left.effectId.localeCompare(right.effectId))
                const initialUnrelatedEffects = unrelatedEffects()
                const expectedMemberships = (includeTarget: boolean) =>
                    baselineMemberships.map((members: string[]) =>
                        [...members, ...(includeTarget ? [targetToken.id] : [])].sort(),
                    )
                const memberships = () =>
                    [first, second].map((region: any) =>
                        [...(region.flags?.Ilaris?.zone?.membership ?? [])].sort(),
                    )
                const membershipsMatch = (includeTarget: boolean) =>
                    JSON.stringify(memberships()) ===
                    JSON.stringify(expectedMemberships(includeTarget))
                const ownedEffects = (regions = [first, second]) =>
                    Array.from(targetActor.effects ?? []).filter(
                        (effect: any) =>
                            effect.flags?.ilaris?.passiveZone &&
                            regions.some(
                                (region: any) => region.id === effect.flags?.ilaris?.zoneRegionId,
                            ),
                    )
                const initial = ownedEffects().map(
                    (effect: any) => effect.flags.ilaris.zoneRegionId,
                )
                await reconcilePersistentPassiveZones(scene)
                await reconcilePersistentPassiveZones(scene)
                const afterReconciliation = ownedEffects().map(
                    (effect: any) => effect.flags.ilaris.zoneRegionId,
                )
                const token = scene.tokens.get(targetToken.id) as any
                await token.update({ x: origin.x + canvas.grid.size * 10 })
                // Let the actual updateToken hook complete instead of dispatching
                // a second, competing membership update after a fixed delay.
                await waitForState(
                    () => ownedEffects().length === 0 && membershipsMatch(false),
                    'Passive Wirkungen und Mitgliedschaften wurden beim Verlassen nicht entfernt.',
                )
                const afterLeave = {
                    effectRegionIds: ownedEffects().map(
                        (effect: any) => effect.flags.ilaris.zoneRegionId,
                    ),
                    memberships: memberships(),
                    unrelatedEffects: unrelatedEffects(),
                }
                await token.update({ x: origin.x })
                await waitForState(
                    () =>
                        [first, second].every(
                            (region: any) =>
                                ownedEffects([region]).length === 1 &&
                                (region.flags?.Ilaris?.zone?.membership ?? []).includes(
                                    targetToken.id,
                                ),
                        ) && membershipsMatch(true),
                    'Passive Wirkungen und Mitgliedschaften wurden beim Wiedereintritt nicht wiederhergestellt.',
                )
                const afterReentry = ownedEffects().map(
                    (effect: any) => effect.flags.ilaris.zoneRegionId,
                )
                const afterReentryMemberships = memberships()
                const afterReentryUnrelatedEffects = unrelatedEffects()
                await first.delete()
                // Foundry does not await asynchronous deleteRegion hook listeners.
                // Wait for the owned effect to disappear instead of assuming a fixed
                // delay is enough on every host.
                await new Promise<void>((resolve, reject) => {
                    const deadline = Date.now() + 15000
                    const check = () => {
                        if (
                            !ownedEffects().some(
                                (effect: any) => effect.flags?.ilaris?.zoneRegionId === first.id,
                            )
                        ) {
                            resolve()
                            return
                        }
                        if (Date.now() >= deadline) {
                            reject(
                                new Error(
                                    'Passive effect wurde nach dem Löschen der Region nicht entfernt.',
                                ),
                            )
                            return
                        }
                        setTimeout(check, 50)
                    }
                    check()
                })
                const afterFirstDeletion = ownedEffects().map(
                    (effect: any) => effect.flags.ilaris.zoneRegionId,
                )
                const expiringZone = foundry.utils.deepClone(spell.system.zone)
                expiringZone.duration = { remaining: 1, originalValue: 1 }
                const expiring = (await makeRegion(expiringZone)) as any
                if (!expiring) throw new Error('Ablaufende passive Zone wurde nicht erzeugt.')
                await reducePersistentZoneDurations({ scene }, {})
                const afterExpiry = ownedEffects([first, second, expiring]).map(
                    (effect: any) => effect.flags.ilaris.zoneRegionId,
                )
                return {
                    initial,
                    afterReconciliation,
                    afterLeave,
                    afterReentry,
                    firstId: first.id,
                    secondId: second.id,
                    afterFirstDeletion,
                    afterExpiry,
                    targetTokenId: targetToken.id,
                    baselineMemberships,
                    initialUnrelatedEffects,
                    afterReentryMemberships,
                    afterReentryUnrelatedEffects,
                }
            },
            { actorName: ACTOR_NAME, packId: SPELL_PACK },
        )

        expect(result.initial.sort()).toEqual([result.firstId, result.secondId].sort())
        expect(result.afterReconciliation.sort()).toEqual([result.firstId, result.secondId].sort())
        expect(result.baselineMemberships.flat()).not.toContain(result.targetTokenId)
        expect(
            result.initialUnrelatedEffects
                .map((effect) => [effect.tokenId, effect.regionId].join(':'))
                .sort(),
        ).toEqual(
            result.baselineMemberships
                .flatMap((members: string[], index: number) =>
                    members.map((tokenId) =>
                        [tokenId, [result.firstId, result.secondId][index]].join(':'),
                    ),
                )
                .sort(),
        )
        expect(result.afterLeave).toEqual({
            effectRegionIds: [],
            memberships: result.baselineMemberships,
            unrelatedEffects: result.initialUnrelatedEffects,
        })
        expect(result.afterReentry.sort()).toEqual([result.firstId, result.secondId].sort())
        expect(result.afterReentryMemberships).toEqual(
            result.baselineMemberships.map((members: string[]) =>
                [...members, result.targetTokenId].sort(),
            ),
        )
        expect(result.afterReentryUnrelatedEffects).toEqual(result.initialUnrelatedEffects)
        expect(result.afterFirstDeletion).toEqual([result.secondId])
        expect(result.afterExpiry).toEqual([result.secondId])
    })
})
