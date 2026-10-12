import {
    expect,
    test,
    type ConsoleMessage,
    type Locator,
    type Page,
    type TestInfo,
} from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    openActorSheet,
    openMeleeAttackDialogForWeapon,
    openPreEffectsTab,
    openRangedAttackDialogForWeapon,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const HERO_NAME = 'Testlauf-Held'
const FALKENAUGE = 'Falkenauge Meisterschuss'
const NEUN_STREICHE = 'Neun Streiche in einem'

async function clickRollAndReadLastMessage(page: Page, summary: Locator) {
    await expect(summary).toBeVisible()
    const messageCount = await page.evaluate(() => game.messages.contents.length)
    await summary.click()
    await page.waitForFunction((before) => game.messages.contents.length > before, messageCount, {
        timeout: 15000,
    })
    return page.evaluate(() => {
        const message = game.messages.contents.at(-1)
        return {
            flavor: message?.flavor ?? '',
            formula: message?.rolls?.[0]?.formula ?? '',
            total: message?.rolls?.[0]?.total ?? null,
        }
    })
}

async function importSpellForTest(page: Page, name: string, packId: string, itemId: string) {
    await page.evaluate(
        async ({ actorName, spellName, id, pack }) => {
            const actor = game.actors.getName(actorName)
            if (!actor) throw new Error(`Actor not found: ${actorName}`)
            if (actor.items.some((item: any) => item.name === spellName)) return
            const source = await game.packs.get(pack)?.getDocument(id)
            if (!source || source.name !== spellName)
                throw new Error(`${spellName} is missing from ${pack}`)
            const data = source.toObject()
            delete data._id
            await actor.createEmbeddedDocuments('Item', [data])
        },
        { actorName: ACTOR_NAME, spellName: name, id: itemId, pack: packId },
    )
}

async function castArmedSpell(page: Page, actorWindow: Locator, name: string, powerful: string) {
    await openSpellDialog(actorWindow, name)
    const dialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(name)
    await dialog.locator('.maneuver-header').click()
    const maneuver = dialog.locator('.maneuver-item').filter({ hasText: powerful }).first()
    await expect(maneuver).toBeVisible()
    const qs = maneuver.locator('input[type="number"]')
    await expect(qs).toBeVisible()
    await qs.fill('1')
    await qs.press('Tab')
    await expect(qs).toHaveValue('1')
    return dialog
}

async function expectCharge(page: Page, actorName: string, spellName: string, testInfo: TestInfo) {
    const actorWindow = await openActorSheet(page, actorName)
    await actorWindow.locator('nav [data-tab="effekte"]').click()
    const section = actorWindow.locator('section.tab.effekte')
    const row = section.locator('tr.effekt-row').filter({ hasText: spellName })
    await expect(row).toBeVisible()
    await expect(row.locator('.effekt-ladungen')).toHaveText('Ladungen: 1')
    await section.screenshot({
        path: testInfo.outputPath(`${spellName.replaceAll(' ', '-')}-charged.png`),
    })
    return { actorWindow, row }
}

async function prepareRangedHero(page: Page) {
    return page.evaluate(
        async ({ casterName, heroName }) => {
            const caster = game.actors.getName(casterName)
            const hero = game.actors.getName(heroName)
            if (!caster || !hero) throw new Error('Armed combat fixture actors are missing')
            let ranged = hero.items.find((item: any) => item.type === 'fernkampfwaffe')
            if (!ranged) {
                const source = caster.items.find((item: any) => item.type === 'fernkampfwaffe')
                if (!source) throw new Error('No baseline ranged weapon available')
                const data = source.toObject()
                delete data._id
                ;[ranged] = await hero.createEmbeddedDocuments('Item', [data])
            }
            const melee = hero.items.find((item: any) => item.type === 'nahkampfwaffe')
            if (!melee) throw new Error('Hero has no baseline melee weapon')

            let tokenId: string | undefined
            if (!canvas.tokens.placeables.some((token: any) => token.actor?.id === hero.id)) {
                const casterToken = caster.getActiveTokens()[0]
                if (!casterToken) throw new Error('Caster has no active scene Token')
                const [token] = await canvas.scene.createEmbeddedDocuments('Token', [
                    {
                        name: heroName,
                        actorId: hero.id,
                        actorLink: true,
                        hidden: false,
                        x: casterToken.document.x + canvas.grid.size * 2,
                        y: casterToken.document.y,
                    },
                ])
                tokenId = token.id
            }
            return { rangedWeapon: ranged.name, meleeWeapon: melee.name, tokenId }
        },
        { casterName: ACTOR_NAME, heroName: HERO_NAME },
    )
}

