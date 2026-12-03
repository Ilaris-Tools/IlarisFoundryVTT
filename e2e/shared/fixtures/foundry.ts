import { expect, Locator, Page, type Browser } from '@playwright/test'

import { assertE2EBaseline, E2E_BASELINE, restoreE2EBaselineSettings } from '../baseline'
import { getOwnedDocumentIds } from '../isolation.js'

export type FoundryCredentials = {
    url: string
    username: string
    worldName: string
    password?: string
}

export type ActorDefaultSnapshot = {
    actorId: string
    actorName: string
    system: Record<string, unknown>
    items: Array<{
        id: string
        source: Record<string, unknown>
    }>
}

export type FoundrySettingSnapshot = {
    namespace: string
    key: string
    value: unknown
}

export const foundryConfig: FoundryCredentials = {
    url: process.env.E2E_FOUNDRY_URL ?? 'http://localhost:30000',
    username: process.env.E2E_FOUNDRY_USER ?? E2E_BASELINE.users.gm,
    worldName: process.env.E2E_FOUNDRY_WORLD ?? E2E_BASELINE.world.name,
    password: process.env.E2E_FOUNDRY_PASSWORD,
}

async function firstVisible(page: Page, selectors: string[]): Promise<Locator> {
    for (const selector of selectors) {
        const locator = page.locator(selector).first()
        if (await locator.isVisible().catch(() => false)) return locator
    }
    throw new Error(`No visible selector found. Tried: ${selectors.join(', ')}`)
}

async function isWorldUiVisible(page: Page): Promise<boolean> {
    for (const selector of ['#chat-log', '#ui-left', '#sidebar']) {
        if (
            await page
                .locator(selector)
                .first()
                .isVisible()
                .catch(() => false)
        )
            return true
    }
    return false
}

async function waitForWorldReady(page: Page) {
    await page.waitForFunction(
        () => typeof game !== 'undefined' && game.ready && !!game.messages,
        undefined,
        { timeout: 30000 },
    )
}

export async function loginAndJoinWorld(page: Page, config: FoundryCredentials = foundryConfig) {
    await registerFoundryOverlayHandlers(page)

    // Fast-path: reuse an already-connected session (no goto/login).
    // Foundry keeps WebSockets open, so networkidle is never a readiness signal.
    if (page.url().includes('/game') && (await isWorldUiVisible(page))) {
        await waitForWorldReady(page)
        await restoreE2EBaselineSettings(page)
        await assertE2EBaseline(page)
        return
    }

    await page.goto(config.url, { waitUntil: 'domcontentloaded' })

    // Foundry redirects asynchronously from / to /join, /game, or /setup
    await page.waitForURL(/(\/join|\/game|\/setup)/, { timeout: 30000 })

    // Redirect landed in the active world
    if (page.url().includes('/game') && (await isWorldUiVisible(page))) {
        await waitForWorldReady(page)
        await restoreE2EBaselineSettings(page)
        await assertE2EBaseline(page)
        return
    }

    // Expect join form
    const userField = page
        .locator('input[name="userid"], input[name="username"], select[name="userid"]')
        .first()
    await expect(userField).toBeVisible({ timeout: 15000 })

    const tagName = await userField.evaluate((el) => el.tagName.toLowerCase())
    if (tagName === 'select') {
        const optionState = await userField.evaluate((el, username) => {
            const select = el as HTMLSelectElement
            const option = Array.from(select.options).find(
                (o) => o.textContent?.trim() === username,
            )
            if (!option) return { exists: false, disabled: false }
            return { exists: true, disabled: option.disabled, value: option.value }
        }, config.username)

        if (!optionState.exists)
            throw new Error(`Foundry user not found in join select: ${config.username}`)
        if (optionState.disabled)
            throw new Error(
                `Foundry user is already connected: ${config.username}. Set E2E_FOUNDRY_USER to a free account.`,
            )

        await userField.selectOption({ label: config.username })
    } else {
        await userField.fill(config.username)
    }

    // Fill password only if a field is visible AND a password is configured
    const passwordField = page.locator('input[type="password"]').first()
    if ((await passwordField.isVisible().catch(() => false)) && config.password) {
        await passwordField.fill(config.password)
    }

    await dismissFoundryCompatibilityWarnings(page)

    // Click Join and wait for the page to navigate to /game
    await page.getByRole('button', { name: /join game session/i }).click()
    await page.waitForURL(/\/game/, { timeout: 60000 })

    // If we landed on a world selection screen, pick the world and launch
    if (!page.url().includes('/game')) {
        const worldEntry = page
            .locator('.world-list li, .worlds-list li, [data-world], .world')
            .filter({ hasText: config.worldName })
            .first()

        if (await worldEntry.isVisible({ timeout: 10000 }).catch(() => false)) {
            await worldEntry.click()
        }

        const launchBtn = page
            .locator(
                'button:has-text("Launch World"), button:has-text("Join World"), button:has-text("Welt starten"), button:has-text("Welt beitreten")',
            )
            .first()

        if (await launchBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
            await Promise.all([page.waitForURL(/\/game/, { timeout: 60000 }), launchBtn.click()])
        }
    }

    // Final checks: world UI visible, URL is /game, and Foundry runtime fully ready.
    await page.waitForURL(/\/game/, { timeout: 60000 })
    await page.waitForSelector('#chat-log, #ui-left', { timeout: 45000 })
    await waitForWorldReady(page)

    await restoreE2EBaselineSettings(page)
    await assertE2EBaseline(page)

    await dismissFoundryCompatibilityWarnings(page)

    // Explicitly dismiss the breaking-change dialog that may have appeared during startup
    // (the dialog is rendered asynchronously after game.ready via fetch + enrichHTML).
    await dismissBreakingChangeDialogIfPresent(page)
}

