import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'

import { BrowserContext, expect, Page, test } from '@playwright/test'

import { E2E_BASELINE } from '../../shared/baseline'
import {
    captureActorDefaultSnapshot,
    foundryConfig,
    loginAndJoinWorld,
    restoreActorFromDefaultSnapshot,
} from '../../shared/fixtures/foundry'

// ── Fixtures ──────────────────────────────────────────────────────────────────
// The sync talks to sephrasto.de only through `fetch`. Every request is answered
// here by Playwright, so the case needs no network and creates no traffic there.

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const FIXTURES = path.join(__dirname, '../../../scripts/importer/sephrasto-web/_spec/fixtures')

const BASE = 'https://sephrasto.de/api/sammlungs-link/e2e-035'
const MANIFEST_URL = `${BASE}/manifest.json`
const XML_LINK = 'https://sephrasto.de/api/links/e2e-035-einzel'
const RULE_REF = 'e2e00035-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const RULE_NAME = 'E2E035 Krokodil'
const RULE_PACK_PREFIX = 'world.e2e035-krokodil-'
const CHARACTER_ID = 'e2e00035-1111-4111-8111-111111111111'
const GROUP_NAME = 'E2E035 Krokodile'
const CHARACTER_NAME = 'E2E035 Schamanin'
const CREATURE_ID = 'e2e00035-3333-4333-8333-333333333333'
const CREATURE_NAME = 'E2E035 Sumpfkrokodil'
const HOUSE_RULE_VORTEIL = 'Tiergeist (Krokodil)'
const PLAYER_USERNAME = process.env.E2E_PLAYER_USER ?? E2E_BASELINE.users.player
const PLAYER_ACTOR = E2E_BASELINE.ownership.actor
const FOREIGN_ACTOR = E2E_BASELINE.actors.npc

const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'If-None-Match, Cache-Control, Pragma',
    'Access-Control-Expose-Headers': 'ETag, Retry-After, Content-Disposition',
}

/** What the fake server currently serves; mutated between the runs. */
type ServerState = {
    manifestEtag: string
    aktualisiertAm: string
    ordner: string
    mu: number
    portraitEtag: string
    kreaturAktualisiertAm: string
    kreaturWs: number
    manifestRequests: Array<{ ifNoneMatch: string | null; status: number }>
    imageRequests: number
    ruleRequests: number
    databaseRequests: number
}

function characterXml(state: ServerState, name: string): string {
    return fs
        .readFileSync(path.join(FIXTURES, 'charakter.xml'), 'utf8')
        .replace('<Name>Test</Name>', `<Name>${name}</Name>`)
        .replace('<Attribut name="MU" wert="4"/>', `<Attribut name="MU" wert="${state.mu}"/>`)
}

/** The fixture creature under this case's name, with the wound threshold of the state. */
function creatureFile(state: ServerState): string {
    const file = JSON.parse(
        fs.readFileSync(path.join(FIXTURES, 'sumpfkrokodil.kreatur.json'), 'utf8'),
    )
    file.kreaturen[0].name = CREATURE_NAME
    file.kreaturen[0].werte.WS = state.kreaturWs
    return JSON.stringify(file)
}

function manifest(state: ServerState) {
    return {
        schema_version: 5,
        quelle: 'sephrasto-web',
        exportiert_am: '2026-12-01T10:00:00+00:00',
        zip_url: BASE,
        manifest_url: MANIFEST_URL,
        gruppe: GROUP_NAME,
        regelwerke: [
            {
                ref: RULE_REF,
                version: 1,
                name: RULE_NAME,
                datei: 'regeln/Krokodil.xml',
                url: `${BASE}/regeln/${RULE_REF}/1.xml`,
                hausregeln_datei: 'regeln/Krokodil.hausregeln.xml',
                hausregeln_url: `${BASE}/regeln/${RULE_REF}/1/hausregeln.xml`,
            },
        ],
        charaktere: [
            {
                id: CHARACTER_ID,
                art: 'charakter',
                name: CHARACTER_NAME,
                ordner: state.ordner,
                aktualisiert_am: state.aktualisiertAm,
                regelwerk: { ref: RULE_REF, version: 1, name: RULE_NAME, datei: null },
                xml_url: `${BASE}/charaktere/${CHARACTER_ID}.xml`,
                json_url: null,
                portrait_url: `${BASE}/charaktere/${CHARACTER_ID}/portrait.webp`,
                token_url: `${BASE}/charaktere/${CHARACTER_ID}/token.webp`,
                portrait_etag: state.portraitEtag,
                token_etag: '"token-1"',
            },
            {
                id: CREATURE_ID,
                art: 'kreatur',
                name: CREATURE_NAME,
                ordner: 'Kreaturen',
                aktualisiert_am: state.kreaturAktualisiertAm,
                regelwerk: null,
                xml_url: null,
                json_url: `${BASE}/charaktere/${CREATURE_ID}.kreatur.json`,
                portrait_url: null,
                token_url: null,
                portrait_etag: null,
                token_etag: null,
            },
        ],
    }
}