test.describe('E2E-033 · armed combat effects', () => {
    let actorSnapshot: ActorDefaultSnapshot
    let heroSnapshot: ActorDefaultSnapshot
    let originalEffectIds: string[] = []
    let originalHeroEffectIds: string[] = []
    let targetSelectionSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let createdHeroTokenId: string | undefined
    let runtimeDiagnostics: string[] = []
    const onConsole = (message: ConsoleMessage) => {
        if (message.type() === 'warning' || message.type() === 'error')
            runtimeDiagnostics.push(`${message.type()}: ${message.text()}`)
    }
    const onPageError = (error: Error) => runtimeDiagnostics.push(`pageerror: ${error.message}`)
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        await closeOpenApplications(page).catch(() => {})
        await captureDiceRandomUniform(page)
        actorSnapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        heroSnapshot = await captureActorDefaultSnapshot(page, HERO_NAME)
        originalEffectIds = await page.evaluate(
            (name) => game.actors.getName(name)?.effects.map((effect: any) => effect.id) ?? [],
            ACTOR_NAME,
        )
        originalHeroEffectIds = await page.evaluate(
            (name) => game.actors.getName(name)?.effects.map((effect: any) => effect.id) ?? [],
            HERO_NAME,
        )
        targetSelectionSetting = undefined
        createdHeroTokenId = undefined
        runtimeDiagnostics = []
        page.on('console', onConsole)
        page.on('pageerror', onPageError)
        await clearChatLog(page)
    })

    test.afterEach(async ({}, testInfo) => {
        const page = session!.page
        try {
            await runE2ECleanups([
                { name: 'dice source', run: () => restoreDiceRandomUniform(page) },
                {
                    name: 'armed-combat Active Effects',
                    run: () =>
                        page.evaluate(
                            async (actors) => {
                                for (const { actorName, baselineIds } of actors) {
                                    const actor = game.actors?.getName(actorName)
                                    if (!actor) throw new Error(`Actor not found: ${actorName}`)
                                    const createdIds = actor.effects
                                        .map((effect: any) => effect.id)
                                        .filter((id: string) => !baselineIds.includes(id))
                                    if (createdIds.length)
                                        await actor.deleteEmbeddedDocuments(
                                            'ActiveEffect',
                                            createdIds,
                                        )
                                }
                            },
                            [
                                { actorName: ACTOR_NAME, baselineIds: originalEffectIds },
                                { actorName: HERO_NAME, baselineIds: originalHeroEffectIds },
                            ],
                        ),
                },
                {
                    name: 'armed-combat Actor and Items',
                    run: async () => {
                        await restoreActorFromDefaultSnapshot(page, actorSnapshot)
                        await restoreActorFromDefaultSnapshot(page, heroSnapshot)
                    },
                },
                {
                    name: 'target selection setting',
                    run: () =>
                        targetSelectionSetting
                            ? restoreFoundrySetting(page, targetSelectionSetting)
                            : Promise.resolve(),
                },
                {
                    name: 'targeted and created Tokens',
                    run: () =>
                        page.evaluate(async (createdId) => {
                            for (const token of Array.from(game.user.targets)) {
                                token.setTarget(false, { user: game.user })
                            }
                            if (createdId) {
                                await canvas.scene?.deleteEmbeddedDocuments('Token', [createdId])
                                if (canvas.scene?.tokens.get(createdId))
                                    throw new Error(`Test Token ${createdId} remains after cleanup`)
                            }
                        }, createdHeroTokenId),
                },
                { name: 'chat log', run: () => clearChatLog(page) },
                { name: 'canonical E2E baseline', run: () => assertE2EBaseline(page) },
                {
                    name: 'browser diagnostics',
                    run: async () => {
                        const warnings = runtimeDiagnostics
                            .filter((entry) => entry.startsWith('warning: '))
                            .map((entry) => entry.replace(/^warning: /, ''))
                        const classified = classifyUIRuntimeDiagnostics(warnings)
                        await testInfo.attach('accepted-runtime-diagnostics', {
                            body: JSON.stringify(classified.accepted, null, 2),
                            contentType: 'application/json',
                        })
                        expect([
                            ...runtimeDiagnostics.filter((entry) => !entry.startsWith('warning: ')),
                            ...classified.unexpected,
                        ]).toEqual([])
                    },
                },
            ])
        } finally {
            page.off('console', onConsole)
            page.off('pageerror', onPageError)
        }
    })

    test('Neun Streiche stores a bounded count, consumes on a hit, and keeps snapshot damage', async () => {
        const page = session!.page
        const result = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            if (!actor) throw new Error('HatAlles wurde nicht gefunden.')
            let spell = actor.items.find((item: any) => item.name === 'Neun Streiche in einem')
            if (!spell) {
                const source = (
                    await game.packs?.get('Ilaris.liturgien-und-mirakel')?.getDocuments()
                )?.find((item: any) => item.name === 'Neun Streiche in einem')
                if (!source) throw new Error('Neun Streiche in einem fehlt im Kompendium.')
                ;[spell] = await actor.createEmbeddedDocuments('Item', [source.toObject()])
            }

            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            const armed =
                await import('/systems/Ilaris/scripts/effects/pre-effects/armed-combat-effects.js')
            const preEffect = spell.system.preEffects[0]
            await processor.createActiveEffectFromPreEffect(
                actor,
                preEffect,
                actor,
                spell,
                2,
                0,
                0,
                foundry.utils.randomID(),
                { previousHits: 99 },
            )

            const effect = Array.from(actor.effects).find(
                (entry: any) => entry.name === spell.name && entry.system.ilarisArmedCombat,
            ) as any
            const context = armed.getArmedAttackContext(actor, 'melee')
            const damage = await armed.resolveArmedAttack(actor, context, { confirmedHit: true })
            return {
                effectId: effect?.id,
                storedHits: effect?.system.ilarisArmedCombat?.inputs?.previousHits,
                damage,
                removed: !actor.effects.get(effect?.id),
            }
        }, ACTOR_NAME)

        expect(result.storedHits).toBe(8)
        // Authored W6 is normalized to Foundry's evaluable d6 roll notation.
        expect(result.damage).toBe('8d6')
        expect(result.removed).toBe(true)
    })

    test('Falkenauge affects only a ranged attack and a miss still consumes its charge', async () => {
        const page = session!.page
        const result = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            if (!actor) throw new Error('HatAlles wurde nicht gefunden.')
            let spell = actor.items.find((item: any) => item.name === 'Falkenauge Meisterschuss')
            if (!spell) {
                const source = (
                    await game.packs?.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
                )?.find((item: any) => item.name === 'Falkenauge Meisterschuss')
                if (!source) throw new Error('Falkenauge Meisterschuss fehlt im Kompendium.')
                ;[spell] = await actor.createEmbeddedDocuments('Item', [source.toObject()])
            }

            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            const armed =
                await import('/systems/Ilaris/scripts/effects/pre-effects/armed-combat-effects.js')
            await processor.createActiveEffectFromPreEffect(
                actor,
                spell.system.preEffects[0],
                actor,
                spell,
                8,
            )
            const effect = Array.from(actor.effects).find(
                (entry: any) => entry.name === spell.name && entry.system.ilarisArmedCombat,
            ) as any
            const melee = armed.getArmedAttackContext(actor, 'melee')
            const ranged = armed.getArmedAttackContext(actor, 'ranged')
            await armed.resolveArmedAttack(actor, ranged, { confirmedHit: false })
            return {
                effectId: effect?.id,
                meleeCount: melee.effects.length,
                rangedBonus: armed.getArmedAttackBonus(ranged),
                removed: !actor.effects.get(effect?.id),
            }
        }, ACTOR_NAME)

        expect(result.meleeCount).toBe(0)
        expect(result.rangedBonus).toBe(4)
        expect(result.removed).toBe(true)
    })

    test('Falkenauge visibly arms another actor for one ranged attack', async ({}, testInfo) => {
        const page = session!.page
        await importSpellForTest(
            page,
            FALKENAUGE,
            'Ilaris.zauberspruche-und-rituale',
            '1IrKao8Dho4TTgsR',
        )
        const fixture = await prepareRangedHero(page)
        createdHeroTokenId = fixture.tokenId

        // Same weapon and die result before/after casting expose the +6 attack modifier.
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.99
        })
        let heroWindow = await openActorSheet(page, HERO_NAME)
        await openRangedAttackDialogForWeapon(heroWindow, fixture.rangedWeapon)
        let attackDialog = page.locator('.application.fernkampf-dialog').last()
        await expect(attackDialog).toBeVisible()
        const unarmed = await clickRollAndReadLastMessage(
            page,
            attackDialog.locator('[data-action="angreifen"].attack-summary'),
        )
        expect(unarmed.flavor).toContain('Fernkampf')
        await closeOpenApplications(page)

        targetSelectionSetting = await enableTargetSelectionForTest(page)
        await page.evaluate(
            (actorName) =>
                game.actors.getName(actorName)?.update({ 'system.abgeleitete.asp_stern': 100 }),
            ACTOR_NAME,
        )
        const casterWindow = await openActorSheet(page, ACTOR_NAME)
        const spellDialog = await castArmedSpell(page, casterWindow, FALKENAUGE, 'Mächtige Magie')
        await spellDialog.locator('button[data-action="showNearby"]').click()
        const targetDialog = page.locator('.target-selection-dialog').last()
        await expect(targetDialog).toBeVisible()
        const targetRow = targetDialog.locator('.target-sel-row').filter({ hasText: HERO_NAME })
        await expect(targetRow).toBeVisible()
        await targetRow.click()
        await targetDialog.locator('button.submit').click()
        await expect(spellDialog.locator('.selected-actors-list')).toContainText(HERO_NAME)

        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })
        await clickRollAndReadLastMessage(
            page,
            spellDialog.locator('[data-action="angreifen"].talent-summary'),
        )
        await page.waitForFunction(
            ({ heroName, spellName }) =>
                game.actors
                    .getName(heroName)
                    ?.effects.some((effect: any) => effect.name.includes(spellName)),
            { heroName: HERO_NAME, spellName: FALKENAUGE },
        )
        const materialized = await page.evaluate(
            ({ heroName, spellName }) => {
                const effect = game.actors
                    .getName(heroName)
                    ?.effects.find((entry: any) => entry.name.includes(spellName)) as any
                return {
                    attackBonus: effect?.system?.ilarisArmedCombat?.attackBonus,
                    charges: effect?.system?.ilarisArmedCombat?.remainingCharges,
                }
            },
            { heroName: HERO_NAME, spellName: FALKENAUGE },
        )
        expect(materialized).toEqual({ attackBonus: 6, charges: 1 })
        await closeOpenApplications(page)
        let charged = await expectCharge(page, HERO_NAME, FALKENAUGE, testInfo)

        // The nonmatching melee attack leaves the charge visible.
        await page.evaluate(() => game.settings.set('Ilaris', 'useTargetSelection', false))
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.99
        })
        await openMeleeAttackDialogForWeapon(charged.actorWindow, fixture.meleeWeapon)
        attackDialog = page.locator('.application.angriff-dialog').last()
        await expect(attackDialog).toBeVisible()
        await clickRollAndReadLastMessage(
            page,
            attackDialog.locator('[data-action="angreifen"].attack-summary'),
        )
        await attackDialog.locator('button[data-action="close"]').click()
        await charged.actorWindow.locator('nav [data-tab="effekte"]').click()
        await expect(charged.row.locator('.effekt-ladungen')).toHaveText('Ladungen: 1')

        await openRangedAttackDialogForWeapon(charged.actorWindow, fixture.rangedWeapon)
        attackDialog = page.locator('.application.fernkampf-dialog').last()
        await expect(attackDialog).toBeVisible()
        const armed = await clickRollAndReadLastMessage(
            page,
            attackDialog.locator('[data-action="angreifen"].attack-summary'),
        )
        expect(armed.flavor).toContain('Fernkampf')
        expect(Number(armed.total) - Number(unarmed.total)).toBe(6)
        await attackDialog.locator('button[data-action="close"]').click()
        await charged.actorWindow.locator('nav [data-tab="effekte"]').click()
        await expect(charged.row).toHaveCount(0)
        await charged.actorWindow
            .locator('section.tab.effekte')
            .screenshot({ path: testInfo.outputPath('Falkenauge-Meisterschuss-consumed.png') })
        await expect(page.locator('.notification.error')).not.toBeVisible()
    })

    test('Neun Streiche visibly consumes its charged attack with manual hits', async ({}, testInfo) => {
        const page = session!.page
        await importSpellForTest(
            page,
            NEUN_STREICHE,
            'Ilaris.liturgien-und-mirakel',
            'G1Ei7UA4kqCYhF8r',
        )
        await page.evaluate(
            (actorName) =>
                game.actors.getName(actorName)?.update({ 'system.abgeleitete.kap_stern': 100 }),
            ACTOR_NAME,
        )
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })
        let actorWindow = await openActorSheet(page, ACTOR_NAME)
        const meleeWeapon = await page.evaluate((actorName) => {
            const actor = game.actors.getName(actorName)
            const weapon = actor?.items.find((item: any) => item.type === 'nahkampfwaffe')
            if (!weapon) throw new Error('Caster has no melee weapon')
            return weapon.name
        }, ACTOR_NAME)
        await openMeleeAttackDialogForWeapon(actorWindow, meleeWeapon)
        let attackDialog = page.locator('.application.angriff-dialog').last()
        await expect(attackDialog).toBeVisible()
        const unarmed = await clickRollAndReadLastMessage(
            page,
            attackDialog.locator('[data-action="angreifen"].attack-summary'),
        )
        await closeOpenApplications(page)

        actorWindow = await openActorSheet(page, ACTOR_NAME)
        const spellDialog = await castArmedSpell(
            page,
            actorWindow,
            NEUN_STREICHE,
            'Mächtige Liturgie',
        )
        const previousHits = spellDialog.locator('[name="ilaris-armed-input-previousHits"]')
        await expect(previousHits).toBeVisible()
        await previousHits.fill('5')
        await previousHits.press('Tab')
        await expect(previousHits).toHaveValue('5')
        await clickRollAndReadLastMessage(
            page,
            spellDialog.locator('[data-action="angreifen"].talent-summary'),
        )
        await page.waitForFunction(
            ({ actorName, spellName }) =>
                game.actors
                    .getName(actorName)
                    ?.effects.some((effect: any) => effect.name.includes(spellName)),
            { actorName: ACTOR_NAME, spellName: NEUN_STREICHE },
        )
        const materialized = await page.evaluate(
            ({ actorName, spellName }) => {
                const effect = game.actors
                    .getName(actorName)
                    ?.effects.find((entry: any) => entry.name.includes(spellName)) as any
                return {
                    attackBonus: effect?.system?.ilarisArmedCombat?.attackBonus,
                    previousHits: effect?.system?.ilarisArmedCombat?.inputs?.previousHits,
                    charges: effect?.system?.ilarisArmedCombat?.remainingCharges,
                }
            },
            { actorName: ACTOR_NAME, spellName: NEUN_STREICHE },
        )
        expect(materialized).toEqual({ attackBonus: 2, previousHits: 5, charges: 1 })
        await closeOpenApplications(page)
        const charged = await expectCharge(page, ACTOR_NAME, NEUN_STREICHE, testInfo)
        await openMeleeAttackDialogForWeapon(charged.actorWindow, meleeWeapon)
        attackDialog = page.locator('.application.angriff-dialog').last()
        await expect(attackDialog).toBeVisible()
        const armed = await clickRollAndReadLastMessage(
            page,
            attackDialog.locator('[data-action="angreifen"].attack-summary'),
        )
        expect(armed.flavor).toContain('Attacke')
        expect(Number(armed.total) - Number(unarmed.total)).toBe(2)
        const damage = attackDialog.locator('[data-action="schaden"].damage-summary')
        const damageMessage = await clickRollAndReadLastMessage(page, damage)
        expect(damageMessage.formula).toMatch(/5d6/i)
        await attackDialog.locator('button[data-action="close"]').click()
        await charged.actorWindow.locator('nav [data-tab="effekte"]').click()
        await expect(charged.row).toHaveCount(0)
        await charged.actorWindow
            .locator('section.tab.effekte')
            .screenshot({ path: testInfo.outputPath('Neun-Streiche-in-einem-consumed.png') })
        await expect(page.locator('.notification.error')).not.toBeVisible()
    })

    test('armed effect editor shows the matching-attack caption and adjacent bonus controls', async ({}, testInfo) => {
        const page = session!.page
        await importSpellForTest(
            page,
            FALKENAUGE,
            'Ilaris.zauberspruche-und-rituale',
            '1IrKao8Dho4TTgsR',
        )
        const actorWindow = await openActorSheet(page, ACTOR_NAME)
        await actorWindow.locator('nav [data-tab="uebernatuerlich"]').click()
        const spellRow = actorWindow
            .locator('section.tab.uebernatuerlich tbody tr:not(.hero-expandable-row-hidden)')
            .filter({ hasText: FALKENAUGE })
            .first()
        await expect(spellRow).toBeVisible()
        await spellRow.locator('[data-action="itemEdit"]').click()
        const itemWindow = page
            .locator('.application.sheet.item')
            .filter({ hasText: FALKENAUGE })
            .last()
        await expect(itemWindow).toBeVisible()
        await openPreEffectsTab(itemWindow)

        const card = itemWindow.locator('.pre-effect-card').first()
        await card.locator('.pre-effect-accordion > summary').click()
        const armedSection = card.locator('.armed-combat-section')
        await expect(armedSection).toBeVisible()
        await expect(armedSection).toContainText('Nächster passender Angriff')
        await expect(armedSection).not.toContainText('Nächster erfolgreicher Angriff')
        const fields = armedSection.locator('.armed-combat-body > .form-group')
        await expect(fields.nth(2)).toContainText('AT-Bonus:')
        await expect(fields.nth(3)).toContainText(
            'AT-Bonus durch Mächtige Magie/Liturgie verstärken',
        )
        await expect(fields.nth(4)).toContainText('AT-Bonus je QS:')
        await expect(fields.nth(2).locator('input[type="number"]')).toHaveValue('4')
        await expect(fields.nth(3).locator('input[type="checkbox"]')).toBeChecked()
        await expect(fields.nth(4).locator('input[type="number"]')).toHaveValue('2')
        await armedSection.screenshot({ path: testInfo.outputPath('armed-attack-editor.png') })

        const trigger = await page.evaluate(
            ({ actorName, spellName }) => {
                const actor = game.actors.getName(actorName)
                const spell = actor?.items.find((item: any) => item.name === spellName)
                return spell?.system?.preEffects?.[0]?.armedCombat?.trigger ?? null
            },
            { actorName: ACTOR_NAME, spellName: FALKENAUGE },
        )
        expect(trigger).toBe('nextSuccessfulAttack')
    })
})
