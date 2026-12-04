/**
 * E2E-052 · DH* bonus spells
 * @spec openspec/changes/add-dh-bonus-spell-effects/specs/spell-pre-effect-data/spec.md
 * @scenario one selected Lied listener receives a timed DH* bonus without a zone
 * @spec openspec/changes/review-armed-effects-spheres-and-phase-timing/specs/physical-exertion-effects/spec.md
 * @scenario Corpofesso uses current DH* at completed owner phases while preserving counted phases
 */

import { expect, test, type Locator, type Page } from '@playwright/test'
import { E2E_BASELINE, assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    type ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    openActorSheet,
    openPreEffectsTab,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

const CASTER_NAME = E2E_BASELINE.actors.allCapabilities
const TARGET_NAME = E2E_BASELINE.actors.hero
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'

async function selectOneTarget(page: Page, spellDialog: Locator) {
    await expect(spellDialog.locator('[data-action="showNearby"]')).toBeVisible()
    await spellDialog.locator('[data-action="showNearby"]').click()
    const targetDialog = page.locator('.target-selection-dialog').last()
    await expect(targetDialog).toBeVisible()
    const targetRow = targetDialog
        .locator('.target-sel-row')
        .filter({ hasText: TARGET_NAME })
        .first()
    await expect(targetRow).toBeVisible()
    await targetRow.click()
    await targetDialog.locator('button.submit').click()
}

async function castOnTarget(page: Page, casterSheet: Locator, spellName: string) {
    await openSpellDialog(casterSheet, spellName)
    const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(spellDialog).toBeVisible()
    await selectOneTarget(page, spellDialog)
    // The random source is a fixture only; the cast itself uses the visible roll control.
    await page.evaluate(() => {
        ;(CONFIG.Dice as any).randomUniform = () => 0.01
    })
    const castButton = spellDialog.locator(
        '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
    )
    await expect(castButton).toBeVisible()
    await castButton.click()
}

async function effectForSpell(page: Page, spellName: string) {
    const handle = await page.waitForFunction(
        ({ actorName, name }) =>
            Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).find(
                (effect: any) => effect.flags?.ilaris?.spellName === name,
            )?.id,
        { actorName: TARGET_NAME, name: spellName },
    )
    return (await handle.jsonValue()) as string
}

async function targetState(page: Page, corpofessoId: string, liedId: string) {
    return page.evaluate(
        ({ actorName, exertionId, buffId }) => {
            const actor = game.actors?.getName(actorName) as any
            const exertion = actor?.effects.get(exertionId)
            return {
                dh: Number(actor?.system.abgeleitete.dh),
                exhaustion: Number(actor?.system.gesundheit.erschoepfung),
                progress: exertion?.system?.ilarisPhysicalExertion?.progress,
                intervalSource: exertion?.system?.ilarisPhysicalExertion?.intervalSource,
                liedActive: Boolean(actor?.effects.get(buffId)),
            }
        },
        { actorName: TARGET_NAME, exertionId: corpofessoId, buffId: liedId },
    )
}

async function expiryPhaseState(
    page: Page,
    combatId: string,
    corpofessoId: string,
    liedId: string,
) {
    return page.evaluate(
        ({ combatId, actorName, exertionId, buffId }) => {
            const combat = game.combats?.get(combatId)
            const actor = game.actors?.getName(actorName) as any
            const buff = actor?.effects.get(buffId)
            const exertion = actor?.effects.get(exertionId)
            return {
                combatCurrent: combat?.current,
                combatPrevious: combat?.previous,
                dh: actor?.system.abgeleitete.dh,
                exhaustion: actor?.system.gesundheit.erschoepfung,
                progress: exertion?.system?.ilarisPhysicalExertion?.progress,
                buff: buff
                    ? {
                          remaining: buff.system?.ilarisTiming?.remaining,
                          disabled: buff.disabled,
                          isSuppressed: buff.isSuppressed,
                      }
                    : null,
            }
        },
        { combatId, actorName: TARGET_NAME, exertionId: corpofessoId, buffId: liedId },
    )
}

