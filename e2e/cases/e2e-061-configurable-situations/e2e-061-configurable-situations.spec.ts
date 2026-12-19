/**
 * @spec openspec/changes/configurable-roll-situations/specs/world-situation-catalogue/spec.md
 * @scenario Add and find a house rule; multiple matching effects; one-way implication
 */
import { expect, test } from '@playwright/test'
import { E2E_BASELINE } from '../../shared/baseline'
import { foundryConfig, loginAndJoinWorld, openActorSheet } from '../../shared/fixtures/foundry'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

test('authors a world situation and applies multiple conditions to MU and Überreden', async ({
    browser,
}, testInfo) => {
    const gmContext = await browser.newContext()
    const playerContext = await browser.newContext()
    const gm = await gmContext.newPage()
    const player = await playerContext.newPage()
    const diagnostics: string[] = []
    let actorId = ''
    let originalSituations: unknown
    let customSituationId = ''
    const createdMessageIds: string[] = []

    try {
        await loginAndJoinWorld(gm, foundryConfig)
        originalSituations = await gm.evaluate(() => game.settings.get('Ilaris', 'rollSituations'))
        for (const page of [gm, player]) {
            page.on('pageerror', (error) => diagnostics.push(error.message))
            page.on('console', (message) => {
                if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
            })
        }

        await gm.locator('#sidebar-tabs [data-tab="settings"]').click()
        await gm.locator('#settings button[data-action="openApp"][data-app="configure"]').click()
        const coreSettings = gm.locator('#settings-config')
        await expect(coreSettings).toBeVisible()
        await coreSettings.locator('nav [data-tab="system"]').click()
        await coreSettings
            .locator('button[data-action="openSubmenu"][data-key="Ilaris.ilarisSettingsMenu"]')
            .click()
        const settings = gm.locator('.settings-dialog').last()
        await expect(settings).toBeVisible()
        await settings.locator('nav [data-tab="GENERAL"]').click()

        const label = `E2E Unter Wasser ${Date.now()}`
        await settings.locator('.add-roll-situation').click()
        const newRow = settings.locator('.roll-situation-row').last()
        await newRow.locator('[data-field="label"]').fill(label)
        await newRow.locator('[data-field="category"]').fill('Umgebung')
        await settings.locator('button[data-action="saveSettings"]').click()
        const reload = gm.locator('#reload-world-confirm')
        await expect(reload).toBeVisible()
        await reload.locator('button[data-action="no"]').click()
        await expect
            .poll(() =>
                gm.evaluate((name) => {
                    const raw = game.settings.get('Ilaris', 'rollSituations')
                    const situations = typeof raw === 'string' ? JSON.parse(raw) : raw
                    return situations.find((entry: any) => entry.label === name)?.id || ''
                }, label),
            )
            .not.toBe('')
        customSituationId = await gm.evaluate((name) => {
            const raw = game.settings.get('Ilaris', 'rollSituations')
            const situations = typeof raw === 'string' ? JSON.parse(raw) : raw
            return situations.find((entry: any) => entry.label === name).id
        }, label)
        await settings.waitFor({ state: 'hidden' })
        await coreSettings.locator('.window-header [data-action="close"]').click()

        // A temporary clone keeps the published fixture intact. The effects under
        // test are selected and edited through the real sheets and roll dialogs.
        const fixture = await gm.evaluate(
            async ({ sourceName, playerName }) => {
                const source = game.actors.getName(sourceName)
                const owner = game.users.getName(playerName)
                if (!source || !owner) throw new Error('Baseline actor or player is missing')
                const data = source.toObject()
                delete data._id
                data.name = `Situations-Testheld ${foundry.utils.randomID(8)}`
                data.items = data.items.filter(
                    (item: any) =>
                        !['nahkampfwaffe', 'fernkampfwaffe', 'vorteil'].includes(item.type),
                )
                data.effects = []
                data.ownership = { default: 0, [owner.id]: 3 }
                const [actor] = await Actor.createDocuments([data])
                const pack = game.packs.get('Ilaris.vorteile')
                if (!pack) throw new Error('Vorteil pack is missing')
                const index = await pack.getIndex()
                for (const name of ['Bedächtig', 'Vorausschauend I']) {
                    const entry = index.find((candidate: any) => candidate.name === name)
                    if (!entry) throw new Error(`Missing Vorteil: ${name}`)
                    const item = (await pack.getDocument(entry._id)).toObject()
                    delete item._id
                    await actor.createEmbeddedDocuments('Item', [item])
                }
                const [effect] = await actor.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: 'E2E Unter Wasser',
                        icon: 'icons/svg/aura.svg',
                        disabled: false,
                        transfer: false,
                    },
                ])
                return { actorId: actor.id, actorName: actor.name, effectId: effect.id }
            },
            {
                sourceName: E2E_BASELINE.actors.allCapabilities,
                playerName: E2E_BASELINE.users.player,
            },
        )
        actorId = fixture.actorId

        const gmActor = await openActorSheet(gm, fixture.actorName)
        await gmActor.locator('nav [data-tab="effekte"]').click()
        const effectRow = gmActor.locator(`.effekt-row[data-itemid="${fixture.effectId}"]`)
        await expect(effectRow).toBeVisible()
        await effectRow.locator('[data-action="itemEdit"]').click()
        const editor = gm.locator('.application.ilaris-effect-config').last()
        await expect(editor).toBeVisible()
        await editor.locator('nav.sheet-tabs [data-tab="ilarisModifiers"]').click()
        await editor.locator('.add-ilaris-modifier').click()
        await editor.locator('nav.sheet-tabs [data-tab="ilarisModifiers"]').click()
        const card = editor.locator('.ilaris-modifier-card').last()
        await card.locator('select[name="system.ilarisModifiers.0.phase"]').selectOption('roll')
        await card.locator('select[name="system.ilarisModifiers.0.target"]').selectOption('probe')
        await card.locator('input[name="system.ilarisModifiers.0.value"]').fill('1')
        const situationPicker = card.locator(
            '.ilaris-selector-picker[data-selector-kind="situation"]',
        )
        await situationPicker.locator('.ilaris-selector-search').fill(label)
        await situationPicker.locator('.ilaris-selector-add').click()
        await expect(situationPicker.locator('input[type="hidden"]')).toHaveValue(customSituationId)
        await editor.locator('footer.form-footer button[type="submit"]').click()
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ actorId: id, effectId }) => {
                        const effect = game.actors.get(id)?.effects.get(effectId) as any
                        return effect?.system?.ilarisModifiers?.[0]?.selector?.situation ?? []
                    },
                    { actorId, effectId: fixture.effectId },
                ),
            )
            .toContain(customSituationId)

        await loginAndJoinWorld(player, { ...foundryConfig, username: E2E_BASELINE.users.player })
        const actor = await openActorSheet(player, fixture.actorName)
        await actor
            .locator(
                '[data-rolltype="fertigkeit_diag"][data-probetype="attribut"][data-attribut="MU"]',
            )
            .first()
            .click()
        const muDialog = player.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(muDialog).toBeVisible()
        await muDialog.locator('[data-skill-situation][value="sozialesDuellAbwartend"]').check()
        await muDialog.locator(`[data-skill-situation][value="${customSituationId}"]`).check()
        await expect(
            muDialog.locator('.modifier-item').filter({ hasText: 'Bedächtig' }),
        ).toContainText('+4')
        await expect(
            muDialog.locator('.modifier-item').filter({ hasText: 'E2E Unter Wasser' }),
        ).toContainText('+1')
        await expect(
            muDialog.locator('.modifier-item').filter({ hasText: 'Vorausschauend I' }),
        ).toHaveCount(0)
        await expect(
            muDialog.locator('[data-skill-situation][value="sozialesDuell"]'),
        ).not.toBeChecked()
        await muDialog.screenshot({ path: testInfo.outputPath('situations-mu.png') })
        await muDialog.locator('.window-header [data-action="close"]').click()

        await actor.locator('nav [data-tab="fertigkeiten"]').click()
        const skill = actor
            .locator('section.tab.fertigkeiten tr.main-row')
            .filter({ hasText: 'Beeinflussung' })
            .first()
        await expect(skill).toBeVisible()
        await skill.locator('[data-action="rollable"][data-rolltype="fertigkeit_diag"]').click()
        const skillDialog = player.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(skillDialog).toBeVisible()
        const talent = skillDialog.locator('select[id^="talent-"]')
        const persuade = talent.locator('option').filter({ hasText: 'Überreden' })
        await expect(persuade).toHaveCount(1)
        await talent.selectOption((await persuade.getAttribute('value'))!)
        await skillDialog.locator('[data-skill-situation][value="sozialesDuellAbwartend"]').check()
        await skillDialog.locator(`[data-skill-situation][value="${customSituationId}"]`).check()
        for (const [source, value] of [
            ['Bedächtig', '+4'],
            ['Vorausschauend I', '+2'],
            ['E2E Unter Wasser', '+1'],
        ]) {
            await expect(
                skillDialog.locator('.modifier-item').filter({ hasText: source }),
            ).toContainText(value)
        }
        await expect(
            skillDialog.locator('[data-skill-situation][value="sozialesDuellAbwartend"]'),
        ).toHaveCount(1)
        await skillDialog.screenshot({ path: testInfo.outputPath('situations-ueberreden.png') })
        const beforeIds = await player.evaluate(() =>
            game.messages.contents.map((message: any) => message.id),
        )
        await skillDialog.locator('[data-action="previewClick"]').click()
        await player.waitForFunction(
            (ids) => game.messages.contents.some((message: any) => !ids.includes(message.id)),
            beforeIds,
        )
        const result = await player.evaluate((ids) => {
            const message = game.messages.contents.find((entry: any) => !ids.includes(entry.id))
            return {
                id: message.id,
                flavor: message.flavor,
                formula: message.rolls?.[0]?.formula,
            }
        }, beforeIds)
        createdMessageIds.push(result.id)
        expect(result.formula).toBeTruthy()
        expect(result.flavor).toContain('Bedächtig')
        expect(result.flavor).toContain('Vorausschauend I')
        expect(result.flavor).toContain('E2E Unter Wasser')
        expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
    } finally {
        await playerContext.close()
        if (actorId) await gm.evaluate((id) => Actor.deleteDocuments([id]), actorId)
        if (createdMessageIds.length)
            await gm.evaluate((ids) => ChatMessage.deleteDocuments(ids), createdMessageIds)
        if (originalSituations !== undefined)
            await gm.evaluate(
                (value) => game.settings.set('Ilaris', 'rollSituations', value),
                originalSituations,
            )
        await gmContext.close()
    }
})