/**
 * Opens one Foundry session and logs in once.
 * Multi-test case files share this page across their tests
 * (pattern proven by e2e-009): beforeAll session, tests use session.page,
 * afterAll session.close().
 */
export async function createE2ESession(browser: Browser) {
    const page = await browser.newPage()
    await loginAndJoinWorld(page)
    return {
        page,
        close: async () => page.close().catch(() => {}),
    }
}

async function registerFoundryOverlayHandlers(page: Page): Promise<void> {
    // addLocatorHandler runs before later Playwright actions and keeps transient Foundry
    // overlays from covering click targets during E2E interaction.
    await page.addLocatorHandler(page.locator('.ilaris-changelog-notification'), async (dialog) => {
        const btn = dialog.locator(
            'button[data-action="acknowledge"], button:has-text("Verstanden")',
        )
        if (await btn.isVisible().catch(() => false)) {
            await btn.click()
            return
        }

        await dialog.evaluate((element) => element.remove()).catch(() => {})
    })

    const compatibilityWarning = page
        .locator('#notifications .notification, #notifications li, .notifications-list li')
        .filter({ hasText: /unsupported on chromium version less than/i })
        .first()

    await page.addLocatorHandler(compatibilityWarning, async (warning) => {
        await warning.evaluate((element) => element.remove()).catch(() => {})
    })
}

export async function dismissFoundryCompatibilityWarnings(page: Page): Promise<void> {
    await page
        .evaluate(() => {
            const warningPattern = /unsupported on chromium version less than/i

            document
                .querySelectorAll(
                    '#notifications .notification, #notifications li, .notifications-list li',
                )
                .forEach((element) => {
                    const text = element.textContent ?? ''
                    if (warningPattern.test(text)) {
                        element.remove()
                    }
                })
        })
        .catch(() => {})
}

/**
 * Dismisses the Ilaris breaking-change notification dialog if it is currently visible.
 * Waits briefly to account for the async render (fetch + enrichHTML) that happens
 * after game.ready. Safe to call any time; does nothing if the dialog never appears.
 */
