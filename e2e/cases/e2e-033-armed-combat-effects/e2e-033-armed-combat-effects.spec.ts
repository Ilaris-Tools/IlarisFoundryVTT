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
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openChatSidebar,
    openMeleeAttackDialogForWeapon,
    openPreEffectsTab,
    openRangedAttackDialogForWeapon,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'E2E-033 Angreifer'
const HERO_NAME = 'E2E-033 Verteidiger'
const PLAYER_NAME = 'E2E-033 Spieler'
const FALKENAUGE = 'Falkenauge Meisterschuss'
const FALKENAUGE_TIERGEIST = 'Falkenauge Meisterschuss (Tiergeist)'
const NEUN_STREICHE = 'Neun Streiche in einem'
const ORDINARY_EFFECT_FIXTURE_MARKER = 'e2e-033-ordinary-effect-summary'
const ORDINARY_EFFECT_FIXTURE_NAME = 'E2E-033 gewöhnlicher ActiveEffect'
const ARMED_STACKING_EFFECT_FIXTURE_MARKER = 'e2e-033-armed-stacking-competitor'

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

function rangedPreviewModifier(heading: string) {
    const match = heading.match(/1W20([+-]\d+)$/)
    if (!match) throw new Error(`Unexpected ranged preview heading: ${heading}`)
    return Number(match[1])
}

function meleePreviewModifier(heading: string) {
    const match = heading.match(/1W20([+-]\d+)$/)
    if (!match) throw new Error(`Unexpected melee preview heading: ${heading}`)
    return Number(match[1])
}

async function importSpellForTest(
    page: Page,
    name: string,
    packId: string,
    itemId: string,
    allowStaleClone = false,
) {
    return page.evaluate(
        async ({ actorName, spellName, id, pack, allowClone }) => {
            const actor = game.actors.getName(actorName)
            if (!actor) throw new Error(`Actor not found: ${actorName}`)
            const source = await game.packs.get(pack)?.getDocument(id)
            if (
                !source ||
                source.name !== spellName ||
                !['zauber', 'liturgie'].includes(source.type)
            )
                throw new Error(`${spellName} is missing from ${pack}`)
            const data = source.toObject()
            if (!data.system?.preEffects?.length)
                throw new Error(`${spellName} has no configured source Pre-Effect`)
            const owned = actor.items.filter(
                (item: any) => item.name === spellName && item.type === source.type,
            )
            if (owned.length > 1)
                throw new Error(`${spellName} has ambiguous same-name owned copies`)
            if (owned.length === 1) {
                if (foundry.utils.equals(owned[0].system.preEffects, data.system.preEffects))
                    return { name: spellName, staleOwned: false }
                if (!allowClone)
                    throw new Error(
                        `E2E baseline mismatch: ${actorName}'s owned ${spellName} Pre-Effects differ from ${pack}. Restore or sync the baseline before running this test.`,
                    )
                data.name = `${spellName} [E2E source copy]`
                if (actor.items.some((item: any) => item.name === data.name))
                    throw new Error(`Temporary spell name is already occupied: ${data.name}`)
            }
            delete data._id
            await actor.createEmbeddedDocuments('Item', [data])
            return { name: data.name, staleOwned: owned.length === 1 }
        },
        {
            actorName: ACTOR_NAME,
            spellName: name,
            id: itemId,
            pack: packId,
            allowClone: allowStaleClone,
        },
    )
}