test('packed DH* spells cast on one listener and change Corpofesso’s live Encounter interval', async ({
    browser,
}, testInfo) => {
    const session = await createE2ESession(browser)
    const page = session.page
    const diagnostics: string[] = []
    page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text())
    })
    page.on('pageerror', (error) => diagnostics.push(error.stack || error.message))

    let casterSnapshot: ActorDefaultSnapshot | undefined
    let targetSnapshot: ActorDefaultSnapshot | undefined
    let targetEffectIdsBefore: string[] = []
    let targetSelectionSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | null =
        null
    let combatId = ''
    let tokenIds: string[] = []
    let priorActiveCombatIds: string[] = []
    let wasPaused = false

    try {
        await assertE2EBaseline(page)
        wasPaused = await page.evaluate(() => game.paused)
        await closeOpenApplications(page)
        await clearChatLog(page)
        casterSnapshot = await captureActorDefaultSnapshot(page, CASTER_NAME)
        targetSnapshot = await captureActorDefaultSnapshot(page, TARGET_NAME)
        targetEffectIdsBefore = await page.evaluate(
            (name) => game.actors?.getName(name)?.effects.map((effect: any) => effect.id) ?? [],
            TARGET_NAME,
        )
        await captureDiceRandomUniform(page)
        targetSelectionSetting = await enableTargetSelectionForTest(page)

        // Inspect the actual packed Items, then copy the two spells used below to the caster.
        // Corpofesso's MR gate is covered elsewhere; remove it from this temporary Item so
        // this case isolates the live interval without a second client.
        const packed = await page.evaluate(
            async ({ packId, casterName, targetName }) => {
                const caster = game.actors?.getName(casterName) as any
                const target = game.actors?.getName(targetName) as any
                const pack = game.packs?.get(packId)
                if (!caster || !target || !pack) throw new Error('DH*-E2E-Grundlage fehlt.')
                const names = [
                    'Movimento Dauerlauf',
                    'Movimento Dauerlauf (Tiergeist)',
                    'Weg des Windes',
                    'Lied des Wanderers',
                    'Corpofesso Gliederschmerz',
                ]
                const documents = await pack.getDocuments()
                const sources = names.map((name) =>
                    documents.find((entry: any) => entry.name === name),
                )
                if (sources.some((source) => !source))
                    throw new Error('Ein DH*-Zaubereintrag fehlt im gepackten Kompendium.')
                const [movimento, tiergeist, wind, lied, corpofesso] = sources as any[]
                const clone = (source: any, name: string) => {
                    const data = source.toObject()
                    delete data._id
                    data.name = name
                    return data
                }
                const corpofessoName = 'E2E Corpofesso DH-Quelle'
                const liedName = 'E2E Lied des Wanderers DH'
                const movimentoName = 'E2E Movimento Dauerlauf DH'
                const corpofessoItem = clone(corpofesso, corpofessoName)
                delete corpofessoItem.system.magicResistance
                await caster.createEmbeddedDocuments('Item', [
                    corpofessoItem,
                    clone(lied, liedName),
                    clone(movimento, movimentoName),
                ])
                await caster.update({ 'system.abgeleitete.asp_stern': 30 })
                return {
                    buffs: [movimento, tiergeist, wind, lied].map((item: any) => ({
                        name: item.name,
                        ziel: item.system.ziel,
                        duration: item.system.preEffects?.[0]?.baseDuration,
                        durationType: item.system.preEffects?.[0]?.durationType,
                        modifier: item.system.preEffects?.[0]?.ilarisModifiers?.[0],
                    })),
                    liedText: lied.system.text,
                    intervalSource:
                        corpofesso.system.preEffects?.[0]?.physicalExertion?.intervalSource,
                    corpofessoName,
                    liedName,
                    movimentoName,
                    initialDh: Number(target.system.abgeleitete.dh),
                    exhaustion: Number(target.system.gesundheit.erschoepfung),
                }
            },
            { packId: SPELL_PACK, casterName: CASTER_NAME, targetName: TARGET_NAME },
        )
        expect(packed.buffs.map((spell) => spell.duration)).toEqual([7680, 7680, 23040, 7680])
        for (const buff of packed.buffs) {
            expect(buff.durationType).toBe('ownerTurns')
            expect(buff.modifier).toMatchObject({
                operation: 'multiply',
                phase: 'prepare',
                target: 'dh',
                value: '2',
            })
        }
        expect(packed.buffs[3].ziel).toBe('Einzelperson')
        expect(packed.liedText).toMatch(/Spielleitung.*Zuhörer.*4 Schritt/)
        expect(packed.liedText).toMatch(/keine Zone/)
        expect(packed.intervalSource).toBe('system.abgeleitete.dh')
        expect(packed.initialDh).toBeGreaterThan(2)

        const fixture = await page.evaluate(
            async ({ targetName, casterName }) => {
                const target = game.actors?.getName(targetName)
                const caster = game.actors?.getName(casterName)
                const scene = canvas.scene as any
                if (!target || !caster || !scene) throw new Error('DH*-Encounter-Grundlage fehlt.')
                const paused = game.paused
                if (paused) await game.togglePause(false)
                const activeCombatIds = game.combats.contents
                    .filter((combat: any) => combat.active)
                    .map((combat: any) => combat.id)
                if (activeCombatIds.length)
                    await Combat.updateDocuments(
                        activeCombatIds.map((id: string) => ({ _id: id, active: false })),
                    )
                const grid = canvas.grid.size
                const tokens = await scene.createEmbeddedDocuments('Token', [
                    {
                        actorId: target.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + grid * 14,
                        y: canvas.dimensions.sceneY + grid * 14,
                    },
                    {
                        actorId: caster.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + grid * 15,
                        y: canvas.dimensions.sceneY + grid * 14,
                    },
                ])
                const targetToken = tokens.find((token: any) => token.actorId === target.id)
                const casterToken = tokens.find((token: any) => token.actorId === caster.id)
                if (!targetToken || !casterToken) throw new Error('DH*-Encounter-Token fehlen.')
                const combat = await Combat.create({
                    name: 'E2E DH*-Intervall',
                    scene: scene.id,
                    active: true,
                    round: 0,
                    turn: null,
                })
                await combat.createEmbeddedDocuments('Combatant', [
                    { tokenId: targetToken.id, initiative: 20 },
                    { tokenId: casterToken.id, initiative: 10 },
                ])
                ui.combat.viewed = combat
                ui.combat.render(true)
                return {
                    combatId: combat.id,
                    tokenIds: tokens.map((token: any) => token.id),
                    activeCombatIds,
                    paused,
                    regionCount: scene.regions.size,
                }
            },
            { targetName: TARGET_NAME, casterName: CASTER_NAME },
        )
        combatId = fixture.combatId
        tokenIds = fixture.tokenIds
        priorActiveCombatIds = fixture.activeCombatIds
        wasPaused = fixture.paused

        const casterSheet = await openActorSheet(page, CASTER_NAME)
        await castOnTarget(page, casterSheet, packed.corpofessoName)
        const corpofessoId = await effectForSpell(page, packed.corpofessoName)
        expect((await targetState(page, corpofessoId, '')).intervalSource).toBe(
            'system.abgeleitete.dh',
        )
        // Start near the threshold; only the progress setup is synthetic.
        await page.evaluate(
            async ({ actorName, effectId, progress }) => {
                const effect = game.actors?.getName(actorName)?.effects.get(effectId)
                if (!effect) throw new Error('Corpofesso-Effekt fehlt.')
                await effect.update({ 'system.ilarisPhysicalExertion.progress': progress })
            },
            { actorName: TARGET_NAME, effectId: corpofessoId, progress: packed.initialDh - 2 },
        )
        await closeOpenApplications(page)
        await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
        const controls = page.locator('#sidebar .combat-controls').last()
        const startCombat = controls.locator('button[data-action="startCombat"]')
        await expect(startCombat).toBeVisible()
        await startCombat.click()
        await expect
            .poll(() => targetState(page, corpofessoId, ''))
            .toMatchObject({
                dh: packed.initialDh,
                exhaustion: packed.exhaustion,
                progress: packed.initialDh - 2,
            })

        await closeOpenApplications(page)
        const freshCasterSheet = await openActorSheet(page, CASTER_NAME)
        await freshCasterSheet.locator('nav [data-tab="uebernatuerlich"]').click()
        const liedRow = freshCasterSheet
            .locator('section.tab.uebernatuerlich tbody tr')
            .filter({ hasText: packed.liedName })
            .first()
        await expect(liedRow).toBeVisible()
        await liedRow.locator('[data-action="ausklappView"]').click()
        const itemId = await liedRow
            .locator('[data-rolltype="magie_diag"]')
            .getAttribute('data-itemid')
        const ruleRow = freshCasterSheet.locator(`#ausklappen-view-${itemId}`)
        await expect(ruleRow).toContainText('Einzelperson')
        await expect(ruleRow).toContainText('keine Zone')
        await expect(ruleRow).toContainText('Gleichstand')
        await ruleRow.screenshot({ path: testInfo.outputPath('lied-visible-rule.png') })

        const ruleLayout = await ruleRow.evaluate((row) => {
            const cell = row.querySelector('.hero-expandable-row-cell')
            const description = cell?.querySelector('.hero-text-preformatted:last-child')
            const sheet = row.closest('.window-content')
            const tab = row.closest('section.tab.uebernatuerlich')
            const dimensions = (element: Element | null) =>
                element
                    ? { clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }
                    : null
            return {
                row: dimensions(row),
                cell: dimensions(cell ?? null),
                description: dimensions(description ?? null),
                sheet: dimensions(sheet),
                tab: dimensions(tab),
            }
        })
        const spellTab = freshCasterSheet.locator('section.tab.uebernatuerlich')
        if (ruleLayout.tab && ruleLayout.tab.scrollWidth > ruleLayout.tab.clientWidth) {
            const horizontalScroll = await spellTab.evaluate((element) => {
                element.scrollLeft = element.scrollWidth
                return element.scrollLeft
            })
            expect(horizontalScroll).toBeGreaterThan(0)
        }
        await ruleRow.screenshot({ path: testInfo.outputPath('lied-visible-rule-right.png') })

        await liedRow.locator('[data-action="itemEdit"]').click()
        const liedItemSheet = page
            .locator('.window-app, .application')
            .filter({
                hasText: packed.liedName,
            })
            .last()
        await expect(liedItemSheet).toBeVisible()
        const fullRuleText = liedItemSheet.locator('textarea[name="system.text"]')
        await expect(fullRuleText).toHaveValue(/keine Zone/)
        await expect(fullRuleText).toHaveValue(/Gleichstand/)
        await fullRuleText.scrollIntoViewIfNeeded()
        await fullRuleText.evaluate((textarea: HTMLTextAreaElement) => {
            textarea.scrollTop = textarea.scrollHeight / 2
        })
        await liedItemSheet.screenshot({
            path: testInfo.outputPath('lied-item-rule-note-start.png'),
        })
        await fullRuleText.evaluate((textarea: HTMLTextAreaElement) => {
            textarea.scrollTop = textarea.scrollHeight
        })
        await liedItemSheet.screenshot({ path: testInfo.outputPath('lied-item-rule-note-end.png') })
        await closeOpenApplications(page)
        const casterForLied = await openActorSheet(page, CASTER_NAME)

        await castOnTarget(page, casterForLied, packed.liedName)
        const liedId = await effectForSpell(page, packed.liedName)
        await expect
            .poll(() => targetState(page, corpofessoId, liedId))
            .toMatchObject({
                dh: packed.initialDh * 2,
                exhaustion: packed.exhaustion,
                progress: packed.initialDh - 2,
                liedActive: true,
            })
        const sceneAfterCast = await page.evaluate(() => ({
            regions: (canvas.scene as any).regions.size,
        }))
        expect(sceneAfterCast).toEqual({
            regions: fixture.regionCount,
        })
        await closeOpenApplications(page)
        const targetSheet = await openActorSheet(page, TARGET_NAME)
        const visibleDh = targetSheet.locator(
            '.icon-overlay-container:has(img[title="DH"]) .overlay-label',
        )
        await expect(visibleDh).toHaveText(String(packed.initialDh * 2))
        await targetSheet.screenshot({ path: testInfo.outputPath('lied-buffed-dh.png') })

        await closeOpenApplications(page)
        await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
        const nextTurn = controls.locator('button[data-action="nextTurn"]').last()
        await expect(nextTurn).toBeVisible()
        await nextTurn.click()
        await nextTurn.click()
        await expect
            .poll(() => targetState(page, corpofessoId, liedId))
            .toMatchObject({
                dh: packed.initialDh * 2,
                exhaustion: packed.exhaustion,
                progress: packed.initialDh - 1,
                liedActive: true,
            })

        // Two remaining completed owner phases keep Lied active through the
        // next target turn; it expires at the following target turn's end.
        await page.evaluate(
            async ({ actorName, effectId }) => {
                const effect = game.actors?.getName(actorName)?.effects.get(effectId)
                if (!effect) throw new Error('Lied-Effekt vor Ablauf fehlt.')
                await effect.update({ 'system.ilarisTiming.remaining': 2 })
            },
            { actorName: TARGET_NAME, effectId: liedId },
        )
        const expiryTrace = [await expiryPhaseState(page, combatId, corpofessoId, liedId)]
        await nextTurn.click()
        expiryTrace.push(await expiryPhaseState(page, combatId, corpofessoId, liedId))
        await nextTurn.click()
        expiryTrace.push(await expiryPhaseState(page, combatId, corpofessoId, liedId))
        await expect
            .poll(() => targetState(page, corpofessoId, liedId))
            .toMatchObject({
                dh: packed.initialDh * 2,
                exhaustion: packed.exhaustion,
                progress: packed.initialDh,
                liedActive: true,
            })
        await nextTurn.click()
        expiryTrace.push(await expiryPhaseState(page, combatId, corpofessoId, liedId))
        await expect
            .poll(() => targetState(page, corpofessoId, liedId))
            .toMatchObject({
                dh: packed.initialDh,
                exhaustion: packed.exhaustion,
                progress: packed.initialDh + 1,
                liedActive: false,
            })
        await nextTurn.click()
        expiryTrace.push(await expiryPhaseState(page, combatId, corpofessoId, liedId))
        await expect
            .poll(() => targetState(page, corpofessoId, liedId))
            .toMatchObject({
                dh: packed.initialDh,
                exhaustion: packed.exhaustion,
                progress: packed.initialDh + 1,
                liedActive: false,
            })
        await nextTurn.click()
        expiryTrace.push(await expiryPhaseState(page, combatId, corpofessoId, liedId))
        await testInfo.attach('dh-expiry-phase-trace', {
            body: JSON.stringify(expiryTrace, null, 2),
            contentType: 'application/json',
        })
        await expect
            .poll(() => targetState(page, corpofessoId, liedId))
            .toMatchObject({
                dh: packed.initialDh,
                exhaustion: packed.exhaustion + 1,
                progress: 0,
                liedActive: false,
            })
        await closeOpenApplications(page)
        const movimentoCasterSheet = await openActorSheet(page, CASTER_NAME)
        await castOnTarget(page, movimentoCasterSheet, packed.movimentoName)
        const movimentoId = await effectForSpell(page, packed.movimentoName)
        await expect
            .poll(() => targetState(page, corpofessoId, liedId))
            .toMatchObject({
                dh: packed.initialDh * 2,
                exhaustion: packed.exhaustion + 1,
                progress: 0,
            })
        expect(
            await page.evaluate(
                ({ actorName, id }) =>
                    game.actors?.getName(actorName)?.effects.get(id)?.system?.ilarisTiming
                        ?.remaining,
                { actorName: TARGET_NAME, id: movimentoId },
            ),
        ).toBe(7680)
        expect(
            diagnostics.filter(
                (message) => message !== 'Waffeneigenschaft "Test" not found - skipping',
            ),
        ).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'DH* Encounter and Tokens',
                run: () =>
                    page.evaluate(
                        async ({ ownedCombatId, ownedTokenIds, activeIds, paused }) => {
                            const combat = game.combats?.get(ownedCombatId)
                            if (combat) await combat.delete()
                            const scene = canvas.scene as any
                            const existing = ownedTokenIds.filter((id: string) =>
                                scene?.tokens.get(id),
                            )
                            if (existing.length)
                                await scene.deleteEmbeddedDocuments('Token', existing)
                            if (activeIds.length)
                                await Combat.updateDocuments(
                                    activeIds.map((id: string) => ({ _id: id, active: true })),
                                )
                            if (game.paused !== paused) await game.togglePause(paused)
                        },
                        {
                            ownedCombatId: combatId,
                            ownedTokenIds: tokenIds,
                            activeIds: priorActiveCombatIds,
                            paused: wasPaused,
                        },
                    ),
            },
            {
                name: 'DH* target effects',
                run: () =>
                    page.evaluate(
                        async ({ name, baselineIds }) => {
                            const actor = game.actors?.getName(name)
                            if (!actor) throw new Error('DH*-Ziel fehlt bei Bereinigung.')
                            const ownedIds = actor.effects
                                .map((effect: any) => effect.id)
                                .filter((id: string) => !baselineIds.includes(id))
                            if (ownedIds.length)
                                await actor.deleteEmbeddedDocuments('ActiveEffect', ownedIds)
                        },
                        { name: TARGET_NAME, baselineIds: targetEffectIdsBefore },
                    ),
            },
            {
                name: 'DH* target source',
                run: () =>
                    targetSnapshot
                        ? restoreActorFromDefaultSnapshot(page, targetSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'DH* caster source and Items',
                run: () =>
                    casterSnapshot
                        ? restoreActorFromDefaultSnapshot(page, casterSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'target selection setting',
                run: () =>
                    targetSelectionSetting
                        ? restoreFoundrySetting(page, targetSelectionSetting)
                        : Promise.resolve(),
            },
            { name: 'dice source', run: () => restoreDiceRandomUniform(page) },
            { name: 'chat log', run: () => clearChatLog(page) },
            { name: 'canonical E2E baseline', run: () => assertE2EBaseline(page) },
            { name: 'GM session', run: () => session.close() },
        ])
    }
})