export async function dismissBreakingChangeDialogIfPresent(page: Page): Promise<void> {
    const dialog = page.locator('.ilaris-changelog-notification')
    const appeared = await dialog
        .waitFor({ state: 'visible', timeout: 2000 })
        .then(() => true)
        .catch(() => false)
    if (!appeared) return
    await dialog
        .locator('button[data-action="acknowledge"], button:has-text("Verstanden")')
        .click()
        .catch(() => {})
    await dialog.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {})
}

export async function clearChatLog(page: Page) {
    // Chat belongs to the dedicated E2E world. Document deletion is independent
    // of the sidebar's current tab and does not leave a confirmation dialog open.
    await page.evaluate(async () => {
        const ids = (game.messages?.contents ?? []).map((m: any) => m.id)
        if (ids.length > 0) await ChatMessage.deleteDocuments(ids)
    })
    await page.waitForFunction(() => (game.messages?.contents?.length ?? 0) === 0)
}

/** Preserve the real Foundry RNG function across tests sharing one page. */
export async function captureDiceRandomUniform(page: Page): Promise<void> {
    await page.evaluate(() => {
        const owner = window as any
        if (owner.__e2eDiceRandomUniformSnapshot)
            throw new Error('Previous E2E dice override was not restored.')
        owner.__e2eDiceRandomUniformSnapshot = {
            hadOwnProperty: Object.prototype.hasOwnProperty.call(CONFIG.Dice, 'randomUniform'),
            value: CONFIG.Dice.randomUniform,
        }
    })
}

export async function restoreDiceRandomUniform(page: Page): Promise<void> {
    await page.evaluate(() => {
        const owner = window as any
        const snapshot = owner.__e2eDiceRandomUniformSnapshot
        if (!snapshot) return
        if (snapshot.hadOwnProperty) CONFIG.Dice.randomUniform = snapshot.value
        else delete CONFIG.Dice.randomUniform
        delete owner.__e2eDiceRandomUniformSnapshot
    })
}

/** Remove only explicitly marked Scene Tokens, Regions and Combats. */
export async function clearTestOwnedSceneDocuments(
    page: Page,
    namespace: string,
    flag: string,
): Promise<void> {
    async function listDocuments() {
        return page.evaluate(() => {
            const scene = canvas.scene
            const describe = (documents: any) =>
                Array.from(documents ?? []).map((document: any) => ({
                    id: document.id,
                    flags: document.flags,
                }))
            return {
                regions: describe(scene?.regions),
                tokens: describe(scene?.tokens),
                combats: describe(game.combats),
            }
        })
    }

    const documents = await listDocuments()
    const ids = {
        regions: getOwnedDocumentIds(documents.regions, namespace, flag),
        tokens: getOwnedDocumentIds(documents.tokens, namespace, flag),
        combats: getOwnedDocumentIds(documents.combats, namespace, flag),
    }
    await page.evaluate(async (owned) => {
        const scene = canvas.scene
        if (owned.regions.length && scene)
            await scene.deleteEmbeddedDocuments('Region', owned.regions)
        if (owned.tokens.length && scene) await scene.deleteEmbeddedDocuments('Token', owned.tokens)
        if (owned.combats.length) await Combat.deleteDocuments(owned.combats)
    }, ids)

    const remaining = await listDocuments()
    const leftoverIds = {
        regions: getOwnedDocumentIds(remaining.regions, namespace, flag),
        tokens: getOwnedDocumentIds(remaining.tokens, namespace, flag),
        combats: getOwnedDocumentIds(remaining.combats, namespace, flag),
    }
    if (Object.values(leftoverIds).some((entries) => entries.length > 0)) {
        throw new Error(`Test-owned Foundry documents remain: ${JSON.stringify(leftoverIds)}`)
    }
}

/**
 * Closes all open Foundry application windows (dialogs, sheets) on the page
 * while keeping the core UI (sidebar, hotbar, scene controls) intact.
 * Required for shared per-file sessions: dialogs left open by one test would
 * intercept pointer events of later tests, while hiding the core UI would
 * break `isWorldUiVisible` and force a full re-login per test.
 */
