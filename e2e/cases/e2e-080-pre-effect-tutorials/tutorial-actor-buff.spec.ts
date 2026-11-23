/** Visible authoring and use of a simplified, timed Actor modifier tutorial. */
import { expect, test, type Locator } from '@playwright/test'
import { assertE2EBaseline, E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    captureDiceRandomUniform,
    closeOpenApplications,
    createE2ESession,
    openActorSheet,
    openChatSidebar,
    openPreEffectsTab,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

test('exercise: author and cast a self-cast MU bonus with +1 phase', async ({
    browser,
}, testInfo) => {
    test.setTimeout(180000)
    const session = await createE2ESession(browser)
    const page = session.page
    const diagnostics: string[] = []
    let actorId = ''
    let setting: Awaited<ReturnType<typeof setFoundrySettingForTest>> | undefined
    page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
        if (['warning', 'error'].includes(message.type()))
            diagnostics.push(
                message.type() === 'warning' ? message.text() : `error: ${message.text()}`,
            )
    })
    const inspectUITarget = (target: Locator) =>
        target.evaluate((element) => {
            const describe = (node: Element) => {
                const bounds = node.getBoundingClientRect()
                const app = node.closest('.application, .window-app') as HTMLElement | null
                return {
                    tag: node.tagName,
                    classes: String((node as HTMLElement).className || ''),
                    label: (node.getAttribute('aria-label') || node.textContent || '')
                        .trim()
                        .slice(0, 100),
                    bounds: {
                        x: Math.round(bounds.x),
                        y: Math.round(bounds.y),
                        width: Math.round(bounds.width),
                        height: Math.round(bounds.height),
                    },
                    app: app
                        ? {
                              id: app.id,
                              classes: String(app.className || ''),
                              title: app.querySelector('.window-title')?.textContent?.trim(),
                              zIndex: getComputedStyle(app).zIndex,
                              bounds: {
                                  x: Math.round(app.getBoundingClientRect().x),
                                  y: Math.round(app.getBoundingClientRect().y),
                                  width: Math.round(app.getBoundingClientRect().width),
                                  height: Math.round(app.getBoundingClientRect().height),
                              },
                          }
                        : null,
                }
            }
            const bounds = element.getBoundingClientRect()
            const x = bounds.x + bounds.width / 2
            const y = bounds.y + bounds.height / 2
            return {
                viewport: { width: window.innerWidth, height: window.innerHeight },
                target: describe(element),
                hitStack: document.elementsFromPoint(x, y).slice(0, 6).map(describe),
                visibleApplications: Array.from(
                    document.querySelectorAll<HTMLElement>('.application, .window-app'),
                )
                    .filter((app) => app.getClientRects().length > 0)
                    .slice(0, 12)
                    .map(describe),
            }
        })
    try {
        await assertE2EBaseline(page)
        await captureDiceRandomUniform(page)
        setting = await setFoundrySettingForTest(page, 'Ilaris', 'useTargetSelection', false)
        actorId = await page.evaluate(() => foundry.utils.randomID())
        const fixture = await page.evaluate(
            async ({ id, heroName }) => {
                const hero = game.actors.getName(heroName) as any
                const pack = game.packs.get('Ilaris.zauberspruche-und-rituale')
                const source = (await pack?.getDocument('Eez4aStXBRDyv7w4')) as any
                if (!hero || !source) throw new Error('Tutorial-Baseline fehlt')
                const data = hero.toObject()
                data._id = id
                data.name = `Übungsheld ${id}`
                data.effects = []
                data.system.abgeleitete.asp_stern = 100
                const spell = source.toObject()
                spell._id = foundry.utils.randomID()
                spell.name = 'Übung: Mutbonus'
                spell.system.text =
                    'Übungsbeispiel: Basisdauer 3 Initiativephasen; beim Selbstzauber kommt eine Phase hinzu. Insgesamt erhältst du 4 Initiativephasen lang +2 auf MU-Proben.'
                spell.system.ziel = 'Selbst'
                spell.system.kosten = '0 AsP'
                spell.system.schwierigkeit = '12'
                spell.system.preEffects = []
                spell.system.spellModifications = []
                spell.system.spellModificationGroups = []
                spell.system.zone = null
                spell.system.requiresConcentration = false
                data.items.push(spell)
                const actor = await game.actors.documentClass.create(data, {
                    keepId: true,
                    keepEmbeddedIds: true,
                })
                return { actorName: actor.name, spellId: spell._id, spellName: spell.name }
            },
            { id: actorId, heroName: E2E_BASELINE.actors.allCapabilities },
        )

        let actorWindow = await openActorSheet(page, fixture.actorName)
        const actorSheetElementId = await page.evaluate((id) => {
            const element = (game.actors.get(id) as any)?.sheet?.element
            return element?.id ?? element?.[0]?.id ?? null
        }, actorId)
        if (!actorSheetElementId)
            throw new Error('Actor-Sheet-Element konnte nicht ermittelt werden')
        actorWindow = page.locator(`[id="${actorSheetElementId}"]`)
        await actorWindow.locator('nav [data-tab="uebernatuerlich"]').click()
        const edit = actorWindow.locator(
            `section.tab.uebernatuerlich [data-action="itemEdit"][data-itemid="${fixture.spellId}"]`,
        )
        await expect(edit).toBeVisible()
        await edit.click()
        let spellWindow = page
            .locator('.application.sheet.item')
            .filter({ hasText: fixture.spellName })
            .last()
        await expect(spellWindow).toBeVisible()
        const spellSheetElementId = await page.evaluate(
            ({ actorId, spellId }) => {
                const element = (game.actors.get(actorId) as any)?.items.get(spellId)?.sheet
                    ?.element
                return element?.id ?? element?.[0]?.id ?? null
            },
            { actorId, spellId: fixture.spellId },
        )
        if (!spellSheetElementId)
            throw new Error('Zauber-Item-Sheet-Element konnte nicht ermittelt werden')
        spellWindow = page.locator(`[id="${spellSheetElementId}"]`)
        await openPreEffectsTab(spellWindow)
        await expect(spellWindow.locator('.pre-effects-list .pre-effect-card')).toHaveCount(0)
        await spellWindow.locator('.add-pre-effect').click()
        let card = spellWindow.locator('.pre-effects-list .pre-effect-card').last()
        await expect(card).toBeVisible()
        const accordion = card.locator('.pre-effect-accordion')
        if ((await accordion.getAttribute('open')) === null)
            await accordion.locator('> summary').click()
        const duration = card.locator('input[name$=".baseDuration"]')
        await duration.fill('3')
        await duration.dispatchEvent('change')
        // Each field autosaves asynchronously. Wait for the actual Item update
        // before adding an entry, otherwise a later action can use stale data.
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorId, spellId }) =>
                        Number(
                            (game.actors.get(actorId) as any)?.items.get(spellId)?.system
                                .preEffects?.[0]?.baseDuration,
                        ),
                    { actorId, spellId: fixture.spellId },
                ),
            )
            .toBe(3)
        await card.locator('.add-ilaris-modifier').click()
        let modifier = card.locator('.ilaris-modifier-card').last()
        await expect(modifier).toBeVisible()
        // A fresh modifier already defaults to phase "Probe". Changing the
        // target and value still requires waiting for each autosave separately.
        await expect(modifier.locator('select[name$=".phase"]')).toHaveValue('roll')
        await modifier.locator('select[name$=".target"]').selectOption('mu')
        await expect
            .poll(() =>
                page.evaluate(
                    ({ actorId, spellId }) =>
                        (game.actors.get(actorId) as any)?.items.get(spellId)?.system
                            .preEffects?.[0]?.ilarisModifiers?.[0]?.target,
                    { actorId, spellId: fixture.spellId },
                ),
            )
            .toBe('mu')
        await modifier.locator('input[name$=".value"]').fill('2')
        await modifier.locator('input[name$=".value"]').dispatchEvent('change')
        await expect
            .poll(
                () =>
                    page.evaluate(
                        ({ actorId, spellId }) => {
                            const effect = (game.actors.get(actorId) as any)?.items.get(spellId)
                                ?.system.preEffects?.[0]
                            const modifier = effect?.ilarisModifiers?.[0]
                            return {
                                duration: Number(effect?.baseDuration),
                                target: modifier?.target,
                                phase: modifier?.phase,
                                value: Number(modifier?.value),
                            }
                        },
                        { actorId, spellId: fixture.spellId },
                    ),
                { timeout: 10000 },
            )
            .toEqual({ duration: 3, target: 'mu', phase: 'roll', value: 2 })
        await spellWindow.locator('.window-header [data-action="close"]').click()
        await expect(spellWindow).toBeHidden()
        await edit.click()
        spellWindow = page.locator(`[id="${spellSheetElementId}"]`)
        await expect(spellWindow).toBeVisible()
        await openPreEffectsTab(spellWindow)
        card = spellWindow.locator('.pre-effects-list .pre-effect-card').last()
        if ((await card.locator('.pre-effect-accordion').getAttribute('open')) === null)
            await card.locator('.pre-effect-accordion > summary').click()
        modifier = card.locator('.ilaris-modifier-card').last()
        await expect(card.locator('input[name$=".baseDuration"]')).toHaveValue('3')
        await expect(modifier.locator('select[name$=".target"]')).toHaveValue('mu')
        await expect(modifier.locator('input[name$=".value"]')).toHaveValue('2')
        const durationGroup = card.locator('.trigger-duration-group')
        await expect(durationGroup).toBeVisible()
        await expect(modifier).toBeVisible()
        await durationGroup.scrollIntoViewIfNeeded()
        const durationUI = await inspectUITarget(durationGroup)
        await modifier.scrollIntoViewIfNeeded()
        const modifierUI = await inspectUITarget(modifier)
        try {
            await durationGroup.screenshot({
                path: testInfo.outputPath('tutorial-buff-duration.png'),
            })
            await modifier.screenshot({ path: testInfo.outputPath('tutorial-buff-modifier.png') })
        } catch (error) {
            throw new Error(
                `Buff authoring screenshot failed: ${JSON.stringify({ durationUI, modifierUI })}\n${String(error)}`,
            )
        }
        await spellWindow.locator('.window-header [data-action="close"]').click()
        await expect(spellWindow).toBeHidden()
        // Close remaining applications, then reopen this exact Actor document's
        // sheet instance before starting the cast workflow.
        await closeOpenApplications(page)
        await page.evaluate(async (id) => {
            await (game.actors.get(id) as any)?.sheet?.render(true)
        }, actorId)
        await expect(actorWindow).toBeVisible()

        await actorWindow.locator('nav [data-tab="uebernatuerlich"]').click()
        const castRow = actorWindow
            .locator('section.tab.uebernatuerlich tbody tr')
            .filter({ hasText: fixture.spellName })
            .first()
        const castRollable = castRow
            .locator(
                '[data-action="rollable"][data-rolltype="magie_diag"], [data-action="rollable"][data-rolltype="karma_diag"]',
            )
            .first()
        await expect(castRollable).toBeVisible()
        const castUI = await inspectUITarget(castRollable)
        try {
            await castRollable.click()
        } catch (error) {
            throw new Error(`Buff cast click failed: ${JSON.stringify(castUI)}\n${String(error)}`)
        }
        const castDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(castDialog).toBeVisible()
        const rollModifier = castDialog.locator('input[id^="modifikator-"]')
        await rollModifier.fill('100')
        await rollModifier.dispatchEvent('change')
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })
        await castDialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        const result = await page.waitForFunction(
            ({ actorId, name }) => {
                const actor = game.actors.get(actorId) as any
                const effect = actor?.effects.find(
                    (entry: any) => entry.flags?.ilaris?.spellName === name,
                )
                return effect
                    ? {
                          id: effect.id,
                          timing: effect.system?.ilarisTiming,
                          modifiers: effect.system?.ilarisModifiers,
                      }
                    : null
            },
            { actorId, name: fixture.spellName },
        )
        const effect = (await result.jsonValue()) as any
        expect(effect.timing).toMatchObject({ durationType: 'ownerTurns', remaining: 4 })
        expect(effect.modifiers).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ target: 'mu', phase: 'roll', value: '2' }),
            ]),
        )
        await closeOpenApplications(page)
        await page.evaluate(async (id) => {
            await (game.actors.get(id) as any)?.sheet?.render(true)
        }, actorId)
        await expect(actorWindow).toBeVisible()
        await actorWindow.locator('nav [data-tab="effekte"]').click()
        const row = actorWindow.locator(
            `section.tab.effekte tr.effekt-row[data-itemid="${effect.id}"]`,
        )
        await expect(row).toBeVisible()
        await expect(row).toContainText(fixture.spellName)
        await expect(row).toContainText('4')
        await row.scrollIntoViewIfNeeded()
        const resultUI = await inspectUITarget(row)
        try {
            await row.screenshot({ path: testInfo.outputPath('tutorial-buff-result.png') })
        } catch (error) {
            throw new Error(
                `Buff result screenshot failed: ${JSON.stringify(resultUI)}\n${String(error)}`,
            )
        }

        await actorWindow.locator('nav [data-tab="attribute"]').click()
        const muRoll = actorWindow.locator(
            '.attribute-wrapper[data-probetype="attribut"][data-attribut="MU"]',
        )
        await expect(muRoll).toBeVisible()
        await muRoll.click()
        const muDialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(muDialog).toBeVisible()
        const buffModifier = muDialog.locator('.modifier-item').filter({
            hasText: `Ilaris: ${fixture.spellName}`,
        })
        await expect(buffModifier).toHaveCount(1)
        await expect(buffModifier).toContainText('+2')
        await muDialog.screenshot({ path: testInfo.outputPath('tutorial-buff-mu-probe.png') })
        const messageIdsBeforeProbe = await page.evaluate(() =>
            game.messages.contents.map((message: any) => message.id),
        )
        await muDialog.locator('button[data-action="previewClick"]').click()
        await expect
            .poll(() =>
                page.evaluate(
                    (previousIds) =>
                        game.messages.contents.some(
                            (message: any) => !previousIds.includes(message.id),
                        ),
                    messageIdsBeforeProbe,
                ),
            )
            .toBe(true)
        await openChatSidebar(page)
        await expect(page.locator('.chat-message').last()).toContainText(fixture.spellName)
        await muDialog.locator('button[data-action="close"]').click()
        await expect(muDialog).toBeHidden()
        expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
    } finally {
        await runE2ECleanups([
            { name: 'close applications', run: () => closeOpenApplications(page) },
            { name: 'restore dice', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'restore setting',
                run: () => (setting ? restoreFoundrySetting(page, setting) : Promise.resolve()),
            },
            {
                name: 'remove test-owned actor and messages',
                run: () =>
                    page.evaluate(async (id) => {
                        const messages = game.messages.contents
                            .filter((message: any) => message.speaker?.actor === id)
                            .map((message: any) => message.id)
                        if (messages.length) await ChatMessage.deleteDocuments(messages)
                        const actor = game.actors.get(id)
                        if (actor) await actor.delete()
                    }, actorId),
            },
            { name: 'verify baseline', run: () => assertE2EBaseline(page) },
            { name: 'close session', run: () => session.close() },
        ])
    }
})