async function serveSephrasto(context: BrowserContext, state: ServerState): Promise<void> {
    await context.route('https://sephrasto.de/**', async (route) => {
        const request = route.request()
        const url = request.url()
        if (request.method() === 'OPTIONS') {
            await route.fulfill({ status: 204, headers: CORS })
            return
        }
        if (url === MANIFEST_URL) {
            const ifNoneMatch = request.headers()['if-none-match'] ?? null
            const status = ifNoneMatch === state.manifestEtag ? 304 : 200
            state.manifestRequests.push({ ifNoneMatch, status })
            await route.fulfill({
                status,
                headers: { ...CORS, ETag: state.manifestEtag },
                contentType: 'application/json',
                body: status === 200 ? JSON.stringify(manifest(state)) : '',
            })
        } else if (url.endsWith(`${CHARACTER_ID}.xml`)) {
            await route.fulfill({
                headers: CORS,
                contentType: 'application/xml',
                body: characterXml(state, CHARACTER_NAME),
            })
        } else if (url.endsWith(`${CREATURE_ID}.kreatur.json`)) {
            await route.fulfill({
                headers: CORS,
                contentType: 'application/json',
                body: creatureFile(state),
            })
        } else if (url === XML_LINK) {
            await route.fulfill({
                headers: CORS,
                contentType: 'application/xml',
                body: characterXml(state, PLAYER_ACTOR),
            })
        } else if (url.endsWith('.webp')) {
            state.imageRequests += 1
            await route.fulfill({
                headers: CORS,
                contentType: 'image/webp',
                body: fs.readFileSync(path.join(FIXTURES, path.basename(url))),
            })
        } else if (url.endsWith(`/regeln/${RULE_REF}/1.xml`)) {
            // The complete rule database: the sync has no use for it.
            state.databaseRequests += 1
            await route.fulfill({ status: 404, headers: CORS })
        } else if (url.endsWith(`/regeln/${RULE_REF}/1/hausregeln.xml`)) {
            state.ruleRequests += 1
            await route.fulfill({
                headers: CORS,
                contentType: 'application/xml',
                body: fs.readFileSync(path.join(FIXTURES, 'hausregeln.xml'), 'utf8'),
            })
        } else {
            await route.fulfill({ status: 404, headers: CORS })
        }
    })
}

// ── World helpers ─────────────────────────────────────────────────────────────

const PACK_SETTINGS = [
    'fertigkeitenPacks',
    'talentePacks',
    'vorteilePacks',
    'waffenPacks',
    'manoeverPacks',
    'waffeneigenschaftenPacks',
    'abgeleiteteWertePacks',
]

type WorldSnapshot = { settings: Record<string, unknown> }

async function captureSettings(page: Page): Promise<WorldSnapshot> {
    const settings = await page.evaluate(
        (names) =>
            Object.fromEntries(
                names.map((name) => [name, (game as any).settings.get('Ilaris', name)]),
            ),
        [...PACK_SETTINGS, 'sephrastoRegelwerke'],
    )
    return { settings }
}

/** Remove everything this case creates. Safe to call on a clean world. */
async function cleanWorld(page: Page, snapshot: WorldSnapshot | null): Promise<void> {
    await page.evaluate(
        async ({ manifestUrl, packPrefix, ruleName, playerActor, settings }) => {
            const g = game as any
            const linkOf = (document: any) => document.flags?.ilaris?.sephrasto
            for (const actor of [...g.actors]) {
                if (linkOf(actor)?.manifestUrl === manifestUrl) await actor.delete()
            }
            const own = g.actors.getName(playerActor)
            if (own && linkOf(own)) await own.update({ 'flags.ilaris.sephrasto': null })
            const roots = g.folders.filter(
                (folder: any) =>
                    folder.type === 'Actor' && linkOf(folder)?.manifestUrl === manifestUrl,
            )
            for (const root of roots) {
                await root.delete({ deleteSubfolders: true, deleteContents: true })
            }
            for (const pack of [...g.packs]) {
                if (pack.collection.startsWith(packPrefix)) await pack.deleteCompendium()
            }
            for (const folder of g.folders.filter(
                (entry: any) => entry.type === 'Compendium' && entry.name === ruleName,
            )) {
                await folder.delete()
            }
            for (const [name, value] of Object.entries(settings ?? {})) {
                await g.settings.set('Ilaris', name, value)
            }
        },
        {
            manifestUrl: MANIFEST_URL,
            packPrefix: RULE_PACK_PREFIX,
            ruleName: RULE_NAME,
            playerActor: PLAYER_ACTOR,
            settings: snapshot?.settings ?? null,
        },
    )
}

async function openActorDirectory(page: Page): Promise<void> {
    await page.locator('[data-tab="actors"]').first().click()
    await expect(page.locator('#actors, .actors-sidebar').first()).toBeVisible({ timeout: 10000 })
}