export async function closeOpenApplications(page: Page) {
    await page
        .evaluate(async () => {
            const CORE_UI_CONTAINERS =
                '#sidebar, #hotbar, #controls, #players, #scenes, #ui-top, #ui-bottom, #ui-left'
            for (const application of foundry.applications?.instances?.values?.() ?? []) {
                const element = application.element as HTMLElement | undefined
                if (!element) continue
                if (element.closest(CORE_UI_CONTAINERS)) continue
                await application.close?.({ animate: false })
            }
        })
        .catch(() => {})
}

/**
 * Sets a Foundry setting for one E2E case and returns the value needed to
 * restore the exact pre-test state in teardown.
 */
export async function setFoundrySettingForTest(
    page: Page,
    namespace: string,
    key: string,
    value: unknown,
): Promise<FoundrySettingSnapshot> {
    return page.evaluate(
        async ({ namespace: settingNamespace, key: settingKey, value: settingValue }) => {
            const previousValue = game.settings.get(settingNamespace, settingKey)
            await game.settings.set(settingNamespace, settingKey, settingValue)
            return { namespace: settingNamespace, key: settingKey, value: previousValue }
        },
        { namespace, key, value },
    )
}

/** Restores a setting captured by {@link setFoundrySettingForTest}. */
export async function restoreFoundrySetting(
    page: Page,
    snapshot: FoundrySettingSnapshot,
): Promise<void> {
    await page.evaluate(
        async ({ namespace, key, value }) => game.settings.set(namespace, key, value),
        snapshot,
    )
}

/** Enables the non-default target-selection feature for one E2E case. */
export function enableTargetSelectionForTest(page: Page): Promise<FoundrySettingSnapshot> {
    return setFoundrySettingForTest(page, 'Ilaris', 'useTargetSelection', true)
}

export async function openActorSheet(page: Page, actorName: string) {
    const actorsTab = page
        .locator('[data-tab="actors"], a:has-text("Actors"), a:has-text("Akteure")')
        .first()
    await actorsTab.click()

    const actorEntry = page
        .locator('.directory-item, li.actor, [data-document-id]')
        .filter({ hasText: actorName })
        .first()

    await expect(actorEntry).toBeVisible({ timeout: 15000 })

    const actorWindow = page
        .locator('.window-app, .application')
        .filter({ hasText: actorName })
        .last()

    if (await actorWindow.isVisible().catch(() => false)) return actorWindow

    await actorEntry.dblclick()

    const openedByDblClick = await actorWindow
        .waitFor({ state: 'visible', timeout: 5000 })
        .then(() => true)
        .catch(() => false)

    if (!openedByDblClick) {
        // Fallback: render actor sheet directly via Foundry API when UI dblclick is flaky.
        const rendered = await page.evaluate((name) => {
            const actor = game?.actors?.getName?.(name)
            if (!actor?.sheet) return false
            actor.sheet.render(true)
            return true
        }, actorName)

        if (!rendered) {
            throw new Error(`Actor not found or sheet not renderable: ${actorName}`)
        }

        await actorWindow.waitFor({ state: 'visible', timeout: 15000 })
    }

    await expect(actorWindow).toBeVisible({ timeout: 15000 })
    return actorWindow
}

export async function openMeleeAttackDialogForWeapon(actorWindow: Locator, weaponName: string) {
    await actorWindow.locator('nav [data-tab="kampf"]').click()

    const row = actorWindow
        .locator('section.tab.kampf tbody tr:not(.hero-expandable-row-hidden)')
        .filter({ hasText: weaponName })
        .first()

    await expect(row).toBeVisible({ timeout: 15000 })

    const rollable = row.locator('[data-action="rollable"][data-rolltype="angriff_diag"]').first()
    await rollable.click()
}

