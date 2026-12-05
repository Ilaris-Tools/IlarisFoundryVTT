/**
 * E2E-045 · Fesselranken Pre-Effect
 *
 * @spec openspec/changes/author-blitz-and-fesselranken-pre-effects/specs/pre-effect-e2e-tests/spec.md
 * @scenario Fesselranken materializes its hold effect
 */

import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'

import {
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    captureDiceRandomUniform,
    enableTargetSelectionForTest,
    openActorSheet,
    openChatSidebar,
    openSpellDialog,
    restoreFoundrySetting,
    restoreDiceRandomUniform,
} from '../../shared/fixtures/foundry'
import { E2E_BASELINE } from '../../shared/baseline'

const CASTER_NAME = E2E_BASELINE.actors.allCapabilities
const TARGET_NAME = E2E_BASELINE.actors.hero
const SPELL_NAME = 'E2E Fesselranken'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'

async function cleanupCase(
    page: import('@playwright/test').Page,
    {
        effectId,
        itemId,
        targetSelectionSetting,
        wounds,
    }: {
        effectId: string
        itemId: string
        targetSelectionSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | null
        wounds?: number
    },
) {
    await runE2ECleanups([
        {
            name: 'remove target effect',
            run: () =>
                effectId
                    ? page.evaluate(
                          async ({ actorName, id }) => {
                              const actor = game.actors?.getName(actorName) as any
                              if (!actor) throw new Error(`Missing target ${actorName}`)
                              if (actor.effects.get(id))
                                  await actor.deleteEmbeddedDocuments('ActiveEffect', [id])
                          },
                          { actorName: TARGET_NAME, id: effectId },
                      )
                    : Promise.resolve(),
        },
        {
            name: 'restore target wounds',
            run: () =>
                wounds === undefined
                    ? Promise.resolve()
                    : page.evaluate(
                          ({ actorName, value }) => {
                              const actor = game.actors?.getName(actorName) as any
                              if (!actor) throw new Error(`Missing target ${actorName}`)
                              return actor.update({ 'system.gesundheit.wunden': value })
                          },
                          { actorName: TARGET_NAME, value: wounds },
                      ),
        },
        {
            name: 'remove caster item',
            run: () =>
                itemId
                    ? page.evaluate(
                          async ({ actorName, id }) => {
                              const actor = game.actors?.getName(actorName) as any
                              if (!actor) throw new Error(`Missing caster ${actorName}`)
                              if (actor.items.get(id))
                                  await actor.deleteEmbeddedDocuments('Item', [id])
                          },
                          { actorName: CASTER_NAME, id: itemId },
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
        { name: 'close applications', run: () => closeOpenApplications(page) },
    ])
}

async function createCaseSpell(page: import('@playwright/test').Page): Promise<string> {
    return page.evaluate(
        async ({ actorName, packId, spellName }) => {
            const actor = game.actors?.getName(actorName) as any
            const source = (await game.packs?.get(packId)?.getDocuments())?.find(
                (item: any) => item.name === 'Fesselranken',
            ) as any
            if (!actor || !source) throw new Error('Fesselranken oder HatAlles fehlt.')
            const itemSource = source.toObject()
            delete itemSource._id
            itemSource.name = spellName
            const [item] = await actor.createEmbeddedDocuments('Item', [itemSource])
            return item.id as string
        },
        { actorName: CASTER_NAME, packId: SPELL_PACK, spellName: SPELL_NAME },
    )
}

async function castDornenfessel(page: import('@playwright/test').Page): Promise<string> {
    const actorSheet = await openActorSheet(page, CASTER_NAME)
    await openSpellDialog(actorSheet, SPELL_NAME)
    const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(spellDialog).toBeVisible({ timeout: 15000 })
    const dornenfessel = spellDialog.locator('input.spell-modification[value="dornenfessel"]')
    await expect(dornenfessel).toBeVisible()
    await dornenfessel.check()

    await spellDialog.locator('[data-action="showNearby"]').click()
    const targetDialog = page.locator('.target-selection-dialog').last()
    await expect(targetDialog).toBeVisible({ timeout: 10000 })
    await targetDialog.locator('.target-sel-row').filter({ hasText: TARGET_NAME }).first().click()
    await targetDialog.locator('button.submit').click()

    const neutralModifier = await page.evaluate(
        ({ casterName, spellName }) => {
            const spell = game.actors
                .getName(casterName)
                ?.items.find((item: any) => item.name === spellName)
            return -Number(spell?.system?.pw ?? 0)
        },
        { casterName: CASTER_NAME, spellName: SPELL_NAME },
    )
    const modifierInput = spellDialog.locator('input[id^="modifikator-"]')
    await modifierInput.fill(String(neutralModifier))
    await modifierInput.dispatchEvent('change')
    await page.evaluate(() => {
        ;(CONFIG.Dice as any).randomUniform = () => 0.01
    })
    await spellDialog
        .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
        .click()

    await page.waitForFunction(
        ({ actorName, spellName }) => {
            const actor = game.actors?.getName(actorName) as any
            return Array.from(actor?.effects ?? []).find(
                (effect: any) => effect.flags?.ilaris?.spellName === spellName,
            )?.id
        },
        { actorName: TARGET_NAME, spellName: SPELL_NAME },
        { timeout: 20000 },
    )
    return page.evaluate(
        ({ actorName, spellName }) =>
            Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).find(
                (effect: any) => effect.flags?.ilaris?.spellName === spellName,
            )?.id as string,
        { actorName: TARGET_NAME, spellName: SPELL_NAME },
    )
}

async function startEscape(page: import('@playwright/test').Page, effectId: string): Promise<void> {
    await closeOpenApplications(page)
    const targetSheet = await openActorSheet(page, TARGET_NAME)
    await targetSheet.locator('nav [data-tab="effekte"]').click()
    const escapeControl = targetSheet.locator(
        `section.tab.effekte [data-action="escapeEffect"][data-itemid="${effectId}"]`,
    )
    await expect(escapeControl).toBeVisible({ timeout: 10000 })
    await escapeControl.click()
    const selection = page
        .locator('.application.dialog, .application')
        .filter({ hasText: /Befreiungsprobe: / })
        .last()
    await expect(selection).toBeVisible({ timeout: 10000 })
    await selection.locator('[data-action="GE"]').click()
}

async function resolveCountercheck(
    page: import('@playwright/test').Page,
    { escapeRandom, counterRandom }: { escapeRandom: number; counterRandom: number },
): Promise<void> {
    await page.evaluate((random) => {
        ;(CONFIG.Dice as any).randomUniform = () => random
    }, escapeRandom)
    const escapeDialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
    await expect(escapeDialog).toBeVisible({ timeout: 15000 })
    await escapeDialog.locator('[data-action="previewClick"]').click()

    // The Actor sheet used to start the escape can cover the chat action.
    await closeOpenApplications(page)
    await openChatSidebar(page)
    const counterPrompt = page.locator('.ilaris-opposed-escape-button').last()
    await expect(counterPrompt).toBeVisible({ timeout: 15000 })
    await counterPrompt.click()
    const selection = page
        .locator('.application.dialog, .application')
        .filter({ hasText: /Gegenprobe: / })
        .last()
    await expect(selection).toBeVisible({ timeout: 10000 })
    await selection.locator('[data-action="GE"]').click()

    await page.evaluate((random) => {
        ;(CONFIG.Dice as any).randomUniform = () => random
    }, counterRandom)
    const counterDialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
    await expect(counterDialog).toBeVisible({ timeout: 15000 })
    await counterDialog.locator('[data-action="previewClick"]').click()
}

test.describe('E2E-045 · Fesselranken Pre-Effect', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let browserDiagnostics: string[] = []
    let casterAspBefore: number | null = null

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('pageerror', (error) => browserDiagnostics.push(error.message))
        session.page.on('console', (message) => {
            if (message.type() === 'error') browserDiagnostics.push(message.text())
        })
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        browserDiagnostics = []
        casterAspBefore = null
        await captureDiceRandomUniform(session!.page)
        casterAspBefore = await session!.page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            if (!actor) throw new Error(`${actorName} fehlt.`)
            const current = Number(actor.system?.abgeleitete?.asp_stern ?? 0)
            await actor.update({ 'system.abgeleitete.asp_stern': 50 })
            return current
        }, CASTER_NAME)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'restore caster energy',
                run: () =>
                    casterAspBefore === null
                        ? Promise.resolve()
                        : page.evaluate(
                              ({ actorName, asp }) => {
                                  const actor = game.actors?.getName(actorName) as any
                                  if (!actor) throw new Error(`Missing caster ${actorName}`)
                                  return actor.update({ 'system.abgeleitete.asp_stern': asp })
                              },
                              { actorName: CASTER_NAME, asp: casterAspBefore },
                          ),
            },
            {
                name: 'runtime diagnostics',
                run: () =>
                    expect(
                        browserDiagnostics.filter(
                            (message) => !message.startsWith('Nicht genug Ressourcen!'),
                        ),
                    ).toEqual([]),
            },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
    })

    test('a successful cast creates the agreed timed Umklammern effect', async () => {
        const page = session!.page
        let targetSelectionSetting: Awaited<
            ReturnType<typeof enableTargetSelectionForTest>
        > | null = null
        let createdItemId = ''
        let createdEffectId = ''

        try {
            await closeOpenApplications(page).catch(() => {})
            targetSelectionSetting = await enableTargetSelectionForTest(page)
            await clearChatLog(page)

            createdItemId = await page.evaluate(
                async ({ actorName, packId, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    const source = (await game.packs?.get(packId)?.getDocuments())?.find(
                        (item: any) => item.name === 'Fesselranken',
                    ) as any
                    if (!actor || !source) throw new Error('Fesselranken oder HatAlles fehlt.')
                    const itemSource = source.toObject()
                    delete itemSource._id
                    itemSource.name = spellName
                    const [item] = await actor.createEmbeddedDocuments('Item', [itemSource])
                    return item.id as string
                },
                { actorName: CASTER_NAME, packId: SPELL_PACK, spellName: SPELL_NAME },
            )

            const actorSheet = await openActorSheet(page, CASTER_NAME)
            await openSpellDialog(actorSheet, SPELL_NAME)
            const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
            await expect(spellDialog).toBeVisible({ timeout: 15000 })

            await spellDialog.locator('[data-action="showNearby"]').click()
            const targetDialog = page.locator('.target-selection-dialog').last()
            await expect(targetDialog).toBeVisible({ timeout: 10000 })
            const targetRow = targetDialog
                .locator('.target-sel-row')
                .filter({ hasText: TARGET_NAME })
                .first()
            await targetRow.click()
            await targetDialog.locator('button.submit').click()
            await expect(spellDialog.locator('.selected-actors-list')).toContainText(TARGET_NAME)

            const effectsBefore = await page.evaluate(
                ({ actorName, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    return Array.from(actor?.effects ?? []).filter(
                        (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                    ).length
                },
                { actorName: TARGET_NAME, spellName: SPELL_NAME },
            )
            const messagesBefore = await page.evaluate(() => game.messages.contents.length)
            await page.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.99
                const dialog = Array.from(
                    (foundry.applications as any).instances?.values() ?? [],
                ).find((app: any) => app.constructor?.name === 'UebernatuerlichDialog') as any
                return dialog?._angreifenKlick?.()
            })
            await page.waitForFunction(
                (messageCount) => game.messages.contents.length > messageCount,
                messagesBefore,
            )
            await page.waitForFunction(
                ({ actorName, before, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    return (
                        Array.from(actor?.effects ?? []).filter(
                            (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                        ).length > before
                    )
                },
                { actorName: TARGET_NAME, before: effectsBefore, spellName: SPELL_NAME },
                { timeout: 20000 },
            )
            const effect = await page.evaluate(
                ({ actorName, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    const current = Array.from(actor?.effects ?? [])
                        .filter((entry: any) => entry.flags?.ilaris?.spellName === spellName)
                        .at(-1) as any
                    return current
                        ? {
                              id: current.id,
                              durationType: current.system?.ilarisTiming?.durationType,
                              remaining: current.system?.ilarisTiming?.remaining,
                              changes: Array.from(
                                  current._source?.changes ?? current.changes ?? [],
                              ).map((change: any) => ({
                                  key: change.key,
                                  value: String(change.value),
                              })),
                              modifier: current.system?.ilarisModifiers?.[0]
                                  ? {
                                        value: current.system.ilarisModifiers[0].value,
                                        hasLocalStacking: Object.hasOwn(
                                            current.system.ilarisModifiers[0],
                                            'stacking',
                                        ),
                                    }
                                  : null,
                              ending: current.system?.ilarisEnding?.type,
                          }
                        : null
                },
                { actorName: TARGET_NAME, spellName: SPELL_NAME },
            )

            expect(effect).toEqual({
                id: expect.any(String),
                durationType: 'ownerTurns',
                remaining: 4,
                changes: [{ key: 'system.abgeleitete.gs', value: '0' }],
                modifier: { value: '-4', hasLocalStacking: false },
                ending: 'opposedEscape',
            })
            createdEffectId = effect!.id

            await closeOpenApplications(page)
            const targetSheet = await openActorSheet(page, TARGET_NAME)
            await targetSheet.locator('nav [data-tab="effekte"]').click()
            const escapeControl = targetSheet.locator(
                `section.tab.effekte [data-action="escapeEffect"][data-itemid="${createdEffectId}"]`,
            )
            await expect(escapeControl).toBeVisible({ timeout: 10000 })
            // The row action is an icon-only button, so the visible label lives in
            // its accessible name (aria-label "Befreiungsprobe") and its tooltip.
            await expect(escapeControl).toHaveAccessibleName('Befreiungsprobe')
            await expect(escapeControl).toHaveAttribute('data-tooltip', 'Befreiungsprobe')
        } finally {
            await cleanupCase(page, {
                effectId: createdEffectId,
                itemId: createdItemId,
                targetSelectionSetting,
            })
        }
    })

    test('Dornenfessel damages a failed escape once and keeps its effect', async () => {
        const page = session!.page
        let targetSelectionSetting: Awaited<
            ReturnType<typeof enableTargetSelectionForTest>
        > | null = null
        let createdItemId = ''
        let createdEffectId = ''
        let baselineWounds = 0

        try {
            await closeOpenApplications(page)
            targetSelectionSetting = await enableTargetSelectionForTest(page)
            await clearChatLog(page)
            createdItemId = await createCaseSpell(page)
            baselineWounds = await page.evaluate(
                (actorName) =>
                    Number((game.actors?.getName(actorName) as any)?.system?.gesundheit?.wunden),
                TARGET_NAME,
            )

            createdEffectId = await castDornenfessel(page)
            const ending = await page.evaluate(
                ({ actorName, effectId }) =>
                    (game.actors?.getName(actorName) as any)?.effects?.get(effectId)?.system
                        ?.ilarisEnding,
                { actorName: TARGET_NAME, effectId: createdEffectId },
            )
            expect(ending).toMatchObject({
                type: 'opposedEscape',
                failureDamage: { formula: '2W6', damageType: 'PROFAN', label: 'Dornenfessel' },
            })

            await startEscape(page, createdEffectId)
            await resolveCountercheck(page, { escapeRandom: 0.99, counterRandom: 0.01 })
            await expect
                .poll(() =>
                    page.evaluate(
                        ({ actorName, effectId }) => {
                            const actor = game.actors?.getName(actorName) as any
                            return {
                                wounds: Number(actor?.system?.gesundheit?.wunden),
                                state: actor?.effects?.get(effectId)?.flags?.ilaris
                                    ?.opposedEscapeAttempt?.state,
                            }
                        },
                        { actorName: TARGET_NAME, effectId: createdEffectId },
                    ),
                )
                .toMatchObject({ wounds: expect.any(Number), state: 'resolved' })
            const result = await page.evaluate(
                ({ actorName, effectId }) => {
                    const actor = game.actors?.getName(actorName) as any
                    return {
                        wounds: Number(actor?.system?.gesundheit?.wunden),
                        effectExists: Boolean(actor?.effects?.get(effectId)),
                    }
                },
                { actorName: TARGET_NAME, effectId: createdEffectId },
            )
            expect(result.effectExists).toBe(true)
            expect(result.wounds - baselineWounds).toBe(2)
        } finally {
            await cleanupCase(page, {
                effectId: createdEffectId,
                itemId: createdItemId,
                targetSelectionSetting,
                wounds: baselineWounds,
            })
        }
    })

    test('Dornenfessel removes its effect without damage after a successful escape', async () => {
        const page = session!.page
        let targetSelectionSetting: Awaited<
            ReturnType<typeof enableTargetSelectionForTest>
        > | null = null
        let createdItemId = ''
        let createdEffectId = ''
        let baselineWounds = 0

        try {
            await closeOpenApplications(page)
            targetSelectionSetting = await enableTargetSelectionForTest(page)
            await clearChatLog(page)
            createdItemId = await createCaseSpell(page)
            baselineWounds = await page.evaluate(
                (actorName) =>
                    Number((game.actors?.getName(actorName) as any)?.system?.gesundheit?.wunden),
                TARGET_NAME,
            )

            createdEffectId = await castDornenfessel(page)
            await startEscape(page, createdEffectId)
            await resolveCountercheck(page, { escapeRandom: 0.01, counterRandom: 0.99 })
            await expect
                .poll(() =>
                    page.evaluate(
                        ({ actorName, effectId }) => {
                            const actor = game.actors?.getName(actorName) as any
                            return Boolean(actor?.effects?.get(effectId))
                        },
                        { actorName: TARGET_NAME, effectId: createdEffectId },
                    ),
                )
                .toBe(false)
            const result = await page.evaluate((actorName) => {
                const actor = game.actors?.getName(actorName) as any
                return {
                    wounds: Number(actor?.system?.gesundheit?.wunden),
                    damageMessages: game.messages.contents.filter(
                        (message: any) =>
                            message.content.includes('Schaden') ||
                            message.content.includes('Einschränkung'),
                    ).length,
                }
            }, TARGET_NAME)
            expect(result.wounds).toBe(baselineWounds)
            expect(result.damageMessages).toBe(0)
        } finally {
            await cleanupCase(page, {
                effectId: createdEffectId,
                itemId: createdItemId,
                targetSelectionSetting,
                wounds: baselineWounds,
            })
        }
    })
})
