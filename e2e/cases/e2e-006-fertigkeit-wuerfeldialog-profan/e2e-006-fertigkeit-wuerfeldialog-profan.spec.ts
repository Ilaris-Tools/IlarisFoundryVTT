import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openChatSidebar,
    openMeleeAttackDialogForWeapon,
    restoreActorFromDefaultSnapshot,
} from '../../shared/fixtures/foundry'

/**
 * Dice combinations for the profane skill-check dialog (FertigkeitDialog).
 *
 * expectedDice is derived from FertigkeitDialog._getDiceFormula() source code:
 *
 *   xd20=1 (3W20), diceCount=3: dropLow=1, dropHigh=1 => 3d20dl1dh1 (base)
 *     + Schips ohne Eigenheit: baseDice=4, dropLow=2 => 4d20dl2dh1
 *     + Schips mit Eigenheit:  baseDice=5, dropLow=3 => 5d20dl3dh1
 *
 *   xd20=0 (1W20), diceCount=1: dropLow=0, dropHigh=0 => 1d20 (base)
 *     + Schips ohne Eigenheit: baseDice=2, dropLow=1 => 2d20dl1dh0
 *     + Schips mit Eigenheit:  baseDice=3, dropLow=2 => 3d20dl2dh0
 *
 * NOTE: The 1W20+Schips formulas differ from what was originally requested:
 *   - "1d20dl1dh0" (user) -> actual: "2d20dl1dh0"
 *   - "2d20dl2dh0" (user) -> actual: "3d20dl2dh0"
 */
const DICE_COMBINATIONS = [
    { xd20: '1', schips: '0', expectedDice: '3d20dl1dh1', label: '3d20, kein Schips' },
    { xd20: '1', schips: '1', expectedDice: '4d20dl2dh1', label: '3d20, Schips ohne Eigenheit' },
    { xd20: '1', schips: '2', expectedDice: '5d20dl3dh1', label: '3d20, Schips mit Eigenheit' },
    { xd20: '0', schips: '0', expectedDice: '1d20', label: '1d20, kein Schips' },
    { xd20: '0', schips: '1', expectedDice: '2d20dl1dh0', label: '1d20, Schips ohne Eigenheit' },
    { xd20: '0', schips: '2', expectedDice: '3d20dl2dh0', label: '1d20, Schips mit Eigenheit' },
] as const

