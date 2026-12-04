/**
 * E2E-058 · Representative authored spell data from the current beta.
 *
 * @spec openspec/changes/author-feasible-spell-liturgy-pre-effects/specs/spell-pre-effect-data/spec.md
 * The cast, choice, target, Item selection, and Region placement use visible controls.
 * Document APIs below only prepare and inspect the published E2E fixture.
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
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

const CASTER = E2E_BASELINE.actors.allCapabilities
const TARGET = E2E_BASELINE.actors.hero
const PACK = 'Ilaris.zauberspruche-und-rituale'
const LITURGY_PACK = 'Ilaris.liturgien-und-mirakel'

const SOURCES = {
    attributo: 'Eez4aStXBRDyv7w4',
    tiergeist: 'wOgQVikKBkL7190O',
    bannbaladin: 'oclctTdt0hdHnREI',
    aerofugo: 'AHKVpJV10EfGqeAZ',
    solidirid: 'oAbKn1F6gSBBSHxd',
    igniplano: 'NMTjp55Aagh1WCgk',
    brazoragh: 'ap7DIMYTNnDQ04Rh',
    rondrasArmor: 'XlW6QpMRysAhYJZs',
} as const

async function importSpell(page: Page, sourceId: string, name: string, packId = PACK) {
    return page.evaluate(
        async ({ actorName, packId, id, itemName }) => {
            const actor = game.actors?.getName(actorName) as any
            const source = (await game.packs?.get(packId)?.getDocument(id)) as any
            if (!actor || !source) throw new Error(`E2E source missing: ${id}`)
            const data = source.toObject()
            delete data._id
            data.name = itemName
            const [item] = await actor.createEmbeddedDocuments('Item', [data])
            return { id: item.id as string, uuid: item.uuid as string }
        },
        { actorName: CASTER, packId, id: sourceId, itemName: name },
    )
}

async function openCast(page: Page, spellName: string) {
    const sheet = await openActorSheet(page, CASTER)
    await openSpellDialog(sheet, spellName)
    const dialog = page.locator('.application.uebernatuerlich-dialog').last()
    await expect(dialog).toBeVisible({ timeout: 15000 })
    return { sheet, dialog }
}

async function chooseTarget(page: Page, dialog: Locator, actorName: string) {
    await dialog.locator('[data-action="showNearby"]').click()
    const selector = page.locator('.target-selection-dialog').last()
    await expect(selector).toBeVisible()
    await selector.locator('.target-sel-row').filter({ hasText: actorName }).first().click()
    await selector.locator('button.submit').click()
}

async function cast(page: Page, dialog: Locator) {
    const messagesBefore = await page.evaluate(() => game.messages.contents.length)
    const button = dialog.locator(
        '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
    )
    await expect(button).toBeVisible()
    await button.click({ force: true })
    await page.waitForFunction((before) => game.messages.contents.length > before, messagesBefore, {
        timeout: 20000,
    })
}

async function setPowerfulMagic(dialog: Locator, stages: number) {
    await dialog.locator('.maneuver-header').click()
    const maneuver = dialog.locator('.maneuver-item').filter({ hasText: 'Mächtige Magie' }).first()
    await expect(maneuver).toBeVisible()
    const input = maneuver.locator('input[type="number"]')
    await input.fill(String(stages))
    await input.press('Tab')
    await expect(input).toHaveValue(String(stages))
}

async function setEasyRoll(dialog: Locator) {
    const modifier = dialog.locator('input[id^="modifikator-"]')
    await modifier.fill('100')
    await modifier.dispatchEvent('change')
}

async function placeZoneNearCaster(page: Page, sheet: Locator, dialog: Locator) {
    await sheet.locator('.window-header button').last().click()
    await expect(sheet).toBeHidden()
    // Pan the caster into the uncovered strip left of the dialog. The player
    // still places the Region with a real canvas click on the caster Token.
    const casterScreen = await page.evaluate(async (actorName) => {
        const token = canvas.tokens?.placeables?.find(
            (entry: any) => entry.actor?.name === actorName,
        ) as any
        if (!token) throw new Error('HatAlles needs an active Scene Token.')
        const center = token.center
        await canvas.animatePan({ x: center.x + canvas.grid.size * 10, y: center.y })
        const point = canvas.stage.worldTransform.apply(center)
        return { x: point.x, y: point.y }
    }, CASTER)
    const box = await dialog.boundingBox()
    if (!box) throw new Error('The visible spell dialog has no bounds.')
    expect(casterScreen.x).toBeGreaterThan(100)
    expect(casterScreen.x).toBeLessThan(box.x - 10)
    await dialog.locator('button[data-action="placeZone"]').click()
    await page.waitForFunction(() => Boolean((canvas.regions as any)?._placementContext))
    await page.mouse.move(casterScreen.x, casterScreen.y)
    await page.mouse.click(casterScreen.x, casterScreen.y)
    await expect(dialog).toContainText('Zone platziert')
}

test.describe('E2E-058 · authored beta spell sources', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>>
    let casterSnapshot: ActorDefaultSnapshot | undefined
    let targetSnapshot: ActorDefaultSnapshot | undefined
    let targetSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
    let originalRegionIds: string[] | undefined
    let originalEffectIds: Record<string, string[]> | undefined
    let originalTargetIds: string[] | undefined
    let diagnostics: string[] = []

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('pageerror', (error) => diagnostics.push(error.stack || error.message))
        session.page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(message.text())
        })
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        const page = session.page
        await assertE2EBaseline(page)
        diagnostics = []
        casterSnapshot = undefined
        targetSnapshot = undefined
        targetSetting = undefined
        originalRegionIds = undefined
        originalEffectIds = undefined
        originalTargetIds = undefined
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page)
        casterSnapshot = await captureActorDefaultSnapshot(page, CASTER)
        targetSnapshot = await captureActorDefaultSnapshot(page, TARGET)
        originalEffectIds = await page.evaluate(
            (names) =>
                Object.fromEntries(
                    names.map((name) => [
                        name,
                        Array.from((game.actors?.getName(name) as any)?.effects ?? []).map(
                            (effect: any) => effect.id,
                        ),
                    ]),
                ),
            [CASTER, TARGET],
        )
        originalTargetIds = await page.evaluate(() => {
            const ids = Array.from(game.user.targets ?? []).map((token: any) => token.id)
            for (const token of game.user.targets ?? [])
                token.setTarget(false, { releaseOthers: false })
            return ids
        })
        originalRegionIds = await page.evaluate(() =>
            Array.from(canvas.scene?.regions ?? []).map((region: any) => region.id),
        )
        targetSetting = await enableTargetSelectionForTest(page)
        await page.evaluate(
            async ({ casterName, targetName }) => {
                const caster = game.actors?.getName(casterName) as any
                const target = game.actors?.getName(targetName) as any
                await caster.update({
                    'system.abgeleitete.asp_stern': 100,
                    'system.abgeleitete.kap_stern': 100,
                    'system.gesundheit.wunden': 0,
                })
                await target.update({ 'system.gesundheit.wunden': 0 })
                ;(CONFIG.Dice as any).randomUniform = () => 0.01
            },
            { casterName: CASTER, targetName: TARGET },
        )
        await clearChatLog(page)
    })

    test.afterEach(async () => {
        const page = session.page
        await runE2ECleanups([
            { name: 'close open applications', run: () => closeOpenApplications(page) },
            {
                name: 'remove effects created by this case',
                run: () =>
                    originalEffectIds
                        ? page.evaluate(async (prior) => {
                              for (const [actorName, ids] of Object.entries(prior)) {
                                  const actor = game.actors?.getName(actorName) as any
                                  if (!actor) throw new Error(`Missing cleanup actor: ${actorName}`)
                                  const created = Array.from(actor.effects)
                                      .map((effect: any) => effect.id)
                                      .filter((id: string) => !ids.includes(id))
                                  if (created.length)
                                      await actor.deleteEmbeddedDocuments('ActiveEffect', created)
                              }
                          }, originalEffectIds)
                        : Promise.resolve(),
            },
            {
                name: 'remove regions created by this case',
                run: () =>
                    originalRegionIds
                        ? page.evaluate(async (priorIds) => {
                              const scene = canvas.scene
                              const newIds = Array.from(scene?.regions ?? [])
                                  .map((region: any) => region.id)
                                  .filter((id: string) => !priorIds.includes(id))
                              if (newIds.length)
                                  await scene.deleteEmbeddedDocuments('Region', newIds)
                          }, originalRegionIds)
                        : Promise.resolve(),
            },
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'restore target actor',
                run: () =>
                    targetSnapshot
                        ? restoreActorFromDefaultSnapshot(page, targetSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'restore caster actor',
                run: () =>
                    casterSnapshot
                        ? restoreActorFromDefaultSnapshot(page, casterSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'restore target-selection setting',
                run: () =>
                    targetSetting ? restoreFoundrySetting(page, targetSetting) : Promise.resolve(),
            },
            {
                name: 'restore user token targets',
                run: () =>
                    originalTargetIds
                        ? page.evaluate((ids) => {
                              for (const token of game.user.targets ?? [])
                                  token.setTarget(false, { releaseOthers: false })
                              for (const id of ids)
                                  canvas.tokens?.get(id)?.setTarget(true, { releaseOthers: false })
                          }, originalTargetIds)
                        : Promise.resolve(),
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
        await expect(
            page.locator('#notifications .notification.error').filter({
                hasText: /Region .*does not exist/,
            }),
        ).toHaveCount(0)
    })

    for (const [sourceId, name] of [
        [SOURCES.attributo, 'E2E Attributo'],
        [SOURCES.tiergeist, 'E2E Attributo Tiergeist'],
    ]) {
        test(`${name}: MU choice and one Mächtige stage scale the applied roll bonuses`, async () => {
            const page = session.page
            await importSpell(page, sourceId, name)
            const { dialog } = await openCast(page, name)
            expect(diagnostics).toEqual([])
            const choice = dialog.locator('label.spell-modification-option:has(input[value="mu"])')
            await expect(choice).toBeVisible()
            await expect(dialog.locator('input.spell-modification[value="mu"]')).toBeChecked()
            await choice.click()
            await expect(dialog.locator('input.spell-modification[value="mu"]')).toBeChecked()
            expect(diagnostics).toEqual([])
            await chooseTarget(page, dialog, TARGET)
            expect(diagnostics).toEqual([])
            await setPowerfulMagic(dialog, 1)
            expect(diagnostics).toEqual([])
            await setEasyRoll(dialog)
            expect(diagnostics).toEqual([])
            await cast(page, dialog)
            await page.waitForFunction(
                ({ actorName, spellName }) =>
                    Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).some(
                        (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                    ),
                { actorName: TARGET, spellName: name },
            )
            const result = await page.evaluate(
                async ({ actorName, spellName }) => {
                    const actor = game.actors?.getName(actorName) as any
                    const effect = Array.from(actor.effects).find(
                        (entry: any) => entry.flags?.ilaris?.spellName === spellName,
                    ) as any
                    const { resolveIlarisModifiers } =
                        await import('/systems/Ilaris/scripts/effects/utils/ilaris-modifier-resolver.js')
                    return {
                        form: effect?.flags?.ilaris?.spellModificationId,
                        attribute: resolveIlarisModifiers({
                            actor,
                            phase: 'roll',
                            target: 'mu',
                            probeKind: 'attribut',
                            attributes: ['MU'],
                            stackingMode: 'ilaris',
                        }).value,
                        relatedSkill: resolveIlarisModifiers({
                            actor,
                            phase: 'roll',
                            target: 'probe',
                            probeKind: 'fertigkeit',
                            attributes: ['MU'],
                            stackingMode: 'ilaris',
                        }).value,
                        unrelatedSkill: resolveIlarisModifiers({
                            actor,
                            phase: 'roll',
                            target: 'probe',
                            probeKind: 'fertigkeit',
                            attributes: ['KL'],
                            stackingMode: 'ilaris',
                        }).value,
                        wrongProbeKind: resolveIlarisModifiers({
                            actor,
                            phase: 'roll',
                            target: 'probe',
                            probeKind: 'attribut',
                            attributes: ['MU'],
                            stackingMode: 'ilaris',
                        }).value,
                    }
                },
                { actorName: TARGET, spellName: name },
            )
            expect(result).toMatchObject({
                attribute: 4,
                relatedSkill: 2,
                unrelatedSkill: 0,
                wrongProbeKind: 0,
            })
            expect(diagnostics).toEqual([])
        })
    }

    test('Attributo rejects an attempted cast with no attribute choice', async () => {
        const page = session.page
        const name = 'E2E Attributo ohne Auswahl'
        const imported = await importSpell(page, SOURCES.attributo, name)
        // Attributo now configures MU as its default. Remove the default only
        // from this test-owned copy to exercise the still-required no-default path.
        await page.evaluate(
            async ({ actorName, id }) => {
                const item = (game.actors?.getName(actorName) as any).items.get(id)
                const groups = item.system.spellModificationGroups.map((group: any) => {
                    const { defaultFormId, ...rest } = group
                    return rest
                })
                await item.update({ 'system.spellModificationGroups': groups })
            },
            { actorName: CASTER, id: imported.id },
        )
        const { dialog } = await openCast(page, name)
        expect(diagnostics).toEqual([])
        await setEasyRoll(dialog)
        await dialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click({ force: true })
        await expect(
            page.locator('#notifications .notification').filter({
                hasText: 'Für Attribut muss genau eine Modifikation gewählt werden.',
            }),
        ).toBeVisible()
        const created = await page.evaluate(
            ({ actorName, spellName }) =>
                Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).filter(
                    (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                ).length,
            { actorName: CASTER, spellName: name },
        )
        expect(created).toBe(0)
        await expect(dialog).toBeVisible()
    })

    test('Rondras wundersame Rüstung applies its complete self RS bonus', async () => {
        const page = session.page
        const name = 'E2E Rondras Rüstung'
        await importSpell(page, SOURCES.rondrasArmor, name, LITURGY_PACK)
        const { dialog } = await openCast(page, name)
        await setEasyRoll(dialog)
        await cast(page, dialog)
        await page.waitForFunction(
            ({ actorName, spellName }) =>
                Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).some(
                    (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                ),
            { actorName: CASTER, spellName: name },
        )
        await closeOpenApplications(page)
        const sheet = await openActorSheet(page, CASTER)
        await sheet.locator('nav [data-tab="effekte"]').click()
        await expect(sheet.locator('section.tab.effekte')).toContainText(name)
        const bonus = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            const { resolveIlarisModifiers } =
                await import('/systems/Ilaris/scripts/effects/utils/ilaris-modifier-resolver.js')
            return resolveIlarisModifiers({
                actor,
                phase: 'prepare',
                target: 'rs',
                stackingMode: 'ilaris',
            }).value
        }, CASTER)
        expect(bonus).toBe(2)
        expect(diagnostics).toEqual([])
    })

    test('Bannbaladin creates a visible Actor marker for the selected person', async () => {
        const page = session.page
        const name = 'E2E Bannbaladin'
        await importSpell(page, SOURCES.bannbaladin, name)
        const { dialog } = await openCast(page, name)
        await chooseTarget(page, dialog, TARGET)
        await setEasyRoll(dialog)
        await cast(page, dialog)
        await page.waitForFunction(
            ({ actorName, spellName }) =>
                Array.from((game.actors?.getName(actorName) as any)?.effects ?? []).some(
                    (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                ),
            { actorName: TARGET, spellName: name },
        )
        await closeOpenApplications(page)
        const sheet = await openActorSheet(page, TARGET)
        await sheet.locator('nav [data-tab="effekte"]').click()
        await expect(sheet.locator('section.tab.effekte')).toContainText(name)
        const marker = await page.evaluate(
            ({ actorName, spellName }) => {
                const actor = game.actors?.getName(actorName) as any
                const effect = Array.from(actor.effects).find(
                    (entry: any) => entry.flags?.ilaris?.spellName === spellName,
                ) as any
                return {
                    remaining: effect?.system?.ilarisTiming?.remaining,
                    changes: effect?.changes,
                }
            },
            { actorName: TARGET, spellName: name },
        )
        expect(marker.remaining).toBe(960)
        expect(marker.changes).toEqual([])
        expect(diagnostics).toEqual([])
    })

    test('Aerofugo places its bounded partial Zone with four phases of duration', async () => {
        const page = session.page
        const name = 'E2E Aerofugo'
        const spell = await importSpell(page, SOURCES.aerofugo, name)
        const { sheet, dialog } = await openCast(page, name)
        await placeZoneNearCaster(page, sheet, dialog)
        await setEasyRoll(dialog)
        await cast(page, dialog)
        await page.waitForFunction(
            (uuid) =>
                Array.from(canvas.scene?.regions ?? []).some(
                    (region: any) => region.flags?.Ilaris?.zone?.spellUuid === uuid,
                ),
            spell.uuid,
        )
        const zone = await page.evaluate((uuid) => {
            const region = Array.from(canvas.scene?.regions ?? []).find(
                (entry: any) => entry.flags?.Ilaris?.zone?.spellUuid === uuid,
            ) as any
            return region?.flags?.Ilaris?.zone?.profile
        }, spell.uuid)
        expect(zone.shape).toBe('circle')
        expect(zone.distance).toBe(4)
        expect(zone.duration.remaining).toBe(4)
        expect(diagnostics).toEqual([])
    })

    test('Solidirid places a visible bridge marker without enforcing narrative rules', async () => {
        const page = session.page
        const name = 'E2E Solidirid'
        const spell = await importSpell(page, SOURCES.solidirid, name)
        const { sheet, dialog } = await openCast(page, name)
        await placeZoneNearCaster(page, sheet, dialog)
        await setEasyRoll(dialog)
        await cast(page, dialog)
        await page.waitForFunction(
            (uuid) =>
                Array.from(canvas.scene?.regions ?? []).some(
                    (region: any) => region.flags?.Ilaris?.zone?.spellUuid === uuid,
                ),
            spell.uuid,
        )
        await closeOpenApplications(page)
        const region = await page.evaluate((uuid) => {
            const entry = Array.from(canvas.scene?.regions ?? []).find(
                (candidate: any) => candidate.flags?.Ilaris?.zone?.spellUuid === uuid,
            ) as any
            return { profile: entry?.flags?.Ilaris?.zone?.profile, shapes: entry?.shapes }
        }, spell.uuid)
        expect(region.profile.shape).toBe('rectangle')
        expect(region.profile.distance).toBe(8)
        expect(region.profile.width).toBe(1)
        expect(region.profile.duration.remaining).toBe(64)
        expect(region.profile.trigger).toMatchObject({ triggerOnCreate: false, onEnter: false })
        expect(region.shapes.length).toBeGreaterThan(0)
        expect(diagnostics).toEqual([])
    })

    test('Igniplano applies direct fire damage inside its placed instant Zone', async () => {
        const page = session.page
        const name = 'E2E Igniplano'
        await importSpell(page, SOURCES.igniplano, name)
        const { sheet, dialog } = await openCast(page, name)
        await placeZoneNearCaster(page, sheet, dialog)
        await setEasyRoll(dialog)
        const woundsBefore = await page.evaluate(
            (name) => (game.actors?.getName(name) as any)?.system?.gesundheit?.wunden,
            CASTER,
        )
        await cast(page, dialog)
        await page.waitForFunction(
            ({ name, before }) =>
                Number((game.actors?.getName(name) as any)?.system?.gesundheit?.wunden) > before,
            { name: CASTER, before: woundsBefore },
            { timeout: 20000 },
        )
        const damageMessages = await page.evaluate(() =>
            game.messages.contents
                .filter((message: any) => /Schaden:\s*\d+/.test(message.content ?? ''))
                .map((message: any) => message.content),
        )
        expect(damageMessages.length).toBeGreaterThan(0)
        expect(diagnostics).toEqual([])
    })

    test('Brazoraghs Hieb enchants one selected owned weapon', async () => {
        const page = session.page
        const name = 'E2E Brazoraghs Hieb'
        await importSpell(page, SOURCES.brazoragh, name)
        const weapon = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            const source = actor?.items.find((item: any) => item.type === 'nahkampfwaffe')
            if (!source) throw new Error('HatAlles has no melee weapon template.')
            const data = source.toObject()
            delete data._id
            data.name = 'E2E Brazoragh Waffe'
            data.system.schadenstyp = 'PROFAN'
            data.system.schadenBonus = 0
            data.effects = []
            const [item] = await actor.createEmbeddedDocuments('Item', [data])
            return { id: item.id as string, name: item.name as string }
        }, CASTER)
        const { dialog } = await openCast(page, name)
        const beforeBound = await page.evaluate(
            (actorName) => (game.actors?.getName(actorName) as any).system.abgeleitete.gasp,
            CASTER,
        )
        await expect(dialog.locator('.item-target-selector')).toContainText('4 gAsP')
        const selector = dialog.locator('.item-target-selector select.item-target-source')
        await expect(selector).toBeVisible()
        await selector.selectOption({ label: weapon.name })
        await setPowerfulMagic(dialog, 1)
        await setEasyRoll(dialog)
        await cast(page, dialog)
        await page.waitForFunction(
            ({ actorName, itemId, spellName }) => {
                const item = (game.actors?.getName(actorName) as any)?.items.get(itemId)
                return Array.from(item?.effects ?? []).some(
                    (effect: any) => effect.flags?.ilaris?.spellName === spellName,
                )
            },
            { actorName: CASTER, itemId: weapon.id, spellName: name },
        )
        const result = await page.evaluate(
            ({ actorName, itemId }) => {
                const item = (game.actors?.getName(actorName) as any)?.items.get(itemId)
                return {
                    damageType: item?.system?.schadenstyp,
                    damageBonus: item?.system?.schadenBonus,
                    sourceBonus: item?.toObject().system.schadenBonus,
                    effectCount: item?.effects?.size,
                }
            },
            { actorName: CASTER, itemId: weapon.id },
        )
        expect(result).toMatchObject({
            damageType: 'MAGISCH',
            damageBonus: 1,
            sourceBonus: 0,
            effectCount: 1,
        })
        await expect
            .poll(() =>
                page.evaluate(
                    (actorName) => (game.actors?.getName(actorName) as any).system.abgeleitete.gasp,
                    CASTER,
                ),
            )
            .toBe(beforeBound + 4)
        expect(diagnostics).toEqual([])
    })

    test('Waffenweihe binds and releases its two gKaP on the selected weapon', async () => {
        const page = session.page
        const name = 'E2E Waffenweihe'
        // The baseline hero has Liebling der Gottheit, which otherwise makes
        // this deterministic high-quality liturgy free. The snapshot restores it.
        await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            const ids = actor.items
                .filter((item: any) => item.name === 'Liebling der Gottheit')
                .map((item: any) => item.id)
            if (ids.length) await actor.deleteEmbeddedDocuments('Item', ids)
        }, CASTER)
        await importSpell(page, 'cwneDxOPjSQh5Ul1', name, LITURGY_PACK)
        const weapon = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            const source = actor?.items.find((item: any) => item.type === 'nahkampfwaffe')
            if (!source) throw new Error('HatAlles has no melee weapon template.')
            const data = source.toObject()
            delete data._id
            data.name = 'E2E Waffenweihe Waffe'
            data.effects = []
            const [item] = await actor.createEmbeddedDocuments('Item', [data])
            return { id: item.id as string, name: item.name as string }
        }, CASTER)
        const before = await page.evaluate((actorName) => {
            const energy = (game.actors?.getName(actorName) as any).system.abgeleitete
            return { bound: energy.gkap, maximum: energy.kap, current: energy.kap_stern }
        }, CASTER)
        const { dialog } = await openCast(page, name)
        await expect(dialog.locator('.item-target-selector')).toContainText('2 gKaP')
        await dialog
            .locator('.item-target-selector select.item-target-source')
            .selectOption(weapon.id)
        await setEasyRoll(dialog)
        await cast(page, dialog)
        await expect
            .poll(() =>
                page.evaluate(
                    (actorName) => (game.actors?.getName(actorName) as any).system.abgeleitete.gkap,
                    CASTER,
                ),
            )
            .toBe(before.bound + 2)
        const afterCast = await page.evaluate((actorName) => {
            const energy = (game.actors?.getName(actorName) as any).system.abgeleitete
            return { maximum: energy.kap, current: energy.kap_stern }
        }, CASTER)
        expect(afterCast.maximum).toBe(before.maximum - 2)
        expect(afterCast.current).toBe(before.current - 8)
        await closeOpenApplications(page)
        const actorSheet = await openActorSheet(page, CASTER)
        await actorSheet.locator('nav [data-tab="kampf"]').click()
        await actorSheet
            .locator(`section.tab.kampf [data-action="itemEdit"][data-itemid="${weapon.id}"]`)
            .click()
        const row = page
            .locator('.application.waffe')
            .last()
            .locator('.item-effect-entry')
            .filter({ hasText: name })
        await expect(row).toContainText('2 gKaP')
        await row.locator('[data-action="releaseItemEffect"]').click()
        await expect
            .poll(() =>
                page.evaluate(
                    (actorName) => (game.actors?.getName(actorName) as any).system.abgeleitete.gkap,
                    CASTER,
                ),
            )
            .toBe(before.bound)
        const released = await page.evaluate((actorName) => {
            const energy = (game.actors?.getName(actorName) as any).system.abgeleitete
            return { maximum: energy.kap, current: energy.kap_stern }
        }, CASTER)
        expect(released).toEqual({ maximum: before.maximum, current: afterCast.current })
        expect(diagnostics).toEqual([])
    })
})