/** Expand the folders above an actor, as a user would, so its entry is visible. */
async function revealActor(page: Page, actorId: string): Promise<void> {
    const folderIds = await page.evaluate((id) => {
        const ids: string[] = []
        for (let folder = (game as any).actors.get(id)?.folder; folder; folder = folder.folder) {
            ids.unshift(folder.id)
        }
        return ids
    }, actorId)
    for (const folderId of folderIds) {
        const folder = page.locator(`.directory-item.folder[data-folder-id="${folderId}"]`)
        await expect(folder).toBeVisible({ timeout: 10000 })
        const expanded = await folder.evaluate((element) => element.classList.contains('expanded'))
        if (!expanded) await folder.locator(':scope > .folder-header .folder-name').click()
        await expect(folder).toHaveClass(/expanded/)
    }
}

function dialogWith(page: Page, contentClass: string) {
    return page.locator(`.application:has(.${contentClass})`).last()
}

async function closeSummary(page: Page): Promise<string> {
    const summary = dialogWith(page, 'ilaris-sephrasto-summary')
    await expect(summary).toBeVisible({ timeout: 60000 })
    const text = await summary.locator('.ilaris-sephrasto-summary').innerText()
    await summary.locator('button[data-action="ok"]').click()
    await expect(summary).toBeHidden()
    return text
}

async function groupCharacter(page: Page) {
    return page.evaluate(
        ({ manifestUrl, vorteil }) => {
            const g = game as any
            const actor = g.actors.find(
                (entry: any) =>
                    entry.type === 'held' &&
                    entry.flags?.ilaris?.sephrasto?.manifestUrl === manifestUrl,
            )
            if (!actor) return null
            const folderPath: string[] = []
            for (let folder = actor.folder; folder; folder = folder.folder) {
                folderPath.unshift(folder.name)
            }
            return {
                id: actor.id as string,
                name: actor.name as string,
                type: actor.type as string,
                mu: actor.system.attribute.MU.wert as number,
                wunden: actor.system.gesundheit.wunden as number,
                img: actor.img as string,
                tokenImg: actor.prototypeToken.texture.src as string,
                folderPath,
                link: actor.flags.ilaris.sephrasto,
                hasHouseRuleVorteil: actor.items.some(
                    (item: any) => item.type === 'vorteil' && item.name === vorteil,
                ) as boolean,
            }
        },
        { manifestUrl: MANIFEST_URL, vorteil: HOUSE_RULE_VORTEIL },
    )
}

async function groupCreature(page: Page) {
    return page.evaluate((creatureId) => {
        const g = game as any
        const actor = g.actors.find(
            (entry: any) => entry.flags?.ilaris?.sephrasto?.charakterId === creatureId,
        )
        if (!actor) return null
        const folderPath: string[] = []
        for (let folder = actor.folder; folder; folder = folder.folder) {
            folderPath.unshift(folder.name)
        }
        const names = (type: string) =>
            actor.items.filter((item: any) => item.type === type).map((item: any) => item.name)
        return {
            id: actor.id as string,
            type: actor.type as string,
            ws: actor.system.kampfwerte.ws as number,
            koloss: actor.system.kampfwerte.koloss as number,
            asp: actor.system.energien.asp.max as number,
            wunden: actor.system.gesundheit.wunden as number,
            img: actor.img as string,
            folderPath,
            angriffe: names('angriff') as string[],
            eigenschaften: names('eigenschaft') as string[],
            vorteile: actor.items
                .filter((item: any) => item.type === 'vorteil')
                .map((item: any) => ({
                    name: item.name as string,
                    hasText: !!item.system.text,
                    script: (item.system.sephrastoScript ?? '') + (item.system.foundryScript ?? ''),
                })),
            link: actor.flags.ilaris.sephrasto,
        }
    }, CREATURE_ID)
}

// ── Test ──────────────────────────────────────────────────────────────────────

