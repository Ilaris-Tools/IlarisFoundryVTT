/**
 * E2E-027 – Pre-Effect: Sheet Configuration
 *
 * @spec openspec/changes/refine-edit-sheet-information-architecture/specs/edit-sheet-information-architecture/spec.md
 * @scenario Inactive automation features are not rendered
 * @scenario Automation features are added consciously
 * @scenario Add and delete pre-effect entry
 * @scenario AvoidTest skill select populated from compendium
 * @scenario Damage type select populated from settings
 *
 * Verifies the information architecture of pre-effect authoring on an
 * uebernatuerlich item sheet:
 *   1. Inactive features (Widerstandsprobe) are NOT rendered until added
 *   2. The add-menu configures them; the block appears and persists
 *   3. Existing automation stays visible (regression)
 */

import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import { serializeDefaultDamageTypes } from '../../../scripts/settings/damage-types.js'
import { serializeDefaultSideEffectDefinitions } from '../../../scripts/settings/side-effect-definitions.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clickResistButton,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    foundryConfig,
    clearChatLog,
    loginAndJoinWorld,
    openActorSheet,
    openChatSidebar,
    openPreEffectsTab,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const SPELL_NAME = 'Ignifaxius Flammenstrahl'
const CAST_SPELL_NAME = 'Ignifaxius Flammenstrahl [E2E-027 no-damage resistance]'
const PROFANE_PACK_ID = 'Ilaris.fertigkeiten-und-talente'
const PROFANE_SKILL = 'Athletik'
const PROFANE_TALENT = 'Akrobatik'

async function assertConfiguredProfanePair(page: import('@playwright/test').Page) {
    await page.evaluate(
        async ({ packId, skillName, talentName }) => {
            for (const settingName of ['fertigkeitenPacks', 'talentePacks']) {
                const raw = game.settings.get('Ilaris', settingName)
                let selectedPacks: string[]
                try {
                    selectedPacks = JSON.parse(raw || '[]')
                } catch {
                    throw new Error(`E2E-027 fixture: ${settingName} is not valid JSON: ${raw}`)
                }
                if (!Array.isArray(selectedPacks) || !selectedPacks.includes(packId)) {
                    throw new Error(
                        `E2E-027 fixture: ${settingName} must include ${packId}; actual value: ${raw}`,
                    )
                }
            }

            const pack = game.packs.get(packId)
            if (!pack || pack.documentName !== 'Item') {
                throw new Error(`E2E-027 fixture: Item compendium ${packId} is unavailable`)
            }
            const entries = Array.from(
                await pack.getIndex({ fields: ['system.fertigkeit'] }),
            ) as any[]
            if (!entries.some((entry) => entry.name === skillName && entry.type === 'fertigkeit')) {
                throw new Error(
                    `E2E-027 fixture: ${packId} lacks profane skill ${skillName} (type fertigkeit)`,
                )
            }
            if (
                !entries.some(
                    (entry) =>
                        entry.name === talentName &&
                        entry.type === 'talent' &&
                        entry.system?.fertigkeit === skillName,
                )
            ) {
                throw new Error(
                    `E2E-027 fixture: ${packId} lacks talent ${talentName} linked to ${skillName}`,
                )
            }
        },
        { packId: PROFANE_PACK_ID, skillName: PROFANE_SKILL, talentName: PROFANE_TALENT },
    )
}

