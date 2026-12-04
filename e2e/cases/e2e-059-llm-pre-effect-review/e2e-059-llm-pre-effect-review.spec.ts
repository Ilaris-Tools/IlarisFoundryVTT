/**
 * E2E-059 – LLM Pre-Effect proposal review.
 * @spec openspec/changes/make-llm-pre-effect-generation-reviewable/specs/llm-pre-effect-generation/spec.md
 */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline, E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    closeOpenApplications,
    foundryConfig,
    loginAndJoinWorld,
    openPreEffectsTab,
} from '../../shared/fixtures/foundry'

const ENDPOINT = 'https://llm.example.test/v1/chat/completions'
const SOURCE_PACK = 'Ilaris.zauberspruche-und-rituale'
const SOURCE_NAME = 'Bannbaladin'
const BALLISTIC_SOURCE_NAME = 'Ignifaxius Flammenstrahl'
const PLAYER_USERNAME = process.env.E2E_PLAYER_USER ?? E2E_BASELINE.users.player

const markerProposal = (label: string) => ({
    classification: 'bounded-partial',
    ruleAssessment: [
        {
            source: 'Die Person wird beeinflusst',
            status: 'automated',
            explanation: 'Sichtbarer Marker',
            updateFields: ['preEffects'],
        },
        {
            source: 'Soziale Reaktion gemäß Spielleitung',
            status: 'manual',
            explanation: 'Die Reaktion bleibt ein Spielleiterentscheid',
            updateFields: [],
        },
    ],
    updates: {
        preEffects: [
            { baseDuration: 16, durationType: 'ownerTurns', marker: { enabled: true, label } },
        ],
    },
})

const ballisticIgnifaxiusProposal = {
    classification: 'bounded-partial',
    ruleAssessment: [
        {
            source: 'Ballistischer Zauber',
            status: 'automated',
            explanation: 'Das ausdrücklich genannte Merkmal wird als Feld angeboten.',
            updateFields: ['ballistic'],
        },
        {
            source: 'Gezielter Strahl (-4) mit Trefferzonenwahl',
            status: 'automated',
            explanation: 'Form, Schwierigkeit und Auswahlfeld werden angelegt.',
            updateFields: ['spellModifications'],
        },
        {
            source: 'Flugbahn, Deckung und weitere Trefferzonenfolgen',
            status: 'manual',
            explanation: 'Diese Folgen benötigen weiterhin die Spielleitung.',
            updateFields: [],
        },
    ],
    updates: {
        ballistic: { enabled: true },
        spellModifications: [
            {
                id: 'gezielter-strahl',
                name: 'Gezielter Strahl',
                profile: { difficulty: -4, aimedHitZone: { enabled: true } },
                preEffects: [],
            },
        ],
    },
}