/**
 * Navigates to the Kampf-Tab and opens the Fernkampf-Angriff dialog.
 * If weaponName is given, the row is filtered by that name.
 * If omitted, the first available [data-rolltype="fernkampf_diag"] button is clicked.
 */
export async function openRangedAttackDialogForWeapon(actorWindow: Locator, weaponName?: string) {
    await actorWindow.locator('nav [data-tab="kampf"]').click()

    let rollable: Locator

    if (weaponName) {
        const row = actorWindow
            .locator('section.tab.kampf tbody tr')
            .filter({ hasText: weaponName })
            .first()
        await expect(row).toBeVisible({ timeout: 15000 })
        rollable = row.locator('[data-action="rollable"][data-rolltype="fernkampf_diag"]').first()
    } else {
        rollable = actorWindow
            .locator('section.tab.kampf [data-action="rollable"][data-rolltype="fernkampf_diag"]')
            .first()
    }

    await expect(rollable).toBeVisible({ timeout: 15000 })
    await rollable.click()
}

/**
 * Navigates to the "Übernatürlich" tab and clicks the roll icon for a spell or liturgy.
 * Handles both magie_diag (Zauber) and karma_diag (Liturgie) roll types.
 *
 * @param actorWindow - Locator for the actor sheet window
 * @param spellName - Optional spell/liturgy name to target; uses the first found if omitted
 */
export async function openSpellDialog(actorWindow: Locator, spellName?: string) {
    await actorWindow.locator('nav [data-tab="uebernatuerlich"]').click()

    let rollable: Locator

    const rollTypeSelector =
        '[data-action="rollable"][data-rolltype="magie_diag"], [data-action="rollable"][data-rolltype="karma_diag"]'

    if (spellName) {
        const row = actorWindow
            .locator('section.tab.uebernatuerlich tbody tr')
            .filter({ hasText: spellName })
            .first()
        await expect(row).toBeVisible({ timeout: 15000 })
        rollable = row.locator(rollTypeSelector).first()
    } else {
        rollable = actorWindow.locator(`section.tab.uebernatuerlich ${rollTypeSelector}`).first()
    }

    await expect(rollable).toBeVisible({ timeout: 15000 })
    await rollable.click()
}

/**
 * Captures the current default state of an actor so tests can safely restore it in cleanup.
 * Snapshot includes the persisted Actor system source and all embedded Item sources.
 */
export async function captureActorDefaultSnapshot(
    page: Page,
    actorName: string,
): Promise<ActorDefaultSnapshot> {
    if (actorName === E2E_BASELINE.actors.allCapabilities)
        await assertE2EBaseline(page, {
            includeSettings: false,
            actorKeys: ['allCapabilities'],
        })
    const snapshot = await page.evaluate((name) => {
        const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
        const actor = game.actors?.getName(name)
        if (!actor) throw new Error(`Actor not found for snapshot: ${name}`)

        return {
            actorId: actor.id,
            actorName: actor.name,
            system: clone(actor.toObject().system),
            items: actor.items.map((item: any) => ({
                id: item.id,
                source: clone(item.toObject()),
            })),
        }
    }, actorName)

    return snapshot as ActorDefaultSnapshot
}

/**
 * Restores an actor to a previously captured snapshot.
 * This method is generic and can be reused by any E2E case.
 */