test.describe('E2E-027 · Pre-Effect Sheet Configuration', () => {
    let snapshot: ActorDefaultSnapshot | undefined
    let runtimeDiagnostics: string[] = []
    let importedItemId: string | null = null
    let originalDamageTypes:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let originalSideEffects:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let originalTargetSelection:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let restoreDice = false
    let castItemId: string | null = null
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                runtimeDiagnostics.push(`${message.type()}: ${message.text()}`)
        })
        session.page.on('pageerror', (error) =>
            runtimeDiagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
    })

    test.afterAll(async () => {
        session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        runtimeDiagnostics = []
        importedItemId = null
        originalDamageTypes = undefined
        originalSideEffects = undefined
        originalTargetSelection = undefined
        restoreDice = false
        castItemId = null
        snapshot = undefined
        await loginAndJoinWorld(page, foundryConfig)
        snapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)

        importedItemId = await page.evaluate(
            async ({ spellName }) => {
                const packs = game.packs?.contents ?? []
                const itemPacks = packs.filter((p) => p.documentName === 'Item')
                const spellPack =
                    itemPacks.find((p) => /zauberspruch/i.test(p.metadata?.label ?? '')) ??
                    itemPacks.find((p) => /zauberspruch/i.test(p.collection ?? '')) ??
                    null

                if (!spellPack) throw new Error('Zauberspruch compendium not found')

                const index = await spellPack.getIndex()
                const entry = index.find((e) => e.name === spellName)
                if (!entry) throw new Error(`Spell not found: ${spellName}`)

                const doc = await spellPack.getDocument(entry._id)
                const source = doc.toObject()
                delete source._id
                // A unique disposable name identifies the actual v14 sidebar entry even
                // when the dedicated world contains another copy of this spell.
                source.name = `${spellName} [E2E-027 ${foundry.utils.randomID(8)}]`
                source.folder = null
                const [created] = await Item.createDocuments([source])
                return created?.id ?? null
            },
            { spellName: SPELL_NAME },
        )

        if (!importedItemId) {
            throw new Error(`Failed to import ${SPELL_NAME} from compendium`)
        }
    })

    test.afterEach(async ({}, testInfo) => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'close open applications',
                run: async () => {
                    await closeOpenApplications(page)
                    await expect(
                        page
                            .locator(
                                '.window-app.sheet.item:visible, .application.sheet.item:visible',
                            )
                            .filter({ hasText: SPELL_NAME }),
                    ).toHaveCount(0)
                },
            },
            {
                name: 'remove imported spell',
                run: () =>
                    importedItemId
                        ? page.evaluate((id) => {
                              const item = game.items.get(id)
                              return item?.delete().then(() => {
                                  if (game.items.has(id))
                                      throw new Error(`Imported item ${id} remains after cleanup`)
                              })
                          }, importedItemId)
                        : Promise.resolve(),
            },
            {
                name: 'remove exact actor-owned casting fixture',
                run: () =>
                    castItemId
                        ? page.evaluate(
                              async ({ actorName, id }) => {
                                  const actor = game.actors.getName(actorName) as any
                                  if (!actor?.items.has(id)) return
                                  await actor.deleteEmbeddedDocuments('Item', [id])
                                  if (actor.items.has(id))
                                      throw new Error(
                                          `Casting fixture Item ${id} remains after cleanup`,
                                      )
                              },
                              { actorName: ACTOR_NAME, id: castItemId },
                          )
                        : Promise.resolve(),
            },
            {
                name: 'restore actor',
                run: () =>
                    snapshot ? restoreActorFromDefaultSnapshot(page, snapshot) : Promise.resolve(),
            },
            {
                name: 'restore damage types',
                run: () =>
                    originalDamageTypes
                        ? restoreFoundrySetting(page, originalDamageTypes)
                        : Promise.resolve(),
            },
            {
                name: 'restore side effect definitions',
                run: () =>
                    originalSideEffects
                        ? restoreFoundrySetting(page, originalSideEffects)
                        : Promise.resolve(),
            },
            {
                name: 'restore target-selection setting',
                run: () =>
                    originalTargetSelection
                        ? restoreFoundrySetting(page, originalTargetSelection)
                        : Promise.resolve(),
            },
            {
                name: 'restore dice function',
                run: () => (restoreDice ? restoreDiceRandomUniform(page) : Promise.resolve()),
            },
            {
                name: 'runtime diagnostics',
                run: async () => {
                    // Only console warnings can be accepted as known baseline noise.
                    // Errors and page errors stay failures even if they contain similar text.
                    const warnings = runtimeDiagnostics
                        .filter((diagnostic) => diagnostic.startsWith('warning: '))
                        .map((diagnostic) => diagnostic.replace(/^warning: /, ''))
                    const classified = classifyUIRuntimeDiagnostics(warnings)
                    await testInfo.attach('accepted-runtime-diagnostics', {
                        body: JSON.stringify(classified.accepted, null, 2),
                        contentType: 'application/json',
                    })
                    expect([
                        ...runtimeDiagnostics.filter(
                            (diagnostic) => !diagnostic.startsWith('warning: '),
                        ),
                        ...classified.unexpected,
                    ]).toEqual([])
                },
            },
        ])
    })

    async function openImportedSpellSheet(page: import('@playwright/test').Page) {
        const importedName = await page.evaluate((id) => {
            const item = game.items.get(id)
            if (!item) throw new Error(`Imported item not found: ${id}`)
            return item.name
        }, importedItemId)
        await page.locator('[data-tab="items"]').first().click()
        // The v14 snapshot exposes a list item with an image named for the Item.
        // Use that observed accessible structure instead of a legacy document-id dataset.
        const entry = page.getByRole('listitem').filter({
            has: page.getByRole('img', { name: importedName, exact: true }),
        })
        await expect(entry).toBeVisible()
        await entry.dblclick()

        const itemWindow = page
            .locator('.window-app, .application')
            .filter({ hasText: SPELL_NAME })
            .last()
        await expect(itemWindow).toBeVisible({ timeout: 15000 })
        return itemWindow
    }

    async function assertAuthoringContainment(itemWindow: import('@playwright/test').Locator) {
        const overflow = await itemWindow.locator('.pre-effects-section').evaluate((section) => {
            const bounds = section.getBoundingClientRect()
            return Array.from(section.querySelectorAll('input, select, textarea, button'))
                .filter((element: HTMLElement) => element.getClientRects().length)
                .filter((element) => {
                    const rect = element.getBoundingClientRect()
                    return rect.left < bounds.left - 1 || rect.right > bounds.right + 1
                })
                .map((element) => element.getAttribute('name') || element.textContent)
        })
        expect(overflow).toEqual([])
    }

    test('semantic cards save advanced fields and keep deletion outside disclosure', async ({}, testInfo) => {
        const page = session!.page
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        const card = itemWindow.locator('.pre-effects-list .pre-effect-card').first()
        await expect(card.locator('.authoring-card-title')).toHaveText('Schaden')
        await expect(card.locator('.trigger-duration-group > legend')).toHaveText(
            'Auslöser und Dauer',
        )
        await expect(card.locator('.effects-group > legend')).toHaveText('Wirkungen')
        await expect(card.locator('.ilaris-modifiers-list h4')).toHaveText('Ilaris-Modifikatoren')
        await card.locator('select[name$=".changes.0.damageType"]').selectOption('MAGISCH')
        const label = await card
            .locator('select[name$=".changes.0.damageType"] option:checked')
            .textContent()
        await expect(card.locator('.authoring-summary-chips')).toContainText(label!.trim())
        await expect(card.locator('.change-summary').first()).toContainText(label!.trim())
        await expect(card.locator('.pre-effect-summary')).not.toContainText('MAGISCH')
        const advanced = card.locator('.change-advanced').first()
        await expect(advanced.locator('input[name$=".key"]')).toBeHidden()
        await advanced.locator('> summary').click()
        await advanced.locator('input[name$=".priority"]').fill('8')
        await advanced.locator('input[name$=".priority"]').dispatchEvent('change')
        await expect
            .poll(() =>
                page.evaluate(
                    (id) => (game.items.get(id) as any)?.system.preEffects[0].changes[0].priority,
                    importedItemId,
                ),
            )
            .toBe(8)
        await expect(advanced).toHaveAttribute('open', '')
        await expect(advanced.locator('input[name$=".priority"]')).toBeVisible()
        await assertAuthoringContainment(itemWindow)
        await itemWindow.screenshot({ path: testInfo.outputPath('pre-effect-authoring.png') })
        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), importedItemId)
        const reopened = await openImportedSpellSheet(page)
        await openPreEffectsTab(reopened)
        const saved = reopened.locator('.pre-effects-list .pre-effect-card').first()
        await saved.locator('.change-advanced > summary').first().click()
        await expect(saved.locator('input[name$=".changes.0.priority"]')).toHaveValue('8')
        await expect(saved.locator('select[name$=".changes.0.damageType"]')).toHaveValue('MAGISCH')
        const deletion = saved.locator('.delete-pre-effect')
        await expect(deletion).toHaveAttribute('data-tooltip', 'Pre-Effekt löschen')
        expect(await deletion.evaluate((button) => button.closest('summary') === null)).toBe(true)
        const before = await reopened.locator('.pre-effects-list .pre-effect-card').count()
        await saved.locator('.pre-effect-accordion > summary').click()
        await deletion.click()
        await expect(reopened.locator('.pre-effects-list .pre-effect-card')).toHaveCount(before - 1)
        await addAutomationFeature(reopened, 'damage')
        await expect(reopened.locator('.pre-effects-list .pre-effect-card')).toHaveCount(before)
    })

    test('named forms retain cost and group IDs when reordered and reopened', async ({}, testInfo) => {
        const page = session!.page
        await page.evaluate(
            (id) =>
                game.items.get(id)?.update({
                    'system.spellModificationGroups': [
                        { id: 'anti-key', label: 'Antimagie', required: false },
                        { id: 'damage-key', label: 'Schadensform', required: false },
                    ],
                    'system.spellModifications': [
                        {
                            id: 'counter-key',
                            name: 'Gegenzauber',
                            group: 'anti-key',
                            effectMode: 'inherit',
                            profile: { cost: { mode: 'set', value: 2 } },
                            preEffects: [],
                        },
                        {
                            id: 'damage-form-key',
                            name: 'Schadenszauber',
                            group: 'damage-key',
                            effectMode: 'inherit',
                            profile: { cost: { mode: 'add', value: 1 } },
                            preEffects: [],
                        },
                    ],
                }),
            importedItemId,
        )
        const itemWindow = await openImportedSpellSheet(page)
        await itemWindow.locator('.modifications-area > summary').click()
        const editor = itemWindow.locator('.spell-modification-editor')
        await expect(editor.locator('.spell-modification-group-card > legend').first()).toHaveText(
            'Antimagie',
        )
        const form = editor.locator('.spell-modification-card').first()
        await expect(form.locator('> legend')).toHaveText('Gegenzauber')
        await expect(form.locator('input[name$=".id"]')).toBeHidden()
        await expect(form.locator('select[name$=".group"] option[value="damage-key"]')).toHaveText(
            'Schadensform',
        )
        await form.locator('select[name$=".group"]').selectOption('damage-key')
        await expect
            .poll(() =>
                page.evaluate(
                    (id) => (game.items.get(id) as any)?.system.spellModifications[0].group,
                    importedItemId,
                ),
            )
            .toBe('damage-key')
        const cost = form.locator('input[name$=".profile.cost.value"]')
        await expect(cost.locator('..').locator('label')).toHaveText('Kostenwert')
        await cost.fill('7')
        await cost.dispatchEvent('change')
        await expect
            .poll(() =>
                page.evaluate(
                    (id) =>
                        (game.items.get(id) as any)?.system.spellModifications[0].profile.cost
                            .value,
                    importedItemId,
                ),
            )
            .toBe(7)
        await form.getByRole('button', { name: 'Form nach unten verschieben', exact: true }).click()
        await expect(editor.locator('.spell-modification-card > legend').last()).toHaveText(
            'Gegenzauber',
        )
        await assertAuthoringContainment(itemWindow)
        await itemWindow.screenshot({ path: testInfo.outputPath('structured-spell-forms.png') })
        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), importedItemId)
        const reopened = await openImportedSpellSheet(page)
        await reopened.locator('.modifications-area > summary').click()
        const saved = reopened.locator('.spell-modification-card').last()
        await expect(saved.locator('select[name$=".group"]')).toHaveValue('damage-key')
        await expect(saved.locator('input[name$=".profile.cost.value"]')).toHaveValue('7')
        await saved.locator(':scope > .authoring-advanced > summary').click()
        await expect(saved.locator('input[name$=".id"]')).toHaveValue('counter-key')
        const stored = await page.evaluate(
            (id) => (game.items.get(id) as any)?.system.spellModifications.map((entry) => entry.id),
            importedItemId,
        )
        expect(stored).toEqual(['damage-form-key', 'counter-key'])
    })

    test('outcome modifier deletion preserves the base modifier and other outcome entries', async ({}, testInfo) => {
        const page = session!.page
        await page.evaluate(
            (id) =>
                game.items.get(id)?.update({
                    'system.preEffects': [
                        {
                            baseDuration: 3,
                            instant: false,
                            changes: [],
                            ilarisModifiers: [
                                { phase: 'prepare', target: 'at', value: '2', operation: 'add' },
                            ],
                            avoidTest: { enabled: true, attribut: 'KO', resistDifficulty: 12 },
                            resistanceOutcomes: {
                                success: {
                                    enabled: true,
                                    changes: [],
                                    ilarisModifiers: [
                                        { target: 'at', value: '1' },
                                        { target: 'vt', value: '3' },
                                    ],
                                },
                            },
                        },
                    ],
                }),
            importedItemId,
        )
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        const card = itemWindow.locator('.pre-effects-list .pre-effect-card')
        const outcome = card.locator('.outcome-payload[data-outcome="success"]')
        await expect(outcome.locator('.ilaris-modifier-card')).toHaveCount(2)
        await outcome.locator('.delete-ilaris-modifier').first().click()
        await expect(outcome.locator('.ilaris-modifier-card')).toHaveCount(1)
        await expect(outcome.locator('input[name$=".value"]')).toHaveValue('3')
        await expect(card.locator('.ilaris-modifiers-list input[name$=".value"]')).toHaveValue('2')
        const saved = await page.evaluate(
            (id) => (game.items.get(id) as any)?.system.preEffects[0],
            importedItemId,
        )
        expect(saved.ilarisModifiers).toEqual([expect.objectContaining({ value: '2' })])
        expect(saved.resistanceOutcomes.success.ilarisModifiers).toEqual([
            expect.objectContaining({ value: '3' }),
        ])
        await itemWindow.screenshot({ path: testInfo.outputPath('nested-outcome-action.png') })
    })

    async function addAutomationFeature(
        itemWindow: import('@playwright/test').Locator,
        feature: string,
    ) {
        await itemWindow.locator('.add-automation-summary').click()
        await itemWindow.locator(`.add-automation-feature[data-feature="${feature}"]`).click()
        await itemWindow.locator('.pre-effects-list .pre-effect-card').last().waitFor()
    }

    test('Pre-effects tab is accessible, active automation is visible, inactive is hidden', async () => {
        const page = session!.page
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)

        const preEffectsSection = itemWindow.locator('.pre-effects-section')
        await expect(preEffectsSection).toBeVisible({ timeout: 10000 })

        const preEffectCards = preEffectsSection.locator('.pre-effects-list .pre-effect-card')
        const cardCount = await preEffectCards.count()
        expect(cardCount).toBeGreaterThan(0)

        // Ignifaxius carries a damage effect → Wirkungen block is rendered.
        await expect(preEffectCards.first().locator('.change-card')).toBeVisible()

        // Ignifaxius has no Widerstandsprobe → section must NOT be rendered.
        await expect(preEffectCards.first().locator('.avoid-test-section')).toHaveCount(0)

        await preEffectsSection.locator('.add-automation-summary').click()
        await expect(
            preEffectsSection.locator('.add-automation-feature[data-feature="activationTrigger"]'),
        ).toHaveCount(0)

        const addButton = preEffectsSection.locator('.add-pre-effect')
        await expect(addButton).toBeVisible()
    })

    test('add-flow reveals Widerstandsprobe and outcome panels only when configured', async () => {
        const page = session!.page
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        await addAutomationFeature(itemWindow, 'resistance')

        const card = itemWindow.locator('.pre-effects-list .pre-effect-card').last()
        const resistance = card.locator('.avoid-test-section')
        const outcomes = card.locator('.resistance-outcomes-section')
        await expect(resistance).toBeVisible()
        await expect(outcomes).toBeVisible()

        const ordered = await card.evaluate((element) => {
            const normal = element.querySelector('input[name$=".baseDuration"]')
            const resistanceSection = element.querySelector('.avoid-test-section')
            const outcomeSection = element.querySelector('.resistance-outcomes-section')
            return Boolean(
                normal &&
                resistanceSection &&
                outcomeSection &&
                normal.compareDocumentPosition(resistanceSection) &
                    Node.DOCUMENT_POSITION_FOLLOWING &&
                resistanceSection.compareDocumentPosition(outcomeSection) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            )
        })
        expect(ordered).toBe(true)

        const failure = outcomes.locator('.outcome-payload[data-outcome="failure"]')
        const success = outcomes.locator('.outcome-payload[data-outcome="success"]')
        await expect(failure).toContainText('Bei misslungener Widerstandsprobe')
        await expect(success).toContainText('Bei gelungener Widerstandsprobe')
        await expect(failure.locator('input[name$=".marker.id"]')).toBeHidden()
        await expect(
            failure.locator('input[name$=".resistanceOutcomes.failure.enabled"]'),
        ).toBeVisible()

        await failure.getByText('Eigene Wirkung verwenden', { exact: true }).click()
        const accordion = card.locator('.pre-effect-accordion')
        if ((await accordion.getAttribute('open')) === null) {
            await accordion.locator('> summary').click()
        }
        // Marker IDs now belong to collapsed technical controls; the active payload remains editable.
        await card
            .locator('.outcome-payload[data-outcome="failure"] .authoring-advanced > summary')
            .first()
            .click()
        await expect(
            card
                .locator('.outcome-payload[data-outcome="failure"]')
                .locator('input[name$=".marker.id"]'),
        ).toBeVisible()
        await itemWindow.screenshot({ path: 'test-results/resistance-outcomes-editor.png' })
    })

    test('authors multiple elemental ids before the resistance controls and persists them', async () => {
        const page = session!.page
        originalDamageTypes = await page.evaluate(() => ({
            namespace: 'Ilaris',
            key: 'damageTypes',
            value: game.settings.get('Ilaris', 'damageTypes'),
        }))
        originalSideEffects = await page.evaluate(() => ({
            namespace: 'Ilaris',
            key: 'sideEffectDefinitions',
            value: game.settings.get('Ilaris', 'sideEffectDefinitions'),
        }))
        await setFoundrySettingForTest(page, 'Ilaris', 'damageTypes', serializeDefaultDamageTypes())
        await setFoundrySettingForTest(
            page,
            'Ilaris',
            'sideEffectDefinitions',
            serializeDefaultSideEffectDefinitions(),
        )
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        await addAutomationFeature(itemWindow, 'resistance')

        const card = itemWindow.locator('.pre-effects-list .pre-effect-card').last()
        const elemental = card.locator('.elemental-side-effects-section')
        await expect(elemental).toBeVisible()
        await expect(elemental.locator('h4')).toHaveText('Nebeneffekte')
        await expect(
            elemental.locator('select[name$="elementalDamageType"] option[value="FEUER"]'),
        ).toContainText('Nachbrennen')
        await expect(
            elemental.locator('select[name$="elementalDamageType"] option[value="PROFAN"]'),
        ).toHaveCount(0)
        expect(
            await elemental.evaluate((section) => {
                const resistance = section
                    .closest('.pre-effect-card')
                    ?.querySelector('.avoid-test-section')
                return Boolean(
                    resistance &&
                    section.compareDocumentPosition(resistance) & Node.DOCUMENT_POSITION_FOLLOWING,
                )
            }),
        ).toBe(true)
        await elemental.locator('.independent-side-effects > summary').click()
        await elemental.locator('input[type="checkbox"][name$=".niederschmettern"]').check()
        await elemental.locator('input[type="checkbox"][name$=".zurueckstossen"]').check()
        await elemental.locator('select[name$="elementalDamageType"]').selectOption('FEUER')

        await expect
            .poll(() =>
                page.evaluate((id) => {
                    const item = game.items.get(id) as any
                    const entries = [
                        ...Object.values(item?.system?.preEffects ?? {}),
                        ...Object.values(item?.system?.spellModifications ?? {}).flatMap(
                            (form: any) => Object.values(form?.preEffects ?? {}),
                        ),
                    ] as any[]
                    return entries.map((entry) => ({
                        damageType: entry?.elementalDamageType,
                        ids: entry?.elementalSideEffectIds,
                    }))
                }, importedItemId),
            )
            .toContainEqual({
                damageType: 'FEUER',
                ids: ['niederschmettern', 'zurueckstossen'],
            })
        await itemWindow.screenshot({ path: 'test-results/elemental-pre-effect-editor.png' })
        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), importedItemId)
        const reopened = await openImportedSpellSheet(page)
        await openPreEffectsTab(reopened)
        const reopenedElemental = reopened
            .locator('.pre-effects-list .pre-effect-card')
            .last()
            .locator('.elemental-side-effects-section')
        await expect(
            reopenedElemental.locator('input[type="checkbox"][name$=".niederschmettern"]'),
        ).toBeChecked()
        await expect(
            reopenedElemental.locator('input[type="checkbox"][name$=".zurueckstossen"]'),
        ).toBeChecked()
    })

    test('shows damage-derived side effects as provenance and normalizes only that duplicate on save', async () => {
        const page = session!.page
        originalDamageTypes = await page.evaluate(() => ({
            namespace: 'Ilaris',
            key: 'damageTypes',
            value: game.settings.get('Ilaris', 'damageTypes'),
        }))
        originalSideEffects = await page.evaluate(() => ({
            namespace: 'Ilaris',
            key: 'sideEffectDefinitions',
            value: game.settings.get('Ilaris', 'sideEffectDefinitions'),
        }))
        await setFoundrySettingForTest(page, 'Ilaris', 'damageTypes', serializeDefaultDamageTypes())
        await setFoundrySettingForTest(
            page,
            'Ilaris',
            'sideEffectDefinitions',
            serializeDefaultSideEffectDefinitions(),
        )
        await page.evaluate((id) => {
            const item = game.items.get(id) as any
            const preEffects = foundry.utils.deepClone(item.system.preEffects)
            const first = Array.isArray(preEffects) ? preEffects[0] : Object.values(preEffects)[0]
            first.changes = [
                {
                    key: 'system.gesundheit.wunden',
                    type: 'add',
                    value: '1W6',
                    damageType: 'FEUER',
                },
            ]
            first.elementalSideEffectIds = ['nachbrennen', 'erfrieren', 'legacy']
            return item.update({ 'system.preEffects': preEffects })
        }, importedItemId)

        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        const card = itemWindow.locator('.pre-effects-list .pre-effect-card').first()
        const sideEffects = card.locator('.elemental-side-effects-section')
        await expect(sideEffects).toContainText('Feuer → Nachbrennen')
        await expect(
            sideEffects.locator('input[name$="elementalSideEffectSelection.nachbrennen"]'),
        ).toHaveCount(0)
        await expect(
            sideEffects.locator('input[name$="elementalSideEffectSelection.erfrieren"]'),
        ).toBeChecked()
        await card.locator('input[name$="baseDuration"]').fill('6')
        await card.locator('input[name$="baseDuration"]').dispatchEvent('change')
        await expect
            .poll(() =>
                page.evaluate((id) => {
                    const entry = (game.items.get(id) as any)?.system?.preEffects?.[0]
                    return entry?.elementalSideEffectIds
                }, importedItemId),
            )
            .toEqual(['erfrieren', 'legacy'])

        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), importedItemId)
        const reopened = await openImportedSpellSheet(page)
        await openPreEffectsTab(reopened)
        const reopenedSideEffects = reopened
            .locator('.pre-effects-list .pre-effect-card')
            .first()
            .locator('.elemental-side-effects-section')
        await expect(reopenedSideEffects).toContainText('Feuer → Nachbrennen')
        await expect(
            reopenedSideEffects.locator('input[name$="elementalSideEffectSelection.erfrieren"]'),
        ).toBeChecked()
        await expect(reopenedSideEffects).toContainText('Unbekannter Nebeneffekt (legacy)')
    })

    test('casts a no-damage independent side effect and opens its resistance request', async () => {
        const page = session!.page
        originalTargetSelection = await enableTargetSelectionForTest(page)
        await captureDiceRandomUniform(page)
        restoreDice = true

        castItemId = await page.evaluate(
            async ({ actorName, spellName, importedId }) => {
                const actor = game.actors.getName(actorName) as any
                const imported = game.items.get(importedId) as any
                if (!actor || !imported)
                    throw new Error('E2E-027 fixture: caster Actor or imported spell is missing')
                await actor.update({ 'system.abgeleitete.asp_stern': 50 })
                const source = imported.toObject()
                delete source._id
                source.name = spellName
                const current = foundry.utils.deepClone(source.system.preEffects ?? [])
                const entries = Array.isArray(current) ? current : Object.values(current)
                entries.push({
                    baseDuration: 0,
                    instant: true,
                    changes: [],
                    elementalSideEffectIds: ['erfrieren'],
                    avoidTest: {
                        enabled: true,
                        fertigkeit: '',
                        attribut: 'KO',
                        diminishedOnly: false,
                        resistDifficulty: 12,
                    },
                })
                source.system.preEffects = entries
                const [created] = await actor.createEmbeddedDocuments('Item', [source])
                if (!created) throw new Error('E2E-027 fixture: failed to create casting Item')
                return created.id
            },
            { actorName: ACTOR_NAME, spellName: CAST_SPELL_NAME, importedId: importedItemId },
        )
        await clearChatLog(page)
        const actorWindow = await openActorSheet(page, ACTOR_NAME)
        await openSpellDialog(actorWindow, CAST_SPELL_NAME)
        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(spellDialog).toBeVisible()
        await spellDialog.locator('button[data-action="showNearby"]').click()
        const targetDialog = page.locator('.target-selection-dialog').last()
        await expect(targetDialog).toBeVisible()
        await targetDialog
            .locator('.target-sel-row')
            .filter({ hasText: ACTOR_NAME })
            .first()
            .click()
        await targetDialog.locator('button.submit').click()

        const neutralModifier = await page.evaluate(
            ({ actorName, spellName }) => {
                const spell = (game.actors.getName(actorName) as any)?.items.find((item: any) =>
                    item.name?.includes(spellName),
                )
                return -(spell?.system?.pw ?? 0)
            },
            { actorName: ACTOR_NAME, spellName: CAST_SPELL_NAME },
        )
        const modifier = spellDialog.locator('input[id^="modifikator-"]')
        await modifier.fill(String(neutralModifier))
        await modifier.dispatchEvent('change')
        await page.evaluate(() => {
            CONFIG.Dice.randomUniform = () => 0.01
        })
        const beforeMessages = await page.evaluate(() => game.messages.contents.length)
        await spellDialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        await page.waitForFunction((count) => game.messages.contents.length > count, beforeMessages)
        await closeOpenApplications(page)
        await openChatSidebar(page)
        const noDefense = page.locator('.defend-button[data-weapon-id="no-defense"]').last()
        await expect(noDefense).toBeVisible()
        await noDefense.click()
        const request = page.locator('.chat-message .resist-button').last()
        await expect(request).toBeVisible()
        await clickResistButton(page)

        const resistanceDialog = page.locator('.application.fertigkeit-dialog').last()
        await expect(resistanceDialog).toBeVisible({ timeout: 15000 })
        await expect(resistanceDialog.locator('.window-title')).toContainText('Widerstandsprobe')
        await expect(resistanceDialog).toContainText('Erschwernis')
        await expect(resistanceDialog).toContainText('12')
        await resistanceDialog.screenshot({
            path: 'test-results/e2e-027-independent-resistance.png',
        })
    })

    test('outcome panels remain legible in Foundry light and dark application themes', async () => {
        const page = session!.page
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        await addAutomationFeature(itemWindow, 'resistance')

        const savedUiConfig = await page.evaluate(() =>
            foundry.utils.deepClone(game.settings.get('core', 'uiConfig')),
        )

        try {
            for (const theme of ['light', 'dark']) {
                await page.evaluate(
                    async ({ config, colorScheme }) => {
                        await game.settings.set('core', 'uiConfig', {
                            ...config,
                            colorScheme: {
                                ...(config.colorScheme ?? {}),
                                applications: colorScheme,
                            },
                        })
                    },
                    { config: savedUiConfig, colorScheme: theme },
                )
                await expect(page.locator(`body.theme-${theme}`)).toBeVisible()
                const card = itemWindow.locator('.pre-effects-list .pre-effect-card').last()
                const outcomes = card.locator('.resistance-outcomes-section')
                await expect(outcomes).toBeVisible()
                await outcomes.scrollIntoViewIfNeeded()
                await itemWindow.screenshot({
                    path: `test-results/resistance-outcomes-editor-${theme}.png`,
                })
            }
        } finally {
            await page.evaluate(
                (config) => game.settings.set('core', 'uiConfig', config),
                savedUiConfig,
            )
        }
    })

    test('AvoidTest skill dropdown is populated from compendium', async () => {
        const page = session!.page
        await assertConfiguredProfanePair(page)
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        await addAutomationFeature(itemWindow, 'resistance')

        const skillSelect = itemWindow
            .locator('.pre-effects-list .pre-effect-card')
            .last()
            .locator('select[name$="avoidTest.fertigkeit"]')
            .first()
        await expect(skillSelect).toBeVisible({ timeout: 10000 })

        const options = await skillSelect.locator('option').all()
        expect(options.length).toBeGreaterThan(0)

        const optgroups = await skillSelect.locator('optgroup').all()
        const optionTexts = await Promise.all(
            options.map(async (o) => ((await o.textContent()) ?? '').trim()),
        )
        const hasSkills = optionTexts.some((t) => t !== '' && t !== '— Keine —')
        expect(hasSkills || optgroups.length > 0).toBe(true)
        await expect(skillSelect.locator(`option[value="${PROFANE_SKILL}"]`)).toHaveText(
            `${PROFANE_SKILL} (fertigkeit)`,
        )
        expect(optionTexts.some((text) => text.includes('uebernatuerlicheFertigkeit'))).toBe(false)
    })

    test('AvoidTest talent dropdown persists a compatible profane talent', async () => {
        const page = session!.page
        await assertConfiguredProfanePair(page)
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        await addAutomationFeature(itemWindow, 'resistance')

        const card = itemWindow.locator('.pre-effects-list .pre-effect-card').last()
        const skillSelect = card.locator('select[name$="avoidTest.fertigkeit"]').first()
        await expect(card.locator('select[name$="avoidTest.talent"]').first()).toBeVisible({
            timeout: 10000,
        })

        const skill = PROFANE_SKILL
        await expect(skillSelect.locator(`option[value="${skill}"]`)).toHaveText(
            `${skill} (fertigkeit)`,
        )

        await skillSelect.selectOption(skill)
        await page.waitForFunction(
            ({ itemId, skill }) => {
                const item = game.items.get(itemId) as any
                const inEntries = (entries: any[]) =>
                    entries?.some((p: any) => p?.avoidTest?.fertigkeit === skill) ?? false
                const modifications = item?.system?.spellModifications ?? []
                return (
                    inEntries(item?.system?.preEffects) ||
                    modifications.some((m: any) => inEntries(m?.preEffects))
                )
            },
            { itemId: importedItemId, skill },
        )
        const talentSelect = itemWindow
            .locator('.pre-effects-list .pre-effect-card')
            .last()
            .locator('select[name$="avoidTest.talent"]')
            .first()
        await expect(talentSelect).toBeVisible({ timeout: 10000 })
        const talent = PROFANE_TALENT
        await expect(talentSelect.locator(`option[value="${talent}"]`)).toHaveText(talent)

        await talentSelect.selectOption(talent)
        await page.waitForFunction(
            ({ itemId, talent }) => {
                const item = game.items.get(itemId) as any
                const inEntries = (entries: any[]) =>
                    entries?.some((p: any) => p?.avoidTest?.talent === talent) ?? false
                const modifications = item?.system?.spellModifications ?? []
                return (
                    inEntries(item?.system?.preEffects) ||
                    modifications.some((m: any) => inEntries(m?.preEffects))
                )
            },
            { itemId: importedItemId, talent },
        )

        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), importedItemId)
        const reopenedWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(reopenedWindow)
        await expect(
            reopenedWindow
                .locator('.pre-effects-list .pre-effect-card')
                .last()
                .locator('select[name$="avoidTest.fertigkeit"]')
                .first(),
        ).toHaveValue(skill)
        await expect(
            reopenedWindow
                .locator('.pre-effects-list .pre-effect-card')
                .last()
                .locator('select[name$="avoidTest.talent"]')
                .first(),
        ).toHaveValue(talent)
    })

    test('Damage type select is populated from settings', async () => {
        const page = session!.page
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)

        const damageTypeSelect = itemWindow
            .locator('.pre-effects-list .pre-effect-card')
            .first()
            .locator('select[name$="damageType"]')
            .first()
        await expect(damageTypeSelect).toBeVisible({ timeout: 10000 })
        const options = await damageTypeSelect.locator('option').all()
        expect(options.length).toBeGreaterThan(0)
    })

    test('summon-item source autocomplete follows and persists its selected source kind', async () => {
        const page = session!.page
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        await addAutomationFeature(itemWindow, 'summonItem')

        const card = itemWindow.locator('.pre-effects-list .pre-effect-card').last()
        await card.locator('.pre-effect-accordion > summary').click()
        const sourceKind = card.locator('select[name$="summonItem.sourceKind"]').first()
        const sourceInput = card.locator('input[name$="summonItem.sourceSelection"]').first()
        await expect(sourceKind).toHaveValue('waffe')
        await expect(sourceInput).toBeVisible({ timeout: 10000 })
        await expect(sourceInput).toHaveValue('')
        await expect(sourceInput).toHaveAttribute('list', 'ilaris-summon-item-sources-waffe')
        const phexUuid = await itemWindow
            .locator('#ilaris-summon-item-sources-waffe option')
            .evaluateAll((options) => {
                const phex = options.find((option: any) =>
                    option.value?.includes('Phexens Wurfstern'),
                )
                return phex?.dataset.uuid ?? ''
            })
        expect(phexUuid).toBe('Compendium.Ilaris.waffen.Item.C9Qy0anjBUWn9TUw')
        await sourceInput.fill('Phexens Wurfstern')
        await sourceInput.press('Tab')
        await expect
            .poll(() =>
                page.evaluate((id) => {
                    const effects = Object.values(game.items.get(id)?.system?.preEffects ?? {})
                    return (effects.at(-1) as any)?.summonItem?.sourceUuid
                }, importedItemId),
            )
            .toBe(phexUuid)

        await sourceKind.selectOption('gegenstand')
        await page.waitForFunction(
            ({ id }) => {
                const preEffects = Object.values(
                    game.items.get(id)?.system?.preEffects ?? {},
                ) as any[]
                return preEffects.some(
                    (p) => p?.summonItem?.sourceKind === 'gegenstand' && !p.summonItem.sourceUuid,
                )
            },
            { id: importedItemId },
            { timeout: 10000 },
        )

        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), importedItemId)
        const reopenedWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(reopenedWindow)
        const reopenedCard = reopenedWindow.locator('.pre-effects-list .pre-effect-card').last()
        await reopenedCard.locator('.pre-effect-accordion > summary').click()
        const reopenedInput = reopenedCard
            .locator('input[name$="summonItem.sourceSelection"]')
            .first()
        await expect(reopenedInput).toHaveAttribute('list', 'ilaris-summon-item-sources-gegenstand')
        await expect(reopenedInput).toHaveValue('')
        const ring = await reopenedWindow
            .locator('#ilaris-summon-item-sources-gegenstand option')
            .evaluateAll((options) => {
                const entry = options.find((option: any) => option.value?.includes('Firuns Rings'))
                return entry ? { name: entry.value, uuid: entry.dataset.uuid } : null
            })
        expect(ring).toBeTruthy()
        expect(ring!.uuid).toBe('Compendium.Ilaris.gegenstande.Item.nzMDgayAm0lz5QZP')

        await reopenedInput.fill(ring!.name)
        await reopenedInput.press('Tab')
        await page.waitForFunction(
            ({ id, sourceUuid, sourceName }) => {
                const preEffects = Object.values(
                    game.items.get(id)?.system?.preEffects ?? {},
                ) as any[]
                return preEffects.some(
                    (p) =>
                        p?.summonItem?.sourceKind === 'gegenstand' &&
                        p?.summonItem?.sourceUuid === sourceUuid &&
                        p?.summonItem?.sourceName === sourceName,
                )
            },
            { id: importedItemId, sourceUuid: ring!.uuid, sourceName: ring!.name },
            { timeout: 10000 },
        )

        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), importedItemId)
        const finalWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(finalWindow)
        await expect(
            finalWindow
                .locator('.pre-effects-list .pre-effect-card')
                .last()
                .locator('select[name$="summonItem.sourceKind"]')
                .first(),
        ).toHaveValue('gegenstand')
        await expect(
            finalWindow
                .locator('.pre-effects-list .pre-effect-card')
                .last()
                .locator('input[name$="summonItem.sourceSelection"]')
                .first(),
        ).toHaveValue(ring!.name)
        await expect
            .poll(() =>
                page.evaluate((id) => {
                    const preEffects = Object.values(
                        game.items.get(id)?.system?.preEffects ?? {},
                    ) as any[]
                    const summonItem = preEffects.find((p) => p?.summonItem)?.summonItem
                    return {
                        sourceUuid: summonItem?.sourceUuid,
                        sourceName: summonItem?.sourceName,
                    }
                }, importedItemId),
            )
            .toEqual({ sourceUuid: ring!.uuid, sourceName: ring!.name })
        const finalCard = finalWindow.locator('.pre-effects-list .pre-effect-card').last()
        await finalCard.locator('.pre-effect-accordion > summary').click()
        await finalCard.locator('.summon-item-section').screenshot({
            path: 'test-results/summon-item-source-kind-persisted.png',
        })
    })

    test('adds, persists, and deletes a pre-effect entry via add-flow', async () => {
        const page = session!.page
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        const cards = itemWindow.locator('.pre-effects-list .pre-effect-card')
        const initialCount = await cards.count()

        await addAutomationFeature(itemWindow, 'damage')
        await expect(cards).toHaveCount(initialCount + 1)
        const addedCard = cards.last()
        await addedCard.locator('.add-change').click()
        await expect(addedCard.locator('.change-card')).toHaveCount(2)
        const damageType = addedCard.locator('select[name$="damageType"]').first()
        await damageType.selectOption('FEUER')
        const updatedCard = itemWindow.locator('.pre-effects-list .pre-effect-card').last()
        if ((await updatedCard.locator('.pre-effect-accordion').getAttribute('open')) === null) {
            await updatedCard.locator('.pre-effect-accordion > summary').click()
        }
        const duration = updatedCard.locator('input[name$="baseDuration"]')
        await duration.fill('9')
        await duration.dispatchEvent('change')

        await page.waitForFunction(
            ({ id, count }) => {
                const preEffects = game.items.get(id)?.system?.preEffects ?? []
                return Object.values(preEffects).length === count
            },
            { id: importedItemId, count: initialCount + 1 },
            { timeout: 10000 },
        )
        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), importedItemId)
        await expect(itemWindow).toBeHidden({ timeout: 10000 })
        const reopenedWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(reopenedWindow)
        const reopenedCard = reopenedWindow.locator('.pre-effects-list .pre-effect-card').last()
        await expect(reopenedCard.locator('input[name$="baseDuration"]')).toHaveValue('9')
        if ((await reopenedCard.locator('.pre-effect-accordion').getAttribute('open')) === null) {
            await reopenedCard.locator('.pre-effect-accordion > summary').click()
        }
        await expect(reopenedCard.locator('select[name$="damageType"]').first()).toHaveValue(
            'FEUER',
        )

        await reopenedCard.locator('.delete-pre-effect').click()
        await expect(reopenedWindow.locator('.pre-effects-list .pre-effect-card')).toHaveCount(
            initialCount,
        )
    })

    test('adds, persists, reopens, and edits an Ilaris modifier with selectors', async () => {
        const page = session!.page
        const itemWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(itemWindow)
        const card = itemWindow.locator('.pre-effects-list .pre-effect-card').first()
        const modifiers = card.locator('.ilaris-modifier-card')
        await expect(card.locator('.effects-group > legend')).toHaveText('Wirkungen')
        const initialCount = await modifiers.count()

        await card.locator('.add-ilaris-modifier').click()
        await expect(modifiers).toHaveCount(initialCount + 1)
        const modifier = modifiers.last()
        await modifier.locator('select[name$=".phase"]').selectOption('roll')
        await modifier.locator('select[name$=".target"]').selectOption('at')
        await modifier.locator('input[name$=".value"]').fill('2')
        await expect(modifier.locator('[name$=".stacking"]')).toHaveCount(0)
        await modifier.locator('input[name$=".selector.fertigkeit"]').fill('Klingenwaffen')
        await modifier.locator('input[name$=".selector.fertigkeit"]').dispatchEvent('change')

        await page.waitForFunction(
            ({ id, count }) => {
                const preEffects = game.items.get(id)?.system?.preEffects ?? []
                const effect = Object.values(preEffects)[0] as any
                const modifiers = Object.values(effect?.ilarisModifiers ?? {}) as any[]
                return (
                    modifiers.length === count && !Object.hasOwn(modifiers.at(-1) ?? {}, 'stacking')
                )
            },
            { id: importedItemId, count: initialCount + 1 },
            { timeout: 10000 },
        )

        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), importedItemId)
        const reopenedWindow = await openImportedSpellSheet(page)
        await openPreEffectsTab(reopenedWindow)
        const reopenedModifier = reopenedWindow
            .locator('.pre-effects-list .pre-effect-card')
            .first()
            .locator('.ilaris-modifier-card')
            .last()
        await expect(reopenedModifier.locator('[name$=".stacking"]')).toHaveCount(0)
        await expect(reopenedModifier.locator('select[name$=".target"]')).toHaveValue('at')
        await expect(reopenedModifier.locator('input[name$=".value"]')).toHaveValue('2')
        await expect(reopenedModifier.locator('input[name$=".selector.fertigkeit"]')).toHaveValue(
            'Klingenwaffen',
        )

        await reopenedModifier.locator('input[name$=".value"]').fill('3')
        await reopenedModifier.screenshot({
            path: 'test-results/ilaris-modifier-selector-persisted.png',
        })
        await reopenedModifier.locator('input[name$=".value"]').dispatchEvent('change')
        await page.waitForFunction(
            ({ id }) => {
                const preEffects = game.items.get(id)?.system?.preEffects ?? []
                const effect = Object.values(preEffects)[0] as any
                const entries = Object.values(effect?.ilarisModifiers ?? {}) as any[]
                return entries.at(-1)?.value === '3'
            },
            { id: importedItemId },
            { timeout: 10000 },
        )
    })
})