test('DH* factor and live interval source remain editable after closing the Pre-Effect sheet', async ({
    browser,
}, testInfo) => {
    const session = await createE2ESession(browser)
    const page = session.page
    const diagnostics: string[] = []
    page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text())
    })
    page.on('pageerror', (error) => diagnostics.push(error.stack || error.message))
    let itemId = ''
    const itemName = 'E2E DH*-Pre-Effect-Editor'

    try {
        await assertE2EBaseline(page)
        await closeOpenApplications(page)
        itemId = await page.evaluate(
            async ({ packId, name }) => {
                const sources = await game.packs?.get(packId)?.getDocuments()
                const corpofesso = sources?.find(
                    (item: any) => item.name === 'Corpofesso Gliederschmerz',
                ) as any
                const movimento = sources?.find(
                    (item: any) => item.name === 'Movimento Dauerlauf',
                ) as any
                if (!corpofesso || !movimento)
                    throw new Error('DH*-Editor-Quellen fehlen im Kompendium.')
                const temporary = corpofesso.toObject()
                delete temporary._id
                temporary.name = name
                temporary.system.preEffects[0].ilarisModifiers = foundry.utils.deepClone(
                    movimento.system.preEffects[0].ilarisModifiers,
                )
                const [created] = await Item.createDocuments([temporary])
                if (!created?.id) throw new Error('DH*-Editor-Item wurde nicht angelegt.')
                return created.id as string
            },
            { packId: SPELL_PACK, name: itemName },
        )

        const openItemSheet = async () => {
            await page.evaluate((id) => {
                const item = game.items.get(id)
                if (!item?.sheet) throw new Error('DH*-Editor-Item fehlt.')
                item.sheet.render(true)
            }, itemId)
            const window = page
                .locator('.window-app, .application')
                .filter({ hasText: itemName })
                .last()
            await expect(window).toBeVisible()
            await openPreEffectsTab(window)
            const firstCard = window.locator('.pre-effects-list .pre-effect-card').first()
            const accordion = firstCard.locator('.pre-effect-accordion')
            if ((await accordion.getAttribute('open')) === null)
                await accordion.locator('> summary').click()
            return window
        }
        const expandPhysicalExertionAdvanced = async (card: Locator) => {
            const advanced = card.locator('.physical-exertion-section details.authoring-advanced')
            await expect(advanced).toHaveCount(1)
            if ((await advanced.getAttribute('open')) === null)
                await advanced.locator('> summary').click()
        }

        const itemWindow = await openItemSheet()
        const card = itemWindow.locator('.pre-effects-list .pre-effect-card').first()
        await expect(card).toBeVisible()
        const modifier = card.locator('.ilaris-modifier-card').first()
        await expect(modifier).toBeVisible()
        const target = modifier.locator('select[name$=".target"]')
        await expect(target).toHaveValue('dh')
        const optionOrder = await target
            .locator('option')
            .evaluateAll((options) => options.map((option: any) => option.value))
        expect(optionOrder.indexOf('dh')).toBe(optionOrder.indexOf('gs') + 1)
        await expect(modifier.locator('select[name$=".operation"]')).toHaveValue('multiply')
        await expect(modifier.locator('input[name$=".maechtigIncrement"]')).toHaveValue('1')
        await expect(modifier.locator('input[name$=".maechtigEvery"]')).toHaveValue('2')
        await expect(modifier.locator('input[name$=".maechtigMaxFactor"]')).toHaveValue('4')
        const stepFieldsFollowMaechtig = await modifier.evaluate((element) => {
            const fields = [
                '.maechtigFactor',
                '.maechtigIncrement',
                '.maechtigEvery',
                '.maechtigMaxFactor',
            ].map((suffix) => element.querySelector(`[name$="${suffix}"]`))
            return fields.every(
                (field, index) =>
                    field &&
                    (index === 0 ||
                        Boolean(
                            fields[index - 1]?.compareDocumentPosition(field) &
                            Node.DOCUMENT_POSITION_FOLLOWING,
                        )),
            )
        })
        expect(stepFieldsFollowMaechtig).toBe(true)
        await expandPhysicalExertionAdvanced(card)
        const source = card.locator('input[name$="physicalExertion.intervalSource"]')
        await expect(source).toBeVisible()
        await expect(source).toHaveValue('system.abgeleitete.dh')
        const sourceLayout = await source.evaluate((input) => {
            const inputBounds = input.getBoundingClientRect()
            const hintBounds = input.parentElement?.querySelector('.hint')?.getBoundingClientRect()
            const sectionBounds = input
                .closest('.physical-exertion-section')
                ?.getBoundingClientRect()
            return {
                inputWidth: inputBounds.width,
                hintBelowInput: Boolean(hintBounds && hintBounds.top >= inputBounds.bottom),
                withinSection: Boolean(sectionBounds && inputBounds.right <= sectionBounds.right),
            }
        })
        expect(sourceLayout.inputWidth).toBeGreaterThan(200)
        expect(sourceLayout.hintBelowInput).toBe(true)
        expect(sourceLayout.withinSection).toBe(true)

        await modifier.locator('input[name$=".maechtigIncrement"]').fill('1.5')
        await modifier.locator('input[name$=".maechtigIncrement"]').dispatchEvent('change')
        const refreshedAccordion = card.locator('.pre-effect-accordion')
        if ((await refreshedAccordion.getAttribute('open')) === null)
            await refreshedAccordion.locator('> summary').click()
        await expandPhysicalExertionAdvanced(card)
        await expect(source).toBeVisible()
        await source.fill('system.attribute.MU.wert')
        await source.dispatchEvent('change')
        await expect
            .poll(() =>
                page.evaluate((id) => {
                    const effect = (game.items.get(id) as any)?.system.preEffects?.[0]
                    return {
                        increment: Number(effect?.ilarisModifiers?.[0]?.maechtigIncrement),
                        intervalSource: effect?.physicalExertion?.intervalSource,
                    }
                }, itemId),
            )
            .toEqual({ increment: 1.5, intervalSource: 'system.attribute.MU.wert' })
        const savedAccordion = card.locator('.pre-effect-accordion')
        if ((await savedAccordion.getAttribute('open')) === null)
            await savedAccordion.locator('> summary').click()
        await expandPhysicalExertionAdvanced(card)
        await expect(card.locator('.ilaris-modifier-card').first()).toBeVisible()
        await expect(card.locator('input[name$="physicalExertion.intervalSource"]')).toBeVisible()
        await card.locator('select[name$=".target"]').first().scrollIntoViewIfNeeded()
        await itemWindow.screenshot({ path: testInfo.outputPath('dh-pre-effect-modifier.png') })
        await source.scrollIntoViewIfNeeded()
        await itemWindow.screenshot({ path: testInfo.outputPath('dh-pre-effect-interval.png') })
        await page.evaluate((id) => game.items.get(id)?.sheet?.close(), itemId)
        await expect(itemWindow).toBeHidden()

        const reopened = await openItemSheet()
        const reopenedCard = reopened.locator('.pre-effects-list .pre-effect-card').first()
        await expandPhysicalExertionAdvanced(reopenedCard)
        const reopenedModifier = reopenedCard.locator('.ilaris-modifier-card').first()
        await expect(reopenedModifier.locator('select[name$=".target"]')).toHaveValue('dh')
        await expect(reopenedModifier.locator('input[name$=".maechtigIncrement"]')).toHaveValue(
            '1.5',
        )
        await expect(reopenedModifier.locator('input[name$=".maechtigEvery"]')).toHaveValue('2')
        await expect(reopenedModifier.locator('input[name$=".maechtigMaxFactor"]')).toHaveValue('4')
        await expect(
            reopenedCard.locator('input[name$="physicalExertion.intervalSource"]'),
        ).toHaveValue('system.attribute.MU.wert')
        expect(diagnostics).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'temporary DH* editor Item',
                run: () =>
                    itemId
                        ? page.evaluate((id) => game.items.get(id)?.delete(), itemId)
                        : Promise.resolve(),
            },
            { name: 'canonical E2E baseline', run: () => assertE2EBaseline(page) },
            { name: 'GM session', run: () => session.close() },
        ])
    }
})
