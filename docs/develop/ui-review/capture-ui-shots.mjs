/**
 * UI-Review – Screenshot-Capture
 *
 * Erzeugt die Bilder für die UI-Analyse in `docs/develop/ui-review/`.
 *
 * Voraussetzungen:
 *   - Foundry läuft:  node utils/foundry-lifecycle.mjs Status   (sonst: Start)
 *   - Die E2E-Welt `ilaris-e2e-world-v14363-r1` ist aktiv und `e2e-gm` frei.
 *
 * Aufruf:
 *   node docs/develop/ui-review/capture-ui-shots.mjs
 *
 * Optionale Umgebungsvariablen:
 *   E2E_FOUNDRY_URL, E2E_FOUNDRY_USER, UI_REVIEW_WIDTH, UI_REVIEW_HEIGHT
 *
 * Das Skript ist bewusst read-only: es öffnet Sheets und Dialoge, klickt aber
 * keine Speichern-/Absenden-Schaltflächen und verändert keine Dokumente.
 * Kompendiums-Einträge werden nur gelesen (nie importiert).
 *
 * Wichtig: `page.evaluate()` serialisiert die übergebene Funktion. Die
 * Vorbereitungsfunktionen unten dürfen deshalb keinen Node-Scope einschließen –
 * alle Werte kommen über das `arg`-Objekt.
 */
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.join(HERE, 'img')

const BASE = process.env.E2E_FOUNDRY_URL ?? 'http://127.0.0.1:30000'
const USER = process.env.E2E_FOUNDRY_USER ?? 'e2e-gm'
const WIDTH = Number(process.env.UI_REVIEW_WIDTH ?? 1600)
const HEIGHT = Number(process.env.UI_REVIEW_HEIGHT ?? 1000)

/** IDs aus der E2E-Baseline-Welt (siehe e2e/shared/baseline.ts). */
const IDS = {
    allCapabilities: 'ZMBBIaM2yBik12l4', // HatAlles
    hero: 'CYQ1UdptFXgrF2M0', // Testlauf-Held
    ignifaxius: 'MnFJNJi1yZSxCSGt',
    meleeWeapon: 'VH0Ub5iGydDfWvx1', // Sonnenszepter
    rangedWeapon: 'C4v4cEdfW6iH6JTL', // Langbogen
    // Kompendium Ilaris.zauberspruche-und-rituale
    zoneSpell: 'cwYNL2OTHHn8HGmA', // Wand aus Flammen (system.zone.shape)
    formSpell: '1PPzzg8e8XhhtBVp', // Kraftmagie neutralisieren (Strukturierte Formen)
    spellPack: 'Ilaris.zauberspruche-und-rituale',
}

const log = (...args) => console.log('  ·', ...args)

// ---------------------------------------------------------------------------
// Browser-Sitzung
// ---------------------------------------------------------------------------

async function login(page) {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' })
    await page.waitForURL(/(\/join|\/game|\/setup)/, { timeout: 30000 })

    if (!page.url().includes('/game')) {
        const userField = page
            .locator('input[name="userid"], input[name="username"], select[name="userid"]')
            .first()
        await userField.waitFor({ state: 'visible', timeout: 15000 })
        const tag = await userField.evaluate((el) => el.tagName.toLowerCase())
        if (tag === 'select') await userField.selectOption({ label: USER })
        else await userField.fill(USER)
        await page.getByRole('button', { name: /join game session/i }).click()
        await page.waitForURL(/\/game/, { timeout: 60000 })
    }

    await page.waitForFunction(
        () => typeof game !== 'undefined' && game.ready && !!game.messages,
        undefined,
        { timeout: 60000 },
    )
}

async function cleanOverlays(page) {
    await page.evaluate(() => {
        document
            .querySelectorAll('.ilaris-changelog-notification, #notifications .notification')
            .forEach((el) => el.remove())
    })
}

