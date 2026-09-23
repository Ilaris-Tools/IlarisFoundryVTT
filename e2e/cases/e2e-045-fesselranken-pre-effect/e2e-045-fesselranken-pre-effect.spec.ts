/**
 * E2E-045 · Fesselranken Pre-Effect
 *
 * @spec openspec/changes/author-blitz-and-fesselranken-pre-effects/specs/pre-effect-e2e-tests/spec.md
 * @scenario Fesselranken materializes its hold effect
 */

import { expect, test } from '@playwright/test'

import {
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    openActorSheet,
    openSpellDialog,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'
import { E2E_BASELINE } from '../../shared/baseline'

const CASTER_NAME = E2E_BASELINE.actors.allCapabilities
const TARGET_NAME = E2E_BASELINE.actors.hero
const SPELL_NAME = 'E2E Fesselranken'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'

test.describe('E2E-045 · Fesselranken Pre-Effect', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(() => {
        session?.close()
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
                                        stacking: current.system.ilarisModifiers[0].stacking,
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
                modifier: { value: '-4', stacking: 'add' },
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
            await expect(escapeControl).toContainText('Befreiungsprobe')
        } finally {
            await page
                .evaluate(
                    async ({ actorName, effectId, casterName, itemId }) => {
                        delete (CONFIG.Dice as any).randomUniform
                        const target = game.actors?.getName(actorName) as any
                        if (target && effectId)
                            await target.deleteEmbeddedDocuments('ActiveEffect', [effectId])
                        const caster = game.actors?.getName(casterName) as any
                        if (caster && itemId) await caster.deleteEmbeddedDocuments('Item', [itemId])
                    },
                    {
                        actorName: TARGET_NAME,
                        effectId: createdEffectId,
                        casterName: CASTER_NAME,
                        itemId: createdItemId,
                    },
                )
                .catch(() => {})
            if (targetSelectionSetting) {
                await restoreFoundrySetting(page, targetSelectionSetting).catch(() => {})
            }
            await clearChatLog(page).catch(() => {})
            await closeOpenApplications(page).catch(() => {})
        }
    })
})
