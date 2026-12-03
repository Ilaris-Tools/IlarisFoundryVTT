/**
 * E2E-026 – Pre-Effect: Resist Flow End-to-End
 *
 * @spec openspec/changes/add-pre-effect-e2e-tests/specs/pre-effect-e2e-tests/spec.md
 * @scenario Resist whisper sent to target
 * @scenario Resist button click opens FertigkeitDialog
 * @scenario Resist dialog displays correct Erschwernis
 *
 * Verifies the complete resist chain:
 *   1. Cast a spell with avoidTest → whisper ChatMessage with .resist-button
 *   2. Click .resist-button → FertigkeitDialog opens
 *   3. Dialog title contains "Widerstandsprobe"
 *   4. Erschwernis is displayed in the dialog
 *
 * Uses Ignifaxius. Compendium data has avoidTest.enabled=false, so the test
 * enables avoidTest (attribute-based) on the actor's spell before casting.
 */

import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    clickResistButton,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    openActorSheet,
    openChatSidebar,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const SPELL_NAME = 'Ignifaxius'
const IMPORTED_FLUCH_NAME = 'Fluch des Gewürms [E2E-026 korrigiert]'
const RESIST_ATTRIBUT = 'KO'
const RESIST_DIFFICULTY = 12

async function openResistDialog(
    page: any,
    spellName = SPELL_NAME,
    resistDifficulty = RESIST_DIFFICULTY,
    requiresDefenseDecline = true,
) {
    const actorWindow = await openActorSheet(page, ACTOR_NAME)
    await openSpellDialog(actorWindow, spellName)

    const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(spellDialog).toBeVisible({ timeout: 15000 })
    await spellDialog.locator('button[data-action="showNearby"]').click()
    const targetDialog = page.locator('.target-selection-dialog').last()
    await expect(targetDialog).toBeVisible({ timeout: 5000 })
    await targetDialog.locator('.target-sel-row').filter({ hasText: ACTOR_NAME }).first().click()
    await targetDialog.locator('button.submit').click()

    const neutralMod = await page.evaluate(
        ({ name, spellName }: { name: string; spellName: string }) => {
            const actor = game.actors.getName(name)
            const spell = actor?.items.find((item: any) => item.name?.includes(spellName))
            return -(spell?.system?.pw ?? 0)
        },
        { name: ACTOR_NAME, spellName },
    )
    const modInput = spellDialog.locator('input[id^="modifikator-"]')
    await modInput.fill(String(neutralMod))
    await modInput.dispatchEvent('change')
    await page.evaluate(() => {
        CONFIG.Dice.randomUniform = () => 0.01
    })

    const beforeCount = await page.evaluate(() => game.messages.contents.length)
    const rollButton = spellDialog.locator(
        '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
    )
    await rollButton.click()
    const chatIncreased = await page
        .waitForFunction(
            (baseline: number) => game.messages.contents.length > baseline,
            beforeCount,
            {
                timeout: 4000,
            },
        )
        .then(() => true)
        .catch(() => false)
    if (!chatIncreased) {
        await page.evaluate(() => {
            document
                .querySelector(
                    '.application.uebernatuerlich-dialog .modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
                )
                ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        })
    }

    await openChatSidebar(page)
    if (requiresDefenseDecline) await declineBallisticDefense(page)
    await page
        .waitForFunction(() => document.querySelectorAll('.resist-button').length > 0, undefined, {
            timeout: 20000,
        })
        .catch(async () => {
            const state = await page.evaluate(() => ({
                messages: game.messages.contents.slice(-4).map((message: any) => ({
                    content: String(message.content ?? '').slice(0, 240),
                    flavor: message.flavor,
                })),
                dialogs: Array.from(foundry.applications.instances.values())
                    .filter((app: any) => app.item?.type === 'zauber')
                    .map((app: any) => ({
                        item: app.item.name,
                        preEffects: app.getEffectiveSpellModificationContext?.().preEffects?.length,
                        targets: app.selectedActors?.length,
                    })),
            }))
            throw new Error(`No resistance request after cast: ${JSON.stringify(state)}`)
        })
    await clickResistButton(page)
    const fertigkeitDialog = page.locator('.application.fertigkeit-dialog').last()
    await expect(fertigkeitDialog).toBeVisible({ timeout: 15000 })
    await expect(fertigkeitDialog).toContainText(String(resistDifficulty))
    return fertigkeitDialog
}

