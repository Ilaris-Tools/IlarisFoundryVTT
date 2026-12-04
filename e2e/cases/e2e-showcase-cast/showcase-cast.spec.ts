/** A recorded, real targeted cast and its editable automation. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline, E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    captureDiceRandomUniform,
    closeOpenApplications,
    enableTargetSelectionForTest,
    loginAndJoinWorld,
    openActorSheet,
    openPreEffectsTab,
    openSpellDialog,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

test('record a targeted spell and its authoring', async ({ browser }) => {
    test.setTimeout(180000)
    const context = await browser.newContext({
        viewport: { width: 1366, height: 768 },
        recordVideo: { dir: '.tmp/showcase-cast', size: { width: 1366, height: 768 } },
    })
    const page = await context.newPage()
    const diagnostics: string[] = []
    page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
        if (message.type() === 'warning') diagnostics.push(message.text())
        if (message.type() === 'error') diagnostics.push(`error: ${message.text()}`)
    })
    let casterId = ''
    let targetId = ''
    let tokenId = ''
    let casterTokenId = ''
    let beforeMessages: string[] = []
    let messagesCaptured = false
    let setting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
    let diceCaptured = false
    let ready = false
    try {
        await loginAndJoinWorld(page, {
            url: process.env.E2E_FOUNDRY_URL ?? 'http://localhost:30151',
            username: process.env.E2E_FOUNDRY_USER ?? E2E_BASELINE.users.gm,
            worldName: process.env.E2E_FOUNDRY_WORLD ?? E2E_BASELINE.world.name,
            password: process.env.E2E_FOUNDRY_PASSWORD,
        })
        ready = true
        await assertE2EBaseline(page)
        await closeOpenApplications(page)
        await captureDiceRandomUniform(page)
        diceCaptured = true
        setting = await enableTargetSelectionForTest(page)
        beforeMessages = await page.evaluate(() => game.messages.contents.map((m: any) => m.id))
        messagesCaptured = true
        ;[casterId, targetId, tokenId, casterTokenId] = await page.evaluate(() => [
            foundry.utils.randomID(),
            foundry.utils.randomID(),
            foundry.utils.randomID(),
            foundry.utils.randomID(),
        ])
        const fixture = await page.evaluate(
            async ({ casterId, targetId, tokenId, casterTokenId, heroName }) => {
                const hero = game.actors.getName(heroName) as any
                const source = (await game.packs
                    .get('Ilaris.zauberspruche-und-rituale')
                    ?.getDocument('Eez4aStXBRDyv7w4')) as any
                if (!hero || !source || !canvas.scene) throw new Error('Showcase baseline missing')
                const casterData = hero.toObject()
                casterData._id = casterId
                casterData.name = 'Mira – Zauberin'
                casterData.effects = []
                casterData.system.abgeleitete.asp_stern = 100
                const spell = source.toObject()
                spell._id = foundry.utils.randomID()
                spell.name = 'Übung: Mut stärken'
                spell.system.text =
                    'Übungszauber: Das gewählte Ziel erhält für drei Initiativephasen +2 auf MU-Proben.'
                spell.system.ziel = 'Einzelperson'
                spell.system.kosten = '0 AsP'
                spell.system.schwierigkeit = '12'
                spell.system.preEffects = []
                spell.system.spellModifications = []
                spell.system.spellModificationGroups = []
                spell.system.zone = null
                spell.system.requiresConcentration = false
                casterData.items.push(spell)
                await game.actors.documentClass.create(casterData, {
                    keepId: true,
                    keepEmbeddedIds: true,
                })
                const targetData = hero.toObject()
                targetData._id = targetId
                targetData.name = 'Ardo – Ziel'
                targetData.effects = []
                await game.actors.documentClass.create(targetData, {
                    keepId: true,
                    keepEmbeddedIds: true,
                })
                await canvas.scene.createEmbeddedDocuments(
                    'Token',
                    [
                        {
                            _id: tokenId,
                            name: targetData.name,
                            actorId: targetId,
                            actorLink: true,
                            x: canvas.dimensions.sceneX + canvas.grid.size * 4,
                            y: canvas.dimensions.sceneY + canvas.grid.size * 4,
                        },
                        {
                            _id: casterTokenId,
                            name: casterData.name,
                            actorId: casterId,
                            actorLink: true,
                            x: canvas.dimensions.sceneX + canvas.grid.size * 3,
                            y: canvas.dimensions.sceneY + canvas.grid.size * 4,
                        },
                    ],
                    { keepId: true },
                )
                return {
                    spellId: spell._id,
                    spellName: spell.name,
                    casterName: casterData.name,
                    targetName: targetData.name,
                }
            },
            {
                casterId,
                targetId,
                tokenId,
                casterTokenId,
                heroName: E2E_BASELINE.actors.allCapabilities,
            },
        )

        const caster = await openActorSheet(page, fixture.casterName)
        await caster.locator('nav [data-tab="uebernatuerlich"]').click()
        await caster
            .locator(
                `section.tab.uebernatuerlich [data-action="itemEdit"][data-itemid="${fixture.spellId}"]`,
            )
            .click()
        const item = page
            .locator('.application.sheet.item')
            .filter({ hasText: fixture.spellName })
            .last()
        await openPreEffectsTab(item)
        await item.locator('.add-pre-effect').click()
        const card = item.locator('.pre-effects-list .pre-effect-card').last()
        if ((await card.locator('.pre-effect-accordion').getAttribute('open')) === null)
            await card.locator('.pre-effect-accordion > summary').click()
        const saved = (path: string) =>
            page.evaluate(
                ({ casterId, spellId, path }) =>
                    foundry.utils.getProperty(
                        (game.actors.get(casterId) as any).items.get(spellId).system.preEffects[0],
                        path,
                    ),
                { casterId, spellId: fixture.spellId, path },
            )
        await card.locator('input[name$=".baseDuration"]').fill('3')
        await card.locator('input[name$=".baseDuration"]').dispatchEvent('change')
        await expect.poll(() => saved('baseDuration')).toBe(3)
        await card.locator('.add-ilaris-modifier').click()
        const modifier = card.locator('.ilaris-modifier-card').last()
        await modifier.locator('select[name$=".target"]').selectOption('mu')
        await expect.poll(() => saved('ilarisModifiers.0.target')).toBe('mu')
        await modifier.locator('input[name$=".value"]').fill('2')
        await modifier.locator('input[name$=".value"]').dispatchEvent('change')
        await expect.poll(() => saved('ilarisModifiers.0.value')).toBe('2')
        await expect(modifier.locator('select[name$=".phase"]')).toHaveValue('roll')
        await page.waitForTimeout(6000) // Recording hold, never used for synchronization.
        await item.locator('.window-header [data-action="close"]').click()

        await openSpellDialog(caster, fixture.spellName)
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await dialog.locator('button[data-action="showNearby"]').click()
        const selector = page.locator('.target-selection-dialog').last()
        await expect(selector).toBeVisible()
        await expect(
            selector.locator('.target-sel-row').filter({ hasText: fixture.targetName }).first(),
        ).toBeVisible()
        await page.waitForTimeout(6000) // Recording hold on the available target.
        await selector
            .locator('.target-sel-row')
            .filter({ hasText: fixture.targetName })
            .first()
            .click()
        await selector.locator('button.submit').click()
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })
        await expect(dialog).toContainText(fixture.targetName)
        await page.waitForTimeout(6000) // Recording hold on the confirmed selection.
        await dialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        const effectHandle = await page.waitForFunction(
            ({ targetId, name }) => {
                const effect = (game.actors.get(targetId) as any)?.effects.find(
                    (e: any) => e.flags?.ilaris?.spellName === name,
                )
                return effect
                    ? {
                          id: effect.id,
                          timing: effect.system?.ilarisTiming,
                          modifiers: effect.system?.ilarisModifiers,
                      }
                    : null
            },
            { targetId, name: fixture.spellName },
        )
        const effect = (await effectHandle.jsonValue()) as any
        expect(effect.timing).toMatchObject({ durationType: 'ownerTurns', remaining: 3 })
        expect(effect.modifiers).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ target: 'mu', phase: 'roll', value: '2' }),
            ]),
        )
        await closeOpenApplications(page)
        const target = await openActorSheet(page, fixture.targetName)
        await target.locator('nav [data-tab="effekte"]').click()
        const row = target.locator(`section.tab.effekte tr.effekt-row[data-itemid="${effect.id}"]`)
        await expect(row).toBeVisible()
        await expect(row).toContainText(fixture.spellName)
        await expect(row).toContainText('3')
        await page.waitForTimeout(6000) // Recording hold on the verified result.
        expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'restore dice',
                run: () => (diceCaptured ? restoreDiceRandomUniform(page) : Promise.resolve()),
            },
            {
                name: 'close applications',
                run: () => (ready ? closeOpenApplications(page) : Promise.resolve()),
            },
            {
                name: 'remove owned documents',
                run: () =>
                    ready
                        ? page.evaluate(
                              async ({
                                  casterId,
                                  targetId,
                                  tokenId,
                                  casterTokenId,
                                  beforeMessages,
                                  messagesCaptured,
                              }) => {
                                  const tokens = [tokenId, casterTokenId].filter(
                                      (id) => id && canvas.scene?.tokens.has(id),
                                  )
                                  if (tokens.length)
                                      await canvas.scene.deleteEmbeddedDocuments('Token', tokens)
                                  for (const id of [casterId, targetId])
                                      if (id && game.actors.has(id))
                                          await game.actors.get(id).delete()
                                  const ids = messagesCaptured
                                      ? game.messages.contents
                                            .filter(
                                                (m: any) =>
                                                    !beforeMessages.includes(m.id) &&
                                                    [casterId, targetId].includes(m.speaker?.actor),
                                            )
                                            .map((m: any) => m.id)
                                      : []
                                  if (ids.length) await ChatMessage.deleteDocuments(ids)
                                  if (
                                      [casterId, targetId].some(
                                          (id) => id && game.actors.has(id),
                                      ) ||
                                      [tokenId, casterTokenId].some(
                                          (id) => id && canvas.scene?.tokens.has(id),
                                      )
                                  )
                                      throw new Error('Showcase fixture cleanup failed')
                              },
                              {
                                  casterId,
                                  targetId,
                                  tokenId,
                                  casterTokenId,
                                  beforeMessages,
                                  messagesCaptured,
                              },
                          )
                        : Promise.resolve(),
            },
            {
                name: 'restore setting',
                run: () => (setting ? restoreFoundrySetting(page, setting) : Promise.resolve()),
            },
            {
                name: 'verify baseline',
                run: () => (ready ? assertE2EBaseline(page) : Promise.resolve()),
            },
            { name: 'finish recording', run: () => context.close() },
        ])
    }
})
