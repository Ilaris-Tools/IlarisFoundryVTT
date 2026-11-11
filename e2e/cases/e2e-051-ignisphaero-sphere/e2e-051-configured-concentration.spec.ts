/** Visible spell damage exercises each configured concentration check. */
import { expect, test, type Page } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    createE2ESession,
    loginAndJoinWorld,
    foundryConfig,
    openActorSheet,
    openSpellDialog,
    enableTargetSelectionForTest,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

for (const mode of ['default', 'skill', 'owned', 'unowned', 'missing', 'no-gm'] as const) {
    test(`spell damage uses ${mode} concentration check`, async ({ browser }, testInfo) => {
        test.setTimeout(120000)
        const session = await createE2ESession(browser)
        let gm = session.page
        let gmDisconnected = false
        let reconnectedGMPage: Page | undefined
        const playerContext = await browser.newContext()
        const player = await playerContext.newPage()
        const diagnostics: string[] = []
        const addDiagnostics = (page: Page, label: string) => {
            page.on('pageerror', (error) => diagnostics.push(`${label}: ${error.message}`))
            page.on('console', (message) => {
                if (['warning', 'error'].includes(message.type()))
                    diagnostics.push(`${label}: ${message.text()}`)
            })
        }
        for (const [label, page] of [
            ['GM', gm],
            ['player', player],
        ] as const) {
            addDiagnostics(page, label)
        }
        let setting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
        let previousCheck: unknown
        let fixture:
            | {
                  targetId: string
                  effectId: string
                  woundsBefore: number
                  actorIds: string[]
                  tokenIds: string[]
                  messageIds: string[]
              }
            | undefined
        let concentrationMessageIdsBefore: string[] = []
        const reconnectGM = async () => {
            if (!gmDisconnected) return
            await expect
                .poll(
                    () =>
                        player.evaluate(
                            () =>
                                !Array.from(game.users).some(
                                    (user: any) => user.isGM && user.active,
                                ),
                        ),
                    { timeout: 30000 },
                )
                .toBe(true)
            const page = await browser.newPage()
            addDiagnostics(page, 'GM reconnect')
            gm = page
            reconnectedGMPage = page
            try {
                await loginAndJoinWorld(page, foundryConfig)
            } catch (error) {
                if (
                    !setting ||
                    !String(error).includes('useTargetSelection: expected false, received true')
                )
                    throw error
                await restoreFoundrySetting(page, setting)
                await assertE2EBaseline(page)
            }
            gmDisconnected = false
        }
        try {
            await assertE2EBaseline(gm)
            previousCheck = await gm.evaluate(() =>
                game.settings.get('Ilaris', 'defaultConcentrationCheck'),
            )
            await loginAndJoinWorld(player, { ...foundryConfig, username: 'e2e-player' })
            setting = await enableTargetSelectionForTest(gm)
            fixture = await gm.evaluate(async (mode) => {
                const casterSource = game.actors.getName('HatAlles') as any
                const targetSource = game.actors.getName('Testlauf-Held') as any
                const user = game.users.getName('e2e-player') as any
                const scene = canvas.scene as any
                const baseToken = casterSource?.getActiveTokens()[0]?.document
                const pack = game.packs.get('Ilaris.fertigkeiten-und-talente') as any
                const entries = await pack?.getDocuments()
                const skill = entries?.find(
                    (item: any) => item.type === 'fertigkeit' && item.name === 'Selbstbeherrschung',
                )
                const talent = entries?.find(
                    (item: any) => item.type === 'talent' && item.name === 'Zähigkeit',
                )
                const willpower = entries?.find(
                    (item: any) => item.type === 'talent' && item.name === 'Willenskraft',
                )
                const spell = (
                    await game.packs.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
                )?.find((item: any) => item.name === 'Fulminictus Donnerkeil') as any
                if (
                    !casterSource ||
                    !targetSource ||
                    !user ||
                    !scene ||
                    !baseToken ||
                    !skill ||
                    !talent ||
                    !willpower ||
                    !spell
                )
                    throw new Error('Missing concentration E2E baseline')
                const cleanup = {
                    actorIds: [] as string[],
                    tokenIds: [] as string[],
                    messageIds: [] as string[],
                    hook: 0,
                }
                ;(window as any).__configuredCheckCleanup = cleanup
                cleanup.hook = Hooks.on('createChatMessage', (message: any) =>
                    cleanup.messageIds.push(message.id),
                )
                const casterData = casterSource.toObject()
                delete casterData._id
                casterData.name = 'E2E Konzentration Angreifer'
                casterData.ownership = { default: 0, [user.id]: 3 }
                casterData.items = casterData.items.filter(
                    (item: any) => !['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type),
                )
                const caster = (await Actor.create(casterData)) as any
                cleanup.actorIds.push(caster.id)
                await caster.update({ 'system.abgeleitete.asp_stern': 50 })
                const targetData = targetSource.toObject()
                delete targetData._id
                targetData.name = 'E2E Konzentration Ziel'
                targetData.ownership =
                    mode === 'no-gm' ? { default: 0, [user.id]: 3 } : { default: 0 }
                targetData.items = targetData.items.filter(
                    (item: any) =>
                        !['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type) &&
                        !(
                            item.type === 'talent' &&
                            ['Willenskraft', 'Zähigkeit'].includes(item.name)
                        ),
                )
                const target = (await Actor.create(targetData)) as any
                cleanup.actorIds.push(target.id)
                if (mode === 'default' || mode === 'owned') {
                    const data = (mode === 'default' ? willpower : talent).toObject()
                    delete data._id
                    await target.createEmbeddedDocuments('Item', [data])
                }
                const spellData = spell.toObject()
                delete spellData._id
                spellData.system.preEffects[0].changes[0].damageType = 'PROFAN'
                await caster.createEmbeddedDocuments('Item', [spellData])
                const tokens = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: caster.name,
                        actorId: caster.id,
                        actorLink: true,
                        x: baseToken.x + canvas.grid.size * 3,
                        y: baseToken.y,
                    },
                    {
                        name: target.name,
                        actorId: target.id,
                        actorLink: true,
                        x: baseToken.x + canvas.grid.size * 4,
                        y: baseToken.y,
                    },
                ])
                cleanup.tokenIds.push(...tokens.map((token: any) => token.id))
                const [effect] = await target.createEmbeddedDocuments('ActiveEffect', [
                    {
                        name: 'E2E konfigurierte Konzentration',
                        disabled: false,
                        flags: {
                            ilaris: {
                                concentration: {
                                    casterUuid: target.uuid,
                                    applicationId: foundry.utils.randomID(),
                                },
                            },
                        },
                    },
                ])
                const choice =
                    mode === 'default'
                        ? ''
                        : mode === 'skill'
                          ? skill.uuid
                          : mode === 'missing' || mode === 'no-gm'
                            ? 'Compendium.Ilaris.missing.invalid'
                            : talent.uuid
                await game.settings.set('Ilaris', 'defaultConcentrationCheck', choice)
                const prepared = target.profan.fertigkeiten.find(
                    (entry: any) => entry.name === 'Selbstbeherrschung',
                )
                if (!prepared) throw new Error('Target lacks Selbstbeherrschung')
                return {
                    targetId: target.id,
                    effectId: effect.id,
                    woundsBefore: Number(target.system.gesundheit.wunden),
                    actorIds: [...cleanup.actorIds],
                    tokenIds: [...cleanup.tokenIds],
                    messageIds: [...cleanup.messageIds],
                }
            }, mode)
            const activeFixture = fixture
            if (!activeFixture) throw new Error('Concentration fixture setup failed')
            await player.evaluate(() => {
                CONFIG.Dice.randomUniform = () => 0.01
            })
            if (mode === 'no-gm') {
                concentrationMessageIdsBefore = await player.evaluate(() =>
                    game.messages.contents
                        .filter((message: any) =>
                            /Widerstandsprobe: .*\(gegen Konzentration\)/.test(
                                String(message.flavor ?? ''),
                            ),
                        )
                        .map((message: any) => message.id),
                )
                await player.evaluate(() => {
                    const tracker = { ids: [] as string[], hook: 0 }
                    tracker.hook = Hooks.on('createChatMessage', (message: any) =>
                        tracker.ids.push(message.id),
                    )
                    ;(window as any).__noActiveGMCleanup = tracker
                    return tracker.hook
                })
                await gm.close()
                gmDisconnected = true
                await expect
                    .poll(
                        () =>
                            player.evaluate(
                                () =>
                                    !Array.from(game.users).some(
                                        (user: any) => user.isGM && user.active,
                                    ),
                            ),
                        { timeout: 30000 },
                    )
                    .toBe(true)
            }
            const sheet = await openActorSheet(player, 'E2E Konzentration Angreifer')
            await openSpellDialog(sheet, 'Fulminictus Donnerkeil')
            const dialog = player.locator('.application.uebernatuerlich-dialog').last()
            await expect(dialog).toBeVisible()
            await dialog.locator('button[data-action="showNearby"]').click()
            const targets = player.locator('.target-selection-dialog').last()
            await expect(targets).toBeVisible()
            await targets
                .locator('.target-sel-row')
                .filter({ hasText: 'E2E Konzentration Ziel' })
                .first()
                .click()
            await targets.locator('button.submit').click()
            await dialog.locator('input[id^="modifikator-"]').fill('100')
            await dialog
                .locator(
                    '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
                )
                .click()
            if (mode === 'no-gm') {
                const warning = player.locator('#notifications .notification.warning').last()
                await expect(warning).toContainText(
                    'Nicht verfügbare Auswahl (Compendium.Ilaris.missing.invalid) ist nicht verfügbar.',
                )
                await expect(warning).toContainText(
                    'Ohne aktive Spielleitung wurde die Konzentrationsprobe nicht gewürfelt; sie muss manuell abgewickelt werden.',
                )
                await expect(player.locator('.application.ilaris.fertigkeit-dialog')).toHaveCount(0)
                expect(
                    await player.evaluate(
                        ({ targetId, effectId }) =>
                            Boolean(game.actors.get(targetId)?.effects.get(effectId)),
                        activeFixture,
                    ),
                ).toBe(true)
                const concentrationMessageIdsAfter = await player.evaluate(() =>
                    game.messages.contents
                        .filter((message: any) =>
                            /Widerstandsprobe: .*\(gegen Konzentration\)/.test(
                                String(message.flavor ?? ''),
                            ),
                        )
                        .map((message: any) => message.id),
                )
                expect(concentrationMessageIdsAfter).toEqual(concentrationMessageIdsBefore)
                await warning.screenshot({ path: testInfo.outputPath('no-active-gm-warning.png') })
                const expectedWarning =
                    'Nicht verfügbare Auswahl (Compendium.Ilaris.missing.invalid) ist nicht verfügbar. Ohne aktive Spielleitung wurde die Konzentrationsprobe nicht gewürfelt; sie muss manuell abgewickelt werden.'
                expect(diagnostics).toEqual([`player: ${expectedWarning} `])
                await reconnectGM()
                return
            }
            if (mode === 'missing') {
                const fallback = gm
                    .locator('.application')
                    .filter({ has: gm.locator('input[name="pw"]') })
                    .last()
                await expect(fallback).toBeVisible({ timeout: 30000 })
                await expect(fallback).toContainText('Nicht verfügbare Auswahl')
                await fallback.screenshot({ path: testInfo.outputPath('missing-fallback.png') })
                await fallback.locator('input[name="pw"]').fill('-100')
                await fallback.getByRole('button', { name: 'Probe öffnen' }).click()
            }
            const check = gm.locator('.application.ilaris.fertigkeit-dialog').last()
            await expect(check).toBeVisible({ timeout: 30000 })
            const expectedName =
                mode === 'default'
                    ? 'Willenskraft'
                    : mode === 'skill'
                      ? 'Selbstbeherrschung'
                      : mode === 'missing'
                        ? 'Nicht verfügbare Auswahl'
                        : 'Zähigkeit'
            await expect(check).toContainText(expectedName)
            const state = await gm.evaluate((id) => {
                const actor = game.actors.get(id) as any
                const skill = actor.profan.fertigkeiten.find(
                    (entry: any) => entry.name === 'Selbstbeherrschung',
                )
                return {
                    wounds: Number(actor.system.gesundheit.wunden),
                    pw: skill.system.pw,
                    pwt: skill.system.pwt,
                }
            }, activeFixture.targetId)
            const base = check.locator('.modifier-item.base-value')
            const usesTalent = mode === 'owned' || mode === 'default'
            await expect(base).toContainText(usesTalent ? 'Basis PW(T)' : 'Basis PW')
            await expect(base).toContainText(
                String(mode === 'missing' ? -100 : usesTalent ? state.pwt : state.pw),
            )
            await expect(check.locator('.modifier-item.difficulty')).toContainText(
                String(16 + 4 * (state.wounds - activeFixture.woundsBefore)),
            )
            await check.screenshot({ path: testInfo.outputPath('concentration-check.png') })
            await gm.evaluate(() => {
                CONFIG.Dice.randomUniform = () => 0.99
            })
            await check.locator('[data-action="previewClick"]').click()
            await expect
                .poll(() =>
                    gm.evaluate(
                        ({ targetId, effectId }) =>
                            Boolean(game.actors.get(targetId)?.effects.get(effectId)),
                        activeFixture,
                    ),
                )
                .toBe(mode !== 'missing')
            expect(diagnostics).toEqual([])
        } finally {
            await runE2ECleanups([
                { name: 'reconnect GM', run: reconnectGM },
                {
                    name: 'owned documents',
                    run: async () => {
                        const extraMessageIds =
                            mode === 'no-gm'
                                ? await player.evaluate(() => {
                                      const tracker = (window as any).__noActiveGMCleanup
                                      if (!tracker) return []
                                      Hooks.off('createChatMessage', tracker.hook)
                                      return tracker.ids as string[]
                                  })
                                : []
                        const fallback =
                            mode === 'no-gm' && fixture
                                ? {
                                      actorIds: fixture.actorIds,
                                      tokenIds: fixture.tokenIds,
                                      messageIds: fixture.messageIds,
                                  }
                                : null
                        await gm.evaluate(
                            async ({ fallback, extraMessageIds }) => {
                                const data = (window as any).__configuredCheckCleanup ?? fallback
                                if (!data) return
                                if (data.hook) Hooks.off('createChatMessage', data.hook)
                                const tokens = data.tokenIds.filter((id: string) =>
                                    canvas.scene?.tokens.get(id),
                                )
                                if (tokens.length)
                                    await canvas.scene?.deleteEmbeddedDocuments('Token', tokens)
                                const actors = data.actorIds.filter((id: string) =>
                                    game.actors.get(id),
                                )
                                if (actors.length) await Actor.deleteDocuments(actors)
                                const messages = Array.from(
                                    new Set([...data.messageIds, ...extraMessageIds]),
                                ).filter((id: string) => game.messages.get(id))
                                if (messages.length) await ChatMessage.deleteDocuments(messages)
                                delete (window as any).__configuredCheckCleanup
                            },
                            { fallback, extraMessageIds },
                        )
                    },
                },
                {
                    name: 'concentration setting',
                    run: () =>
                        previousCheck === undefined
                            ? Promise.resolve()
                            : gm.evaluate(
                                  (value) =>
                                      game.settings.set(
                                          'Ilaris',
                                          'defaultConcentrationCheck',
                                          value,
                                      ),
                                  previousCheck,
                              ),
                },
                {
                    name: 'target setting',
                    run: () => (setting ? restoreFoundrySetting(gm, setting) : Promise.resolve()),
                },
                { name: 'baseline', run: () => assertE2EBaseline(gm) },
                { name: 'player session', run: () => playerContext.close() },
                { name: 'GM session', run: () => session.close() },
                {
                    name: 'reconnected GM session',
                    run: () => reconnectedGMPage?.close() ?? Promise.resolve(),
                },
            ])
        }
    })
}