test.describe('E2E-035 sephrasto.de Gruppen-Sync', () => {
    test('SL importiert und aktualisiert eine Gruppe, Spieler aktualisiert und verknüpft eigene Charaktere', async ({
        browser,
    }) => {
        test.setTimeout(300000)

        const state: ServerState = {
            manifestEtag: '"manifest-1"',
            aktualisiertAm: '2026-11-30T18:00:00+00:00',
            ordner: 'Helden/Schamanen',
            mu: 4,
            portraitEtag: '"portrait-1"',
            kreaturAktualisiertAm: '2026-11-28T12:00:00+00:00',
            kreaturWs: 9,
            manifestRequests: [],
            imageRequests: 0,
            ruleRequests: 0,
            databaseRequests: 0,
        }

        const gmContext = await browser.newContext()
        const playerContext = await browser.newContext()
        const gmPage = await gmContext.newPage()
        const playerPage = await playerContext.newPage()
        await serveSephrasto(gmContext, state)
        await serveSephrasto(playerContext, state)

        let settingsSnapshot: WorldSnapshot | null = null
        let playerActorSnapshot: Awaited<ReturnType<typeof captureActorDefaultSnapshot>> | null =
            null

        try {
            await loginAndJoinWorld(gmPage, foundryConfig)
            await cleanWorld(gmPage, null) // stale state of an interrupted run
            settingsSnapshot = await captureSettings(gmPage)
            playerActorSnapshot = await captureActorDefaultSnapshot(gmPage, PLAYER_ACTOR)

            // ── Phase 1: Link einfügen, Vorschau vor dem Import ──────────────
            await openActorDirectory(gmPage)
            await gmPage.locator('button.import-sephrasto-group').click()

            const linkDialog = dialogWith(gmPage, 'ilaris-sephrasto-link')
            await expect(linkDialog).toContainText('für alle Spielerinnen und Spieler dieser Welt')
            await linkDialog.locator('input[name="link"]').fill(MANIFEST_URL)
            // Enter in the field confirms; it must never press "Abbrechen".
            await linkDialog.locator('input[name="link"]').press('Enter')

            const groupDialog = dialogWith(gmPage, 'ilaris-sephrasto-group')
            await expect(groupDialog).toContainText(GROUP_NAME, { timeout: 30000 })
            const newRows = groupDialog.locator('tr[data-status="neu"]')
            await expect(newRows.filter({ hasText: CHARACTER_NAME })).toHaveCount(1)
            const creatureRow = newRows.filter({ hasText: CREATURE_NAME })
            await expect(creatureRow.locator('.ilaris-sephrasto-detail')).toHaveText('Kreatur')
            await expect(creatureRow.locator('input[name="row"]')).toBeChecked()
            await expect(groupDialog.locator('.ilaris-sephrasto-rules')).toContainText(RULE_NAME)
            // The base rules stay with the system's compendiums: no option imports them.
            await expect(groupDialog.locator('input[name="includeBaseRules"]')).toHaveCount(0)
            // One box selects all rows or none.
            const selectAll = groupDialog.locator('input[name="select-all"]')
            const checkedRows = groupDialog.locator('input[name="row"]:checked')
            await expect(selectAll).toBeChecked()
            await selectAll.uncheck()
            await expect(checkedRows).toHaveCount(0)
            await expect(groupDialog.locator('[data-select-count]')).toHaveText(
                '0 von 2 ausgewählt',
            )
            await selectAll.check()
            await expect(checkedRows).toHaveCount(2)
            // Enter on a tick box neither starts the import nor closes the dialog.
            await groupDialog.locator('input[name="row"]').first().press('Enter')
            await gmPage.waitForTimeout(500)
            await expect(groupDialog).toBeVisible()
            await expect(checkedRows).toHaveCount(2)
            // Nothing is created before the import is confirmed.
            expect(await groupCharacter(gmPage)).toBeNull()
            expect(state.ruleRequests).toBe(0)

            // ── Phase 2: Import ──────────────────────────────────────────────
            await groupDialog.locator('button[data-action="confirm"]').click()
            const importSummary = await closeSummary(gmPage)
            expect(importSummary).toContain(CHARACTER_NAME)
            expect(importSummary).toContain(CREATURE_NAME)

            const imported = await groupCharacter(gmPage)
            expect(imported, 'Der Charakter wurde nicht importiert').not.toBeNull()
            expect(imported!.type).toBe('held')
            expect(imported!.folderPath).toEqual([GROUP_NAME, 'Helden', 'Schamanen'])
            expect(imported!.mu).toBe(4)
            expect(imported!.hasHouseRuleVorteil).toBe(true)
            expect(imported!.link).toMatchObject({
                quelle: 'gruppe',
                charakterId: CHARACTER_ID,
                aktualisiertAm: state.aktualisiertAm,
                regelwerk: { ref: RULE_REF, version: 1 },
                portraitEtag: '"portrait-1"',
            })
            // Images are copied into the world; nothing points at sephrasto.de.
            expect(imported!.img).toContain(`/sephrasto/${CHARACTER_ID}-portrait.webp`)
            expect(imported!.img).not.toContain('sephrasto.de')
            expect(imported!.tokenImg).not.toContain('sephrasto.de')

            const wiring = await gmPage.evaluate(
                ({ ref, prefix }) => {
                    const g = game as any
                    return {
                        registry: g.settings.get('Ilaris', 'sephrastoRegelwerke')[ref],
                        vorteilePacks: JSON.parse(g.settings.get('Ilaris', 'vorteilePacks')).filter(
                            (id: string) => id.startsWith(prefix),
                        ),
                        derived: g.settings.get('Ilaris', 'abgeleiteteWertePacks') as string,
                    }
                },
                { ref: RULE_REF, prefix: RULE_PACK_PREFIX },
            )
            expect(wiring.registry.version).toBe(1)
            expect(wiring.vorteilePacks).toEqual([`${RULE_PACK_PREFIX}vorteile`])
            expect(wiring.derived).toBe(settingsSnapshot.settings.abgeleiteteWertePacks)

            // The creature is a kreatur actor with values, attacks and traits.
            const creature = await groupCreature(gmPage)
            expect(creature, 'Die Kreatur wurde nicht importiert').not.toBeNull()
            expect(creature!.type).toBe('kreatur')
            expect(creature!.folderPath).toEqual([GROUP_NAME, 'Kreaturen'])
            expect(creature!).toMatchObject({ ws: 9, koloss: 2, asp: 24 })
            expect(creature!.angriffe).toEqual(['Biss', 'Schlammspucken'])
            expect(creature!.eigenschaften).toContain('Resistenz II (Feuer)')
            // No image on the server: the icon of the creature type.
            expect(creature!.img).toContain('kreaturentypen/daemon.png')
            // A Vorteil comes from the system compendium, without its script.
            expect(creature!.vorteile).toContainEqual({
                name: 'Standfest',
                hasText: true,
                script: '',
            })
            expect(creature!.link).toMatchObject({
                quelle: 'gruppe',
                charakterId: CREATURE_ID,
                aktualisiertAm: state.kreaturAktualisiertAm,
            })
            // What no compendium knows is named in the summary.
            expect(importSummary).toContain('hausregel:sumpfhaut')

            // ── Phase 3: zweiter Lauf, nichts geändert ───────────────────────
            // The folder of this case's group: a world may hold other groups.
            const folderSync = gmPage
                .locator('.directory-item.folder', { hasText: GROUP_NAME })
                .locator('.sephrasto-folder-sync')
                .first()
            await expect(folderSync).toBeVisible({ timeout: 10000 })
            await folderSync.click()
            const unchangedDialog = gmPage.locator('.application:has-text("Alles aktuell")').last()
            await expect(unchangedDialog).toBeVisible({ timeout: 30000 })
            await unchangedDialog.locator('button[data-action="ok"]').click()
            expect(state.manifestRequests.at(-1)).toEqual({
                ifNoneMatch: '"manifest-1"',
                status: 304,
            })
            expect(state.ruleRequests).toBe(1)

            // ── Phase 4: Charakter geändert und umsortiert, Wunden bleiben ───
            await gmPage.evaluate(async (actorId: string) => {
                await (game as any).actors.get(actorId).update({
                    'system.gesundheit.wunden': 3,
                })
            }, imported!.id)
            state.manifestEtag = '"manifest-2"'
            state.aktualisiertAm = '2026-12-02T08:00:00+00:00'
            state.ordner = 'Helden/Veteranen'
            state.mu = 7
            // The creature changed as well; it has play state and an entry added by hand.
            await gmPage.evaluate(async (actorId: string) => {
                const actor = (game as any).actors.get(actorId)
                await actor.update({ 'system.gesundheit.wunden': 2 })
                await actor.createEmbeddedDocuments('Item', [
                    { name: 'E2E035 von Hand', type: 'eigenschaft' },
                ])
            }, creature!.id)
            state.kreaturAktualisiertAm = '2026-12-02T08:00:00+00:00'
            state.kreaturWs = 11

            await folderSync.click()
            const updateDialog = dialogWith(gmPage, 'ilaris-sephrasto-group')
            const changedRows = updateDialog.locator('tr[data-status="aktualisiert"]')
            const changedRow = changedRows.filter({ hasText: CHARACTER_NAME })
            await expect(changedRow).toHaveCount(1, { timeout: 30000 })
            await expect(changedRow.locator('input[name="row"]')).toBeChecked()
            const changedCreature = changedRows.filter({ hasText: CREATURE_NAME })
            await expect(changedCreature).toContainText('Kreatur geändert')
            await expect(changedCreature.locator('input[name="row"]')).toBeChecked()
            await updateDialog.locator('button[data-action="confirm"]').click()
            await closeSummary(gmPage)

            const updatedCreature = await groupCreature(gmPage)
            expect(updatedCreature!.id).toBe(creature!.id)
            expect(updatedCreature!.ws).toBe(11)
            expect(updatedCreature!.wunden).toBe(2)
            expect(updatedCreature!.angriffe).toEqual(['Biss', 'Schlammspucken'])
            expect(updatedCreature!.eigenschaften).toContain('E2E035 von Hand')
            expect(
                updatedCreature!.eigenschaften.filter((name) => name === 'Astralsinn'),
            ).toHaveLength(1)

            const updated = await groupCharacter(gmPage)
            expect(updated!.id).toBe(imported!.id)
            expect(updated!.mu).toBe(7)
            expect(updated!.wunden).toBe(3)
            expect(updated!.folderPath).toEqual([GROUP_NAME, 'Helden', 'Veteranen'])
            expect(state.ruleRequests).toBe(1) // known rule-set version is skipped
            expect(state.databaseRequests).toBe(0) // only the house-rule file is fetched

            // ── Phase 5: Spieler aktualisiert seinen Gruppencharakter ────────
            // The player owns the group's character and its creature.
            await gmPage.evaluate(
                async ({ actorIds, username }) => {
                    const g = game as any
                    const user = g.users.getName(username)
                    for (const actorId of actorIds) {
                        await g.actors.get(actorId).update({ [`ownership.${user.id}`]: 3 })
                    }
                },
                { actorIds: [imported!.id, creature!.id], username: PLAYER_USERNAME },
            )
            state.manifestEtag = '"manifest-3"'
            state.aktualisiertAm = '2026-12-03T08:00:00+00:00'
            state.mu = 8
            state.portraitEtag = '"portrait-2"'
            const imagesBefore = state.imageRequests

            await loginAndJoinWorld(playerPage, { ...foundryConfig, username: PLAYER_USERNAME })
            const playerPermissions = await playerPage.evaluate(() => ({
                name: (game as any).user.name as string,
                canUpload: (game as any).user.can('FILES_UPLOAD') as boolean,
                canCreate: (game as any).user.can('ACTOR_CREATE') as boolean,
            }))
            expect(playerPermissions).toEqual({
                name: PLAYER_USERNAME,
                canUpload: false,
                canCreate: false,
            })

            await openActorDirectory(playerPage)
            await expect(playerPage.locator('button.import-sephrasto-group')).toHaveCount(0)
            const ownGroupEntry = playerPage.locator(
                `.directory-item.actor[data-entry-id="${imported!.id}"]`,
            )
            await revealActor(playerPage, imported!.id)
            await ownGroupEntry.hover()
            await ownGroupEntry.locator('.sephrasto-actor-update').click()

            const ownerDialog = dialogWith(playerPage, 'ilaris-sephrasto-actor')
            await expect(ownerDialog).toBeVisible({ timeout: 30000 })
            await expect(ownerDialog.locator('input[name="part-bilder"]')).toBeDisabled()
            await expect(ownerDialog.locator('input[name="part-bilderErzwingen"]')).toBeDisabled()
            await expect(ownerDialog.locator('input[name="part-werte"]')).toBeChecked()
            // The character follows the default of its group so far.
            await expect(ownerDialog.locator('input[name="merken"]')).not.toBeChecked()
            await ownerDialog.locator('button[data-action="confirm"]').click()
            const ownerSummary = await closeSummary(playerPage)
            expect(ownerSummary).toContain('Dir fehlt die Berechtigung, Bilder hochzuladen')

            const afterOwner = await groupCharacter(gmPage)
            expect(afterOwner!.mu).toBe(8)
            expect(afterOwner!.wunden).toBe(3)
            expect(afterOwner!.img).toBe(updated!.img)
            expect(afterOwner!.link.portraitEtag).toBe('"portrait-1"')
            expect(state.imageRequests).toBe(imagesBefore)

            // The player updates the owned creature the same way.
            state.manifestEtag = '"manifest-4"'
            state.kreaturAktualisiertAm = '2026-12-03T09:00:00+00:00'
            state.kreaturWs = 12
            const ownCreatureEntry = playerPage.locator(
                `.directory-item.actor[data-entry-id="${creature!.id}"]`,
            )
            await revealActor(playerPage, creature!.id)
            await ownCreatureEntry.hover()
            // A creature has no manual XML sync, only the update of its group link.
            await expect(ownCreatureEntry.locator('.sync-xml-character')).toHaveCount(0)
            await ownCreatureEntry.locator('.sephrasto-actor-update').click()
            const creatureDialog = dialogWith(playerPage, 'ilaris-sephrasto-actor')
            await expect(creatureDialog).toContainText('Kreatur geändert', { timeout: 30000 })
            await expect(creatureDialog.locator('input[name="part-ausruestung"]')).toHaveCount(0)
            await creatureDialog.locator('button[data-action="confirm"]').click()
            await closeSummary(playerPage)

            const afterOwnerCreature = await groupCreature(gmPage)
            expect(afterOwnerCreature!.ws).toBe(12)
            expect(afterOwnerCreature!.wunden).toBe(2)
            expect(afterOwnerCreature!.eigenschaften).toContain('E2E035 von Hand')

            // The player keeps the values in Foundry from now on and has the
            // character remember that.
            await ownGroupEntry.hover()
            await ownGroupEntry.locator('.sephrasto-actor-update').click()
            const rememberDialog = dialogWith(playerPage, 'ilaris-sephrasto-actor')
            await expect(rememberDialog).toBeVisible({ timeout: 30000 })
            await rememberDialog.locator('input[name="part-werte"]').uncheck()
            await rememberDialog.locator('input[name="merken"]').check()
            await rememberDialog.locator('button[data-action="confirm"]').click()
            await closeSummary(playerPage)
            const remembered = await groupCharacter(gmPage)
            expect(remembered!.mu).toBe(8)
            // The image part was not the player's to choose: it follows the group.
            expect(remembered!.link.auswahl).toEqual({
                werte: false,
                ausruestung: false,
                notizen: false,
                bilder: true,
                bilderErzwingen: false,
            })
            await ownGroupEntry.hover()
            await ownGroupEntry.locator('.sephrasto-actor-update').click()
            const rememberedDialog = dialogWith(playerPage, 'ilaris-sephrasto-actor')
            await expect(rememberedDialog.locator('input[name="merken"]')).toBeChecked({
                timeout: 30000,
            })
            await expect(rememberedDialog.locator('input[name="part-werte"]')).not.toBeChecked()
            await rememberedDialog.locator('button[data-action="cancel"]').click()

            // A character the player does not own offers no sephrasto.de action.
            const foreignId = await playerPage.evaluate(
                (name: string) => (game as any).actors.getName(name)?.id ?? null,
                FOREIGN_ACTOR,
            )
            if (foreignId) {
                const foreignEntry = playerPage.locator(
                    `.directory-item.actor[data-entry-id="${foreignId}"]`,
                )
                await expect(foreignEntry.locator('.sephrasto-actor-action')).toHaveCount(0)
                await expect(foreignEntry.locator('.sync-xml-character')).toHaveCount(0)
            }

            // ── Phase 6: Spieler verknüpft einen eigenen, vorhandenen Helden ─
            const ownId = await playerPage.evaluate(
                (name: string) => (game as any).actors.getName(name).id as string,
                PLAYER_ACTOR,
            )
            const ownEntry = playerPage.locator(`.directory-item.actor[data-entry-id="${ownId}"]`)
            await ownEntry.hover()
            await ownEntry.locator('.sephrasto-actor-link').click()

            const playerLinkDialog = dialogWith(playerPage, 'ilaris-sephrasto-link')
            await expect(playerLinkDialog).toContainText('für alle in dieser Welt sichtbar')
            await playerLinkDialog.locator('input[name="link"]').fill(XML_LINK)
            await playerLinkDialog.locator('button[data-action="confirm"]').click()

            const linkedDialog = dialogWith(playerPage, 'ilaris-sephrasto-actor')
            await expect(linkedDialog).toBeVisible({ timeout: 30000 })
            await expect(linkedDialog.locator('input[name="part-bilder"]')).toHaveCount(0)
            await linkedDialog.locator('button[data-action="confirm"]').click()
            await closeSummary(playerPage)

            const linked = await playerPage.evaluate((name: string) => {
                const actor = (game as any).actors.getName(name)
                return {
                    mu: actor.system.attribute.MU.wert as number,
                    link: actor.flags?.ilaris?.sephrasto,
                    img: actor.img as string,
                }
            }, PLAYER_ACTOR)
            expect(linked.mu).toBe(8)
            expect(linked.link).toEqual({ quelle: 'selbst', xmlUrl: XML_LINK })
            expect(linked.img).not.toContain('sephrasto.de')
            expect(state.imageRequests).toBe(imagesBefore)
            // Linked now: the link action is replaced by the update action.
            await ownEntry.hover()
            await expect(ownEntry.locator('.sephrasto-actor-update')).toHaveCount(1)
            await expect(ownEntry.locator('.sephrasto-actor-link')).toHaveCount(0)

            // ── Phase 7: SL sieht die Auswahl je Zeile und ändert sie ────────
            // Someone chose another portrait in Foundry; the server changed
            // the character and the creature once more.
            await gmPage.evaluate(async (actorId: string) => {
                await (game as any).actors.get(actorId).update({ img: 'icons/svg/aura.svg' })
            }, imported!.id)
            state.manifestEtag = '"manifest-5"'
            state.aktualisiertAm = '2026-12-04T08:00:00+00:00'
            state.mu = 9
            state.kreaturAktualisiertAm = '2026-12-04T08:00:00+00:00'
            state.kreaturWs = 13

            await folderSync.click()
            const selectionDialog = dialogWith(gmPage, 'ilaris-sephrasto-group')
            const characterRow = selectionDialog.locator(`tr[data-key="${CHARACTER_ID}"]`)
            const creatureRowNow = selectionDialog.locator(`tr[data-key="${CREATURE_ID}"]`)
            await expect(characterRow).toHaveAttribute('data-status', 'aktualisiert', {
                timeout: 30000,
            })
            await expect(selectionDialog).toContainText('Standard der Gruppe')
            // The player's selection shows in the row; the creature follows the group.
            const characterControl = characterRow.locator('button.ilaris-sephrasto-auswahl')
            const creatureControl = creatureRowNow.locator('button.ilaris-sephrasto-auswahl')
            await expect(characterControl).toHaveClass(/is-own/)
            await expect(characterControl).toHaveAttribute(
                'data-tooltip',
                'Eigene Auswahl: Portrait und Token. Klicken zum Ändern.',
            )
            await expect(creatureControl).not.toHaveClass(/is-own/)

            // The creature gets a selection of its own: images only.
            await creatureControl.click()
            const creatureSelection = dialogWith(gmPage, 'ilaris-sephrasto-selection')
            await expect(creatureSelection.locator('input[name="part-werte"]')).toBeDisabled()
            await expect(creatureSelection.locator('input[name="part-ausruestung"]')).toHaveCount(0)
            await creatureSelection.locator('input[name="own"]').check()
            await creatureSelection.locator('input[name="part-werte"]').uncheck()
            await creatureSelection.locator('button[data-action="confirm"]').click()
            await expect(creatureSelection).toBeHidden()
            await expect(creatureControl).toHaveClass(/is-own/)
            await expect(creatureRowNow.locator('input[name="row"]')).toBeChecked()

            // The character's selection is widened: the image of sephrasto.de
            // in any case. The row says that its selection changed. A tick the
            // game master took out stays out, and the focus returns to the row.
            await characterRow.locator('input[name="row"]').uncheck()
            await characterControl.click()
            const characterSelection = dialogWith(gmPage, 'ilaris-sephrasto-selection')
            await expect(characterSelection.locator('input[name="own"]')).toBeChecked()
            await characterSelection.locator('input[name="part-bilderErzwingen"]').check()
            await characterSelection.locator('button[data-action="confirm"]').click()
            await expect(characterSelection).toBeHidden()
            await expect(characterRow).toContainText('Auswahl geändert')
            await expect(characterRow.locator('input[name="row"]')).not.toBeChecked()
            await expect(selectionDialog.locator('[data-select-count]')).toHaveText(
                '1 von 2 ausgewählt',
            )
            await expect(characterControl).toBeFocused()
            await characterRow.locator('input[name="row"]').check()

            await selectionDialog.locator('button[data-action="confirm"]').click()
            await closeSummary(gmPage)

            const afterSelection = await groupCharacter(gmPage)
            // Values stay as the player keeps them; the portrait is replaced.
            expect(afterSelection!.mu).toBe(8)
            expect(afterSelection!.img).toContain(`/sephrasto/${CHARACTER_ID}-portrait.webp`)
            expect(afterSelection!.link).toMatchObject({
                aktualisiertAm: '2026-12-04T08:00:00+00:00',
                portraitEtag: '"portrait-2"',
                auswahl: { werte: false, bilder: true, bilderErzwingen: true },
            })
            expect(afterSelection!.link.ausstehend ?? null).toBeNull()
            const creatureAfterSelection = await groupCreature(gmPage)
            expect(creatureAfterSelection!.ws).toBe(12)
            expect(creatureAfterSelection!.link.auswahl).toMatchObject({ werte: false })

            // Everything the selections ask for is done: nothing is left to do.
            await folderSync.click()
            const doneDialog = gmPage.locator('.application:has-text("Alles aktuell")').last()
            await expect(doneDialog).toBeVisible({ timeout: 30000 })
            await doneDialog.locator('button[data-action="ok"]').click()
            expect(state.manifestRequests.at(-1)).toEqual({
                ifNoneMatch: '"manifest-5"',
                status: 304,
            })
        } finally {
            if (playerActorSnapshot) {
                await restoreActorFromDefaultSnapshot(gmPage, playerActorSnapshot).catch(() => {})
            }
            await cleanWorld(gmPage, settingsSnapshot).catch(() => {})
            await playerContext.close()
            await gmContext.close()
        }
    })

    test('Die Vorschau einer großen Sammlung behält ihre Knöpfe im Fenster', async ({
        browser,
    }) => {
        test.setTimeout(120000)
        const uuid = (index: number) => `e2e00035-9999-4999-8999-${String(index).padStart(12, '0')}`
        const largeManifest = {
            schema_version: 5,
            gruppe: 'E2E035 Große Sammlung',
            exportiert_am: '2026-12-05T10:00:00+00:00',
            regelwerke: [],
            charaktere: Array.from({ length: 120 }, (_, index) => ({
                id: uuid(index),
                art: 'kreatur',
                name: `E2E035 Kreatur ${index}`,
                ordner: 'Kreaturen',
                aktualisiert_am: '2026-12-01T10:00:00+00:00',
                json_url: `${BASE}/kreaturen/${uuid(index)}.json`,
            })),
        }
        // A small laptop window: the list is far longer than the dialog can be.
        const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
        let otherRequests = 0
        await context.route('https://sephrasto.de/**', async (route) => {
            if (route.request().method() === 'OPTIONS') {
                return route.fulfill({ status: 204, headers: CORS })
            }
            if (route.request().url() !== MANIFEST_URL) otherRequests += 1
            return route.fulfill({
                status: 200,
                headers: { ...CORS, ETag: '"gross-1"', 'Content-Type': 'application/json' },
                body: JSON.stringify(largeManifest),
            })
        })
        const page = await context.newPage()
        try {
            await loginAndJoinWorld(page, foundryConfig)
            await openActorDirectory(page)
            await page.locator('button.import-sephrasto-group').click()
            const linkDialog = dialogWith(page, 'ilaris-sephrasto-link')
            await linkDialog.locator('input[name="link"]').fill(MANIFEST_URL)
            await linkDialog.locator('button[data-action="confirm"]').click()

            const groupDialog = dialogWith(page, 'ilaris-sephrasto-group')
            await expect(groupDialog.locator('input[name="row"]')).toHaveCount(120, {
                timeout: 30000,
            })
            const confirm = groupDialog.locator('button[data-action="confirm"]')
            const cancel = groupDialog.locator('button[data-action="cancel"]')
            await expect(confirm).toBeInViewport({ ratio: 1 })
            await expect(cancel).toBeInViewport({ ratio: 1 })

            // Three entries out of 120: deselect all, then pick.
            await groupDialog.locator('input[name="select-all"]').uncheck()
            for (const index of [3, 57, 119]) {
                await groupDialog.locator(`input[name="row"][value="${uuid(index)}"]`).check()
            }
            await expect(groupDialog.locator('[data-select-count]')).toHaveText(
                '3 von 120 ausgewählt',
            )
            await expect(confirm).toBeInViewport({ ratio: 1 })

            await cancel.click()
            await expect(groupDialog).toBeHidden()
            // The preview fetched the manifest and nothing else.
            expect(otherRequests).toBe(0)
        } finally {
            await context.close()
        }
    })
})