export async function restoreActorFromDefaultSnapshot(page: Page, snapshot: ActorDefaultSnapshot) {
    await page.evaluate(async (state) => {
        const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
        const actor = game.actors?.get(state.actorId) ?? game.actors?.getName(state.actorName)
        if (!actor) {
            throw new Error(`Actor not found during restore: ${state.actorName} (${state.actorId})`)
        }

        await actor.update({ system: clone(state.system) })

        const snapshotIds = new Set(state.items.map((i) => i.id))
        const currentIds = actor.items.map((i: any) => i.id)

        const toDelete = currentIds.filter((id: string) => !snapshotIds.has(id))
        if (toDelete.length > 0) {
            await actor.deleteEmbeddedDocuments('Item', toDelete)
        }

        const toCreate = state.items
            .filter((saved) => !actor.items.get(saved.id))
            .map((saved) => clone(saved.source))
        if (toCreate.length > 0) {
            await actor.createEmbeddedDocuments('Item', toCreate, {
                keepId: true,
                keepEmbeddedIds: true,
            })
        }

        const updates = state.items
            .map((saved) => {
                const current = actor.items.get(saved.id)
                if (!current) return null
                const data = clone(saved.source)
                // Foundry owns _stats timestamps and changes them on document writes.
                // Only restore Items whose gameplay source differs.
                const currentData = clone(current.toObject())
                delete data._stats
                delete currentData._stats
                if (foundry.utils.equals(data, currentData)) return null
                data._id = saved.id
                return data
            })
            .filter((u) => !!u)

        if (updates.length > 0) {
            await actor.updateEmbeddedDocuments('Item', updates)
        }

        const currentSource = actor.toObject().system
        const difference = foundry.utils.diffObject(state.system, currentSource, {
            bidirectional: true,
        })
        if (Object.keys(difference).length > 0) {
            throw new Error(
                `Actor source was not restored for ${state.actorName}: ${JSON.stringify(difference)}`,
            )
        }
        const currentItemIds = actor.items.map((item: any) => item.id).sort()
        const expectedItemIds = state.items.map((item) => item.id).sort()
        if (!foundry.utils.equals(currentItemIds, expectedItemIds)) {
            throw new Error(
                `Embedded Item IDs were not restored for ${state.actorName}: ` +
                    `expected ${JSON.stringify(expectedItemIds)}, received ${JSON.stringify(currentItemIds)}`,
            )
        }
    }, snapshot)
}

/**
 * Opens an item sheet by name from the sidebar Items directory.
 * Navigates to the Items tab, finds the item in the directory list, and opens its sheet.
 *
 * @param page - Playwright Page
 * @param itemName - Name of the item to open (e.g., "Ignifaxius")
 * @returns Locator for the opened item sheet window
 */
export async function openItemSheet(page: Page, itemName: string): Promise<Locator> {
    // Navigate to Items directory tab
    const itemsTab = page.locator('[data-tab="items"], .tabs [data-tab="items"]').first()
    await itemsTab.click()

    const itemEntry = page
        .locator('.directory-item, li.item, [data-document-id]')
        .filter({ hasText: itemName })
        .first()

    await expect(itemEntry).toBeVisible({ timeout: 15000 })

    const itemWindow = page
        .locator('.window-app, .application')
        .filter({ hasText: itemName })
        .last()

    if (await itemWindow.isVisible().catch(() => false)) return itemWindow

    await itemEntry.dblclick()

    await itemWindow.waitFor({ state: 'visible', timeout: 15000 })
    await expect(itemWindow).toBeVisible({ timeout: 15000 })
    return itemWindow
}

/**
 * Returns the current wound and exhaustion values of an actor.
 *
 * @param page - Playwright Page
 * @param actorName - Name of the actor
 * @returns `{wunden, erschoepfung}` from `actor.system.gesundheit`
 */
export async function getActorWounds(
    page: Page,
    actorName: string,
): Promise<{ wunden: number; erschoepfung: number }> {
    return page.evaluate((name: string) => {
        const actor = game.actors.getName(name) as any
        return {
            wunden: actor?.system?.gesundheit?.wunden ?? 0,
            erschoepfung: actor?.system?.gesundheit?.erschoepfung ?? 0,
        }
    }, actorName)
}

/**
 * Scrolls the pre-effects section into view on an AppV2 item sheet.
 *
 * Pre-effects are rendered as a stacked PART (`.pre-effects-section`), not a
 * separate tab with `data-tab="preEffects"`. On tall sheets the section sits
 * below the fold and must be scrolled into view before interacting with it.
 *
 * @param itemWindow - Locator for the item sheet window
 */