test.describe('E2E-006 Fertigkeit Wuerfeldialog Profan', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.afterEach(async () => {
        await clearChatLog(session!.page)
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        await closeOpenApplications(session!.page).catch(() => {})
    })

    test('Talentwahl beendet die Warnung und übermittelt Hohe Qualität genau einmal', async ({}, testInfo) => {
        const page = session!.page
        const diagnostics: string[] = []
        const onConsole = (message: import('@playwright/test').ConsoleMessage) => {
            if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
        }
        const onPageError = (error: Error) => diagnostics.push(error.message)
        page.on('console', onConsole)
        page.on('pageerror', onPageError)
        const messageIdsBefore = await page.evaluate(() =>
            game.messages.contents.map((message: any) => message.id),
        )
        try {
            const skill = await page.evaluate(() => {
                const actor = game.actors.getName('HatAlles') as any
                const data = Object.values(actor.profan.fertigkeiten).find(
                    (entry: any) => entry.system.talente?.length,
                ) as any
                if (!data) throw new Error('HatAlles benötigt eine Fertigkeit mit Talent.')
                return { name: data.name, pw: data.system.pw, pwt: data.system.pwt }
            })
            const sheet = await openActorSheet(page, 'HatAlles')
            await sheet.locator('nav [data-tab="fertigkeiten"]').click()
            await sheet
                .locator('section.tab.fertigkeiten tr.main-row')
                .filter({ hasText: skill.name })
                .first()
                .locator('[data-action="rollable"][data-rolltype="fertigkeit_diag"]')
                .click()
            const dialog = page.locator('.application.fertigkeit-dialog').last()
            await expect(dialog).toBeVisible()
            const talent = dialog.locator('select[id^="talent-"]')
            const warning = dialog.locator('.talent-warning')
            await expect(talent).toHaveValue('-3')
            await expect(warning).toBeVisible()
            await talent.selectOption('-2')
            await expect(warning).toBeHidden()
            await expect(dialog.locator('.base-value')).toContainText(`Basis PW: ${skill.pw}`)
            await talent.selectOption('-1')
            await expect(warning).toBeHidden()
            await expect(dialog.locator('.base-value')).toContainText(`Basis PW(T): ${skill.pwt}`)
            const ownedOption = talent.locator('option').filter({ hasText: '· erworben' }).first()
            await expect(ownedOption).toHaveCount(1)
            await talent.selectOption((await ownedOption.getAttribute('value'))!)
            await expect(warning).toBeHidden()
            await expect(dialog.locator('.base-value')).toContainText(`Basis PW(T): ${skill.pwt}`)
            const quality = dialog.locator('input[id^="hohequalitaet-"]')
            await expect(quality).toHaveAttribute('name', 'hoheQualitaet')
            await quality.fill('2')
            await dialog.locator('input[name^="xd20-"][value="0"]').check()
            await expect(
                dialog.locator('.modifier-item').filter({ hasText: 'Hohe Qualität' }),
            ).toContainText('-8')
            await dialog.screenshot({ path: testInfo.outputPath('skill-dialog-quality.png') })
            await dialog.locator('button[data-action="previewClick"]').click()
            await openChatSidebar(page)
            const chat = page.locator('.chat-message').last()
            await expect(chat).toContainText('Hohe Qualität: 2')
            const roll = await page.evaluate(() => {
                const message = game.messages.contents.at(-1)
                return { formula: message.rolls[0].formula, flavor: message.flavor }
            })
            expect(roll.formula).toMatch(/^1d20/)
            expect(roll.formula.match(/-\s*8/g)).toHaveLength(1)
            expect(roll.flavor.match(/Hohe Qualität: 2/g)).toHaveLength(1)
        } finally {
            await page.evaluate(async (before) => {
                const ids = game.messages.contents
                    .filter((message: any) => !before.includes(message.id))
                    .map((message: any) => message.id)
                if (ids.length) await foundry.documents.ChatMessage.deleteDocuments(ids)
            }, messageIdsBefore)
            page.off('console', onConsole)
            page.off('pageerror', onPageError)
        }
        expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
    })

    test('Nicht erworbenes zugeordnetes Talent nutzt PW und seinen Effektkontext', async ({}, testInfo) => {
        const page = session!.page
        const diagnostics: string[] = []
        const onConsole = (message: import('@playwright/test').ConsoleMessage) => {
            if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
        }
        const onPageError = (error: Error) => diagnostics.push(error.message)
        page.on('console', onConsole)
        page.on('pageerror', onPageError)
        let effectId: string | undefined
        const messageIdsBefore = await page.evaluate(() =>
            game.messages.contents.map((m: any) => m.id),
        )
        try {
            const fixture = await page.evaluate(async () => {
                const actor = game.actors.getName('HatAlles') as any
                const packIds = JSON.parse(game.settings.get('Ilaris', 'talentePacks') || '[]')
                const entries: any[] = []
                for (const packId of packIds) {
                    const pack = game.packs.get(packId)
                    if (!pack) throw new Error(`Configured talent pack missing: ${packId}`)
                    entries.push(
                        ...Array.from(
                            await pack.getIndex({ fields: ['type', 'system.fertigkeit'] }),
                        ),
                    )
                }
                const skills = Array.from(actor.profan.fertigkeiten ?? []) as any[]
                const candidate = entries.find((entry) => {
                    if (entry.type !== 'talent') return false
                    const skill = skills.find((item) => item.name === entry.system?.fertigkeit)
                    return (
                        skill &&
                        !(skill.system.talente || []).some((item: any) => item.name === entry.name)
                    )
                })
                if (!candidate)
                    throw new Error('Need an associated unpurchased talent in the test world')
                const skill = skills.find((item) => item.name === candidate.system.fertigkeit)
                return { skill: skill.name, talent: candidate.name, pw: skill.system.pw }
            })
            effectId = await page.evaluate(async ({ talent }) => {
                const actor = game.actors.getName('HatAlles') as any
                const [effect] = await actor.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: 'E2E Talentkontext',
                        changes: [],
                        system: {
                            ilarisSource: 'uebernatuerlich',
                            ilarisModifiers: [
                                {
                                    phase: 'roll',
                                    target: 'talent',
                                    value: '2',
                                    selector: { talent: [talent] },
                                },
                            ],
                        },
                        flags: { ilaris: { sourceType: 'uebernatuerlich' } },
                    },
                ])
                return effect.id
            }, fixture)

            const sheet = await openActorSheet(page, 'HatAlles')
            await sheet.locator('nav [data-tab="fertigkeiten"]').click()
            await sheet
                .locator('section.tab.fertigkeiten tr.main-row')
                .filter({ hasText: fixture.skill })
                .first()
                .locator('[data-action="rollable"][data-rolltype="fertigkeit_diag"]')
                .click()
            const dialog = page.locator('.application.fertigkeit-dialog').last()
            await expect(dialog).toBeVisible()
            const select = dialog.locator('select[id^="talent-"]')
            const option = select
                .locator('option')
                .filter({ hasText: `${fixture.talent} · nicht erworben` })
            await expect(option).toHaveCount(1)
            await select.selectOption('-2')
            await expect(dialog.locator('.base-value')).toContainText(`Basis PW: ${fixture.pw}`)
            await expect(dialog).not.toContainText('Ilaris: E2E Talentkontext')
            await select.selectOption((await option.getAttribute('value'))!)
            await expect(dialog.locator('.base-value')).toContainText(`Basis PW: ${fixture.pw}`)
            await expect(dialog).toContainText('Ilaris: E2E Talentkontext')
            await dialog.screenshot({
                path: testInfo.outputPath('skill-dialog-unpurchased-talent.png'),
            })
            await dialog.locator('button[data-action="previewClick"]').click()
            await openChatSidebar(page)
            await expect(page.locator('.chat-message').last()).toContainText(fixture.talent)
            await expect(page.locator('.chat-message').last()).toContainText('E2E Talentkontext')
            const lastRoll = await page.evaluate(
                () => game.messages.contents.at(-1)?.rolls?.[0]?.formula,
            )
            expect(lastRoll).toContain(String(fixture.pw))
        } finally {
            await page.evaluate(
                async ({ effectId, messageIdsBefore }) => {
                    const actor = game.actors.getName('HatAlles') as any
                    if (effectId && actor.effects.get(effectId)) {
                        await actor.deleteEmbeddedDocuments('ActiveEffect', [effectId])
                    }
                    const ids = game.messages.contents
                        .filter((message: any) => !messageIdsBefore.includes(message.id))
                        .map((message: any) => message.id)
                    if (ids.length) await foundry.documents.ChatMessage.deleteDocuments(ids)
                },
                { effectId, messageIdsBefore },
            )
            page.off('console', onConsole)
            page.off('pageerror', onPageError)
        }
        expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
    })

    test('Übernatürliche Probe und Talentprobe vergleichen sich bei Zähigkeit', async ({}, testInfo) => {
        const page = session!.page
        const diagnostics: string[] = []
        const onConsole = (message: import('@playwright/test').ConsoleMessage) => {
            if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
        }
        const onPageError = (error: Error) => diagnostics.push(error.message)
        page.on('console', onConsole)
        page.on('pageerror', onPageError)
        let createdIds: string[] = []
        const messageIdsBefore = await page.evaluate(() =>
            game.messages.contents.map((message: any) => message.id),
        )
        try {
            createdIds = await page.evaluate(async () => {
                const actor = game.actors.getName('HatAlles') as any
                if (
                    !Object.values(actor?.profan?.fertigkeiten || {}).some(
                        (item: any) => item.name === 'Selbstbeherrschung',
                    )
                ) {
                    throw new Error('HatAlles needs Selbstbeherrschung for overlap verification')
                }
                const modifiers = [
                    {
                        name: 'E2E Allgemeine Probe',
                        target: 'probe',
                        value: '1',
                        selector: { fertigkeit: ['Selbstbeherrschung'] },
                    },
                    {
                        name: 'E2E Talentprobe',
                        target: 'talent',
                        value: '10',
                        selector: { talent: ['Zähigkeit'] },
                    },
                ]
                const effects = await actor.createEmbeddedDocuments(
                    'ActiveEffect',
                    modifiers.map(({ name, target, value, selector }) => ({
                        name,
                        changes: [],
                        system: {
                            ilarisSource: 'uebernatuerlich',
                            ilarisModifiers: [
                                {
                                    phase: 'roll',
                                    target,
                                    value,
                                    selector,
                                },
                            ],
                        },
                        flags: { ilaris: { sourceType: 'uebernatuerlich' } },
                    })),
                )
                return effects.map((effect: any) => effect.id)
            })

            const sheet = await openActorSheet(page, 'HatAlles')
            await sheet.locator('nav [data-tab="fertigkeiten"]').click()
            await sheet
                .locator('section.tab.fertigkeiten tr.main-row')
                .filter({ hasText: 'Selbstbeherrschung' })
                .first()
                .locator('[data-action="rollable"][data-rolltype="fertigkeit_diag"]')
                .click()
            const dialog = page.locator('.application.fertigkeit-dialog').last()
            await expect(dialog).toBeVisible()
            const talentOption = dialog
                .locator('select[id^="talent-"] option')
                .filter({ hasText: 'Zähigkeit' })
                .first()
            await expect(talentOption).toHaveCount(1)
            await dialog
                .locator('select[id^="talent-"]')
                .selectOption((await talentOption.getAttribute('value'))!)
            await expect(
                dialog.locator('.modifier-item').filter({ hasText: 'Ilaris: E2E Talentprobe' }),
            ).toContainText('+10')
            await expect(
                dialog
                    .locator('.modifier-item')
                    .filter({ hasText: 'Ilaris: E2E Allgemeine Probe' }),
            ).toHaveCount(0)
            await expect(dialog).toContainText(
                'Ein stärkerer übernatürlicher Effekt wirkt bereits.',
            )
            await dialog.screenshot({ path: testInfo.outputPath('skill-dialog-overlap.png') })
            await dialog.locator('button[data-action="previewClick"]').click()
            await openChatSidebar(page)
            const chat = page.locator('.chat-message').last()
            await expect(chat).toContainText('E2E Talentprobe')
        } finally {
            await page.evaluate(
                async ({ createdIds, messageIdsBefore }) => {
                    const actor = game.actors.getName('HatAlles') as any
                    const existing = createdIds.filter((id) => actor.effects.has(id))
                    if (existing.length)
                        await actor.deleteEmbeddedDocuments('ActiveEffect', existing)
                    const messages = game.messages.contents
                        .filter((message: any) => !messageIdsBefore.includes(message.id))
                        .map((message: any) => message.id)
                    if (messages.length)
                        await foundry.documents.ChatMessage.deleteDocuments(messages)
                },
                { createdIds, messageIdsBefore },
            )
            page.off('console', onConsole)
            page.off('pageerror', onPageError)
        }
        expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
    })

    test('Fertigkeiten-Tab, erste Fertigkeit oeffnen, alle Wuerfelkombinationen pruefen', async () => {
        const page = session!.page
        await clearChatLog(page)

        const actorDefaultSnapshot: ActorDefaultSnapshot = await captureActorDefaultSnapshot(
            page,
            'HatAlles',
        )

        try {
            // Reset HatAlles's Schips to a known value so the test is idempotent.
            // The FertigkeitDialog only renders Schips radio buttons when schips_stern > 0
            // ({{#if hasSchips}} in fertigkeit.hbs). Without this, a prior test run that
            // consumed Schips would cause all schips-radio locators to time out.
            await page.evaluate(async () => {
                const actor = game.actors?.getName('HatAlles') as any
                if (actor) {
                    await actor.update({ 'system.schips.schips_stern': 10 })
                }
            })

            // Read globalermod from actor data before the dialog is opened.
            // actor.system.abgeleitete.globalermod is a computed numeric value (0 if no status effect).
            const globalermod = await page.evaluate(
                () =>
                    ((game.actors?.getName('HatAlles') as any)?.system?.abgeleitete
                        ?.globalermod as number) ?? 0,
            )

            const actorWindow = await openActorSheet(page, 'HatAlles')

            // Navigate to Fertigkeiten tab
            await actorWindow.locator('nav [data-tab="fertigkeiten"]').click()
            await expect(actorWindow.locator('section.tab.fertigkeiten')).toBeVisible({
                timeout: 10000,
            })

            // Click the dice icon of the first profane Fertigkeit row.
            // td[data-rolltype="fertigkeit_diag"] is the rollable icon cell in each tr.main-row.
            const firstFertigkeitRollable = actorWindow
                .locator(
                    'section.tab.fertigkeiten tbody tr.main-row td[data-action="rollable"][data-rolltype="fertigkeit_diag"]',
                )
                .first()
            await expect(firstFertigkeitRollable).toBeVisible({ timeout: 15000 })
            const expectedSkillId = await page.evaluate(() => {
                const actor = game.actors?.getName('HatAlles') as any
                return actor?.profan?.fertigkeiten?.[0]?.id ?? null
            })
            expect(
                expectedSkillId,
                'Die erste profane Fertigkeit muss eine Item-ID besitzen',
            ).toBeTruthy()
            await expect(firstFertigkeitRollable).toHaveAttribute(
                'data-fertigkeit',
                expectedSkillId!,
            )
            await firstFertigkeitRollable.click()

            // Wait for the FertigkeitDialog to open
            const fertigkeitDialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
            await expect(fertigkeitDialog).toBeVisible({ timeout: 15000 })
            await expect(fertigkeitDialog).toContainText('Fertigkeitsprobe:')

            // ------------------------------------------------------------------ //
            // Set Hohe Qualitaet = 3 and Modifikator = 5.
            // Input IDs contain a runtime dialogId suffix (e.g. "hohequalitaet-dialog-1234-abc9").
            // Use attribute-starts-with selectors to avoid coupling to the runtime suffix.
            // ------------------------------------------------------------------ //
            const hoheQualitaetInput = fertigkeitDialog.locator('input[id^="hohequalitaet-"]')
            await hoheQualitaetInput.fill('3')
            await hoheQualitaetInput.dispatchEvent('input')

            const modifikatorInput = fertigkeitDialog.locator('input[id^="modifikator-"]')
            await modifikatorInput.fill('5')
            await modifikatorInput.dispatchEvent('input')

            // ------------------------------------------------------------------ //
            // Verify the modifier preview (debounced 150 ms update in FertigkeitDialog).
            // ------------------------------------------------------------------ //
            // Hohe Qualitaet 3 => 3 * -4 = -12
            await expect(
                fertigkeitDialog.locator('.modifier-item').filter({ hasText: 'Hohe Qualität' }),
            ).toContainText('-12', { timeout: 5000 })

            // Modifikator 5 => +5
            // Use 'Modifikator:' (with colon) to avoid matching 'Addierte Modifikatoren:' total row.
            await expect(
                fertigkeitDialog.locator('.modifier-item').filter({ hasText: 'Modifikator:' }),
            ).toContainText('+5', { timeout: 5000 })

            // globalermod appears as "Status (Wunden/Furcht)" entry when non-zero
            if (globalermod !== 0) {
                await expect(
                    fertigkeitDialog
                        .locator('.modifier-item')
                        .filter({ hasText: 'Status (Wunden/Furcht)' }),
                ).toBeVisible({ timeout: 5000 })
            }

            // ------------------------------------------------------------------ //
            // Roll each combination and verify the chat formula.
            // The dialog stays open after rolling; inputs are changed between rolls.
            // ------------------------------------------------------------------ //
            for (const combo of DICE_COMBINATIONS) {
                // Select xd20 mode: value "1" = 3W20 (default), value "0" = 1W20
                const xd20Radio = fertigkeitDialog.locator(
                    `input[name^="xd20-"][value="${combo.xd20}"]`,
                )
                await xd20Radio.check()
                await xd20Radio.dispatchEvent('change')

                // Select Schips mode: value "0" = kein, "1" = ohne Eigenheit, "2" = mit Eigenheit
                const schipsRadio = fertigkeitDialog.locator(
                    `input[name^="schips-"][value="${combo.schips}"]`,
                )
                await schipsRadio.check()
                await schipsRadio.dispatchEvent('change')

                // Wait for the debounced preview to settle and the roll button to be ready
                await expect(fertigkeitDialog.locator('[data-action="previewClick"]')).toBeVisible({
                    timeout: 5000,
                })

                const beforeCount = await page.evaluate(() => game.messages.contents.length)

                // Click the preview/roll button (AppV2 action "previewClick" => _executeRoll)
                const rollButton = fertigkeitDialog.locator('[data-action="previewClick"]')
                await rollButton.click()

                const chatIncreasedAfterClick = await page
                    .waitForFunction(
                        (baseline) => game.messages.contents.length > baseline,
                        beforeCount,
                        { timeout: 4000 },
                    )
                    .then(() => true)
                    .catch(() => false)

                if (!chatIncreasedAfterClick) {
                    // Fallback for flaky click delivery through AppV2 overlays
                    await page.evaluate(() => {
                        const node = document.querySelector(
                            '.application.ilaris.fertigkeit-dialog [data-action="previewClick"]',
                        )
                        node?.dispatchEvent(
                            new MouseEvent('click', { bubbles: true, cancelable: true }),
                        )
                    })
                }

                await page.waitForFunction(
                    (baseline) => game.messages.contents.length === baseline + 1,
                    beforeCount,
                    { timeout: 20000 },
                )

                const lastMessage = await page.evaluate(() => {
                    const msg = game.messages.contents.at(-1)
                    return {
                        flavor: msg?.flavor ?? '',
                        total: msg?.rolls?.[0]?.total ?? null,
                        formula: msg?.rolls?.[0]?.formula ?? '',
                    }
                })

                // Formula is built as:
                // `${diceFormula} + ${effectivePW} + ${globalermod} + ${hoheQualitaetMod} + ${modifikator}`
                // Foundry normalizes "+ -12" to "- 12" in the Roll formula string.

                expect(
                    lastMessage.formula,
                    `[${combo.label}] Wuerfelformel soll mit "${combo.expectedDice}" beginnen`,
                ).toMatch(
                    new RegExp(`^${combo.expectedDice.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
                )

                expect(
                    lastMessage.formula,
                    `[${combo.label}] Formel soll Hohe-Qualitaet-Modifier "-12" enthalten`,
                ).toMatch(/-\s*12/)

                // Modifikator = 5 is always the last term in the formula template
                expect(
                    lastMessage.formula,
                    `[${combo.label}] Formel soll Modifikator "+5" als letztes Glied enthalten`,
                ).toMatch(/\+\s*5\s*$/)

                expect(
                    lastMessage.flavor,
                    `[${combo.label}] Flavor darf kein 'undefined' enthalten`,
                ).not.toContain('undefined')
            }
        } finally {
            await restoreActorFromDefaultSnapshot(page, actorDefaultSnapshot)
        }
    })

    test('Würfelmodus übernimmt den im Game Chat gewählten Standard', async () => {
        const page = session!.page

        const chatMessageMode = await page.evaluate(() => game.settings.get('core', 'messageMode'))
        expect(
            chatMessageMode,
            'Game Chat muss einen aktuellen Nachrichtenmodus besitzen',
        ).toBeTruthy()

        {
            const actorWindow = await openActorSheet(page, 'HatAlles')
            await actorWindow.locator('nav [data-tab="fertigkeiten"]').click()
            await actorWindow
                .locator(
                    'section.tab.fertigkeiten tbody tr.main-row td[data-action="rollable"][data-rolltype="fertigkeit_diag"]',
                )
                .first()
                .click()

            const skillDialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
            await expect(skillDialog).toBeVisible({ timeout: 15000 })
            await expect(skillDialog.locator('select[id^="rollMode-"]')).toHaveValue(
                chatMessageMode,
            )
            // Reloading closes the AppV2 dialog independently of its header
            // controls, then lets the combat assertion start from clean UI.
            await page.reload()
            await loginAndJoinWorld(page, foundryConfig)

            const weaponName = await page.evaluate(() => {
                const actor = game.actors?.getName('HatAlles') as any
                return actor?.items.find((item: any) => item.type === 'nahkampfwaffe')?.name ?? null
            })
            expect(weaponName, 'HatAlles benötigt eine Nahkampfwaffe für den Test').toBeTruthy()

            const reloadedActorWindow = await openActorSheet(page, 'HatAlles')
            await openMeleeAttackDialogForWeapon(reloadedActorWindow, weaponName!)
            const combatDialog = page.locator('.application.angriff-dialog').last()
            await expect(combatDialog).toBeVisible({ timeout: 15000 })
            await expect(combatDialog.locator('select[id^="rollMode-"]')).toHaveValue(
                chatMessageMode,
            )
        }
    })
})
