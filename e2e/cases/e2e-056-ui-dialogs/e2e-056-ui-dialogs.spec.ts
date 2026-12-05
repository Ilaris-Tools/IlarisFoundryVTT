import { expect, test, type ConsoleMessage } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    type ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    closeOpenApplications,
    createE2ESession,
    openActorSheet,
    openChatSidebar,
    openMeleeAttackDialogForWeapon,
    openRangedAttackDialogForWeapon,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
} from '../../shared/fixtures/foundry'

test.describe('E2E-056 · Klar beschriftete Kampfaktionen', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>>
    let snapshot: ActorDefaultSnapshot
    let targetSelection: boolean
    let messagesBefore: string[]
    let diagnostics: string[]
    const onConsole = (message: ConsoleMessage) => {
        if (['warning', 'error'].includes(message.type()))
            diagnostics.push(`${message.type()}: ${message.text()}`)
    }
    const onPageError = (error: Error) =>
        diagnostics.push(`pageerror: ${error.stack || error.message}`)

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })
    test.afterAll(async () => {
        await session.close()
    })
    test.beforeEach(async () => {
        const page = session.page
        await assertE2EBaseline(page)
        await closeOpenApplications(page)
        snapshot = await captureActorDefaultSnapshot(page, 'HatAlles')
        targetSelection = await page.evaluate(() =>
            game.settings.get('Ilaris', 'useTargetSelection'),
        )
        messagesBefore = await page.evaluate(() =>
            game.messages.contents.map((message: any) => message.id),
        )
        await page.evaluate(() => game.settings.set('Ilaris', 'useTargetSelection', false))
        diagnostics = []
        page.on('console', onConsole)
        page.on('pageerror', onPageError)
    })
    test.afterEach(async ({}, testInfo) => {
        const page = session.page
        await runE2ECleanups([
            { name: 'close dialogs', run: () => closeOpenApplications(page) },
            {
                name: 'restore actor and exact embedded document IDs',
                run: () => restoreActorFromDefaultSnapshot(page, snapshot),
            },
            {
                name: 'restore target-selection setting',
                run: () =>
                    page.evaluate(
                        (value) => game.settings.set('Ilaris', 'useTargetSelection', value),
                        targetSelection,
                    ),
            },
            {
                name: 'remove created messages',
                run: () =>
                    page.evaluate(async (before) => {
                        const ids = game.messages.contents
                            .filter((message: any) => !before.includes(message.id))
                            .map((message: any) => message.id)
                        if (ids.length) await foundry.documents.ChatMessage.deleteDocuments(ids)
                    }, messagesBefore),
            },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
        page.off('console', onConsole)
        page.off('pageerror', onPageError)
        const warnings = diagnostics
            .filter((diagnostic) => diagnostic.startsWith('warning: '))
            .map((diagnostic) => diagnostic.replace(/^warning: /, ''))
        const classified = classifyUIRuntimeDiagnostics(warnings)
        if (classified.accepted.length)
            await testInfo.attach('known-v14-baseline-diagnostics', {
                body: JSON.stringify(classified.accepted, null, 2),
                contentType: 'application/json',
            })
        expect([
            ...diagnostics.filter((diagnostic) => !diagnostic.startsWith('warning: ')),
            ...classified.unexpected,
        ]).toEqual([])
    })

    test('Angriffsschaltfläche würfelt; Bannung, Manöver und Größenklasse bleiben eindeutig', async ({}, testInfo) => {
        const page = session.page
        const weaponName = await page.evaluate(
            () =>
                (game.actors.getName('HatAlles') as any).items.find(
                    (item: any) => item.type === 'nahkampfwaffe',
                )?.name,
        )
        expect(weaponName).toBeTruthy()
        const sheet = await openActorSheet(page, 'HatAlles')
        await openMeleeAttackDialogForWeapon(sheet, weaponName)
        const dialog = page.locator('.application.angriff-dialog').last()
        await expect(dialog).toBeVisible()
        await expect(dialog.locator('input[id^="modifikator-"]')).toHaveValue('0')
        await expect(dialog.locator('select[id^="rollMode-"] option')).toHaveText([
            'Öffentlich',
            'Spielleitung',
            'Blindwurf (Spielleitung)',
            'Selbst',
            'Öffentlich als Charakter',
        ])
        await expect(dialog.locator('select[id^="rollMode-"] option[value="public"]')).toHaveText(
            'Öffentlich',
        )
        await expect(dialog.locator('select[id^="rollMode-"] option[value="ic"]')).toHaveText(
            'Öffentlich als Charakter',
        )
        await expect(dialog.locator('.banishment-group legend')).toHaveText(
            'Bannung beschworener Wesenheit',
        )
        await expect(dialog.locator('.banishment-group .hint')).toBeVisible()
        const disclosure = dialog.locator('button[data-action="toggleManeuvers"]')
        await expect(dialog.getByRole('heading', { name: 'Manöver', exact: true })).toBeVisible()
        await disclosure.click()
        await expect(disclosure).toHaveAttribute('aria-expanded', 'true')
        await expect(dialog.locator('.maneuver-grid')).toBeVisible()
        await disclosure.click()
        await expect(disclosure).toHaveAttribute('aria-expanded', 'false')
        await dialog.screenshot({ path: testInfo.outputPath('combat-melee.png') })
        await dialog.locator('button.attack-summary[data-action="angreifen"]').click()
        await openChatSidebar(page)
        await expect(page.locator('.chat-message').last()).toContainText('Attacke')
        const roll = await page.evaluate(() => ({
            formula: game.messages.contents.at(-1)?.rolls?.[0]?.formula,
        }))
        expect(roll?.formula).toMatch(/d20/)
        await dialog.locator('button[data-action="close"]').click()
        await openRangedAttackDialogForWeapon(sheet)
        const ranged = page.locator('.application.fernkampf-dialog').last()
        await expect(ranged).toBeVisible()
        await ranged.locator('select[id^="gzkl-"]').selectOption('2')
        await expect(
            ranged.locator('.attack-summary .modifier-item').filter({ hasText: 'Größenklasse:' }),
        ).toBeVisible()
        await ranged.screenshot({ path: testInfo.outputPath('combat-ranged.png') })
    })

    test('Zauber zeigt manuelle MR ohne Zielauswahl und erzeugt über seine Schaltfläche ein Ergebnis', async ({}, testInfo) => {
        const page = session.page
        const spell = await page.evaluate(async () => {
            const actor = game.actors.getName('HatAlles') as any
            const source = actor.items.find((item: any) => item.type === 'zauber')?.toObject()
            if (!source) throw new Error('HatAlles benötigt einen Zauber für die Dialogprobe.')
            delete source._id
            source.name = 'E2E Dialogzauber'
            source.system.magicResistance = { enabled: true }
            source.system.kosten = '0'
            source.system.preEffects = []
            source.system.spellModifications = []
            source.system.spellModificationGroups = []
            source.system.zone = null
            source.system.ballistic = { enabled: false }
            const [spell] = await actor.createEmbeddedDocuments('Item', [source])
            return {
                id: spell.id as string,
                name: spell.name as string,
                actorId: actor.id as string,
            }
        })
        const sheet = await openActorSheet(page, 'HatAlles')
        await openSpellDialog(sheet, spell.name)
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        await expect(dialog.locator('.target-selection-container')).toHaveCount(0)
        await expect(dialog.locator('.magic-resistance-section')).toContainText(
            'MR des Ziels + 1W20',
        )
        const rollButton = dialog.locator('button.spell-summary[data-action="angreifen"]')
        await expect(rollButton).toBeEnabled()
        await expect(rollButton).toContainText('Zauber:')
        await dialog.screenshot({ path: testInfo.outputPath('combat-spell-manual-mr.png') })
        const beforeRoll = await page.evaluate(() =>
            game.messages.contents.map((message: any) => message.id),
        )
        await rollButton.click()
        await openChatSidebar(page)
        const castingMessage = page.locator('.chat-message').filter({ hasText: spell.name }).last()
        await expect(castingMessage).toBeVisible()
        await expect(castingMessage).toContainText(spell.name)
        const costMessage = page
            .locator('.chat-message')
            .filter({ hasText: 'Das Wirken ist dir' })
            .last()
        await expect(costMessage).toContainText(/Das Wirken ist dir (nicht )?gelungen/)
        await expect(costMessage).toContainText('Du zahlst die folgenden Kosten: 0 Energie')
        const result = await page.evaluate(
            ({ before, fixture }) => {
                const created = game.messages.contents.filter(
                    (message: any) => !before.includes(message.id),
                )
                const cast = created.find((message: any) => message.rolls?.length)
                const cost = created.find((message: any) => !message.rolls?.length)
                return {
                    createdCount: created.length,
                    castingMessageId: cast?.id,
                    costMessageId: cost?.id,
                    formula: cast?.rolls?.[0]?.formula,
                    flavor: cast?.flavor,
                    actorId: cast?.speaker?.actor,
                    fixtureName: game.actors.get(fixture.actorId)?.items.get(fixture.id)?.name,
                    targetSelection: game.settings.get('Ilaris', 'useTargetSelection'),
                }
            },
            { before: beforeRoll, fixture: spell },
        )
        expect(result.createdCount).toBe(2)
        await expect(castingMessage).toHaveAttribute('data-message-id', result.castingMessageId)
        await expect(costMessage).toHaveAttribute('data-message-id', result.costMessageId)
        expect(result.formula).toMatch(/d20/)
        expect(result.flavor).toContain(spell.name)
        expect(result.actorId).toBe(spell.actorId)
        expect(result.fixtureName).toBe(spell.name)
        expect(result.targetSelection).toBe(false)
    })
})