async function closeWindows(page) {
    await page.evaluate(async () => {
        for (const app of Array.from(foundry.applications.instances.values())) {
            if (/Sheet|Dialog/.test(app.constructor.name)) {
                try {
                    await app.close()
                } catch (error) {
                    /* Fenster war bereits geschlossen */
                }
            }
        }
    })
    await page.waitForTimeout(250)
}

async function shot(page, file) {
    await cleanOverlays(page)
    await page.screenshot({ path: path.join(OUT, file) })
    log('saved', file)
}

/**
 * Führt eine Vorbereitung im Browser aus und erstellt danach einen Screenshot.
 *
 * @param prepare Vorbereitungsfunktion im Browser-Kontext.
 * @param arg Einziges Argument für `prepare`.
 * @param keepOpen `true`, um den bestehenden Fensterzustand zu erhalten.
 */
async function capture(page, file, prepare, arg, { keepOpen = false } = {}) {
    if (!keepOpen) await closeWindows(page)
    try {
        const result = await page.evaluate(prepare, arg)
        if (result && typeof result === 'object') log(file, JSON.stringify(result))
        await page.waitForTimeout(900)
        await shot(page, file)
    } catch (error) {
        console.error('  ✗ failed', file, '-', error.message)
    }
}

// ---------------------------------------------------------------------------
// Vorbereitungsfunktionen (laufen im Browser-Kontext)
// ---------------------------------------------------------------------------

async function openItemSheet({ actorId, itemId, width, height }) {
    const actor = game.actors.get(actorId)
    const item = actor.items.get(itemId)
    await item.sheet.render(true)
    await new Promise((resolve) => setTimeout(resolve, 700))
    item.sheet.setPosition({ width, height, top: 40, left: 40 })
}

async function openCompendiumItemSheet({ packId, itemId, width, height }) {
    const pack = game.packs.get(packId)
    const item = await pack.getDocument(itemId)
    await item.sheet.render(true)
    await new Promise((resolve) => setTimeout(resolve, 900))
    item.sheet.setPosition({ width, height, top: 40, left: 40 })
    return { name: item.name }
}

async function openDetailsBySummaryText({ source }) {
    const matcher = new RegExp(source, 'i')
    const summaries = Array.from(document.querySelectorAll('summary'))
    const match = summaries.find((el) => matcher.test(el.textContent ?? ''))
    const details = match?.closest('details')
    if (!details) return { found: false }
    details.open = true
    details.scrollIntoView({ block: 'start' })
    return { found: true, summary: match.textContent.trim().slice(0, 60) }
}

async function expandPreEffectSection() {
    const section = document.querySelector('.pre-effects-section')
    section.querySelectorAll('details').forEach((details) => {
        details.open = true
    })
    section.scrollIntoView({ block: 'start' })
    return {
        zoneCards: document.querySelectorAll('.zone-card').length,
        cards: document.querySelectorAll('.pre-effect-card').length,
    }
}

async function expandFirstPreEffectCard() {
    const cards = Array.from(document.querySelectorAll('.pre-effect-card'))
    const card = cards.find((el) => /Ilaris-Modifikatoren/i.test(el.textContent)) ?? cards[0]
    card.querySelectorAll('details').forEach((details) => {
        details.open = true
    })
    card.scrollIntoView({ block: 'start' })
    return { cards: cards.length }
}

async function expandZoneCard() {
    const card = document.querySelector('.zone-card')
    if (!card) return { found: false }
    card.querySelectorAll('details').forEach((details) => {
        details.open = true
    })
    card.scrollIntoView({ block: 'start' })
    return { found: true }
}

async function openCombatDialog({ type, itemId }) {
    const mod = await import('/systems/Ilaris/scripts/combat/combat-api.js')
    const actor = game.actors.get('ZMBBIaM2yBik12l4')
    await mod.openCombatDialog(actor, actor.items.get(itemId), type)
    return { type }
}

