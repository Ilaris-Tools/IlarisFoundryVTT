/**
 * E2E-057 – the Active Effect editor exposes four tabs and both duration groups.
 *
 * @spec openspec/changes/redesign-active-effect-config-tabs/specs/active-effect-config/spec.md
 */

import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    closeOpenApplications,
    createE2ESession,
    openActorSheet,
    restoreActorFromDefaultSnapshot,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const EFFECT_NAME = 'E2E Effekteditor Dauer'
const EFFECT_FLAG = 'e2eEffectConfigUi'

test.describe('E2E-057 · Active Effect editor', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let snapshot: ActorDefaultSnapshot | undefined
    let effectId: string | undefined
    let originalEffectIds: string[] = []
    let diagnostics: string[] = []

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
                diagnostics.push(`${message.type()}: ${message.text()}`)
        })
        session.page.on('pageerror', (error) =>
            diagnostics.push(`pageerror: ${error.stack || error.message}`),
        )
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        const page = session!.page
        await closeOpenApplications(page)
        await page.evaluate(
            async ({ actorName, flag }) => {
                const actor = game.actors?.getName(actorName) as any
                if (!actor) throw new Error('E2E Actor missing')
                const stale = Array.from(actor.effects as any[])
                    .filter((effect: any) => effect.flags?.ilaris?.[flag])
                    .map((effect: any) => effect.id)
                if (stale.length) await actor.deleteEmbeddedDocuments('ActiveEffect', stale)
            },
            { actorName: ACTOR_NAME, flag: EFFECT_FLAG },
        )
        await assertE2EBaseline(page)
        diagnostics = []
        effectId = undefined
        originalEffectIds = await page.evaluate(
            (actorName) =>
                Array.from((game.actors?.getName(actorName) as any)?.effects ?? [])
                    .map((effect: any) => effect.id)
                    .sort(),
            ACTOR_NAME,
        )
        snapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        effectId = await page.evaluate(
            async ({ actorName, effectName, flag }) => {
                const actor = game.actors?.getName(actorName) as any
                const [effect] = await actor.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: effectName,
                        icon: 'icons/svg/aura.svg',
                        transfer: false,
                        disabled: false,
                        duration: { value: null, units: 'rounds', expiry: null },
                        system: {
                            ilarisTiming: {
                                durationType: 'ownerTurns',
                                originalValue: 5,
                                remaining: 5,
                                expiresOn: 'turnEnd',
                            },
                        },
                        flags: { ilaris: { [flag]: true } },
                    },
                ])
                return effect.id
            },
            { actorName: ACTOR_NAME, effectName: EFFECT_NAME, flag: EFFECT_FLAG },
        )
    })

    test.afterEach(async ({}, testInfo) => {
        const page = session!.page
        await runE2ECleanups([
            { name: 'close effect editor', run: () => closeOpenApplications(page) },
            {
                name: 'remove exact created effect',
                run: () =>
                    effectId
                        ? page.evaluate(
                              async ({ actorName, id, flag }) => {
                                  const actor = game.actors?.getName(actorName) as any
                                  const effect = actor?.effects.get(id)
                                  if (!effect) return
                                  if (!effect.flags?.ilaris?.[flag])
                                      throw new Error(`E2E effect ${id} lost its ownership flag`)
                                  await actor.deleteEmbeddedDocuments('ActiveEffect', [id])
                              },
                              { actorName: ACTOR_NAME, id: effectId, flag: EFFECT_FLAG },
                          )
                        : Promise.resolve(),
            },
            {
                name: 'restore actor',
                run: () =>
                    snapshot ? restoreActorFromDefaultSnapshot(page, snapshot) : Promise.resolve(),
            },
            {
                name: 'verify original effect IDs',
                run: async () => {
                    const currentIds = await page.evaluate(
                        (actorName) =>
                            Array.from((game.actors?.getName(actorName) as any)?.effects ?? [])
                                .map((effect: any) => effect.id)
                                .sort(),
                        ACTOR_NAME,
                    )
                    expect(currentIds).toEqual(originalEffectIds)
                },
            },
            { name: 'verify baseline', run: () => assertE2EBaseline(page) },
            {
                name: 'runtime diagnostics',
                run: async () => {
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
                },
            },
        ])
    })

    async function openEffectEditor() {
        const page = session!.page
        const actorSheet = await openActorSheet(page, ACTOR_NAME)
        await actorSheet.locator('nav [data-tab="effekte"]').click()
        const row = actorSheet.locator(`.effekt-row[data-itemid="${effectId}"]`)
        await expect(row).toBeVisible()
        await row.locator('[data-action="itemEdit"]').click()
        const editor = page.locator('.application.ilaris-effect-config').last()
        await expect(editor).toBeVisible()
        return editor
    }

    test('saves and reopens every Ilaris duration choice with Core duration fields', async ({}, testInfo) => {
        const page = session!.page
        for (const [index, durationType] of ['', 'ownerTurns', 'infinite'].entries()) {
            const editor = await openEffectEditor()
            const navigation = editor.locator('nav.sheet-tabs [data-group="sheet"][data-tab]')
            await expect(navigation).toHaveCount(4)
            await expect(navigation).toHaveText(['Details', 'Dauer', 'Modifikatoren', 'Änderungen'])
            await navigation.filter({ hasText: 'Dauer' }).click()
            const duration = editor.locator('section[data-tab="duration"]')
            for (const heading of ['Zählung', 'Ablauf', 'Foundry-Dauer']) {
                await expect(duration.locator('legend', { hasText: heading })).toBeVisible()
            }
            await expect(duration.locator('.foundry-duration-warning')).toContainText(
                'keine Wirkung auf die Ilaris-Mechanik',
            )

            await duration
                .locator('select[name="system.ilarisTiming.durationType"]')
                .selectOption(durationType)
            const expiresOn = index % 2 === 0 ? 'turnStart' : 'turnEnd'
            await duration
                .locator('select[name="system.ilarisTiming.expiresOn"]')
                .selectOption(expiresOn)
            await duration
                .locator('input[name="system.ilarisTiming.originalValue"]')
                .fill(String(12 + index))
            await duration
                .locator('input[name="system.ilarisTiming.remaining"]')
                .fill(String(8 + index))
            await duration.locator('input[name="duration.value"]').fill(String(2 + index))
            await duration.locator('select[name="duration.units"]').selectOption('rounds')
            const expiry = duration.locator('select[name="duration.expiry"]')
            const expiryValue = await expiry
                .locator('option')
                .evaluateAll((options) =>
                    options.map((option) => (option as HTMLOptionElement).value).find(Boolean),
                )
            if (!expiryValue) throw new Error('Core duration expiry choices missing')
            await expiry.selectOption(expiryValue)

            await duration.evaluate((section) => {
                section.scrollTop = section.scrollHeight
            })
            const footer = editor.locator('footer.form-footer')
            const submit = footer.locator('button[type="submit"]')
            await expect(submit).toBeVisible()
            const geometry = await editor.evaluate((root) => {
                const foot = root.querySelector('footer.form-footer')!.getBoundingClientRect()
                const frame = root.getBoundingClientRect()
                return { footerBottom: foot.bottom, frameBottom: frame.bottom, footerTop: foot.top }
            })
            expect(geometry.footerBottom).toBeLessThanOrEqual(geometry.frameBottom + 1)
            expect(geometry.footerTop).toBeGreaterThan(0)
            await editor.screenshot({ path: testInfo.outputPath(`effect-duration-${index}.png`) })
            await submit.click()
            await page.waitForFunction(
                ({ actorName, id, expectedType, expectedCore }) => {
                    const effect = (game.actors?.getName(actorName) as any)?.effects.get(id) as any
                    return (
                        effect?.system?.ilarisTiming?.durationType === expectedType &&
                        effect?.duration?.value === expectedCore
                    )
                },
                {
                    actorName: ACTOR_NAME,
                    id: effectId,
                    expectedType: durationType,
                    expectedCore: 2 + index,
                },
            )

            await closeOpenApplications(page)
            const reopened = await openEffectEditor()
            await reopened.locator('nav [data-tab="duration"]').click()
            await expect(
                reopened.locator('select[name="system.ilarisTiming.durationType"]'),
            ).toHaveValue(durationType)
            await expect(
                reopened.locator('select[name="system.ilarisTiming.expiresOn"]'),
            ).toHaveValue(expiresOn)
            await expect(reopened.locator('input[name="duration.value"]')).toHaveValue(
                String(2 + index),
            )
            await expect(reopened.locator('select[name="duration.units"]')).toHaveValue('rounds')
            await expect(reopened.locator('select[name="duration.expiry"]')).toHaveValue(
                expiryValue,
            )
            await closeOpenApplications(page)
        }
    })

    test('marks the Foundry duration notice accessibly in both application themes', async ({}, testInfo) => {
        const page = session!.page
        const editor = await openEffectEditor()
        await editor.locator('nav [data-tab="duration"]').click()
        const warning = editor.locator('.foundry-duration-warning')
        await expect(warning).toHaveAttribute('role', 'note')
        await expect(warning.locator('i[aria-hidden="true"]')).toBeVisible()
        await expect(warning).toContainText('Foundry und Module können die Werte dennoch verwenden')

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
                await expect(warning).toBeVisible()
                await warning.screenshot({
                    path: testInfo.outputPath(`duration-warning-${theme}.png`),
                })
            }
        } finally {
            await page.evaluate(
                (config) => game.settings.set('core', 'uiConfig', config),
                savedUiConfig,
            )
        }
    })

    test('keeps modifier cards and inherited Core tabs usable', async ({}, testInfo) => {
        const page = session!.page
        const editor = await openEffectEditor()
        await editor.locator('nav.sheet-tabs [data-tab="ilarisModifiers"]').click()
        const modifiers = editor.locator('section[data-tab="ilarisModifiers"]')
        await expect(modifiers).toBeVisible()
        await expect(modifiers.locator('legend', { hasText: 'Quelle' })).toBeVisible()
        await modifiers.locator('.add-ilaris-modifier').click()
        await editor.locator('nav.sheet-tabs [data-tab="ilarisModifiers"]').click()
        const card = modifiers.locator('fieldset.ilaris-modifier-card')
        await expect(card).toHaveCount(1)
        await expect(card.locator('legend')).toHaveText('Modifikator 0')
        await expect(card.locator('select[name="system.ilarisModifiers.0.phase"]')).toBeVisible()
        await expect(card.locator('select[name="system.ilarisModifiers.0.target"]')).toBeVisible()
        await card.locator('input[name="system.ilarisModifiers.0.value"]').fill('2')
        await modifiers.evaluate((section) => {
            section.scrollTop = section.scrollHeight
        })
        const footer = editor.locator('footer.form-footer')
        await expect(footer.locator('button[type="submit"]')).toBeVisible()
        const layout = await editor.evaluate((root) => ({
            footerBottom: root.querySelector('footer.form-footer')!.getBoundingClientRect().bottom,
            windowBottom: root.getBoundingClientRect().bottom,
        }))
        expect(layout.footerBottom).toBeLessThanOrEqual(layout.windowBottom + 1)
        await editor.screenshot({ path: testInfo.outputPath('effect-modifier-card.png') })
        await footer.locator('button[type="submit"]').click()
        await page.waitForFunction(
            ({ actorName, id }) => {
                const effect = (game.actors?.getName(actorName) as any)?.effects.get(id) as any
                return effect?.system?.ilarisModifiers?.[0]?.value === '2'
            },
            { actorName: ACTOR_NAME, id: effectId },
        )

        await closeOpenApplications(page)
        const reopened = await openEffectEditor()
        await reopened.locator('nav.sheet-tabs [data-tab="ilarisModifiers"]').click()
        await expect(reopened.locator('input[name="system.ilarisModifiers.0.value"]')).toHaveValue(
            '2',
        )
        await reopened.locator('nav.sheet-tabs [data-tab="details"]').click()
        await expect(reopened.locator('section[data-tab="details"]')).toBeVisible()
        await reopened.locator('nav.sheet-tabs [data-tab="changes"]').click()
        await expect(
            reopened.locator('section[data-tab="changes"] [data-action="addChange"]'),
        ).toBeVisible()
    })

    test('authors validated modifier selectors and preserves unknown legacy choices until removal', async ({}, testInfo) => {
        const page = session!.page
        await page.evaluate(
            async ({ actorName, id }) => {
                const effect = (game.actors?.getName(actorName) as any)?.effects.get(id)
                await effect.update({
                    'system.ilarisSource': 'ordinary',
                    'system.ilarisModifiers': [
                        {
                            phase: 'roll',
                            target: 'probe',
                            value: '1',
                            selector: {
                                fertigkeit: ['Ehemalige Fertigkeit'],
                                talent: [],
                                situation: [],
                            },
                        },
                    ],
                })
            },
            { actorName: ACTOR_NAME, id: effectId },
        )

        const editor = await openEffectEditor()
        await editor.locator('nav.sheet-tabs [data-tab="ilarisModifiers"]').click()
        const section = editor.locator('section[data-tab="ilarisModifiers"]')
        await expect(
            section.locator('select[name="system.ilarisSource"] option:checked'),
        ).toHaveText('Profan')
        const target = section.locator('select[name="system.ilarisModifiers.0.target"]')
        await expect(target.locator('option[value="probe"]')).toHaveText('Probe (allgemein)')
        await expect(target.locator('option[value="talent"]')).toHaveText(
            'Talentprobe (gewähltes Talent)',
        )
        await expect(
            section.locator('.ilaris-modifier-card .hint', { hasText: 'gewähltem Talent' }),
        ).toBeVisible()

        const skill = section.locator('.ilaris-selector-picker[data-selector-kind="fertigkeit"]')
        await expect(skill.locator('.ilaris-selector-chip.unknown')).toContainText(
            'Ehemalige Fertigkeit (unbekannt)',
        )
        await skill.locator('.ilaris-selector-search').fill('Frei erfundene Fertigkeit')
        await skill.locator('.ilaris-selector-add').click()
        const invalidChoiceDiagnostic =
            'warning: Bitte einen gültigen Eintrag aus der Vorschlagsliste wählen.'
        await expect
            .poll(() => diagnostics.some((entry) => entry.startsWith(invalidChoiceDiagnostic)))
            .toBe(true)
        diagnostics = diagnostics.filter((entry) => !entry.startsWith(invalidChoiceDiagnostic))
        await expect(skill.locator('input[type="hidden"]')).toHaveValue('Ehemalige Fertigkeit')
        await skill.locator('.ilaris-selector-search').fill('Selbstbeherrschung')
        await skill.locator('.ilaris-selector-add').click()
        await expect(skill.locator('input[type="hidden"]')).toHaveValue(
            'Ehemalige Fertigkeit, Selbstbeherrschung',
        )

        const talent = section.locator('.ilaris-selector-picker[data-selector-kind="talent"]')
        await talent.locator('.ilaris-selector-search').fill('Zähigkeit')
        await talent.locator('.ilaris-selector-add').click()
        await expect(talent.locator('input[type="hidden"]')).toHaveValue('Zähigkeit')

        const situation = section.locator('.ilaris-selector-picker[data-selector-kind="situation"]')
        await situation.locator('.ilaris-selector-search').fill('Rededuell')
        await situation.locator('.ilaris-selector-add').click()
        await expect(situation.locator('input[type="hidden"]')).toHaveValue('sozialesDuell')
        await section.screenshot({
            path: testInfo.outputPath('modifier-selectors-with-legacy.png'),
        })
        await editor.locator('footer.form-footer button[type="submit"]').click()
        await page.waitForFunction(
            ({ actorName, id }) => {
                const effect = (game.actors?.getName(actorName) as any)?.effects.get(id)
                return (
                    effect?.system?.ilarisModifiers?.[0]?.selector?.situation?.[0] ===
                        'sozialesDuell' &&
                    !Object.hasOwn(effect?.system?.ilarisModifiers?.[0] ?? {}, 'stacking')
                )
            },
            { actorName: ACTOR_NAME, id: effectId },
        )
        expect(
            await page.evaluate(
                ({ actorName, id }) => {
                    const effect = (game.actors?.getName(actorName) as any)?.effects.get(id)
                    return {
                        source: effect?.system?.ilarisSource,
                        target: effect?.system?.ilarisModifiers?.[0]?.target,
                        selector: effect?.system?.ilarisModifiers?.[0]?.selector,
                        localStacking: Object.hasOwn(
                            effect?.system?.ilarisModifiers?.[0] ?? {},
                            'stacking',
                        ),
                    }
                },
                { actorName: ACTOR_NAME, id: effectId },
            ),
        ).toEqual({
            source: 'ordinary',
            target: 'probe',
            selector: {
                fertigkeit: ['Ehemalige Fertigkeit', 'Selbstbeherrschung'],
                talent: ['Zähigkeit'],
                situation: ['sozialesDuell'],
            },
            localStacking: false,
        })

        await closeOpenApplications(page)
        const reopened = await openEffectEditor()
        await reopened.locator('nav.sheet-tabs [data-tab="ilarisModifiers"]').click()
        const legacy = reopened.locator('.ilaris-selector-picker[data-selector-kind="fertigkeit"]')
        await expect(legacy.locator('.ilaris-selector-chip.unknown')).toContainText(
            'Ehemalige Fertigkeit',
        )
        await legacy.locator('.ilaris-selector-chip.unknown .ilaris-selector-remove').click()
        await expect(legacy.locator('input[type="hidden"]')).toHaveValue('Selbstbeherrschung')
        await reopened.locator('footer.form-footer button[type="submit"]').click()
        await page.waitForFunction(
            ({ actorName, id }) => {
                const effect = (game.actors?.getName(actorName) as any)?.effects.get(id)
                return (
                    effect?.system?.ilarisModifiers?.[0]?.selector?.fertigkeit?.join(',') ===
                    'Selbstbeherrschung'
                )
            },
            { actorName: ACTOR_NAME, id: effectId },
        )
    })
})