test('GM reviews, opts in, accepts, cancels and rejects a no-op; player has no generator', async ({
    browser,
}, testInfo) => {
    const gmContext = await browser.newContext()
    const playerContext = await browser.newContext()
    const gmPage = await gmContext.newPage()
    const playerPage = await playerContext.newPage()
    let itemId = ''
    let ballisticItemId = ''
    let maneuverItemId = ''
    let originalGMSettings: Record<string, string> | null = null
    let originalPlayerSettings: Record<string, string> | null = null
    let proposal: object = markerProposal('KI-Marker 1')
    const requestPrompts: string[] = []
    const diagnostics: string[] = []
    for (const page of [gmPage, playerPage]) {
        page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`${message.type()}: ${message.text()}`)
        })
        page.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
    }

    try {
        await loginAndJoinWorld(gmPage, foundryConfig)
        await assertE2EBaseline(gmPage)
        await loginAndJoinWorld(playerPage, { ...foundryConfig, username: PLAYER_USERNAME })
        originalGMSettings = await gmPage.evaluate(async (endpoint) => {
            const keys = ['llmApiUrl', 'llmApiKey', 'llmModel']
            const previous = Object.fromEntries(
                keys.map((key) => [key, game.settings.get('Ilaris', key)]),
            )
            await game.settings.set('Ilaris', 'llmApiUrl', endpoint)
            await game.settings.set('Ilaris', 'llmApiKey', 'e2e-placeholder-key')
            await game.settings.set('Ilaris', 'llmModel', 'test-model')
            return previous
        }, ENDPOINT)
        originalPlayerSettings = await playerPage.evaluate(async (endpoint) => {
            const keys = ['llmApiUrl', 'llmApiKey', 'llmModel']
            const previous = Object.fromEntries(
                keys.map((key) => [key, game.settings.get('Ilaris', key)]),
            )
            await game.settings.set('Ilaris', 'llmApiUrl', endpoint)
            await game.settings.set('Ilaris', 'llmApiKey', 'e2e-placeholder-key')
            await game.settings.set('Ilaris', 'llmModel', 'test-model')
            return previous
        }, ENDPOINT)

        itemId = await gmPage.evaluate(
            async ({ packId, spellName, playerName }) => {
                const pack = game.packs.get(packId)
                const index = await pack.getIndex()
                const entry = index.find((candidate) => candidate.name === spellName)
                if (!entry) throw new Error(`${spellName} missing from ${packId}`)
                const source = (await pack.getDocument(entry._id)).toObject()
                delete source._id
                source.name = `${spellName} [E2E-059 ${foundry.utils.randomID(8)}]`
                const player = game.users.getName(playerName)
                if (!player) throw new Error(`Player ${playerName} missing`)
                source.ownership = { default: 0, [player.id]: 3 }
                const [created] = await Item.createDocuments([source])
                return created.id
            },
            { packId: SOURCE_PACK, spellName: SOURCE_NAME, playerName: PLAYER_USERNAME },
        )

        await gmPage.route(ENDPOINT, async (route) => {
            const request = route.request().postDataJSON()
            requestPrompts.push(String(request?.messages?.[0]?.content ?? ''))
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                headers: {
                    'access-control-allow-origin': '*',
                    'access-control-allow-methods': 'POST, OPTIONS',
                    'access-control-allow-headers': 'Authorization, Content-Type',
                },
                body: JSON.stringify({
                    choices: [{ message: { content: JSON.stringify(proposal) } }],
                }),
            })
        })

        const itemName = await gmPage.evaluate((id) => game.items.get(id).name, itemId)
        await gmPage.evaluate((id) => game.items.get(id).sheet.render(true), itemId)
        const gmSheet = gmPage
            .locator('.application.sheet.item')
            .filter({ hasText: itemName })
            .last()
        await expect(gmSheet).toBeVisible()
        await openPreEffectsTab(gmSheet)
        await expect(gmSheet.locator('.generate-pre-effect')).toBeVisible()
        expect(
            await gmSheet.locator('.generate-pre-effect').evaluate((button) => {
                const automation = button
                    .closest('.pre-effects-section')
                    ?.querySelector('.automation-area')
                return Boolean(
                    automation &&
                    button.compareDocumentPosition(automation) & Node.DOCUMENT_POSITION_FOLLOWING,
                )
            }),
        ).toBe(true)
        await gmSheet.screenshot({ path: testInfo.outputPath('llm-generator-placement.png') })

        await playerPage.evaluate((id) => game.items.get(id).sheet.render(true), itemId)
        const playerSheet = playerPage
            .locator('.application.sheet.item')
            .filter({ hasText: itemName })
            .last()
        await expect(playerSheet).toBeVisible()
        await openPreEffectsTab(playerSheet)
        await expect(playerSheet.locator('.generate-pre-effect')).toHaveCount(0)

        const before = await gmPage.evaluate(
            (id) => JSON.stringify(game.items.get(id).system.preEffects),
            itemId,
        )
        await gmSheet.locator('.generate-pre-effect').click()
        const review = gmSheet.locator('.llm-pre-effect-review')
        await expect(review).toContainText('Teilweise automatisierbar')
        await expect(review).toContainText('Die Reaktion bleibt ein Spielleiterentscheid')
        expect(
            await review.evaluate((element) =>
                element.previousElementSibling?.classList.contains('generate-pre-effect'),
            ),
        ).toBe(true)
        expect(
            await review.evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
        ).toBe(true)
        await review.screenshot({ path: testInfo.outputPath('llm-review.png') })
        expect(
            await gmPage.evaluate(
                (id) => JSON.stringify(game.items.get(id).system.preEffects),
                itemId,
            ),
        ).toBe(before)
        await expect(review.locator('input.llm-review-field')).not.toBeChecked()
        await review.locator('input.llm-review-field').check()
        await review.getByRole('button', { name: 'Ausgewählte Felder übernehmen' }).click()
        await expect(gmSheet.locator('.llm-pre-effect-review')).toHaveCount(0)
        expect(
            await gmPage.evaluate(
                (id) => game.items.get(id).system.preEffects[0].marker.label,
                itemId,
            ),
        ).toBe('KI-Marker 1')
        proposal = markerProposal('KI-Marker 2')
        await gmSheet.locator('.generate-pre-effect').click()
        await expect(review).toContainText('KI-Marker 2')
        await review.getByRole('button', { name: 'Vorschlag schließen' }).click()
        await expect(review).toHaveCount(0)
        expect(
            await gmPage.evaluate(
                (id) => game.items.get(id).system.preEffects[0].marker.label,
                itemId,
            ),
        ).toBe('KI-Marker 1')

        proposal = { ...markerProposal('Unwirksam'), updates: { preEffects: [{}] } }
        await gmSheet.locator('.generate-pre-effect').click()
        await expect(review).toHaveCount(0)
        expect(
            await gmPage.evaluate(
                (id) => game.items.get(id).system.preEffects[0].marker.label,
                itemId,
            ),
        ).toBe('KI-Marker 1')

        proposal = {
            classification: 'needs-runtime',
            ruleAssessment: [
                {
                    source: 'Zeitsprung',
                    status: 'manual',
                    explanation: 'Neue Logik nötig',
                    updateFields: [],
                },
            ],
            updates: {},
        }
        await gmSheet.locator('.generate-pre-effect').click()
        await expect(review).toContainText('Neue Systemlogik nötig')
        await expect(
            review.getByRole('button', { name: 'Ausgewählte Felder übernehmen' }),
        ).toHaveCount(0)
        await review.getByRole('button', { name: 'Vorschlag schließen' }).click()
        expect(
            await gmPage.evaluate(
                (id) => game.items.get(id).system.preEffects[0].marker.label,
                itemId,
            ),
        ).toBe('KI-Marker 1')

        ballisticItemId = await gmPage.evaluate(
            async ({ packId, spellName }) => {
                const pack = game.packs.get(packId)
                const entry = (await pack.getIndex()).find(
                    (candidate) => candidate.name === spellName,
                )
                if (!entry) throw new Error(`${spellName} missing from ${packId}`)
                const source = (await pack.getDocument(entry._id)).toObject()
                delete source._id
                source.name = `${spellName} [E2E-059 ${foundry.utils.randomID(8)}]`
                const [created] = await Item.createDocuments([source])
                return created.id
            },
            { packId: SOURCE_PACK, spellName: BALLISTIC_SOURCE_NAME },
        )
        const ballisticItemName = await gmPage.evaluate(
            (id) => game.items.get(id).name,
            ballisticItemId,
        )
        await gmPage.evaluate((id) => game.items.get(id).sheet.render(true), ballisticItemId)
        const ballisticSheet = gmPage
            .locator('.application.sheet.item')
            .filter({ hasText: ballisticItemName })
            .last()
        await expect(ballisticSheet).toBeVisible()
        await openPreEffectsTab(ballisticSheet)
        proposal = ballisticIgnifaxiusProposal
        await ballisticSheet.locator('.generate-pre-effect').click()
        expect(requestPrompts.at(-1)).toContain('[instant-damage-resistance]')
        expect(requestPrompts.at(-1)).not.toContain('[maneuver-direction]')
        const ballisticReview = ballisticSheet.locator('.llm-pre-effect-review')
        await expect(ballisticReview).toContainText(
            'Flugbahn, Deckung und weitere Trefferzonenfolgen',
        )
        await expect(ballisticReview.locator('input.llm-review-field')).toHaveCount(2)
        await ballisticReview.locator('input.llm-review-field').nth(0).check()
        await ballisticReview.locator('input.llm-review-field').nth(1).check()
        await ballisticReview.getByRole('button', { name: 'Ausgewählte Felder übernehmen' }).click()
        await expect(ballisticSheet.locator('.llm-pre-effect-review')).toHaveCount(0)
        expect(
            await gmPage.evaluate((id) => {
                const spell = game.items.get(id)
                const forms = Array.isArray(spell.system.spellModifications)
                    ? spell.system.spellModifications
                    : Object.values(spell.system.spellModifications || {})
                const form = forms.find((candidate) => candidate.id === 'gezielter-strahl')
                return {
                    ballistic: spell.system.ballistic.enabled,
                    difficulty: form?.profile?.difficulty,
                    aimedHitZone: form?.profile?.aimedHitZone?.enabled,
                }
            }, ballisticItemId),
        ).toEqual({ ballistic: true, difficulty: -4, aimedHitZone: true })

        await gmPage.evaluate(
            (id) =>
                game.items.get(id).update({
                    'system.text':
                        'Feuerschaden verursacht 4W6 TP. Eine eigenständige Widerstandsprobe bestimmt weitere Folgen; -4 PA bleibt manuell.',
                }),
            ballisticItemId,
        )
        const pair = await gmPage.evaluate(async () => {
            const { loadConfiguredSkillCatalog } =
                await import('/systems/Ilaris/scripts/effects/utils/llm-pre-effect-catalog.js')
            const skill = (await loadConfiguredSkillCatalog()).find((entry) => entry.talente.length)
            if (!skill) throw new Error('Configured skill catalog has no skill-talent pair')
            return { fertigkeit: skill.fertigkeit, talent: skill.talente[0] }
        })
        proposal = {
            classification: 'bounded-partial',
            ruleAssessment: [
                {
                    source: 'Sofortiger Schaden',
                    status: 'automated',
                    explanation: 'Schaden unabhängig von der Widerstandsprobe',
                    updateFields: ['preEffects'],
                },
                {
                    source: 'Eigenständige Widerstandsprobe',
                    status: 'automated',
                    explanation: 'Erfolg und Misserfolg separat',
                    updateFields: ['preEffects'],
                },
                {
                    source: '-4 PA',
                    status: 'manual',
                    explanation: 'Parade bleibt manuell',
                    updateFields: [],
                },
            ],
            updates: {
                preEffects: [
                    {
                        instant: true,
                        changes: [
                            {
                                key: 'system.gesundheit.wunden',
                                type: 'add',
                                value: '4W6',
                                damageType: 'FEUER',
                            },
                        ],
                    },
                    {
                        baseDuration: 1,
                        avoidTest: { enabled: true, ...pair, resistDifficulty: 16 },
                        resistanceOutcomes: {
                            success: {
                                enabled: true,
                                ilarisModifiers: [{ target: 'at', phase: 'roll', value: '-1' }],
                            },
                            failure: {
                                enabled: true,
                                ilarisModifiers: [{ target: 'at', phase: 'roll', value: '-2' }],
                            },
                        },
                    },
                ],
            },
        }
        const beforeMixed = await gmPage.evaluate(
            (id) => JSON.stringify(game.items.get(id).system.preEffects),
            ballisticItemId,
        )
        await ballisticSheet.locator('.generate-pre-effect').click()
        await expect(ballisticReview).toContainText('Parade bleibt manuell')
        await expect(gmPage.locator('#notifications > .notification')).toHaveCount(0)
        await ballisticSheet.screenshot({ path: testInfo.outputPath('spell-mixed-review.png') })
        await ballisticReview.screenshot({ path: testInfo.outputPath('spell-review-detail.png') })
        expect(requestPrompts.at(-1)).toContain('[instant-damage-resistance]')
        await ballisticReview.getByRole('button', { name: 'Vorschlag schließen' }).click()
        expect(
            await gmPage.evaluate(
                (id) => JSON.stringify(game.items.get(id).system.preEffects),
                ballisticItemId,
            ),
        ).toBe(beforeMixed)
        await ballisticSheet.locator('.generate-pre-effect').click()
        await ballisticReview.locator('input.llm-review-field').check()
        await ballisticReview.getByRole('button', { name: 'Ausgewählte Felder übernehmen' }).click()
        await expect(ballisticReview).toHaveCount(0)
        const mixed = await gmPage.evaluate(
            (id) => game.items.get(id).system.preEffects,
            ballisticItemId,
        )
        expect(mixed[0].instant).toBe(true)
        expect(mixed[0].avoidTest?.enabled).not.toBe(true)
        expect(mixed[1].avoidTest).toMatchObject({ ...pair, enabled: true })
        expect(mixed[1].resistanceOutcomes.success.ilarisModifiers[0].value).toBe('-1')
        expect(mixed[1].resistanceOutcomes.failure.ilarisModifiers[0].value).toBe('-2')
        const acceptedMixed = await gmPage.evaluate(
            (id) => JSON.stringify(game.items.get(id).system.preEffects),
            ballisticItemId,
        )
        const badPairProposal = structuredClone(proposal) as any
        badPairProposal.updates.preEffects[1].avoidTest.talent = 'Nicht vorhandenes Talent E2E'
        proposal = badPairProposal
        await ballisticSheet.locator('.generate-pre-effect').click()
        await expect(ballisticReview).toContainText('Widerstandsprobe')
        await expect(
            ballisticReview.getByRole('button', { name: 'Ausgewählte Felder übernehmen' }),
        ).toHaveCount(0)
        await ballisticReview.getByRole('button', { name: 'Vorschlag schließen' }).click()
        expect(
            await gmPage.evaluate(
                (id) => JSON.stringify(game.items.get(id).system.preEffects),
                ballisticItemId,
            ),
        ).toBe(acceptedMixed)
        await closeOpenApplications(gmPage)
        await gmPage.evaluate((id) => game.items.get(id).sheet.render(true), ballisticItemId)
        const reopenedSheet = gmPage
            .locator('.application.sheet.item')
            .filter({ hasText: ballisticItemName })
            .last()
        await expect(reopenedSheet).toBeVisible()
        await openPreEffectsTab(reopenedSheet)
        await expect(reopenedSheet).toContainText('Gezielter Strahl')
        expect(
            await gmPage.evaluate((id) => {
                const spell = game.items.get(id)
                const forms = Array.isArray(spell.system.spellModifications)
                    ? spell.system.spellModifications
                    : Object.values(spell.system.spellModifications || {})
                return (
                    spell.system.ballistic.enabled &&
                    forms.some((form) => form.id === 'gezielter-strahl')
                )
            }, ballisticItemId),
        ).toBe(true)
        // A generated defense maneuver is reviewed without mutating the Item until acceptance.
        maneuverItemId = await gmPage.evaluate(async (playerName) => {
            const pack = game.packs.get('Ilaris.manover')
            const entry = (await pack.getIndex()).find((candidate) => candidate.name === 'Binden')
            if (!entry) throw new Error('Binden missing from maneuver pack')
            const source = (await pack.getDocument(entry._id)).toObject()
            delete source._id
            source.name = `Binden [E2E-059 ${foundry.utils.randomID(8)}]`
            source.ownership = { default: 0, [game.users.getName(playerName).id]: 3 }
            const [created] = await Item.createDocuments([source])
            return created.id
        }, PLAYER_USERNAME)
        const maneuverName = await gmPage.evaluate((id) => game.items.get(id).name, maneuverItemId)
        await gmPage.evaluate((id) => game.items.get(id).sheet.render(true), maneuverItemId)
        const maneuverSheet = gmPage
            .locator('.application.sheet.item')
            .filter({ hasText: maneuverName })
            .last()
        await expect(maneuverSheet).toBeVisible()
        await openPreEffectsTab(maneuverSheet)
        await playerPage.evaluate((id) => game.items.get(id).sheet.render(true), maneuverItemId)
        const playerManeuver = playerPage
            .locator('.application.sheet.item')
            .filter({ hasText: maneuverName })
            .last()
        await expect(playerManeuver).toBeVisible()
        await openPreEffectsTab(playerManeuver)
        await expect(playerManeuver.locator('.generate-pre-effect')).toHaveCount(0)
        proposal = {
            classification: 'complete',
            ruleAssessment: [
                {
                    source: 'Erfolgreiche Verteidigung erschwert den nächsten Angriff',
                    status: 'automated',
                    explanation: 'Malus für den Angreifer',
                    updateFields: ['preEffects'],
                },
            ],
            updates: {
                preEffects: [
                    {
                        activation: 'onSuccessfulDefense',
                        targetDirection: 'attacker',
                        baseDuration: 1,
                        ilarisModifiers: [{ phase: 'roll', target: 'at', value: '-2' }],
                    },
                ],
            },
        }
        const maneuverBefore = await gmPage.evaluate(
            (id) => JSON.stringify(game.items.get(id).system.preEffects),
            maneuverItemId,
        )
        await maneuverSheet.locator('.generate-pre-effect').click()
        const maneuverReview = maneuverSheet.locator('.llm-pre-effect-review')
        await expect(maneuverReview).toContainText('Malus für den Angreifer')
        await expect(gmPage.locator('#notifications > .notification')).toHaveCount(0)
        await maneuverSheet.screenshot({ path: testInfo.outputPath('maneuver-review.png') })
        await maneuverReview.screenshot({ path: testInfo.outputPath('maneuver-review-detail.png') })
        expect(
            await gmPage.evaluate(
                (id) => JSON.stringify(game.items.get(id).system.preEffects),
                maneuverItemId,
            ),
        ).toBe(maneuverBefore)
        await maneuverReview.getByRole('button', { name: 'Vorschlag schließen' }).click()
        expect(
            await gmPage.evaluate(
                (id) => JSON.stringify(game.items.get(id).system.preEffects),
                maneuverItemId,
            ),
        ).toBe(maneuverBefore)
        await maneuverSheet.locator('.generate-pre-effect').click()
        await maneuverReview.locator('input.llm-review-field').check()
        await maneuverReview.getByRole('button', { name: 'Ausgewählte Felder übernehmen' }).click()
        await expect(maneuverReview).toHaveCount(0)
        await closeOpenApplications(gmPage)
        await gmPage.evaluate((id) => game.items.get(id).sheet.render(true), maneuverItemId)
        const reopenedManeuver = gmPage
            .locator('.application.sheet.item')
            .filter({ hasText: maneuverName })
            .last()
        await expect(reopenedManeuver).toBeVisible()
        await openPreEffectsTab(reopenedManeuver)
        expect(
            await gmPage.evaluate((id) => {
                const effect = game.items.get(id).system.preEffects[0]
                return {
                    activation: effect.activation,
                    target: effect.ilarisModifiers[0].target,
                    value: effect.ilarisModifiers[0].value,
                }
            }, maneuverItemId),
        ).toEqual({ activation: 'onSuccessfulDefense', target: 'at', value: '-2' })
        const expectedNoOpError =
            /^error: KI-Vorschlag fehlgeschlagen: Pre-Effect ohne unterstützte Wirkung\.\s*$/
        const expectedManualWarning =
            /^warning: Keine sichere automatische Änderung vorgeschlagen\. Hinweise im Bogen prüfen\.\s*$/
        expect(diagnostics.filter((entry) => expectedNoOpError.test(entry))).toHaveLength(1)
        expect(diagnostics.filter((entry) => expectedManualWarning.test(entry))).toHaveLength(1)
        const expectedResistanceWarning =
            /^warning: Die Widerstandsprobe muss im Vorschlag geprüft werden\.\s*$/
        expect(diagnostics.filter((entry) => expectedResistanceWarning.test(entry))).toHaveLength(1)
        const warnings = diagnostics
            .filter(
                (entry) =>
                    entry.startsWith('warning: ') &&
                    !expectedManualWarning.test(entry) &&
                    !expectedResistanceWarning.test(entry),
            )
            .map((entry) => entry.replace(/^warning: /, ''))
        const classified = classifyUIRuntimeDiagnostics(warnings)
        expect([
            ...diagnostics.filter(
                (entry) => !entry.startsWith('warning: ') && !expectedNoOpError.test(entry),
            ),
            ...classified.unexpected,
        ]).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'close applications',
                run: async () => {
                    await closeOpenApplications(gmPage)
                    await closeOpenApplications(playerPage)
                },
            },
            {
                name: 'delete temporary Item',
                run: async () => {
                    if (maneuverItemId)
                        await gmPage.evaluate((id) => game.items.get(id)?.delete(), maneuverItemId)
                    if (ballisticItemId)
                        await gmPage.evaluate((id) => game.items.get(id)?.delete(), ballisticItemId)
                    if (itemId) await gmPage.evaluate((id) => game.items.get(id)?.delete(), itemId)
                },
            },
            {
                name: 'restore GM LLM settings',
                run: () =>
                    originalGMSettings
                        ? gmPage.evaluate(async (values) => {
                              for (const [key, value] of Object.entries(values))
                                  await game.settings.set('Ilaris', key, value)
                          }, originalGMSettings)
                        : Promise.resolve(),
            },
            {
                name: 'restore player LLM settings',
                run: () =>
                    originalPlayerSettings
                        ? playerPage.evaluate(async (values) => {
                              for (const [key, value] of Object.entries(values))
                                  await game.settings.set('Ilaris', key, value)
                          }, originalPlayerSettings)
                        : Promise.resolve(),
            },
            {
                name: 'close browser contexts',
                run: async () => {
                    await gmContext.close()
                    await playerContext.close()
                },
            },
        ])
    }
})