export async function openPreEffectsTab(itemWindow: Locator): Promise<void> {
    // Prefer a real tab if one exists (future-proof), otherwise scroll the section.
    const tab = itemWindow
        .locator('nav [data-tab="preEffects"], nav a:has-text("Pre-Effekte")')
        .first()
    if (await tab.isVisible().catch(() => false)) {
        await tab.click()
        await itemWindow
            .locator('section.tab.preEffects, .pre-effects-section')
            .first()
            .waitFor({ state: 'visible', timeout: 10000 })
        return
    }

    const section = itemWindow.locator('.pre-effects-section').first()
    await expect(section).toBeAttached({ timeout: 10000 })
    await section.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
    await expect(section).toBeVisible({ timeout: 10000 })
}

/**
 * Opens the Effekte tab of a Held sheet.
 *
 * The tab click is shared here so specs do not repeat the selector, and the
 * returned section is the scope every row and filter assertion should use.
 *
 * @param page - Playwright Page
 * @param actorName - Name of the actor whose sheet is opened
 */
export async function openEffectsTab(page: Page, actorName: string) {
    const actorWindow = await openActorSheet(page, actorName)
    await actorWindow.locator('nav [data-tab="effekte"]').click()

    const section = actorWindow.locator('section.tab.effekte')
    await expect(section).toBeVisible({ timeout: 15000 })

    return { actorWindow, section }
}

/**
 * Activates the Foundry chat sidebar tab so chat messages (and buttons inside
 * them, e.g. `.resist-button`) are rendered and interactable.
 *
 * @param page - Playwright Page
 */
export async function openChatSidebar(page: Page): Promise<void> {
    await page.evaluate(() => {
        // Prefer Foundry's sidebar API (V13+/V14: changeTab; older: activateTab)
        // https://foundryvtt.com/api/v14/classes/foundry.applications.sidebar.Sidebar.html
        ui.sidebar?.expand?.()
        if (ui.sidebar?.changeTab) {
            ui.sidebar.changeTab('chat', 'primary')
        } else if (ui.sidebar?.activateTab) {
            ui.sidebar.activateTab('chat')
        } else {
            const tab =
                document.querySelector('#sidebar-tabs a[data-tab="chat"]') ||
                document.querySelector('[data-tab="chat"]')
            if (tab instanceof HTMLElement) tab.click()
        }

        // Ensure the latest messages (and embedded action buttons) are in view
        ui.chat?.scrollBottom?.()
    })

    await page
        .locator('#chat-log, .chat-log, #sidebar .chat-message')
        .first()
        .waitFor({ state: 'visible', timeout: 3000 })
        .catch(() => {})
}

/**
 * Returns the most recent chat message's metadata.
 *
 * @param page - Playwright Page
 * @returns `{flavor, content, isWhisper}` of the latest chat message, or null if chat is empty
 */
export async function getLatestChatMessage(
    page: Page,
): Promise<{ flavor: string; content: string; isWhisper: boolean } | null> {
    return page.evaluate(() => {
        const msgs = game.messages?.contents
        if (!msgs || msgs.length === 0) return null
        const last = msgs[msgs.length - 1] as any
        return {
            flavor: last.flavor ?? '',
            content: last.content ?? '',
            isWhisper: (last.whisper?.length ?? 0) > 0,
        }
    })
}

/**
 * Finds and clicks the `.resist-button` in the most recently rendered chat message.
 * Uses `page.evaluate` to locate the button in the DOM and dispatch a click event.
 *
 * @param page - Playwright Page
 */
export async function clickResistButton(page: Page): Promise<void> {
    // First find the button in the DOM
    const clicked = await page.evaluate(() => {
        const buttons = document.querySelectorAll('.resist-button')
        if (buttons.length === 0) return false
        const lastButton = buttons[buttons.length - 1] as HTMLElement
        lastButton.click()
        return true
    })

    if (!clicked) {
        throw new Error('No .resist-button found in the DOM')
    }
}
