/**
 * E2E-047 · Corpofesso Gliederschmerz
 *
 * @spec openspec/changes/add-corpofesso-exhaustion/specs/physical-exertion-effects/spec.md
 * @scenario effect-owned physical exertion interval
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
const SPELL_NAME = 'E2E Corpofesso'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'

async function rollSkill(
    page: import('@playwright/test').Page,
    skillName: string,
    physicalExertion = false,
) {
    await closeOpenApplications(page)
    const sheet = await openActorSheet(page, TARGET_NAME)
    await sheet.locator('nav [data-tab="fertigkeiten"]').click()
    const row = sheet
        .locator('section.tab.fertigkeiten tr.main-row')
        .filter({ hasText: skillName })
        .first()
    await expect(row).toBeVisible({ timeout: 15000 })
    await row.locator('[data-action="rollable"][data-rolltype="fertigkeit_diag"]').click()

    const dialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
    await expect(dialog).toBeVisible({ timeout: 15000 })
    if (physicalExertion) {
        await dialog.locator('select[id^="situation-"]').selectOption('koerperlicheAnstrengung')
    }
    await dialog.locator('[data-action="previewClick"]').click()
}

test.describe('E2E-047 · Corpofesso Gliederschmerz', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let targetSelectionSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | null =
        null
    let createdItemId = ''
    let createdEffectIds: string[] = []
    let exhaustionBefore = 0
    let caseSpellName = ''

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        const page = session!.page
        createdItemId = ''
        createdEffectIds = []
        caseSpellName = `${SPELL_NAME} ${Date.now()}`
        await closeOpenApplications(page)
        await clearChatLog(page)
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        exhaustionBefore = await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            if (!actor) throw new Error(`${actorName} fehlt.`)
            // The prepared value is only used while materializing this test effect.
            actor.system.abgeleitete.dh = 2
            return Number(actor.system.gesundheit.erschoepfung ?? 0)
        }, TARGET_NAME)
    })

    test.afterEach(async () => {
        const page = session!.page
        await page
            .evaluate(
                async ({ effectIds, itemId, exhaustion }) => {
                    const target = game.actors?.getName(TARGET_NAME) as any
                    const caster = game.actors?.getName(CASTER_NAME) as any
                    if (target && effectIds.length)
                        await target.deleteEmbeddedDocuments('ActiveEffect', effectIds)
                    if (target)
                        await target.update({ 'system.gesundheit.erschoepfung': exhaustion })
                    if (caster && itemId) await caster.deleteEmbeddedDocuments('Item', [itemId])
                    delete (CONFIG.Dice as any).randomUniform
                },
                {
                    effectIds: createdEffectIds,
                    itemId: createdItemId,
                    exhaustion: exhaustionBefore,
                },
            )
            .catch(() => {})
        if (targetSelectionSetting)
            await restoreFoundrySetting(page, targetSelectionSetting).catch(() => {})
        await clearChatLog(page).catch(() => {})
    })

    test('a successful Corpofesso effect advances only on labelled movement or combat', async () => {
        const page = session!.page
        createdItemId = await page.evaluate(
            async ({ actorName, packId, spellName }) => {
                const actor = game.actors?.getName(actorName) as any
                const source = (await game.packs?.get(packId)?.getDocuments())?.find(
                    (item: any) => item.name === 'Corpofesso Gliederschmerz',
                ) as any
                if (!actor || !source) throw new Error('Corpofesso oder HatAlles fehlt.')
                const itemSource = source.toObject()
                delete itemSource._id
                itemSource.name = spellName
                // MR routing is covered by E2E-039. This case exercises the post-MR effect path.
                delete itemSource.system.magicResistance
                const [item] = await actor.createEmbeddedDocuments('Item', [itemSource])
                return item.id as string
            },
            { actorName: CASTER_NAME, packId: SPELL_PACK, spellName: caseSpellName },
        )

        const casterSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(casterSheet, caseSpellName)
        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await spellDialog.locator('[data-action="showNearby"]').click()
        const targetDialog = page.locator('.target-selection-dialog').last()
        await expect(targetDialog).toBeVisible({ timeout: 10000 })
        await targetDialog
            .locator('.target-sel-row')
            .filter({ hasText: TARGET_NAME })
            .first()
            .click()
        await targetDialog.locator('button.submit').click()
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await spellDialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()

        await page.waitForFunction(
            ({ actorName, spellName }) =>
                Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).some(
                    (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                ),
            { actorName: TARGET_NAME, spellName: caseSpellName },
            { timeout: 20000 },
        )
        const effect = await page.evaluate(
            ({ actorName, spellName }) => {
                const actor = game.actors?.getName(actorName) as any
                const effect = Array.from(actor?.effects ?? []).find(
                    (entry: any) => entry.flags?.ilaris?.spellName === spellName,
                ) as any
                return effect
                    ? {
                          id: effect.id,
                          physicalExertion: effect.system?.ilarisPhysicalExertion,
                      }
                    : null
            },
            { actorName: TARGET_NAME, spellName: caseSpellName },
        )
        createdEffectIds.push(effect.id)
        expect(effect).toMatchObject({
            id: expect.any(String),
            physicalExertion: { interval: 2, progress: 0 },
        })

        await rollSkill(page, 'Athletik')
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorName, effectId }) =>
                        (game.actors?.getName(actorName) as any)?.effects.get(effectId)?.system
                            ?.ilarisPhysicalExertion?.progress,
                    { actorName: TARGET_NAME, effectId: effect.id },
                ),
            )
            .toBe(0)

        await rollSkill(page, 'Wahrnehmung')
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorName, effectId }) =>
                        (game.actors?.getName(actorName) as any)?.effects.get(effectId)?.system
                            ?.ilarisPhysicalExertion?.progress,
                    { actorName: TARGET_NAME, effectId: effect.id },
                ),
            )
            .toBe(0)

        await rollSkill(page, 'Athletik', true)
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorName, effectId }) =>
                        (game.actors?.getName(actorName) as any)?.effects.get(effectId)?.system
                            ?.ilarisPhysicalExertion?.progress,
                    { actorName: TARGET_NAME, effectId: effect.id },
                ),
            )
            .toBe(1)

        // The combat dialog completion hook uses the same normalized event and matures DH* = 2.
        await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            Hooks.callAll('Ilaris.postAngriff', {}, { actor })
        }, TARGET_NAME)
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorName, effectId }) => {
                        const actor = game.actors?.getName(actorName) as any
                        return {
                            exhaustion: Number(actor?.system.gesundheit?.erschoepfung ?? 0),
                            progress:
                                actor?.effects.get(effectId)?.system?.ilarisPhysicalExertion
                                    ?.progress,
                        }
                    },
                    { actorName: TARGET_NAME, effectId: effect.id },
                ),
            )
            .toEqual({ exhaustion: exhaustionBefore + 1, progress: 0 })
    })

    test('separate Corpofesso effects preserve their own progress in the live Hook path', async () => {
        const page = session!.page
        const effects = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            if (!actor) throw new Error(`${actorName} fehlt.`)
            const created = await actor.createEmbeddedDocuments('ActiveEffect', [
                {
                    name: 'E2E Corpofesso A',
                    changes: [],
                    system: { ilarisPhysicalExertion: { interval: 2, progress: 1 } },
                },
                {
                    name: 'E2E Corpofesso B',
                    changes: [],
                    system: { ilarisPhysicalExertion: { interval: 3, progress: 1 } },
                },
            ])
            return created.map((effect: any) => effect.id)
        }, TARGET_NAME)
        createdEffectIds.push(...effects)

        await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            Hooks.callAll('Ilaris.postAngriff', {}, { actor })
        }, TARGET_NAME)

        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorName, effectIds }) => {
                        const actor = game.actors?.getName(actorName) as any
                        return {
                            exhaustion: Number(actor?.system.gesundheit?.erschoepfung ?? 0),
                            progress: effectIds.map(
                                (id: string) =>
                                    actor?.effects.get(id)?.system?.ilarisPhysicalExertion
                                        ?.progress,
                            ),
                        }
                    },
                    { actorName: TARGET_NAME, effectIds: effects },
                ),
            )
            .toEqual({ exhaustion: exhaustionBefore + 1, progress: [0, 2] })
    })
})
