/** Capture an end-to-end, deliberately simplified instant-damage authoring exercise. */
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

test('tutorial: configure, reopen and cast an instant damage exercise', async ({
    browser,
}, testInfo) => {
    test.setTimeout(180000)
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
                const spell = (await pack.getDocuments()).find(
                    (entry: any) => entry.name === 'Fulminictus Donnerkeil',
                ) as any
                if (!baseline || !spell)
                    throw new Error('Tutorial fixture: baseline actor or spell missing')
                const data = baseline.toObject()
                data._id = actorId
                data.name = 'Tutorialfigur Schaden'
                data.effects = []
                data.system.abgeleitete.asp_stern = 100
                data.system.gesundheit.wunden = 0
                const actor = await game.actors.documentClass.create(data, { keepId: true })
                const item = spell.toObject()
                delete item._id
                item.name = 'Übung Direktschaden'
                item.system.text =
                    'Übung: Bei gelungener Probe erhält ein gewähltes Ziel 4W6 profanen Schaden.'
                item.system.maechtig = ''
                item.system.modifikationen = ''
                item.system.vorbereitung = '0 Aktionen'
                item.system.reichweite = 'Berührung'
                item.system.ziel = 'Einzelperson'
                item.system.wirkungsdauer = 'augenblicklich'
                item.system.kosten = '4 AsP'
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
            .filter({ hasText: 'Übung Direktschaden' })
            .last()
        await expect(itemSheet).toBeVisible()
        await itemSheet.screenshot({ path: testInfo.outputPath('damage-01-item.png') })
        await openPreEffectsTab(itemSheet)
        await itemSheet.locator('.add-automation-summary').click()
        const feature = itemSheet.locator('.add-automation-feature[data-feature="damage"]')
        await expect(feature).toBeVisible()
        await itemSheet
            .locator('.add-automation-menu')
            .screenshot({ path: testInfo.outputPath('damage-02-add.png') })
        await feature.click()
        let card = itemSheet.locator('.pre-effects-list .pre-effect-card').last()
        await expect(card).toBeVisible()
        const instant = card.locator('input[name$=".instant"]')
        await instant.check()
        const value = card.locator('input[name$=".changes.0.value"]')
        await value.fill('4W6')
        await value.dispatchEvent('change')
        await card.locator('select[name$=".changes.0.damageType"]').selectOption('PROFAN')
        await expect
            .poll(() =>
                page.evaluate(({ actorId, itemId }) => {
                    const saved = (game.actors.get(actorId) as any).items.get(itemId).system
                        .preEffects[0]
                    return {
                        instant: saved?.instant,
                        value: saved?.changes?.[0]?.value,
                        damageType: saved?.changes?.[0]?.damageType,
                    }
                }, fixture),
            )
            .toEqual({ instant: true, value: '4W6', damageType: 'PROFAN' })
        await itemSheet.locator('.window-header [data-action="close"]').click()
        await expect(itemSheet).toBeHidden()
        await edit.click()
        itemSheet = page
            .locator('.application.sheet.item')
            .filter({ hasText: 'Übung Direktschaden' })
            .last()
        await openPreEffectsTab(itemSheet)
        card = itemSheet.locator('.pre-effects-list .pre-effect-card').first()
        await expect(card.locator('input[name$=".instant"]')).toBeChecked()
        await expect(card.locator('input[name$=".changes.0.value"]')).toHaveValue('4W6')
        await expect(card.locator('select[name$=".changes.0.damageType"]')).toHaveValue('PROFAN')
        // Reopening verifies the saved document and eliminates pending authoring rerenders.
        await card
            .locator('.trigger-duration-group')
            .screenshot({ path: testInfo.outputPath('damage-03-trigger.png') })
        await card
            .locator('.change-card')
            .screenshot({ path: testInfo.outputPath('damage-04-effect.png') })
        await itemSheet.locator('.window-header [data-action="close"]').click()

        await openSpellDialog(actorSheet, 'Übung Direktschaden')
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await dialog.locator('button[data-action="showNearby"]').click()
        const targetDialog = page.locator('.target-selection-dialog').last()
        await expect(targetDialog).toBeVisible()
        await targetDialog
            .locator('.target-sel-row')
            .filter({ hasText: fixture.actorName })
            .first()
            .click()
        await targetDialog.locator('button.submit').click()
        await dialog.screenshot({ path: testInfo.outputPath('damage-05-cast.png') })
        const modifier = dialog.locator('input[id^="modifikator-"]')
        await modifier.fill('100')
        await modifier.dispatchEvent('change')
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await openChatSidebar(page)
        await dialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        await expect
            .poll(() =>
                page.evaluate(
                    (before) =>
                        game.messages.contents.filter(
                            (entry: any) =>
                                !before.includes(entry.id) &&
                                /Schaden:\s*\d+/.test(entry.content ?? ''),
                        ).length,
                    messageIds,
                ),
            )
            .toBeGreaterThan(0)
        // Close actual windows through their controls so the chat message is unobscured.
        if (await dialog.isVisible()) {
            await dialog.locator('.window-header [data-action="close"]').click()
            await expect(dialog).toBeHidden()
        }
        if (await actorSheet.isVisible()) {
            await actorSheet.locator('.window-header [data-action="close"]').click()
            await expect(actorSheet).toBeHidden()
        }
        await openChatSidebar(page)
        const damageMessage = page
            .locator('.chat-message')
            .filter({ hasText: /Schaden:\s*\d+/ })
            .last()
        await expect(damageMessage).toBeVisible()
        await damageMessage.screenshot({ path: testInfo.outputPath('damage-06-result.png') })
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
