import { expect, test } from '@playwright/test'

import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    closeOpenApplications,
    foundryConfig,
    loginAndJoinWorld,
    openEffectsTab,
    restoreActorFromDefaultSnapshot,
} from '../../shared/fixtures/foundry'

// ── Konstanten ────────────────────────────────────────────────────────────────

const ACTOR_NAME = 'HatAlles'

/** Zeitlich begrenzter Effekt (Herkunft „Manuell“). */
const TEMPORARY_NAME = 'E2E-Filter-Temporaer'
const TEMPORARY_TURNS = 3

/** Effekt mit Ladungen und Herkunft „Zauber“. */
const CHARGED_NAME = 'E2E-Filter-Zauberladungen'
const CHARGED_CHARGES = 2

/** Effekt ohne Zähler und Herkunft „Manöver“. */
const PERMANENT_NAME = 'E2E-Filter-Dauerhaft'

type NewEffect = Record<string, unknown>

function effectTemplates(): NewEffect[] {
    return [
        {
            name: TEMPORARY_NAME,
            icon: 'icons/svg/aura.svg',
            disabled: false,
            flags: { ilaris: { sourceType: 'manual' } },
            system: {
                ilarisTiming: {
                    durationType: 'ownerTurns',
                    remaining: TEMPORARY_TURNS,
                    originalValue: TEMPORARY_TURNS,
                },
            },
        },
        {
            name: CHARGED_NAME,
            icon: 'icons/svg/shield.svg',
            disabled: false,
            flags: { ilaris: { sourceType: 'uebernatuerlich' } },
            system: { ilarisArmedCombat: { remainingCharges: CHARGED_CHARGES } },
        },
        {
            name: PERMANENT_NAME,
            icon: 'icons/svg/book.svg',
            disabled: false,
            flags: { ilaris: { sourceType: 'maneuver' } },
            system: {},
        },
    ]
}

// ── Test ──────────────────────────────────────────────────────────────────────

