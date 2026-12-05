import { expect, test } from '@playwright/test'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openChatSidebar,
    restoreActorFromDefaultSnapshot,
} from '../../shared/fixtures/foundry'

// ── Constants ─────────────────────────────────────────────────────────────────

const ACTOR_NAME = 'HatAlles'

// ── Test ──────────────────────────────────────────────────────────────────────

test.describe('E2E-019 Freie Fertigkeit Würfeldialog', () => {
    let actorDefaultSnapshot: ActorDefaultSnapshot | null = null
    let messagesBefore: string[] = []
    let diagnostics: string[] = []

    test.afterEach(async ({ page }, testInfo) => {
        await page.evaluate(async (before) => {
            const ids = game.messages.contents
                .filter((message: any) => !before.includes(message.id))
                .map((message: any) => message.id)
            if (ids.length) await foundry.documents.ChatMessage.deleteDocuments(ids)
        }, messagesBefore)
        if (!actorDefaultSnapshot) return
        try {
            await restoreActorFromDefaultSnapshot(page, actorDefaultSnapshot)
        } finally {
            actorDefaultSnapshot = null
        }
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

    test('Freie Fertigkeit im Fertigkeiten-Tab rendern und Würfeldialog öffnen', async ({
        page,
    }, testInfo) => {
        await loginAndJoinWorld(page, foundryConfig)
        diagnostics = []
        page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`${message.type()}: ${message.text()}`)
        })
        page.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
        messagesBefore = await page.evaluate(() =>
            game.messages.contents.map((message: any) => message.id),
        )

        actorDefaultSnapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)

        // ── Phase 0: Laufzeit-Discovery ──────────────────────────────────────
        // CANARY: Dieser Block verwendet i.type === 'freie_fertigkeit'.
        // Nach PR-F (Umbenennung freie_fertigkeit → freieFertigkeit) muss dieser Block auf
        // i.type === 'freieFertigkeit' aktualisiert werden. Bis dahin schlägt test.fail() an,
        // sobald der Typ migriert wurde und HatAlles keine 'freie_fertigkeit'-Items mehr hat.
        const discovered = await page.evaluate((aName: string) => {
            const actor = (game as any).actors?.getName(aName)
            if (!actor) throw new Error(`Actor "${aName}" not found`)

            const item = actor.items.find(
                (i: any) => i.type === 'freieFertigkeit' || i.type === 'freie_fertigkeit',
            )

            return {
                freieFertigkeitName: item?.name ?? null,
                freieFertigkeitId: item?.id ?? null,
            }
        }, ACTOR_NAME)

        if (!discovered.freieFertigkeitName || !discovered.freieFertigkeitId) {
            test.fail(
                true,
                `Precondition failed: HatAlles muss mindestens ein Item mit type === 'freie_fertigkeit' besitzen. Got: ${JSON.stringify(discovered)}`,
            )
            return
        }

        const { freieFertigkeitName } = discovered

        // ── Phase 1: HeldenSheet öffnen ──────────────────────────────────────
        const actorWindow = await openActorSheet(page, ACTOR_NAME)

        // ── Phase 2: Fertigkeiten-Tab aktivieren ─────────────────────────────
        await actorWindow.locator('nav [data-tab="fertigkeiten"]').click()
        const fertigkeitenSection = actorWindow.locator('section.tab.fertigkeiten')
        await expect(fertigkeitenSection).toBeVisible({ timeout: 10000 })

        // ── Phase 3: Würfel-Icon der Freien Fertigkeit klicken ───────────────
        // data-rolltype="fertigkeit_diag" + data-probetype="freieFertigkeit" öffnet den FertigkeitDialog.
        // (data-rolltype="freieFertigkeit" würde direkt in den Chat würfeln — kein Dialog.)
        const freieRow = fertigkeitenSection
            .locator('tr:not(.hero-expandable-row-hidden)')
            .filter({ hasText: freieFertigkeitName })
            .first()
        await expect(freieRow).toBeVisible({ timeout: 10000 })
        const rollIcon = freieRow
            .locator(
                `td[data-action="rollable"][data-rolltype="fertigkeit_diag"][data-probetype="freieFertigkeit"][data-fertigkeit="${freieFertigkeitName}"]`,
            )
            .first()
        await expect(rollIcon).toBeVisible({ timeout: 10000 })
        await rollIcon.click()

        // ── Phase 4: Dialog prüfen ────────────────────────────────────────────
        const fertigkeitDialog = page.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(fertigkeitDialog).toBeVisible({ timeout: 15000 })
        await expect(fertigkeitDialog).toContainText('Fertigkeitsprobe:')

        await expect(fertigkeitDialog.locator('.talent-warning')).toHaveCount(0)
        const quality = fertigkeitDialog.locator('input[id^="hohequalitaet-"]')
        await expect(quality).toHaveAttribute('name', 'hoheQualitaet')
        await quality.fill('1')
        await fertigkeitDialog.locator('input[name^="xd20-"][value="0"]').check()
        await expect(
            fertigkeitDialog.locator('.modifier-item').filter({ hasText: 'Hohe Qualität' }),
        ).toContainText('-4')
        await fertigkeitDialog.screenshot({ path: testInfo.outputPath('free-skill-quality.png') })
        await fertigkeitDialog.locator('button[data-action="previewClick"]').click()
        await openChatSidebar(page)
        await expect(page.locator('.chat-message').last()).toContainText('Hohe Qualität: 1')
        const message = await page.evaluate(() => {
            const last = game.messages.contents.at(-1)
            return { formula: last.rolls[0].formula, flavor: last.flavor }
        })
        expect(message.formula).toMatch(/^1d20/)
        expect(message.formula.match(/-\s*4/g)).toHaveLength(1)
        expect(message.flavor.match(/Hohe Qualität: 1/g)).toHaveLength(1)
        expect(diagnostics).toEqual([])

        // ── Phase 5: Dialog schließen ─────────────────────────────────────────
        await fertigkeitDialog.locator('button[data-action="close"]').click()
        await fertigkeitDialog.waitFor({ state: 'hidden', timeout: 10000 })
    })
})