async function castArmedSpell(page: Page, actorWindow: Locator, name: string, powerful?: string) {
    await openSpellDialog(actorWindow, name)
    const dialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(name)
    if (!powerful) return dialog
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
    let supernaturalStackingSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let createdHeroTokenId: string | undefined
    let runtimeDiagnostics: string[] = []
    let clonedActorIds: string[] = []
    let clonedCasterTokenId = ''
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
        const page = session!.page
        await assertE2EBaseline(page)
        await closeOpenApplications(page).catch(() => {})
        await captureDiceRandomUniform(page)
        const fixture = await page.evaluate(
            async ({ attackerName, defenderName, playerName }) => {
                const originals = [
                    game.actors.getName('HatAlles'),
                    game.actors.getName('Testlauf-Held'),
                ] as any[]
                const existingToken = originals[0]?.getActiveTokens()[0]?.document
                if (!originals.every(Boolean) || !existingToken)
                    throw new Error('Baseline actors or caster token missing')
                const names = [attackerName, defenderName]
                const cleanup = { actorIds: [] as string[], tokenId: '', userId: '' }
                ;(window as any).__armedCloneCleanup = cleanup
                const player = (await User.create({
                    name: playerName,
                    role: CONST.USER_ROLES.PLAYER,
                })) as any
                cleanup.userId = player.id
                for (let i = 0; i < originals.length; i++) {
                    const source = originals[i].toObject()
                    delete source._id
                    source.name = names[i]
                    source.ownership = i === 0 ? { default: 0 } : { default: 0, [player.id]: 3 }
                    for (const item of source.items) {
                        if (!['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type)) continue
                        const value = item.system?.eigenschaften
                        const entries = Array.isArray(value) ? value : Object.values(value || {})
                        item.system.eigenschaften = entries.filter(
                            (entry: any) =>
                                (typeof entry === 'string' ? entry : entry?.key) !== 'Test',
                        )
                    }
                    const actor = (await Actor.create(source)) as any
                    cleanup.actorIds.push(actor.id)
                }
                const [token] = await canvas.scene.createEmbeddedDocuments('Token', [
                    {
                        name: attackerName,
                        actorId: cleanup.actorIds[0],
                        actorLink: true,
                        x: existingToken.x,
                        y: existingToken.y,
                        hidden: false,
                    },
                ])
                cleanup.tokenId = token.id
                return cleanup
            },
            { attackerName: ACTOR_NAME, defenderName: HERO_NAME, playerName: PLAYER_NAME },
        )
        clonedActorIds = fixture.actorIds
        clonedCasterTokenId = fixture.tokenId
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
        supernaturalStackingSetting = undefined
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
                    name: 'supernatural stacking setting',
                    run: () =>
                        supernaturalStackingSetting
                            ? restoreFoundrySetting(page, supernaturalStackingSetting)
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
                {
                    name: 'owned cloned actors and caster token',
                    run: () =>
                        page.evaluate(
                            async ({ actorIds, tokenId }) => {
                                const data = (window as any).__armedCloneCleanup
                                actorIds = data?.actorIds ?? actorIds
                                tokenId = data?.tokenId ?? tokenId
                                if (canvas.scene?.tokens.get(tokenId))
                                    await canvas.scene.deleteEmbeddedDocuments('Token', [tokenId])
                                const existing = actorIds.filter((id) => game.actors.get(id))
                                if (existing.length) await Actor.deleteDocuments(existing)
                                if (data?.userId && game.users.get(data.userId))
                                    await game.users.get(data.userId).delete()
                                if (
                                    canvas.scene?.tokens.get(tokenId) ||
                                    actorIds.some((id) => game.actors.get(id)) ||
                                    (data?.userId && game.users.get(data.userId))
                                )
                                    throw new Error('E2E-033 cloned fixture remains')
                                delete (window as any).__armedCloneCleanup
                            },
                            { actorIds: clonedActorIds, tokenId: clonedCasterTokenId },
                        ),
                },
                { name: 'canonical E2E baseline', run: () => assertE2EBaseline(page) },
                {
                    name: 'browser diagnostics',
                    run: async () => {
                        const warnings = runtimeDiagnostics
                            .filter((entry) => entry.startsWith('warning: '))
                            .map((entry) => entry.replace(/^warning: /, ''))
                        const classified = classifyUIRuntimeDiagnostics(warnings)
                        const systemWarnings = classified.accepted.filter(
                            (entry) => entry === 'Waffeneigenschaft "Test" not found - skipping',
                        )
                        await testInfo.attach('accepted-runtime-diagnostics', {
                            body: JSON.stringify(classified.accepted, null, 2),
                            contentType: 'application/json',
                        })
                        expect([
                            ...runtimeDiagnostics.filter((entry) => !entry.startsWith('warning: ')),
                            ...classified.unexpected,
                            ...systemWarnings,
                        ]).toEqual([])
                    },
                },
            ])
        } finally {
            page.off('console', onConsole)
            page.off('pageerror', onPageError)
        }
    })

    test('defender without attacker ownership resolves a charged ranged attack on the attacker client', async ({
        browser,
    }) => {
        const page = session!.page
        const playerContext = await browser.newContext()
        const player = await playerContext.newPage()
        const playerDiagnostics: string[] = []
        player.on('pageerror', (error) => playerDiagnostics.push(error.message))
        player.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                playerDiagnostics.push(message.text())
        })
        try {
            await loginAndJoinWorld(player, {
                ...foundryConfig,
                username: PLAYER_NAME,
            })
            const ownership = await player.evaluate(
                ({ attacker, defender }) => ({
                    attacker: game.actors.getName(attacker)?.isOwner,
                    defender: game.actors.getName(defender)?.isOwner,
                }),
                { attacker: ACTOR_NAME, defender: HERO_NAME },
            )
            expect(ownership).toEqual({ attacker: false, defender: true })
            const fixture = await prepareRangedHero(page)
            createdHeroTokenId = fixture.tokenId
            targetSelectionSetting = await enableTargetSelectionForTest(page)
            await importSpellForTest(
                page,
                FALKENAUGE,
                'Ilaris.zauberspruche-und-rituale',
                '1IrKao8Dho4TTgsR',
            )
            const setup = await page.evaluate(
                async ({ actorName, spellName }) => {
                    const actor = game.actors.getName(actorName) as any
                    const spell = actor.items.find((item: any) => item.name === spellName)
                    const processor =
                        await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                    await processor.createActiveEffectFromPreEffect(
                        actor,
                        spell.system.preEffects[0],
                        actor,
                        spell,
                        8,
                    )
                    const effect = actor.effects.find(
                        (entry: any) => entry.name === spellName && entry.system.ilarisArmedCombat,
                    )
                    const weapon = actor.items.find((item: any) => item.type === 'fernkampfwaffe')
                    if (!effect || !weapon)
                        throw new Error('Charged effect or ranged weapon missing')
                    return {
                        effectId: effect.id,
                        weapon: weapon.name,
                        charges: effect.system.ilarisArmedCombat.remainingCharges,
                    }
                },
                { actorName: ACTOR_NAME, spellName: FALKENAUGE },
            )
            expect(setup.charges).toBe(1)
            const actorWindow = await openActorSheet(page, ACTOR_NAME)
            await openRangedAttackDialogForWeapon(actorWindow, setup.weapon)
            const attack = page.locator('.application.fernkampf-dialog').last()
            await expect(attack).toBeVisible()
            await attack.locator('button[data-action="showNearby"]').click()
            const targets = page.locator('.target-selection-dialog').last()
            await expect(targets).toBeVisible()
            await targets.locator('.target-sel-row').filter({ hasText: HERO_NAME }).click()
            await targets.locator('button.submit').click()
            await expect(attack.locator('.selected-actors-list')).toContainText(HERO_NAME)
            await page.evaluate(() => {
                CONFIG.Dice.randomUniform = () => 0.5
            })
            await attack.locator('[data-action="angreifen"].attack-summary').click()
            await openChatSidebar(player)
            const noDefense = player.locator('.defend-button[data-weapon-id="no-defense"]').last()
            await expect(noDefense).toBeVisible({ timeout: 20000 })
            expect(
                await page.evaluate(
                    ({ actorName, effectId }) =>
                        game.actors.getName(actorName)?.effects.get(effectId)?.system
                            ?.ilarisArmedCombat?.remainingCharges,
                    { actorName: ACTOR_NAME, effectId: setup.effectId },
                ),
            ).toBe(1)
            await noDefense.click()
            await page.waitForFunction(
                ({ actorName, effectId }) => !game.actors.getName(actorName)?.effects.get(effectId),
                { actorName: ACTOR_NAME, effectId: setup.effectId },
            )
            await expect(page.locator('.notification.error')).not.toBeVisible()
            expect(playerDiagnostics).toEqual([])
        } finally {
            await playerContext.close()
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

    for (const { spellName, sourceId } of [
        { spellName: FALKENAUGE, sourceId: '1IrKao8Dho4TTgsR' },
        { spellName: FALKENAUGE_TIERGEIST, sourceId: 'ogVvNvldgbizNg48' },
    ])
        test(`${spellName} visibly arms another actor for one ranged attack`, async ({}, testInfo) => {
            const page = session!.page
            const imported = await importSpellForTest(
                page,
                spellName,
                'Ilaris.zauberspruche-und-rituale',
                sourceId,
                spellName === FALKENAUGE_TIERGEIST,
            )
            if (imported.staleOwned)
                testInfo.annotations.push({
                    type: 'baseline mismatch',
                    description: `Owned ${spellName} Pre-Effects differ from the compendium; this case casts a temporary source copy.`,
                })
            const fixture = await prepareRangedHero(page)
            createdHeroTokenId = fixture.tokenId

            // Keep the same noncritical die for the Tiergeist target attack and
            // its baseline. A Patzer would suppress the defense prompt.
            const attackDie = spellName === FALKENAUGE_TIERGEIST ? 0.5 : 0.99
            await page.evaluate((die) => {
                CONFIG.Dice.randomUniform = () => die
            }, attackDie)
            let heroWindow = await openActorSheet(page, HERO_NAME)
            await openRangedAttackDialogForWeapon(heroWindow, fixture.rangedWeapon)
            let attackDialog = page.locator('.application.fernkampf-dialog').last()
            await expect(attackDialog).toBeVisible()
            const unarmedSummary = attackDialog.locator('[data-action="angreifen"].attack-summary')
            const unarmedPreviewHeading = await unarmedSummary
                .locator('.summary-heading')
                .innerText()
            const unarmedBasisFK = Number(
                await unarmedSummary.locator('.modifier-item.base-value > span').innerText(),
            )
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
            const spellDialog = await castArmedSpell(
                page,
                casterWindow,
                imported.name,
                spellName === FALKENAUGE_TIERGEIST ? undefined : 'Mächtige Magie',
            )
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
            const cast = await clickRollAndReadLastMessage(
                page,
                spellDialog.locator('[data-action="angreifen"].talent-summary'),
            )
            try {
                await page.waitForFunction(
                    ({ heroName, spellName }) =>
                        game.actors
                            .getName(heroName)
                            ?.effects.some((effect: any) => effect.name.includes(spellName)),
                    { heroName: HERO_NAME, spellName },
                )
            } catch (error) {
                const diagnostics = await page.evaluate(
                    ({ casterName, heroName, spellName }) => ({
                        casterEffects: game.actors
                            .getName(casterName)
                            ?.effects.map((effect: any) => effect.name),
                        targetEffects: game.actors
                            .getName(heroName)
                            ?.effects.map((effect: any) => effect.name),
                        spell: game.actors
                            .getName(casterName)
                            ?.items.find((item: any) => item.name === spellName)?.system
                            ?.preEffects,
                        lastMessages: game.messages.contents.slice(-4).map((message: any) => ({
                            flavor: message.flavor,
                            total: message.rolls?.[0]?.total,
                            castSuccess: message.flags?.Ilaris?.spellCast?.success,
                            content: message.content?.slice(0, 300),
                        })),
                    }),
                    { casterName: ACTOR_NAME, heroName: HERO_NAME, spellName },
                )
                throw new Error(
                    `${spellName} cast did not create an armed effect: ${JSON.stringify({ cast, diagnostics })}`,
                    { cause: error },
                )
            }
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
                { heroName: HERO_NAME, spellName },
            )
            const expectedBonus = spellName === FALKENAUGE_TIERGEIST ? 4 : 6
            expect(materialized).toEqual({ attackBonus: expectedBonus, charges: 1 })
            await closeOpenApplications(page)
            let charged = await expectCharge(page, HERO_NAME, spellName, testInfo)
            await charged.row.getByRole('button', { name: 'Effekt bearbeiten' }).click()
            const effectSheet = page.locator('.application.ilaris-effect-config').last()
            await expect(effectSheet).toBeVisible()
            await effectSheet.locator('[data-tab="ilarisModifiers"]').first().click()
            await expect(effectSheet.locator('.ilaris-armed-combat-summary')).toContainText(
                'Fernkampf',
            )
            await expect(effectSheet.locator('.ilaris-armed-combat-summary')).toContainText(
                `+${expectedBonus} AT`,
            )
            await expect(effectSheet.locator('.ilaris-armed-combat-summary')).toContainText(
                'Verbleibende Ladungen',
            )
            await expect(effectSheet.locator('.ilaris-armed-combat-summary')).toContainText('1')
            await effectSheet.screenshot({
                path: testInfo.outputPath(`${spellName.replaceAll(' ', '-')}-effect.png`),
            })
            await effectSheet.locator('.window-header [data-action="close"]').click()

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

            if (spellName === FALKENAUGE_TIERGEIST)
                await page.evaluate(() => game.settings.set('Ilaris', 'useTargetSelection', true))
            await page.evaluate((die) => {
                CONFIG.Dice.randomUniform = () => die
            }, attackDie)
            await openRangedAttackDialogForWeapon(charged.actorWindow, fixture.rangedWeapon)
            attackDialog = page.locator('.application.fernkampf-dialog').last()
            await expect(attackDialog).toBeVisible()
            if (spellName === FALKENAUGE_TIERGEIST) {
                const attackSummary = attackDialog.locator(
                    '[data-action="angreifen"].attack-summary',
                )
                await expect(attackSummary.locator('.modifier-list')).toContainText('Basis FK:')
                const armedBasisFK = Number(
                    await attackSummary.locator('.modifier-item.base-value > span').innerText(),
                )
                expect(armedBasisFK).toBe(unarmedBasisFK)
                await expect(attackSummary.locator('.modifier-list')).toContainText(
                    `Ilaris: ${spellName} [E2E source copy]: 4`,
                )
                await expect(attackSummary.locator('.modifier-list')).toContainText(
                    'Addierte Modifikatoren: +4',
                )
                await expect(attackSummary.locator('.modifier-list')).not.toContainText(
                    'Bewaffneter Kampfeffekt',
                )
                const armedPreviewHeading = await attackSummary
                    .locator('.summary-heading')
                    .innerText()
                expect(rangedPreviewModifier(armedPreviewHeading)).toBe(
                    rangedPreviewModifier(unarmedPreviewHeading) + 4,
                )
                await attackSummary.screenshot({
                    path: testInfo.outputPath('Falkenauge-Tiergeist-ranged-preview.png'),
                })
            }
            let armed: { flavor: string; formula: string; total: number | null }
            if (spellName === FALKENAUGE_TIERGEIST) {
                await attackDialog.locator('button[data-action="showNearby"]').click()
                const targetDialog = page.locator('.target-selection-dialog').last()
                await expect(targetDialog).toBeVisible()
                await targetDialog
                    .locator('.target-sel-row')
                    .filter({ hasText: ACTOR_NAME })
                    .click()
                await targetDialog.locator('button.submit').click()
                await expect(attackDialog.locator('.selected-actors-list')).toContainText(
                    ACTOR_NAME,
                )
                const messageCount = await page.evaluate(() => game.messages.contents.length)
                await attackDialog.locator('[data-action="angreifen"].attack-summary').click()
                await page.waitForFunction(
                    (before) =>
                        game.messages.contents
                            .slice(before)
                            .some((message: any) => message.flags?.Ilaris?.defensePrompt),
                    messageCount,
                )
                armed = await page.evaluate((before) => {
                    const attack = game.messages.contents
                        .slice(before)
                        .find(
                            (message: any) =>
                                message.flavor?.includes('Fernkampf') && message.rolls?.length,
                        )
                    return {
                        flavor: attack?.flavor ?? '',
                        formula: attack?.rolls?.[0]?.formula ?? '',
                        total: attack?.rolls?.[0]?.total ?? null,
                    }
                }, messageCount)
                await openChatSidebar(page)
                await expect(
                    page.locator('.defend-button[data-weapon-id="no-defense"]').last(),
                ).toBeVisible()
                const dodge = page.locator('.defend-button.defend-akrobatik').last()
                await expect(dodge).toBeVisible()
                await dodge.click()
                const dodgeDialog = page
                    .locator('.application, .dialog')
                    .filter({ hasText: 'Ausweichen mit' })
                    .last()
                await expect(dodgeDialog).toBeVisible()
                await page.evaluate(() => {
                    CONFIG.Dice.randomUniform = () => 0.01
                })
                await dodgeDialog.getByRole('button', { name: 'OK' }).click()
            } else {
                armed = await clickRollAndReadLastMessage(
                    page,
                    attackDialog.locator('[data-action="angreifen"].attack-summary'),
                )
            }
            expect(armed.flavor).toContain('Fernkampf')
            if (spellName === FALKENAUGE_TIERGEIST)
                expect(armed.formula.replace(/\s/g, '')).toContain('+4')
            expect(Number(armed.total) - Number(unarmed.total)).toBe(expectedBonus)
            await attackDialog.locator('button[data-action="close"]').click()
            await charged.actorWindow.locator('nav [data-tab="effekte"]').click()
            await expect(charged.row).toHaveCount(0)
            await charged.actorWindow.locator('section.tab.effekte').screenshot({
                path: testInfo.outputPath(`${spellName.replaceAll(' ', '-')}-consumed.png`),
            })
            await expect(page.locator('.notification.error')).not.toBeVisible()
        })

    test('suppressed Falkenauge still consumes its charge after the visible attack roll', async ({}, testInfo) => {
        const page = session!.page
        await importSpellForTest(
            page,
            FALKENAUGE,
            'Ilaris.zauberspruche-und-rituale',
            '1IrKao8Dho4TTgsR',
        )
        const fixture = await prepareRangedHero(page)
        createdHeroTokenId = fixture.tokenId
        targetSelectionSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'useTargetSelection',
            false,
        )
        supernaturalStackingSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'supernaturalEffectStacking',
            'ilaris',
        )
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.99
        })
        const heroWindow = await openActorSheet(page, HERO_NAME)
        await openRangedAttackDialogForWeapon(heroWindow, fixture.rangedWeapon)
        let attackDialog = page.locator('.application.fernkampf-dialog').last()
        await expect(attackDialog).toBeVisible()
        const unarmedSummary = attackDialog.locator('[data-action="angreifen"].attack-summary')
        const unarmedPreviewHeading = await unarmedSummary.locator('.summary-heading').innerText()
        const unarmed = await clickRollAndReadLastMessage(page, unarmedSummary)
        expect(unarmed.flavor).toContain('Fernkampf')
        await closeOpenApplications(page)

        const setup = await page.evaluate(
            async ({ casterName, heroName, spellName, fixtureMarker }) => {
                const caster = game.actors.getName(casterName)
                const hero = game.actors.getName(heroName)
                const spell = caster?.items.find((item: any) => item.name === spellName)
                if (!caster || !hero || !spell)
                    throw new Error('Falkenauge source or armed-attack actors are missing')
                const processor =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                await processor.createActiveEffectFromPreEffect(
                    hero,
                    spell.system.preEffects[0],
                    caster,
                    spell,
                    8,
                    1,
                )
                const [competitor] = await hero.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: 'E2E-033 stärkerer übernatürlicher AT-Bonus',
                        changes: [],
                        system: {
                            ilarisSource: 'uebernatuerlich',
                            ilarisModifiers: [
                                { phase: 'roll', target: 'at', value: '8', selector: {} },
                            ],
                        },
                        flags: {
                            ilaris: { sourceType: 'uebernatuerlich' },
                            [game.system.id]: { e2eFixture: fixtureMarker },
                        },
                    },
                ])
                const armed = hero.effects.find(
                    (effect: any) =>
                        effect.name.includes(spellName) && effect.system.ilarisArmedCombat,
                ) as any
                if (!armed || !competitor) throw new Error('Armed competition fixtures missing')
                return {
                    armedId: armed.id,
                    attackBonus: armed.system.ilarisArmedCombat.attackBonus,
                    charges: armed.system.ilarisArmedCombat.remainingCharges,
                }
            },
            {
                casterName: ACTOR_NAME,
                heroName: HERO_NAME,
                spellName: FALKENAUGE,
                fixtureMarker: ARMED_STACKING_EFFECT_FIXTURE_MARKER,
            },
        )
        expect(setup).toMatchObject({ attackBonus: 6, charges: 1 })
        const { actorWindow: chargedHeroWindow } = await expectCharge(
            page,
            HERO_NAME,
            FALKENAUGE,
            testInfo,
        )
        await openRangedAttackDialogForWeapon(chargedHeroWindow, fixture.rangedWeapon)
        attackDialog = page.locator('.application.fernkampf-dialog').last()
        await expect(attackDialog).toBeVisible()
        const attackSummary = attackDialog.locator('[data-action="angreifen"].attack-summary')
        const modifierList = attackSummary.locator('.modifier-list')
        await expect(modifierList).toContainText(
            'Ilaris: E2E-033 stärkerer übernatürlicher AT-Bonus: 8',
        )
        await expect(modifierList).toContainText('Addierte Modifikatoren: +8')
        await expect(modifierList).not.toContainText(`Ilaris: ${FALKENAUGE}`)
        const previewHeading = await attackSummary.locator('.summary-heading').innerText()
        expect(rangedPreviewModifier(previewHeading)).toBe(
            rangedPreviewModifier(unarmedPreviewHeading) + 8,
        )
        const suppression = attackSummary.locator('..').locator('details.ilaris-suppression-ledger')
        await suppression.locator('summary').click()
        await expect(suppression).toContainText(`${FALKENAUGE}: 6`)
        await attackSummary.screenshot({
            path: testInfo.outputPath('Falkenauge-ranged-suppressed-preview.png'),
        })

        const armed = await clickRollAndReadLastMessage(page, attackSummary)
        expect(armed.formula.replace(/\s/g, '')).toContain('+8')
        expect(Number(armed.total) - Number(unarmed.total)).toBe(8)
        await page.waitForFunction(
            ({ heroName, effectId }) => !game.actors.getName(heroName)?.effects.get(effectId),
            { heroName: HERO_NAME, effectId: setup.armedId },
        )
        await attackDialog.locator('button[data-action="close"]').click()
        await chargedHeroWindow.locator('nav [data-tab="effekte"]').click()
        const row = chargedHeroWindow
            .locator('section.tab.effekte tr.effekt-row')
            .filter({ hasText: FALKENAUGE })
        await expect(row).toHaveCount(0)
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

    test('melee preview and roll use the unified ledger when an armed bonus is suppressed', async ({}, testInfo) => {
        const page = session!.page
        await importSpellForTest(
            page,
            NEUN_STREICHE,
            'Ilaris.liturgien-und-mirakel',
            'G1Ei7UA4kqCYhF8r',
        )
        const fixture = await prepareRangedHero(page)
        createdHeroTokenId = fixture.tokenId
        supernaturalStackingSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'supernaturalEffectStacking',
            'ilaris',
        )
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.99
        })
        let actorWindow = await openActorSheet(page, HERO_NAME)
        await openMeleeAttackDialogForWeapon(actorWindow, fixture.meleeWeapon)
        let attackDialog = page.locator('.application.angriff-dialog').last()
        await expect(attackDialog).toBeVisible()
        const unarmedSummary = attackDialog.locator('[data-action="angreifen"].attack-summary')
        const unarmedHeading = await unarmedSummary.locator('.summary-heading').innerText()
        const unarmed = await clickRollAndReadLastMessage(page, unarmedSummary)
        await closeOpenApplications(page)

        const setup = await page.evaluate(
            async ({ casterName, heroName, spellName, fixtureMarker }) => {
                const caster = game.actors.getName(casterName)
                const hero = game.actors.getName(heroName)
                const spell = caster?.items.find((item: any) => item.name === spellName)
                if (!caster || !hero || !spell) throw new Error('Melee armed fixtures are missing')
                const processor =
                    await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
                await processor.createActiveEffectFromPreEffect(
                    hero,
                    spell.system.preEffects[0],
                    caster,
                    spell,
                    8,
                    1,
                    0,
                    foundry.utils.randomID(),
                    { previousHits: 5 },
                )
                const [competitor] = await hero.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: 'E2E-033 stärkerer übernatürlicher AT-Bonus (Nahkampf)',
                        changes: [],
                        system: {
                            ilarisSource: 'uebernatuerlich',
                            ilarisModifiers: [
                                { phase: 'roll', target: 'at', value: '8', selector: {} },
                            ],
                        },
                        flags: {
                            ilaris: { sourceType: 'uebernatuerlich' },
                            [game.system.id]: { e2eFixture: fixtureMarker },
                        },
                    },
                ])
                const armed = hero.effects.find(
                    (effect: any) =>
                        effect.name.includes(spellName) && effect.system.ilarisArmedCombat,
                ) as any
                if (!armed || !competitor)
                    throw new Error('Melee armed competition was not created')
                return {
                    armedId: armed.id,
                    attackBonus: armed.system.ilarisArmedCombat.attackBonus,
                    charges: armed.system.ilarisArmedCombat.remainingCharges,
                }
            },
            {
                casterName: ACTOR_NAME,
                heroName: HERO_NAME,
                spellName: NEUN_STREICHE,
                fixtureMarker: ARMED_STACKING_EFFECT_FIXTURE_MARKER,
            },
        )
        expect(setup.attackBonus).toBe(2)
        expect(setup.charges).toBe(1)

        actorWindow = await openActorSheet(page, HERO_NAME)
        await openMeleeAttackDialogForWeapon(actorWindow, fixture.meleeWeapon)
        attackDialog = page.locator('.application.angriff-dialog').last()
        await expect(attackDialog).toBeVisible()
        const summary = attackDialog.locator('[data-action="angreifen"].attack-summary')
        const modifierList = summary.locator('.modifier-list')
        await expect(modifierList).toContainText(
            'E2E-033 stärkerer übernatürlicher AT-Bonus (Nahkampf): 8',
        )
        await expect(modifierList).toContainText('Addierte Modifikatoren: +8')
        await expect(modifierList).not.toContainText(NEUN_STREICHE)
        const suppression = summary.locator('..').locator('details.ilaris-suppression-ledger')
        await suppression.locator('summary').click()
        await expect(suppression).toContainText(`${NEUN_STREICHE}: 2`)
        await expect(suppression).toContainText(
            'Ein stärkerer übernatürlicher Effekt wirkt bereits.',
        )
        const armedHeading = await summary.locator('.summary-heading').innerText()
        expect(meleePreviewModifier(armedHeading)).toBe(meleePreviewModifier(unarmedHeading) + 8)
        await summary.screenshot({
            path: testInfo.outputPath('melee-unified-modifier-preview.png'),
        })
        await closeOpenApplications(page)

        actorWindow = await openActorSheet(page, HERO_NAME)
        await openMeleeAttackDialogForWeapon(actorWindow, fixture.meleeWeapon)
        const rollDialog = page.locator('.application.angriff-dialog').last()
        const rollSummary = rollDialog.locator('[data-action="angreifen"].attack-summary')
        const armed = await clickRollAndReadLastMessage(page, rollSummary)
        expect(armed.flavor).toContain('Attacke')
        expect(armed.formula.replace(/\s/g, '')).toContain(`+8`)
        expect(Number(armed.total) - Number(unarmed.total)).toBe(8)
        const after = await page.evaluate(
            ({ effectId, heroName }) => ({
                armedEffectExists: game.actors.getName(heroName)?.effects.has(effectId),
                competitorExists: game.actors
                    .getName(heroName)
                    ?.effects.some(
                        (effect: any) =>
                            effect.name === 'E2E-033 stärkerer übernatürlicher AT-Bonus (Nahkampf)',
                    ),
            }),
            { effectId: setup.armedId, heroName: HERO_NAME },
        )
        expect(after).toEqual({ armedEffectExists: false, competitorExists: true })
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
        const disclosure = card.locator('.pre-effect-accordion > summary')
        const summaryOrder = await disclosure.evaluate((summary) =>
            Array.from(summary.children).map((child) => child.className),
        )
        expect(summaryOrder.indexOf('authoring-card-title')).toBeLessThan(
            summaryOrder.indexOf('pre-effect-disclosure'),
        )
        await expect(disclosure).toContainText('Öffnen')
        await expect(card.locator('.pre-effect-disclosure-closed')).toBeVisible()
        await card.screenshot({ path: testInfo.outputPath('pre-effect-disclosure.png') })
        await disclosure.click()
        await expect(card.locator('.pre-effect-disclosure-open')).toBeVisible()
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

        await closeOpenApplications(page)
        const ordinaryEffect = await page.evaluate(
            async ({ actorName, effectName, fixtureMarker }) => {
                const actor = game.actors?.getName(actorName)
                if (!actor) throw new Error(`${actorName} wurde nicht gefunden.`)
                const [effect] = await actor.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: effectName,
                        img: 'icons/svg/aura.svg',
                        changes: [],
                        flags: {
                            [game.system.id]: { e2eFixture: fixtureMarker },
                        },
                    },
                ])
                return {
                    id: effect.id,
                    armedCombat: effect.system?.ilarisArmedCombat ?? null,
                }
            },
            {
                actorName: HERO_NAME,
                effectName: ORDINARY_EFFECT_FIXTURE_NAME,
                fixtureMarker: ORDINARY_EFFECT_FIXTURE_MARKER,
            },
        )
        expect(ordinaryEffect.armedCombat).toEqual({})

        const effectActorWindow = await openActorSheet(page, HERO_NAME)
        await effectActorWindow.locator('nav [data-tab="effekte"]').click()
        const ordinaryEffectRow = effectActorWindow.locator(
            `section.tab.effekte tr[data-itemid="${ordinaryEffect.id}"]`,
        )
        await expect(ordinaryEffectRow).toBeVisible()
        await ordinaryEffectRow.locator('[data-action="itemEdit"]').click()
        const ordinaryEffectSheet = page.locator('.application.ilaris-effect-config').last()
        await expect(ordinaryEffectSheet).toBeVisible()
        await ordinaryEffectSheet.locator('[data-tab="ilarisModifiers"]').first().click()
        await expect(ordinaryEffectSheet.locator('.ilaris-armed-combat-summary')).toHaveCount(0)
        await ordinaryEffectSheet.screenshot({
            path: testInfo.outputPath('ordinary-effect-summary.png'),
        })
    })
})