async function declineBallisticDefense(page: any) {
    await page.waitForFunction(
        () => document.querySelectorAll('.defend-button[data-weapon-id="no-defense"]').length > 0,
        undefined,
        { timeout: 20000 },
    )
    await page.evaluate(() => {
        const buttons = document.querySelectorAll('.defend-button[data-weapon-id="no-defense"]')
        ;(buttons[buttons.length - 1] as HTMLElement).click()
    })
}

async function resolveResist(page: any, success: boolean) {
    await page.evaluate((resistSuccess: boolean) => {
        const dialog = Array.from((foundry.applications as any).instances?.values() ?? []).find(
            (app: any) => app._resistContext,
        ) as any
        if (!dialog) throw new Error('Resist dialog context not found')
        Hooks.callAll('Ilaris.postSkillRoll', dialog, { rollResult: { success: resistSuccess } })
    }, success)
    await page.waitForFunction(
        () =>
            !Array.from((foundry.applications as any).instances?.values() ?? []).some(
                (app: any) => app._resistContext,
            ),
        undefined,
        { timeout: 10000 },
    )
}

test.describe('E2E-026 · Pre-Effect Resist Flow', () => {
    let snapshot: ActorDefaultSnapshot | undefined
    let targetSelectionSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let initialEffectIds: string[] | undefined
    let verifyTiedFixture = false
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(() => {
        session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        snapshot = undefined
        targetSelectionSetting = undefined
        initialEffectIds = undefined
        verifyTiedFixture = false
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page).catch(() => {})
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        snapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        initialEffectIds = await page.evaluate(
            (name) =>
                Array.from(game.actors.getName(name)?.effects ?? []).map(
                    (effect: any) => effect.id,
                ),
            ACTOR_NAME,
        )

        await page.evaluate(
            async ({ name, spellName, attribut, difficulty }) => {
                const actor = game.actors.getName(name)
                if (!actor) throw new Error(`Actor not found: ${name}`)

                await actor.update({
                    'system.abgeleitete.asp_stern': 50,
                    'system.gesundheit.wunden': 0,
                    'system.gesundheit.erschoepfung': 0,
                })

                // Compendium Ignifaxius has avoidTest.enabled=false. Enable it for this test
                // using an attribute-based resist so we don't depend on a specific skill name.
                const spell = actor.items.find((i: any) => i.name?.includes(spellName))
                if (!spell) throw new Error(`Spell not found on actor: ${spellName}`)

                const preEffects = foundry.utils.deepClone(spell.system?.preEffects ?? [])
                const list = Array.isArray(preEffects)
                    ? preEffects
                    : Object.values(preEffects as Record<string, unknown>)

                if (list.length === 0) {
                    list.push({
                        baseDuration: 0,
                        instant: true,
                        changes: [
                            {
                                key: 'system.gesundheit.wunden',
                                type: 'add',
                                value: '4W6',
                                damageType: 'FEUER',
                            },
                        ],
                        avoidTest: {
                            enabled: true,
                            fertigkeit: '',
                            attribut,
                            diminishedOnly: false,
                            resistDifficulty: difficulty,
                        },
                    })
                } else {
                    for (const pe of list as any[]) {
                        pe.instant = false
                        pe.baseDuration = 1
                        pe.changes = [
                            {
                                key: 'system.attribute.KO.pw',
                                type: 'add',
                                value: '5',
                                diminishedValue: '2',
                            },
                        ]
                        pe.avoidTest = {
                            ...(pe.avoidTest ?? {}),
                            enabled: true,
                            fertigkeit: '',
                            attribut,
                            diminishedOnly: false,
                            resistDifficulty: difficulty,
                        }
                        pe.resistanceOutcomes = {
                            failure: {
                                enabled: true,
                                changes: [],
                                ilarisModifiers: [],
                                marker: {
                                    enabled: true,
                                    id: 'handlungsunfaehig',
                                    label: 'Handlungsunfähig',
                                },
                                condition: { enabled: false, statusId: '' },
                            },
                            success: {
                                enabled: true,
                                changes: [],
                                ilarisModifiers: [
                                    {
                                        phase: 'roll',
                                        target: 'probe',
                                        value: '-4',
                                        selector: {},
                                    },
                                ],
                                marker: { enabled: false, id: '', label: '' },
                                condition: { enabled: false, statusId: '' },
                            },
                        }
                    }
                }

                // This case exercises the defense-then-resistance path. The
                // published Actor fixture predates the ballistic flag, so set
                // it explicitly instead of relying on an Item sync.
                await spell.update({
                    'system.preEffects': list,
                    'system.ballistic.enabled': true,
                })
            },
            {
                name: ACTOR_NAME,
                spellName: SPELL_NAME,
                attribut: RESIST_ATTRIBUT,
                difficulty: RESIST_DIFFICULTY,
            },
        )

        await clearChatLog(page)
        await openChatSidebar(page)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'close open applications',
                run: async () => {
                    await closeOpenApplications(page)
                    await expect(
                        page.locator(
                            '.application.uebernatuerlich-dialog, .application.fertigkeit-dialog, ' +
                                '.target-selection-dialog, form.application.sheet.ilaris.actor',
                        ),
                    ).toHaveCount(0)
                },
            },
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'restore actor',
                run: () =>
                    snapshot ? restoreActorFromDefaultSnapshot(page, snapshot) : Promise.resolve(),
            },
            {
                name: 'verify tied-skill Item source restoration',
                run: () => {
                    if (!verifyTiedFixture || !snapshot) return Promise.resolve()
                    const savedItems = snapshot.items.filter(({ source }) => {
                        const item = source as { name?: string; type?: string }
                        return (
                            (item.type === 'zauber' && item.name?.includes(SPELL_NAME)) ||
                            item.type === 'uebernatuerlicheFertigkeit' ||
                            item.type === 'uebernatuerliche_fertigkeit'
                        )
                    })
                    return page.evaluate(
                        ({ actorId, items }) => {
                            const actor = game.actors.get(actorId)
                            if (!actor) throw new Error(`Actor ${actorId} is missing after restore`)
                            for (const saved of items) {
                                const current = actor.items.get(saved.id)
                                if (!current) {
                                    throw new Error(
                                        `Embedded Item ${saved.id} is missing after restore`,
                                    )
                                }
                                const expectedSource = foundry.utils.deepClone(saved.source)
                                const currentSource = current.toObject()
                                // Foundry regenerates _stats on Document API updates.
                                delete expectedSource._stats
                                delete currentSource._stats
                                const difference = foundry.utils.diffObject(
                                    expectedSource,
                                    currentSource,
                                    { bidirectional: true },
                                )
                                if (Object.keys(difference).length > 0) {
                                    throw new Error(
                                        `Embedded Item ${saved.id} source differs after restore: ` +
                                            JSON.stringify(difference),
                                    )
                                }
                            }
                        },
                        { actorId: snapshot.actorId, items: savedItems },
                    )
                },
            },
            {
                name: 'remove test effects',
                run: () =>
                    initialEffectIds
                        ? page.evaluate(
                              async ({ name, effectIds }) => {
                                  const actor = game.actors.getName(name)
                                  const createdEffectIds = Array.from(actor?.effects ?? [])
                                      .filter((effect: any) => !effectIds.includes(effect.id))
                                      .map((effect: any) => effect.id)
                                  if (createdEffectIds.length > 0) {
                                      await actor?.deleteEmbeddedDocuments(
                                          'ActiveEffect',
                                          createdEffectIds,
                                      )
                                  }
                              },
                              { name: ACTOR_NAME, effectIds: initialEffectIds },
                          )
                        : Promise.resolve(),
            },
            {
                name: 'restore target selection',
                run: () =>
                    targetSelectionSetting
                        ? restoreFoundrySetting(page, targetSelectionSetting)
                        : Promise.resolve(),
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
        ])
    })

    test('Resist whisper is sent and FertigkeitDialog opens with correct parameters', async () => {
        const page = session!.page
        const actorWindow = await openActorSheet(page, ACTOR_NAME)
        await openSpellDialog(actorWindow, SPELL_NAME)

        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(spellDialog).toBeVisible({ timeout: 15000 })

        // Click "Andere Akteure" to select target
        await spellDialog.locator('button[data-action="showNearby"]').click()
        const targetDialog = page.locator('.target-selection-dialog').last()
        await expect(targetDialog).toBeVisible({ timeout: 5000 })
        const targetRow = targetDialog
            .locator('.target-sel-row')
            .filter({ hasText: ACTOR_NAME })
            .first()
        await targetRow.click()
        await targetDialog.locator('button.submit').click()

        // Set neutralMod = -PW for raw d20
        const neutralMod = await page.evaluate(
            ({ name, spellName }) => {
                const actor = game.actors.getName(name)
                const spell = actor?.items.find((i: any) => i.name?.includes(spellName))
                const pw = spell?.system?.pw ?? 0
                return -pw
            },
            { name: ACTOR_NAME, spellName: SPELL_NAME },
        )

        const modInput = spellDialog.locator('input[id^="modifikator-"]')
        await modInput.fill(String(neutralMod))
        await modInput.dispatchEvent('change')

        // Force spell success (d20=20)
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })

        const beforeCount = await page.evaluate(() => game.messages.contents.length)

        // Click roll button
        const rollButton = spellDialog.locator(
            '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
        )
        await rollButton.click()

        // Wait for chat message with fallback for flaky AppV2 clicks
        const chatIncreased = await page
            .waitForFunction((baseline) => game.messages.contents.length > baseline, beforeCount, {
                timeout: 4000,
            })
            .then(() => true)
            .catch(() => false)

        if (!chatIncreased) {
            await page.evaluate(() => {
                const node = document.querySelector(
                    '.application.uebernatuerlich-dialog .modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
                )
                node?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
            })
        }

        // Resist prompt is fire-and-forget after the roll message — open chat and wait for the button.
        await openChatSidebar(page)
        await declineBallisticDefense(page)
        await page.waitForFunction(() => document.querySelectorAll('.resist-button').length > 0, {
            timeout: 20000,
        })

        // Click resist button
        await clickResistButton(page)

        // FertigkeitDialog opens
        const fertigkeitDialog = page.locator('.application.fertigkeit-dialog').last()
        await expect(fertigkeitDialog).toBeVisible({ timeout: 15000 })
        const dialogTitle = await fertigkeitDialog.locator('.window-title').textContent()
        expect(dialogTitle).toContain('Widerstandsprobe')
        await expect(fertigkeitDialog).toContainText('Erschwernis')
        await expect(fertigkeitDialog).toContainText(String(RESIST_DIFFICULTY))
    })

    test('Konfiguriertes nicht erworbenes Talent bleibt in der Widerstandsprobe gewählt', async ({}, testInfo) => {
        const page = session!.page
        const diagnostics: string[] = []
        const onConsole = (message: import('@playwright/test').ConsoleMessage) => {
            if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
        }
        const onPageError = (error: Error) => diagnostics.push(error.message)
        page.on('console', onConsole)
        page.on('pageerror', onPageError)
        try {
            const fixture = await page.evaluate(
                async ({ actorName, spellName }) => {
                    const actor = game.actors.getName(actorName) as any
                    const entries: any[] = []
                    for (const packId of JSON.parse(
                        game.settings.get('Ilaris', 'talentePacks') || '[]',
                    )) {
                        const pack = game.packs.get(packId)
                        if (!pack) throw new Error(`Configured talent pack missing: ${packId}`)
                        entries.push(
                            ...Array.from(
                                await pack.getIndex({ fields: ['type', 'system.fertigkeit'] }),
                            ),
                        )
                    }
                    const skills = Array.from(actor.profan.fertigkeiten ?? []) as any[]
                    const candidate = entries.find((entry) => {
                        if (entry.type !== 'talent') return false
                        const skill = skills.find((item) => item.name === entry.system?.fertigkeit)
                        return (
                            skill &&
                            !(skill.system.talente || []).some(
                                (item: any) => item.name === entry.name,
                            )
                        )
                    })
                    if (!candidate)
                        throw new Error('Need an associated unpurchased resistance talent')
                    const skill = skills.find((item) => item.name === candidate.system.fertigkeit)
                    const spell = actor.items.find((item: any) => item.name?.includes(spellName))
                    const preEffects = foundry.utils.deepClone(spell.system.preEffects)
                    for (const preEffect of preEffects) {
                        preEffect.avoidTest.fertigkeit = skill.name
                        preEffect.avoidTest.talent = candidate.name
                        preEffect.avoidTest.attribut = ''
                    }
                    await spell.update({ 'system.preEffects': preEffects })
                    return { talent: candidate.name, pw: skill.system.pw }
                },
                { actorName: ACTOR_NAME, spellName: SPELL_NAME },
            )

            const dialog = await openResistDialog(page)
            const selected = dialog.locator('select[id^="talent-"] option:checked')
            await expect(selected).toContainText(`${fixture.talent} · nicht erworben`)
            await expect(dialog.locator('.base-value')).toContainText(`Basis PW: ${fixture.pw}`)
            await dialog.screenshot({ path: testInfo.outputPath('resist-unpurchased-talent.png') })
        } finally {
            page.off('console', onConsole)
            page.off('pageerror', onPageError)
        }
        expect(
            diagnostics.filter(
                (message) => message !== 'Waffeneigenschaft "Test" not found - skipping',
            ),
        ).toEqual([])
    })

    test('tied automatic casting rolls immediately without a Fertigkeit choice', async () => {
        const page = session!.page
        verifyTiedFixture = true
        const tiedSkills = await page.evaluate(
            async ({ name, spellName }) => {
                const actor = game.actors.getName(name)
                if (!actor) throw new Error(`E2E-026 setup: Actor ${name} is missing`)
                const spell = actor?.items.find((item: any) => item.name?.includes(spellName))
                if (!spell)
                    throw new Error(`E2E-026 setup: spell ${spellName} is missing on ${name}`)

                const skills = (Array.from(actor.uebernatuerlich?.fertigkeiten ?? []) as any[])
                    .filter(
                        (skill) =>
                            skill.id &&
                            skill.name &&
                            !skill.name.includes(',') &&
                            Number.isFinite(Number(skill.system?.basis)) &&
                            Number.isFinite(Number(skill.system?.pw)),
                    )
                    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
                const pair = skills
                    .filter(
                        (skill, index, all) =>
                            all.findIndex((entry) => entry.name === skill.name) === index,
                    )
                    .slice(0, 2)
                if (pair.length < 2) {
                    throw new Error(
                        `E2E-026 setup: ${name} needs two distinct owned supernatural skill Items ` +
                            `with numeric basis/PW; found ${JSON.stringify(skills.map((skill) => skill.name))}`,
                    )
                }

                const bestPw = Math.max(...pair.map((skill) => Number(skill.system.pw)))
                const updates = pair
                    .filter((skill) => Number(skill.system.pw) !== bestPw)
                    .map((skill) => ({
                        _id: skill.id,
                        'system.fw': bestPw - Number(skill.system.basis),
                    }))
                if (updates.length > 0) await actor.updateEmbeddedDocuments('Item', updates)

                const preparedPair = pair.map((skill) =>
                    (actor.uebernatuerlich?.fertigkeiten ?? []).find(
                        (entry: any) => entry.id === skill.id,
                    ),
                )
                if (preparedPair.some((skill) => !skill || Number(skill.system.pw) !== bestPw)) {
                    throw new Error(
                        `E2E-026 setup: equal-best supernatural PW was not established for ` +
                            `${pair.map((skill) => skill.name).join(', ')}`,
                    )
                }

                const names = pair.map((skill) => skill.name)
                await spell.update({
                    'system.fertigkeit_ausgewaehlt': 'auto',
                    'system.fertigkeiten': names.join(', '),
                })
                if (
                    spell.system.fertigkeit_ausgewaehlt !== 'auto' ||
                    spell.system.fertigkeiten !== names.join(', ')
                ) {
                    throw new Error('E2E-026 setup: spell did not retain the tied auto-skill pair')
                }
                return { names, bestPw }
            },
            { name: ACTOR_NAME, spellName: SPELL_NAME },
        )
        expect(tiedSkills.names).toHaveLength(2)

        const actorWindow = await openActorSheet(page, ACTOR_NAME)
        await openSpellDialog(actorWindow, SPELL_NAME)
        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(spellDialog).toBeVisible()
        const castContext = await page.evaluate(() => {
            const dialog = Array.from((foundry.applications as any).instances?.values() ?? [])
                .filter((app: any) => app.element?.classList?.contains('uebernatuerlich-dialog'))
                .at(-1) as any
            if (!dialog) throw new Error('E2E-026: visible casting dialog instance is missing')
            return {
                castSkill: dialog.getResolvedCastSkill(),
                basePW: dialog.castSkillContext?.basePW,
                requiresSelection: dialog.castSkillContext?.requiresSelection,
            }
        })
        expect(tiedSkills.names).toContain(castContext.castSkill)
        expect(castContext).toMatchObject({ basePW: tiedSkills.bestPw, requiresSelection: false })
        await expect(spellDialog.locator('[name="ilaris-cast-skill"]')).toHaveCount(0)
        await expect(spellDialog.locator('[data-action="angreifen"]')).toBeVisible()
        await spellDialog.screenshot({ path: 'test-results/tied-cast-skill-resolved.png' })
    })

    test('failed resist visibly applies only the configured marker outcome', async () => {
        const page = session!.page
        await openResistDialog(page)
        // The player opened the real resistance dialog. This deterministic hook dispatch is
        // limited to choosing the branch without relying on random dice during E2E.
        await resolveResist(page, false)
        await expect
            .poll(() =>
                page.evaluate((name) => {
                    const effect = Array.from(game.actors.getName(name)?.effects ?? []).find(
                        (entry: any) => entry.flags.ilaris?.resistanceOutcome === 'failure',
                    ) as any
                    return effect?.name ?? ''
                }, ACTOR_NAME),
            )
            .toContain('Handlungsunfähig — Ignifaxius')

        const provenance = await page.evaluate((name) => {
            const effect = Array.from(game.actors.getName(name)?.effects ?? []).find(
                (entry: any) => entry.flags.ilaris?.resistanceOutcome === 'failure',
            ) as any
            return {
                changes: effect?.changes ?? [],
                sourceItemUuid: effect?.flags.ilaris?.sourceItemUuid,
                spellUuid: effect?.flags.ilaris?.spellUuid,
                castSkill: effect?.flags.ilaris?.castSkill,
                markerId: effect?.flags.ilaris?.markerId,
            }
        }, ACTOR_NAME)
        expect(provenance).toMatchObject({
            changes: [],
            markerId: 'handlungsunfaehig',
        })
        expect(provenance.sourceItemUuid).toBe(provenance.spellUuid)
        expect(provenance.castSkill).not.toBe('auto')

        // The spell and resistance dialogs completed their visible player flow above.
        // Close only those transient apps before inspecting the actor sheet behind them.
        await page.evaluate(async () => {
            const dialogs = Array.from(
                (foundry.applications as any).instances?.values() ?? [],
            ).filter(
                (app: any) =>
                    app.element?.classList?.contains('uebernatuerlich-dialog') ||
                    app.element?.classList?.contains('fertigkeit-dialog'),
            )
            await Promise.all(dialogs.map((app: any) => app.close()))
        })
        const effectId = await page.evaluate(
            (name) =>
                Array.from(game.actors.getName(name)?.effects ?? []).find(
                    (entry: any) => entry.flags.ilaris?.resistanceOutcome === 'failure',
                )?.id,
            ACTOR_NAME,
        )
        const actorWindow = page.locator('form.application.sheet.ilaris.actor').last()
        await expect(actorWindow).toBeVisible()
        await actorWindow.locator('nav [data-tab="effekte"]').click()
        const row = actorWindow.locator(`tr.effekt-row[data-itemid="${effectId}"]`)
        await expect(row).toContainText('Handlungsunfähig — Ignifaxius')
        await expect(
            row.locator(`[data-action="itemEdit"][data-itemid="${effectId}"]`),
        ).toBeVisible()
        await actorWindow.screenshot({ path: 'test-results/resistance-outcome-effect-row.png' })
    })

    test('successful resist applies only the configured -4 outcome', async () => {
        const page = session!.page
        await openResistDialog(page)
        // See the failed branch above: the hook is a deterministic result selection only.
        await resolveResist(page, true)
        await expect
            .poll(() =>
                page.evaluate(
                    (name) =>
                        Array.from(game.actors.getName(name)?.effects ?? []).some(
                            (entry: any) => entry.flags.ilaris?.resistanceOutcome === 'success',
                        ),
                    ACTOR_NAME,
                ),
            )
            .toBe(true)
        const outcome = await page.evaluate((name) => {
            const effect = Array.from(game.actors.getName(name)?.effects ?? []).find(
                (entry: any) => entry.flags.ilaris?.resistanceOutcome === 'success',
            ) as any
            return {
                changes: effect?.changes,
                modifiers: effect?.system.ilarisModifiers,
                outcome: effect?.flags.ilaris?.resistanceOutcome,
            }
        }, ACTOR_NAME)
        expect(outcome).toMatchObject({
            changes: [],
            modifiers: [expect.objectContaining({ target: 'probe', value: '-4' })],
            outcome: 'success',
        })
    })

    test('imports Fluch des Gewürms and resolves its corrected resistance pair and failure branch', async ({}, testInfo) => {
        const page = session!.page
        const diagnostics: string[] = []
        const onConsole = (message: import('@playwright/test').ConsoleMessage) => {
            if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
        }
        const onPageError = (error: Error) => diagnostics.push(error.message)
        page.on('console', onConsole)
        page.on('pageerror', onPageError)
        try {
            const fixture = await page.evaluate(async (actorName) => {
                const actor = game.actors.getName(actorName) as any
                const pack = game.packs.get('Ilaris.zauberspruche-und-rituale') as any
                if (!actor || !pack)
                    throw new Error('Fluch E2E fixture: actor or spell pack is missing')
                const source = (await pack.getDocuments()).find(
                    (item: any) => item.name === 'Fluch des Gewürms',
                )
                if (!source)
                    throw new Error('Fluch des Gewürms is missing from the shipped spell pack')
                const sourceData = foundry.utils.deepClone(source.toObject())
                delete sourceData._id
                sourceData.name = 'Fluch des Gewürms [E2E-026 korrigiert]'
                const [created] = await actor.createEmbeddedDocuments('Item', [sourceData])
                if (!created)
                    throw new Error('Fluch E2E fixture: failed to import the shipped spell')
                return {
                    itemId: created.id,
                    preEffect: foundry.utils.deepClone(created.system.preEffects[0]),
                }
            }, ACTOR_NAME)

            expect(fixture.preEffect.avoidTest).toMatchObject({
                enabled: true,
                fertigkeit: 'Selbstbeherrschung',
                talent: 'Willenskraft',
                resistDifficulty: 16,
            })

            const dialog = await openResistDialog(page, IMPORTED_FLUCH_NAME, 16, false)
            await expect(dialog).toContainText('Widerstandsprobe')
            await expect(dialog).toContainText('Selbstbeherrschung')
            await expect(dialog.locator('select[id^="talent-"] option:checked')).toContainText(
                'Willenskraft',
            )
            await dialog.screenshot({ path: testInfo.outputPath('fluch-resistance-pair.png') })

            // The visible resistance request and configured pair are exercised through the UI;
            // this hook supplies only a deterministic failure result for the source outcome branch.
            await resolveResist(page, false)
            await expect
                .poll(() =>
                    page.evaluate(
                        ({ actorName, importedId }) => {
                            const actor = game.actors.getName(actorName) as any
                            return Array.from(actor.effects as any[]).some(
                                (effect: any) =>
                                    effect.flags?.ilaris?.resistanceOutcome === 'failure' &&
                                    effect.flags?.ilaris?.sourceItemUuid ===
                                        `Actor.${actor.id}.Item.${importedId}` &&
                                    effect.flags?.ilaris?.markerId === 'handlungsunfaehig',
                            )
                        },
                        { actorName: ACTOR_NAME, importedId: fixture.itemId },
                    ),
                )
                .toBe(true)
        } finally {
            page.off('console', onConsole)
            page.off('pageerror', onPageError)
        }
        expect(
            diagnostics.filter(
                (message) => message !== 'Waffeneigenschaft "Test" not found - skipping',
            ),
        ).toEqual([])
    })

    test('preselects a configured profane talent owned by the target', async () => {
        const page = session!.page
        const configured = await page.evaluate(
            async ({ name, spellName, difficulty }) => {
                const actor = game.actors.getName(name)
                const skill = actor?.profan?.fertigkeiten?.find(
                    (entry: any) => entry.system.talente?.length,
                )
                const talent = skill?.system.talente?.[0]
                const spell = actor?.items.find((item: any) => item.name?.includes(spellName))
                if (!skill || !talent || !spell)
                    throw new Error('Missing profane skill, talent, or spell')
                const preEffects = foundry.utils.deepClone(spell.system.preEffects ?? [])
                for (const preEffect of Object.values(preEffects) as any[]) {
                    preEffect.avoidTest = {
                        ...(preEffect.avoidTest ?? {}),
                        enabled: true,
                        fertigkeit: skill.name,
                        talent: talent.name,
                        attribut: '',
                        diminishedOnly: false,
                        resistDifficulty: difficulty,
                    }
                }
                await spell.update({ 'system.preEffects': preEffects })
                return {
                    skill: skill.name,
                    talent: talent.name,
                    pw: skill.system.pw,
                    pwt: skill.system.pwt,
                }
            },
            { name: ACTOR_NAME, spellName: SPELL_NAME, difficulty: RESIST_DIFFICULTY },
        )

        const dialog = await openResistDialog(page)
        await expect(dialog.locator('select[id^="talent-"] option:checked')).toHaveText(
            `${configured.talent} · erworben (PW(T))`,
        )
        await expect(dialog).toContainText(configured.skill)
        await expect(dialog.locator('.modifier-item.base-value')).toContainText(
            String(configured.pwt),
        )
    })

    test('uses ohne Talent when the target lacks the configured talent', async () => {
        const page = session!.page
        const configured = await page.evaluate(
            async ({ name, spellName, difficulty }) => {
                const actor = game.actors.getName(name)
                const skill = actor?.profan?.fertigkeiten?.find(
                    (entry: any) => entry.system.talente?.length,
                )
                const spell = actor?.items.find((item: any) => item.name?.includes(spellName))
                if (!skill || !spell) throw new Error('Missing profane skill or spell')
                const preEffects = foundry.utils.deepClone(spell.system.preEffects ?? [])
                for (const preEffect of Object.values(preEffects) as any[]) {
                    preEffect.avoidTest = {
                        ...(preEffect.avoidTest ?? {}),
                        enabled: true,
                        fertigkeit: skill.name,
                        talent: 'Nicht vorhandenes Talent',
                        attribut: '',
                        diminishedOnly: false,
                        resistDifficulty: difficulty,
                    }
                }
                await spell.update({ 'system.preEffects': preEffects })
                return { pw: skill.system.pw }
            },
            { name: ACTOR_NAME, spellName: SPELL_NAME, difficulty: RESIST_DIFFICULTY },
        )

        const dialog = await openResistDialog(page)
        await expect(dialog.locator('select[id^="talent-"]')).toHaveValue('-2')
        await expect(dialog.locator('.modifier-item.base-value')).toContainText(
            String(configured.pw),
        )
    })
})
