/**
 * E2E-050 · Corpofrigo Kälteschock
 *
 * @spec openspec/changes/author-corpofrigo-pre-effect/specs/movement-aware-speed-modifiers/spec.md
 * @scenario target-owned MR and movement-scoped Athletik modifier
 */

import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'

import {
    clearChatLog,
    closeOpenApplications,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    createE2ESession,
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'
import { E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'

const CASTER_NAME = E2E_BASELINE.actors.allCapabilities
const TARGET_NAME = E2E_BASELINE.actors.hero
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'
const PLAYER_USERNAME = process.env.E2E_PLAYER_USER ?? E2E_BASELINE.users.player

function collectBrowserDiagnostics(page: import('@playwright/test').Page, diagnostics: string[]) {
    page.on('pageerror', (error) => diagnostics.push(error.stack || error.message))
    page.on('console', (message) => {
        if (message.type() === 'error') diagnostics.push(message.text())
    })
}

async function selectTarget(dialog: import('@playwright/test').Locator) {
    await dialog.locator('[data-action="showNearby"]').click()
    const targetDialog = dialog.page().locator('.target-selection-dialog').last()
    await expect(targetDialog).toBeVisible({ timeout: 10000 })
    await targetDialog.locator('.target-sel-row').filter({ hasText: TARGET_NAME }).first().click()
    await targetDialog.locator('button.submit').click()
}

test.describe('E2E-050 · Corpofrigo Kälteschock', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let playerContext:
        | Awaited<ReturnType<import('@playwright/test').Browser['newContext']>>
        | undefined
    let playerPage: import('@playwright/test').Page | undefined
    let browserDiagnostics: string[] = []
    let targetSelectionSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | null =
        null
    let createdItemId = ''
    let createdEffectIds: string[] = []
    let casterSnapshot: Awaited<ReturnType<typeof captureActorDefaultSnapshot>>

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        collectBrowserDiagnostics(session.page, browserDiagnostics)
        playerContext = await browser.newContext()
        playerPage = await playerContext.newPage()
        await loginAndJoinWorld(playerPage, { ...foundryConfig, username: PLAYER_USERNAME })
        collectBrowserDiagnostics(playerPage, browserDiagnostics)
    })

    test.afterAll(async () => {
        await playerContext?.close()
        await session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        createdItemId = ''
        createdEffectIds = []
        browserDiagnostics.length = 0
        await closeOpenApplications(page)
        await clearChatLog(page)
        await playerPage?.waitForFunction(() => game.messages.contents.length === 0)
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        casterSnapshot = await captureActorDefaultSnapshot(page, CASTER_NAME)
        await captureDiceRandomUniform(page)
        await page.evaluate(async (actorName) => {
            const caster = game.actors?.getName(actorName) as any
            await caster.update({ 'system.abgeleitete.asp_stern': 20 })
            if (Number(caster.system.abgeleitete.asp_stern) !== 20)
                throw new Error('Corpofrigo caster energy was not prepared for this test.')
        }, CASTER_NAME)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'Corpofrigo effect and Item',
                run: () =>
                    page.evaluate(
                        async ({ effectIds, itemId, targetName, casterName }) => {
                            const target = game.actors?.getName(targetName) as any
                            const caster = game.actors?.getName(casterName) as any
                            if (target && effectIds.length)
                                await target.deleteEmbeddedDocuments('ActiveEffect', effectIds)
                            if (caster && itemId)
                                await caster.deleteEmbeddedDocuments('Item', [itemId])
                            target?.prepareData()
                        },
                        {
                            effectIds: createdEffectIds,
                            itemId: createdItemId,
                            targetName: TARGET_NAME,
                            casterName: CASTER_NAME,
                        },
                    ),
            },
            {
                name: 'caster Actor',
                run: () => restoreActorFromDefaultSnapshot(page, casterSnapshot),
            },
            {
                name: 'target selection setting',
                run: () =>
                    targetSelectionSetting
                        ? restoreFoundrySetting(page, targetSelectionSetting)
                        : Promise.resolve(),
            },
            { name: 'chat log', run: () => clearChatLog(page) },
            { name: 'dice source', run: () => restoreDiceRandomUniform(page) },
            { name: 'canonical E2E baseline', run: () => assertE2EBaseline(page) },
        ])
        expect(browserDiagnostics).toEqual([])
    })

    test('a target-owned MR failure creates no Corpofrigo effect, while success creates the eight-phase fraction', async () => {
        const page = session!.page
        createdItemId = await page.evaluate(
            async ({ packId, casterName }) => {
                const caster = game.actors?.getName(casterName) as any
                const source = (await game.packs?.get(packId)?.getDocuments())?.find(
                    (item: any) => item.name === 'Corpofrigo Kälteschock',
                ) as any
                if (!caster || !source) throw new Error('Corpofrigo oder HatAlles fehlt.')
                const itemSource = source.toObject()
                delete itemSource._id
                itemSource.name = `E2E Corpofrigo ${Date.now()}`
                const [item] = await caster.createEmbeddedDocuments('Item', [itemSource])
                return item.id as string
            },
            { packId: SPELL_PACK, casterName: CASTER_NAME },
        )
        const spellName = await page.evaluate(
            ({ itemId, casterName }) => {
                const caster = game.actors?.getName(casterName) as any
                return caster?.items.get(itemId)?.name ?? ''
            },
            { itemId: createdItemId, casterName: CASTER_NAME },
        )

        const casterSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(casterSheet, spellName)
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible({ timeout: 15000 })
        await selectTarget(dialog)

        await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            actor.system.abgeleitete.mr = 99
        }, TARGET_NAME)
        await dialog.getByRole('button', { name: 'MR würfeln anfragen' }).click()
        const request = playerPage!.locator('.magic-resistance-roll-button').last()
        await expect(request).toBeVisible({ timeout: 20000 })
        await request.evaluate((button: HTMLButtonElement) => button.click())
        const mrSection = dialog.locator('.magic-resistance-section')
        await expect(mrSection).toContainText('Magieresistenz des Ziels:')
        const challengeDifficulty = await page.evaluate(() => {
            const dialog = Array.from((foundry.applications as any).instances?.values() ?? []).find(
                (app: any) => app.constructor?.name === 'UebernatuerlichDialog',
            ) as any
            return Number(dialog?.magicResistanceChallenge?.difficulty)
        })
        expect(challengeDifficulty).toBeGreaterThan(99)
        await expect(mrSection).toContainText(`Magieresistenz des Ziels: ${challengeDifficulty}`)
        await expect(mrSection).not.toContainText('99 +')

        const effectsBefore = await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            return actor.effects.size
        }, TARGET_NAME)
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.99
        })
        await dialog.locator('[data-action="angreifen"]').click()
        await expect
            .poll(() =>
                page.evaluate(
                    (actorName) => (game.actors?.getName(actorName) as any)?.effects.size,
                    TARGET_NAME,
                ),
            )
            .toBe(effectsBefore)

        await dialog.getByRole('button', { name: 'Close Window' }).click()
        await expect(dialog).not.toBeVisible()
        await openSpellDialog(casterSheet, spellName)
        const successfulDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(successfulDialog).toBeVisible({ timeout: 15000 })
        await selectTarget(successfulDialog)
        await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            actor.system.abgeleitete.mr = 0
        }, TARGET_NAME)
        await successfulDialog.getByRole('button', { name: 'MR würfeln anfragen' }).click()
        const successfulRequest = playerPage!.locator('.magic-resistance-roll-button').last()
        await expect(successfulRequest).toBeVisible({ timeout: 20000 })
        await successfulRequest.evaluate((button: HTMLButtonElement) => button.click())
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await successfulDialog.locator('[data-action="angreifen"]').click()
        await page.waitForFunction(
            ({ actorName, spell }) =>
                Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).some(
                    (effect: any) => effect.flags?.ilaris?.spellName === spell,
                ),
            { actorName: TARGET_NAME, spell: spellName },
            { timeout: 20000 },
        )
        const effect = await page.evaluate(
            ({ actorName, spell }) => {
                const actor = game.actors?.getName(actorName) as any
                const effect = Array.from(actor?.effects ?? []).find(
                    (entry: any) => entry.flags?.ilaris?.spellName === spell,
                ) as any
                return effect
                    ? {
                          id: effect.id,
                          remaining: effect.system?.ilarisTiming?.remaining,
                          modifier: effect.system?.ilarisModifiers?.find(
                              (entry: any) => entry.operation === 'multiply',
                          ),
                      }
                    : null
            },
            { actorName: TARGET_NAME, spell: spellName },
        )
        expect(effect).toMatchObject({
            id: expect.any(String),
            remaining: 8,
            modifier: { operation: 'multiply', target: 'gs', value: '0.5' },
        })
        createdEffectIds.push(effect!.id)
        await successfulDialog.screenshot({ path: 'test-results/e2e-050-corpofrigo-mr.png' })
    })

    test('only a movement-labelled Athletik dialog displays the Corpofrigo penalty', async () => {
        const page = session!.page
        const [effectId] = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            const created = await actor.createEmbeddedDocuments('ActiveEffect', [
                {
                    name: 'E2E Corpofrigo',
                    changes: [],
                    system: {
                        ilarisSource: 'uebernatuerlich',
                        ilarisModifiers: [
                            {
                                phase: 'roll',
                                target: 'probe',
                                value: '-4',
                                selector: {
                                    fertigkeit: ['Athletik'],
                                    situation: ['bewegung'],
                                },
                            },
                        ],
                    },
                },
            ])
            return created.map((effect: any) => effect.id)
        }, TARGET_NAME)
        createdEffectIds.push(effectId)

        const sheet = await openActorSheet(page, TARGET_NAME)
        await sheet.locator('nav [data-tab="fertigkeiten"]').click()
        const row = sheet
            .locator('section.tab.fertigkeiten tr.main-row')
            .filter({ hasText: 'Athletik' })
            .first()
        await row.locator('[data-action="rollable"][data-rolltype="fertigkeit_diag"]').click()
        const dialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(dialog).toBeVisible({ timeout: 15000 })
        const situation = dialog.locator('select[id^="situation-"]')
        await expect(situation.locator('option[value="bewegung"]')).toHaveText(
            'Bewegung (z. B. Laufen)',
        )
        await situation.selectOption('bewegung')
        await expect(
            dialog.locator('.modifier-item.negative').filter({ hasText: 'E2E Corpofrigo' }).first(),
        ).toContainText('-4')
        await dialog.screenshot({ path: 'test-results/e2e-050-corpofrigo-movement.png' })
    })
})
