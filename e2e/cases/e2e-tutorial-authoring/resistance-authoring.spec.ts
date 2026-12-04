/** Capture a deliberately invented resistance exercise with two marker outcomes. */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    captureDiceRandomUniform,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    openActorSheet,
    openChatSidebar,
    openPreEffectsTab,
    openSpellDialog,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

test('tutorial: author and demonstrate both resistance outcomes', async ({ browser }, testInfo) => {
    test.setTimeout(240000)
    const session = await createE2ESession(browser)
    const page = session.page
    const diagnostics: string[] = []
    let actorId = ''
    let tokenId = ''
    let messageIds: string[] = []
    let setting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
    let diceCaptured = false
    page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
        if (['warning', 'error'].includes(message.type()))
            diagnostics.push(`${message.type()}: ${message.text()}`)
    })
    try {
        await assertE2EBaseline(page)
        await closeOpenApplications(page)
        await captureDiceRandomUniform(page)
        diceCaptured = true
        setting = await enableTargetSelectionForTest(page)
        messageIds = await page.evaluate(() =>
            game.messages.contents.map((message: any) => message.id),
        )
        ;[actorId, tokenId] = await page.evaluate(() => [
            foundry.utils.randomID(),
            foundry.utils.randomID(),
        ])
        const fixture = await page.evaluate(
            async ({ actorId, tokenId }) => {
                const baseline = game.actors.getName('HatAlles') as any
                const pack = game.packs.get('Ilaris.zauberspruche-und-rituale')
                const source = (await pack.getDocuments()).find(
                    (entry: any) => entry.name === 'Fulminictus Donnerkeil',
                ) as any
                if (!baseline || !source)
                    throw new Error('Tutorial fixture: baseline actor or spell missing')
                const data = baseline.toObject()
                data._id = actorId
                data.name = 'Tutorialfigur Widerstand'
                data.effects = []
                data.system.abgeleitete.asp_stern = 100
                data.system.gesundheit.wunden = 0
                const actor = await game.actors.documentClass.create(data, { keepId: true })
                const item = source.toObject()
                delete item._id
                item.name = 'Übung Widerstand'
                item.system.text =
                    'Frei erfundene Übung: KO-Probe gegen 12; bei Erfolg erscheint ein anderer Hinweis als bei Misserfolg.'
                item.system.preEffects = []
                item.system.spellModifications = []
                item.system.spellModificationGroups = []
                item.system.ballistic = { enabled: false }
                item.system.zone = null
                const [created] = await actor.createEmbeddedDocuments('Item', [item])
                const scene = canvas.scene
                if (!scene) throw new Error('Tutorial fixture requires an active scene')
                await scene.createEmbeddedDocuments(
                    'Token',
                    [
                        {
                            _id: tokenId,
                            name: actor.name,
                            actorId: actor.id,
                            actorLink: true,
                            x: canvas.dimensions.sceneX + canvas.grid.size * 4,
                            y: canvas.dimensions.sceneY + canvas.grid.size * 4,
                        },
                    ],
                    { keepId: true },
                )
                return {
                    actorId: actor.id as string,
                    actorName: actor.name as string,
                    itemId: created.id as string,
                }
            },
            { actorId, tokenId },
        )
        actorId = fixture.actorId
        const actorSheet = await openActorSheet(page, fixture.actorName)
        await actorSheet.locator('nav [data-tab="uebernatuerlich"]').click()
        const edit = actorSheet.locator(
            `section.tab.uebernatuerlich [data-action="itemEdit"][data-itemid="${fixture.itemId}"]`,
        )
        await expect(edit).toBeVisible()
        await edit.click()
        let itemSheet = page
            .locator('.application.sheet.item')
            .filter({ hasText: 'Übung Widerstand' })
            .last()
        await openPreEffectsTab(itemSheet)
        await itemSheet.locator('.add-automation-summary').click()
        const feature = itemSheet.locator('.add-automation-feature[data-feature="resistance"]')
        await expect(feature).toBeVisible()
        await itemSheet
            .locator('.add-automation-menu')
            .screenshot({ path: testInfo.outputPath('resistance-01-add.png') })
        await feature.click()
        let card = itemSheet.locator('.pre-effects-list .pre-effect-card').last()
        await expect(card.locator('.avoid-test-section')).toBeVisible()
        const savedField = (path: string) =>
            page.evaluate(
                ({ actorId, itemId, path }) => {
                    const effect = (game.actors.get(actorId) as any).items.get(itemId).system
                        .preEffects[0]
                    return foundry.utils.getProperty(effect, path)
                },
                { ...fixture, path },
            )
        // A document update can rerender the card while Playwright scrolls to capture it.
        // Retry only that specific race; retain all other screenshot failures.
        const capture = async (locator: typeof card, filename: string) => {
            for (let attempt = 0; attempt < 3; attempt++) {
                try {
                    await locator.screenshot({ path: testInfo.outputPath(filename) })
                    return
                } catch (error) {
                    if (
                        attempt === 2 ||
                        !(error instanceof Error) ||
                        !error.message.includes('not attached to the DOM')
                    )
                        throw error
                }
            }
        }
        const duration = card.locator('input[name$=".baseDuration"]')
        await duration.fill('3')
        await duration.dispatchEvent('change')
        await expect.poll(() => savedField('baseDuration')).toBe(3)
        await card.locator('select[name$=".avoidTest.attribut"]').selectOption('KO')
        await expect.poll(() => savedField('avoidTest.attribut')).toBe('KO')
        // The exercise uses the default difficulty; changing it to itself would cause an
        // unnecessary save and could race the following screenshot.
        await expect(card.locator('input[name$=".avoidTest.resistDifficulty"]')).toHaveValue('12')
        await expect.poll(() => savedField('avoidTest.resistDifficulty')).toBe(12)
        await capture(card.locator('.avoid-test-section'), 'resistance-02-check.png')

        for (const [branch, id, label] of [
            ['failure', 'uebung_misslungen', 'Übung: Widerstand misslungen'],
            ['success', 'uebung_gelungen', 'Übung: Widerstand gelungen'],
        ]) {
            const outcome = card.locator(`.outcome-payload[data-outcome="${branch}"]`)
            await outcome.locator(`input[name$=".resistanceOutcomes.${branch}.enabled"]`).check()
            await expect.poll(() => savedField(`resistanceOutcomes.${branch}.enabled`)).toBe(true)
            await outcome
                .locator(`input[name$=".resistanceOutcomes.${branch}.marker.enabled"]`)
                .check()
            await expect
                .poll(() => savedField(`resistanceOutcomes.${branch}.marker.enabled`))
                .toBe(true)
            await outcome.locator('.authoring-advanced > summary').first().click()
            const markerId = outcome.locator('input[name$=".marker.id"]')
            await markerId.fill(id)
            await markerId.dispatchEvent('change')
            await expect.poll(() => savedField(`resistanceOutcomes.${branch}.marker.id`)).toBe(id)
            const markerLabel = outcome.locator('input[name$=".marker.label"]')
            await markerLabel.fill(label)
            await markerLabel.dispatchEvent('change')
            await expect
                .poll(() => savedField(`resistanceOutcomes.${branch}.marker.label`))
                .toBe(label)
            await capture(outcome, `resistance-03-${branch}.png`)
        }
        await expect
            .poll(() =>
                page.evaluate(({ actorId, itemId }) => {
                    const saved = (game.actors.get(actorId) as any).items.get(itemId).system
                        .preEffects[0]
                    return {
                        attribute: saved?.avoidTest?.attribut,
                        difficulty: saved?.avoidTest?.resistDifficulty,
                        failure: saved?.resistanceOutcomes?.failure?.marker?.id,
                        success: saved?.resistanceOutcomes?.success?.marker?.id,
                    }
                }, fixture),
            )
            .toEqual({
                attribute: 'KO',
                difficulty: 12,
                failure: 'uebung_misslungen',
                success: 'uebung_gelungen',
            })
        await itemSheet.locator('.window-header [data-action="close"]').click()
        await expect(itemSheet).toBeHidden()
        await edit.click()
        itemSheet = page
            .locator('.application.sheet.item')
            .filter({ hasText: 'Übung Widerstand' })
            .last()
        await openPreEffectsTab(itemSheet)
        card = itemSheet.locator('.pre-effects-list .pre-effect-card').first()
        await expect(card.locator('select[name$=".avoidTest.attribut"]')).toHaveValue('KO')
        await expect(
            card.locator('.outcome-payload[data-outcome="failure"] input[name$=".marker.label"]'),
        ).toHaveValue('Übung: Widerstand misslungen')
        await expect(
            card.locator('.outcome-payload[data-outcome="success"] input[name$=".marker.label"]'),
        ).toHaveValue('Übung: Widerstand gelungen')
        await itemSheet.locator('.window-header [data-action="close"]').click()

        for (const [index, succeeds, marker] of [
            [0, false, 'uebung_misslungen'],
            [1, true, 'uebung_gelungen'],
        ] as const) {
            await openSpellDialog(actorSheet, 'Übung Widerstand')
            const dialog = page.locator('.application.uebernatuerlich-dialog').last()
            await dialog.locator('button[data-action="showNearby"]').click()
            const selector = page.locator('.target-selection-dialog').last()
            await expect(selector).toBeVisible()
            await selector
                .locator('.target-sel-row')
                .filter({ hasText: fixture.actorName })
                .first()
                .click()
            await selector.locator('button.submit').click()
            const modifier = dialog.locator('input[id^="modifikator-"]')
            await modifier.fill('100')
            await modifier.dispatchEvent('change')
            await page.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.01
            })
            await openChatSidebar(page)
            const previous = await page.locator('.chat-message .resist-button').count()
            await dialog
                .locator(
                    '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
                )
                .click()
            await expect(page.locator('.chat-message .resist-button')).toHaveCount(previous + 1)
            const button = page.locator('.chat-message .resist-button').last()
            const prompt = button.locator('..')
            await expect(prompt.locator('.ilaris-resist-success')).toContainText(
                'Übung: Widerstand gelungen',
            )
            await expect(prompt.locator('.ilaris-resist-failure')).toContainText(
                'Übung: Widerstand misslungen',
            )
            // Close sheets through their controls so the sidebar is unobstructed in captures.
            if (await dialog.isVisible())
                await dialog.locator('.window-header [data-action="close"]').click()
            // openActorSheet's broad, text-based locator can resolve to a different
            // application as windows close. Target the actual actor sheet by document ID.
            const actorWindow = page.locator(`[id="HeldenSheet-Actor-${fixture.actorId}"]`)
            await expect(actorWindow).toBeVisible()
            await actorWindow.locator('.window-header [data-action="close"]').click()
            await expect(actorWindow).toBeHidden()
            await openChatSidebar(page)
            await prompt
                .locator(
                    'xpath=ancestor::*[contains(concat(" ", normalize-space(@class), " "), " chat-message ")][1]',
                )
                .screenshot({
                    path: testInfo.outputPath(`resistance-04-prompt-${index}.png`),
                })
            await button.click()
            const resist = page.locator('.application.fertigkeit-dialog').last()
            await expect(resist).toBeVisible()
            const resistModifier = resist.locator('input[id^="modifikator-"]')
            await resistModifier.fill(succeeds ? '100' : '-100')
            await resistModifier.dispatchEvent('change')
            await page.evaluate((value) => {
                ;(CONFIG.Dice as any).randomUniform = () => (value ? 0.01 : 0.99)
            }, succeeds)
            await resist.locator('[data-action="previewClick"]').click()
            await expect
                .poll(() =>
                    page.evaluate(
                        ({ actorId, marker }) => {
                            const actor = game.actors.get(actorId) as any
                            return Array.from(actor.effects).some(
                                (effect: any) => effect.flags?.ilaris?.markerId === marker,
                            )
                        },
                        { actorId: fixture.actorId, marker },
                    ),
                )
                .toBe(true)
            const result = page.locator('.chat-message .ilaris-resist-result').last()
            await expect(result).toContainText(succeeds ? 'gelungen' : 'misslungen')
            if (await resist.isVisible())
                await resist.locator('.window-header [data-action="close"]').click()
            await openChatSidebar(page)
            await result
                .locator(
                    'xpath=ancestor::*[contains(concat(" ", normalize-space(@class), " "), " chat-message ")][1]',
                )
                .screenshot({
                    path: testInfo.outputPath(`resistance-05-result-${index}.png`),
                })
            await closeOpenApplications(page)
            // Reopen the actor sheet for the second real cast after the first check.
            if (index === 0) await openActorSheet(page, fixture.actorName)
        }
        const warnings = diagnostics
            .filter((entry) => entry.startsWith('warning: '))
            .map((entry) => entry.slice(9))
        expect([
            ...diagnostics.filter((entry) => !entry.startsWith('warning: ')),
            ...classifyUIRuntimeDiagnostics(warnings).unexpected,
        ]).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'restore dice',
                run: () => (diceCaptured ? restoreDiceRandomUniform(page) : Promise.resolve()),
            },
            { name: 'close sheets', run: () => closeOpenApplications(page) },
            {
                name: 'remove fixture actor and chat',
                run: () =>
                    page.evaluate(
                        async ({ actorId, tokenId, before }) => {
                            if (tokenId && canvas.scene?.tokens.has(tokenId))
                                await canvas.scene.deleteEmbeddedDocuments('Token', [tokenId])
                            if (actorId && game.actors.has(actorId))
                                await game.actors.get(actorId).delete()
                            const ids = game.messages.contents
                                .filter((message: any) => !before.includes(message.id))
                                .map((message: any) => message.id)
                            if (ids.length) await ChatMessage.deleteDocuments(ids)
                        },
                        { actorId, tokenId, before: messageIds },
                    ),
            },
            {
                name: 'restore target selection',
                run: () => (setting ? restoreFoundrySetting(page, setting) : Promise.resolve()),
            },
            { name: 'verify baseline', run: () => assertE2EBaseline(page) },
            { name: 'close session', run: () => session.close() },
        ])
    }
})