test.describe('E2E-055 Effekte-Tab-Filter', () => {
    let actorDefaultSnapshot: ActorDefaultSnapshot | null = null
    let createdEffectIds: string[] = []

    test.beforeEach(async ({ page }) => {
        await loginAndJoinWorld(page, foundryConfig)
        actorDefaultSnapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
    })

    test.afterEach(async ({ page }) => {
        try {
            if (createdEffectIds.length) {
                await page.evaluate(
                    ({ aName, ids }) => {
                        const actor = (game as any).actors?.getName(aName)
                        if (!actor) return
                        return actor.deleteEmbeddedDocuments('ActiveEffect', ids)
                    },
                    { aName: ACTOR_NAME, ids: createdEffectIds },
                )
                createdEffectIds = []
            }
        } finally {
            if (actorDefaultSnapshot) {
                await restoreActorFromDefaultSnapshot(page, actorDefaultSnapshot)
                actorDefaultSnapshot = null
            }
        }
    })

    test('filtert nach Dauerart, Herkunft und Name, ohne Daten zu verändern', async ({ page }) => {
        // ── Phase 0: Ausgangsbestand der Prüfwelt festhalten ──────────────
        // Die Zahl der vorher vorhandenen Effekte kommt aus dem Dokument selbst,
        // damit die Erwartungen nicht die Klassifizierung des Systems nachbauen.
        const preexistingCount = await page.evaluate((aName: string) => {
            const actor = (game as any).actors?.getName(aName)
            if (!actor) throw new Error(`Actor "${aName}" not found`)
            return actor.appliedEffects.length
        }, ACTOR_NAME)

        const totalExpected = preexistingCount + 3
        // Zwei der drei angelegten Effekte sind zeitlich begrenzt; bleiben mehr
        // übrig, enthält die Prüfwelt weitere temporäre Effekte und die
        // Erwartung stimmt nicht mehr.
        const temporaryExpected = 2
        const permanentExpected = totalExpected - temporaryExpected

        // ── Phase 1: Drei Effekte mit bekannten Zählern anlegen ───────────
        const createdByName = await page.evaluate(
            async ({ aName, effects }) => {
                const actor = (game as any).actors?.getName(aName)
                if (!actor) throw new Error(`Actor "${aName}" not found`)
                const created = await actor.createEmbeddedDocuments('ActiveEffect', effects)
                return Object.fromEntries(
                    created.map((doc: any) => [doc.name as string, doc.id as string]),
                )
            },
            { aName: ACTOR_NAME, effects: effectTemplates() },
        )
        createdEffectIds = Object.values(createdByName) as string[]
        expect(createdEffectIds.length).toBe(3)

        // Über den Namen statt über die Position auflösen: die Zeilen werden
        // ohnehin nach Dauerart sortiert und die Erwartung soll daran nicht hängen.
        const temporaryId = createdByName[TEMPORARY_NAME]
        const chargedId = createdByName[CHARGED_NAME]
        const permanentId = createdByName[PERMANENT_NAME]
        expect([temporaryId, chargedId, permanentId].every(Boolean)).toBe(true)

        await closeOpenApplications(page)
        const { section } = await openEffectsTab(page, ACTOR_NAME)

        const rows = section.locator('tbody tr.effekt-row')
        const segment = (status: string) =>
            section.locator(`.effekte-segments [data-status="${status}"]`)
        const rowOf = (id: string) => section.locator(`tr.effekt-row[data-itemid="${id}"]`)
        const hiddenHint = section.locator('.effekte-hidden-hint')
        const searchField = section.locator('[data-effects-filter="query"]')

        // Filterinteraktionen dürfen nichts speichern.
        const storedBefore = await page.evaluate((aName: string) => {
            const actor = (game as any).actors?.getName(aName)
            return JSON.stringify(actor.toObject())
        }, ACTOR_NAME)

        // ── Phase 2: Standardansicht zeigt alles, temporär zuerst ─────────
        await expect(rows).toHaveCount(totalExpected, { timeout: 10000 })
        await expect(segment('all')).toHaveAttribute('aria-pressed', 'true')
        await expect(segment('temporary')).toHaveAttribute('aria-pressed', 'false')
        await expect(segment('permanent')).toHaveAttribute('aria-pressed', 'false')
        await expect(hiddenHint).toHaveCount(0)
        await expect(section.locator('.effekte-result')).toHaveText(
            `Zeigt ${totalExpected} von ${totalExpected}`,
        )

        // Die Spalten müssen in der tatsächlichen Standardbreite des Held-Sheets
        // Platz für ihren Inhalt lassen; DOM-Sichtbarkeit allein erkennt übermalte
        // Nachbarspalten nicht.
        const columnLayout = await section.locator('.effekte-table').evaluate((table) => {
            const headers = Array.from(table.querySelectorAll('thead th'))
            const overflowingCells = Array.from(
                table.querySelectorAll('tbody tr.effekt-row'),
            ).flatMap((row, rowIndex) =>
                Array.from(row.querySelectorAll('td')).flatMap((cell, columnIndex) =>
                    cell.scrollWidth > cell.clientWidth + 1 ? [`${rowIndex}:${columnIndex}`] : [],
                ),
            )
            return { nameWidth: headers[0]?.getBoundingClientRect().width ?? 0, overflowingCells }
        })
        expect(columnLayout.nameWidth).toBeGreaterThan(120)
        expect(columnLayout.overflowingCells).toEqual([])

        const artLabels = await section.locator('tbody tr.effekt-row .effekt-art').allInnerTexts()
        const temporaryIndexes = artLabels.flatMap((text, index) =>
            text.includes('Temporär') ? [index] : [],
        )
        const permanentIndexes = artLabels.flatMap((text, index) =>
            text.includes('Dauerhaft') ? [index] : [],
        )
        expect(temporaryIndexes.length).toBe(temporaryExpected)
        expect(permanentIndexes.length).toBe(permanentExpected)
        expect(Math.max(...temporaryIndexes)).toBeLessThan(Math.min(...permanentIndexes))

        // Die angelegten Effekte stehen mit ihren Zählern in der richtigen Spalte
        await expect(rowOf(temporaryId).locator('.effekt-dauer')).toContainText(
            `${TEMPORARY_TURNS} Runden`,
        )
        await expect(rowOf(chargedId).locator('.effekt-ladungen')).toContainText(
            `${CHARGED_CHARGES}`,
        )
        await expect(rowOf(permanentId).locator('.effekt-dauer')).toContainText('—')

        // ── Phase 3: Dauerart-Filter ──────────────────────────────────────
        await segment('temporary').click()
        await expect(segment('temporary')).toHaveAttribute('aria-pressed', 'true')
        await expect(segment('all')).toHaveAttribute('aria-pressed', 'false')
        await expect(rows).toHaveCount(temporaryExpected)
        await expect(rowOf(temporaryId)).toBeVisible()
        await expect(rowOf(chargedId)).toBeVisible()
        await expect(rowOf(permanentId)).toHaveCount(0)
        await expect(hiddenHint).toContainText(String(permanentExpected))

        // Zählwerte stammen weiterhin aus der ungefilterten Menge
        await expect(segment('all')).toHaveText(`Alle (${totalExpected})`)
        await expect(segment('temporary')).toHaveText(`Temporär (${temporaryExpected})`)
        await expect(segment('permanent')).toHaveText(`Dauerhaft (${permanentExpected})`)

        // ── Phase 4: Herkunftsfilter ─────────────────────────────────────
        await section.locator('.effekte-reset').click()
        await section.locator('[data-effects-filter="origin"]').selectOption({ label: 'Manöver' })
        await expect(rows).toHaveCount(1)
        await expect(rowOf(permanentId)).toBeVisible()
        await expect(rowOf(temporaryId)).toHaveCount(0)
        await expect(rowOf(chargedId)).toHaveCount(0)

        // ── Phase 5: Freitextsuche über Name und Herkunft ─────────────────
        await section.locator('.effekte-reset').click()
        await searchField.fill('e2e-filter')
        await expect(rows).toHaveCount(3)
        await expect(rowOf(temporaryId)).toBeVisible()
        await expect(rowOf(chargedId)).toBeVisible()
        await expect(rowOf(permanentId)).toBeVisible()

        // Groß-/Kleinschreibung wird ignoriert
        await searchField.fill('E2E-FILTER-ZAUBERLADUNGEN')
        await expect(rows).toHaveCount(1)
        await expect(rowOf(chargedId)).toBeVisible()

        // Ein Suchbegriff, der nur auf eine Herkunft passt, blendet die
        // angelegten temporären Effekte aus.
        await searchField.fill('manöver')
        await expect(rowOf(permanentId)).toBeVisible()
        await expect(rowOf(temporaryId)).toHaveCount(0)
        await expect(rowOf(chargedId)).toHaveCount(0)

        // ── Phase 6: Zurücksetzen stellt die Standardansicht her ──────────
        await section.locator('.effekte-reset').click()
        await expect(rows).toHaveCount(totalExpected)
        await expect(segment('all')).toHaveAttribute('aria-pressed', 'true')
        await expect(hiddenHint).toHaveCount(0)
        await expect(searchField).toHaveValue('')
        await expect(section.locator('.effekte-reset')).toBeDisabled()

        // ── Phase 7: Filterinteraktionen haben nichts gespeichert ─────────
        const storedAfter = await page.evaluate((aName: string) => {
            const actor = (game as any).actors?.getName(aName)
            return JSON.stringify(actor.toObject())
        }, ACTOR_NAME)
        expect(storedAfter).toBe(storedBefore)
    })
})