async function openZoneAdministration() {
    const mod = await import('/systems/Ilaris/scripts/combat/zones/zone-administration-dialog.js')
    mod.openZoneAdministration()
}

async function openActorSheet({ actorId, width, height, tab }) {
    const actor = game.actors.get(actorId)
    await actor.sheet.render(true)
    await new Promise((resolve) => setTimeout(resolve, 800))
    actor.sheet.setPosition({ width, height, top: 40, left: 40 })
    await new Promise((resolve) => setTimeout(resolve, 500))
    if (tab) {
        const element = document.querySelector(`.application nav [data-tab="${tab}"]`)
        if (element) element.click()
    }
}

async function openSkillDialogSimple() {
    const mod = await import('/systems/Ilaris/scripts/skills/skills-api.js')
    const actor = game.actors.get('ZMBBIaM2yBik12l4')
    await mod.openSkillDialog(actor, {
        probeType: 'simple',
        fertigkeitName: 'Wahrnehmung',
        pw: 10,
    })
}

async function openSkillDialogWithTalents() {
    const mod = await import('/systems/Ilaris/scripts/skills/skills-api.js')
    const actor = game.actors.get('ZMBBIaM2yBik12l4')
    await mod.openSkillDialog(actor, {
        probeType: 'fertigkeit',
        fertigkeitName: 'Hiebwaffen',
        fertigkeitKey: 'hiebwaffen',
        pw: 12,
        talentList: {
            0: 'Einhandhiebwaffen',
            1: 'Zweihandhiebwaffen',
            2: 'Kettenwaffen',
        },
    })
}

async function openSettingsMenu() {
    const menu = game.settings.menus.get('Ilaris.ilarisSettingsMenu')
    new menu.type().render({ force: true })
    await new Promise((resolve) => setTimeout(resolve, 600))
    return {
        tabs: Array.from(document.querySelectorAll('.settings-dialog nav [data-tab]')).map(
            (el) => el.dataset.tab,
        ),
    }
}

async function activateAppTab({ tab }) {
    const element = document.querySelector(`.application nav [data-tab="${tab}"]`)
    if (!element) return { found: false }
    element.click()
    await new Promise((resolve) => setTimeout(resolve, 400))
    return { tab }
}

async function clickFirstDamageTypeEdit() {
    const button = document.querySelector('.damage-type-row .edit-damage-type')
    if (!button) return { found: false }
    button.click()
    return { found: true }
}

async function scrollSettingsToDamageTypes() {
    const target = document.querySelector('.damage-type-list')
    if (!target) return { found: false }
    target.scrollIntoView({ block: 'center' })
    return { found: true }
}

async function openEffectConfig({ actorId, index, width, height }) {
    const actor = game.actors.get(actorId)
    const effect = actor.effects.contents[index]
    await effect.sheet.render(true)
    await new Promise((resolve) => setTimeout(resolve, 700))
    effect.sheet.setPosition({ width, height, top: 40, left: 40 })
    return { effect: effect.name }
}

// ---------------------------------------------------------------------------
// Ablauf
// ---------------------------------------------------------------------------

async function main() {
    await mkdir(OUT, { recursive: true })

    const browser = await chromium.launch()
    const context = await browser.newContext({
        viewport: { width: WIDTH, height: HEIGHT },
        deviceScaleFactor: 1,
    })
    const page = await context.newPage()
    page.on('pageerror', (error) => console.error('  ✗ pageerror', error.message))

    await login(page)
    await page.waitForTimeout(1500)
    log('logged in as', await page.evaluate(() => game.user.name))

    const sheet = { width: WIDTH - 80, height: HEIGHT - 80 }
    const keep = { keepOpen: true }
    const automationArg = { source: 'Automatisierung' }
    const structuredFormsArg = { source: 'Strukturierte Zaubermodifikationen' }

    // --- A. Pre-Effect-Authoring -------------------------------------------
    await capture(page, '01-pre-effect-editor.png', openItemSheet, {
        actorId: IDS.allCapabilities,
        itemId: IDS.ignifaxius,
        ...sheet,
    })
    await capture(
        page,
        '02-pre-effect-automation-expanded.png',
        expandPreEffectSection,
        undefined,
        keep,
    )
    await capture(page, '03-pre-effect-card-detail.png', expandFirstPreEffectCard, undefined, keep)
    await capture(
        page,
        '04-pre-effect-add-features.png',
        openDetailsBySummaryText,
        automationArg,
        keep,
    )
    await capture(page, '05-zone-editor.png', openCompendiumItemSheet, {
        packId: IDS.spellPack,
        itemId: IDS.zoneSpell,
        ...sheet,
    })
    await capture(page, '06-zone-editor-expanded.png', expandZoneCard, undefined, keep)
    await capture(page, '07-spell-forms.png', openCompendiumItemSheet, {
        packId: IDS.spellPack,
        itemId: IDS.formSpell,
        ...sheet,
    })
    await capture(
        page,
        '08-spell-forms-expanded.png',
        openDetailsBySummaryText,
        structuredFormsArg,
        keep,
    )

    // --- B. Kampfdialoge ---------------------------------------------------
    await capture(page, '09-dialog-supernatural.png', openCombatDialog, {
        type: 'supernatural',
        itemId: IDS.ignifaxius,
    })
    await capture(page, '10-dialog-melee.png', openCombatDialog, {
        type: 'melee',
        itemId: IDS.meleeWeapon,
    })
    await capture(page, '11-dialog-ranged.png', openCombatDialog, {
        type: 'ranged',
        itemId: IDS.rangedWeapon,
    })

    // --- C. Zonenverwaltung ------------------------------------------------
    await capture(page, '12-zone-administration.png', openZoneAdministration)

    // --- D. Actor-Sheets ---------------------------------------------------
    await capture(page, '13-actor-effekte-tab.png', openActorSheet, {
        actorId: IDS.hero,
        width: 1000,
        height: 900,
        tab: 'effekte',
    })

    // --- E. Fertigkeitsdialog ----------------------------------------------
    await capture(page, '14-skill-dialog-simple.png', openSkillDialogSimple)
    await capture(page, '15-skill-dialog-talent-warning.png', openSkillDialogWithTalents)

    // --- F. Einstellungen ---------------------------------------------------
    await capture(page, '16-settings-compendien.png', openSettingsMenu)
    await capture(page, '17-settings-automation.png', activateAppTab, { tab: 'AUTOMATION' }, keep)
    await capture(page, '18-settings-general.png', activateAppTab, { tab: 'GENERAL' }, keep)
    await capture(
        page,
        '19-settings-damage-types.png',
        scrollSettingsToDamageTypes,
        undefined,
        keep,
    )
    await capture(
        page,
        '20-settings-damage-type-dialog.png',
        clickFirstDamageTypeEdit,
        undefined,
        keep,
    )

    // --- G. Waffen-Sheet ---------------------------------------------------
    await capture(page, '21-weapon-sheet.png', openItemSheet, {
        actorId: IDS.allCapabilities,
        itemId: IDS.meleeWeapon,
        width: 900,
        height: 900,
    })

    // --- H. Active-Effect-Konfiguration ------------------------------------
    const effectConfig = { actorId: IDS.hero, index: 0, width: 820, height: 840 }
    await capture(page, '22-effect-config-details.png', openEffectConfig, effectConfig)
    await capture(page, '23-effect-config-duration.png', activateAppTab, { tab: 'duration' }, keep)
    await capture(
        page,
        '24-effect-config-modifiers.png',
        activateAppTab,
        { tab: 'ilarisModifiers' },
        keep,
    )

    await browser.close()
    log('done')
}

main().catch((error) => {
    console.error(error)
    process.exitCode = 1
})
