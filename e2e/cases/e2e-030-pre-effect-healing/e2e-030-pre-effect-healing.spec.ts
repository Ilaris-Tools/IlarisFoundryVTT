/**
 * E2E-030 – Pre-Effect: Instant Healing via Spell Cast
 *
 * @spec openspec/changes/healing-damage-types/specs/combat/spec.md
 * @scenario Healing type heals wounds
 */

import { expect, test } from '@playwright/test'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openChatSidebar,
    openActorSheet,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'
const SPELL_NAME = 'Balsam Salabunde'

test.describe('E2E-030 · Pre-Effect Instant Healing', () => {
    let snapshot: ActorDefaultSnapshot | undefined
    let targetSelectionSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let damageTypesSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let lepSystemSetting: import('../../shared/fixtures/foundry').FoundrySettingSnapshot | undefined
    let importedItemId: string | null = null

    test.beforeEach(async ({ page }) => {
        lepSystemSetting = undefined
        await loginAndJoinWorld(page, foundryConfig)
        await captureDiceRandomUniform(page)
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        snapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)

        const configuredDamageTypes = await page.evaluate(() => {
            const raw = game.settings.get('Ilaris', 'damageTypes')
            try {
                const parsed = JSON.parse(raw || '[]')
                return Array.isArray(parsed) ? parsed : []
            } catch {
                return []
            }
        })
        const healingWound = configuredDamageTypes.find(
            (type: any) => type.value === 'HEALING_WOUND',
        )
        if (healingWound) {
            healingWound.behavior = {
                ...healingWound.behavior,
                healing: true,
                targetsErschoepfung: false,
                bypassesArmor: false,
            }
        } else {
            configuredDamageTypes.push({
                value: 'HEALING_WOUND',
                label: 'Heilung (Wunden)',
                behavior: { healing: true, targetsErschoepfung: false, bypassesArmor: false },
            })
        }
        damageTypesSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'damageTypes',
            JSON.stringify(configuredDamageTypes),
        )

        importedItemId = await page.evaluate(
            async ({ actorName, spellName }) => {
                const actor = game.actors.getName(actorName)
                if (!actor) throw new Error(`Actor not found: ${actorName}`)

                const itemPacks = game.packs.contents.filter((pack) => pack.documentName === 'Item')
                const spellPack =
                    itemPacks.find((pack) => /zauberspruch/i.test(pack.metadata?.label ?? '')) ??
                    itemPacks.find((pack) => /zauberspruch/i.test(pack.collection ?? '')) ??
                    null
                if (!spellPack) throw new Error('Zauberspruch compendium not found')

                const index = await spellPack.getIndex()
                const entry = index.find((item) => item.name === spellName)
                if (!entry) throw new Error(`Spell not found: ${spellName}`)

                const source = (await spellPack.getDocument(entry._id)).toObject()
                delete source._id
                const [created] = await actor.createEmbeddedDocuments('Item', [source])
                return created?.id ?? null
            },
            { actorName: ACTOR_NAME, spellName: SPELL_NAME },
        )
        if (!importedItemId) throw new Error(`Failed to import ${SPELL_NAME}`)

        await page.evaluate((name) => {
            const actor = game.actors.getName(name)
            return actor?.update({
                'system.abgeleitete.asp_stern': 50,
                'system.gesundheit.wunden': 1,
                'system.gesundheit.erschoepfung': 0,
            })
        }, ACTOR_NAME)
        await clearChatLog(page)
    })

    test.afterEach(async ({ page }) => {
        await runE2ECleanups([
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'restore actor',
                run: () =>
                    snapshot ? restoreActorFromDefaultSnapshot(page, snapshot) : Promise.resolve(),
            },
            {
                name: 'restore target selection',
                run: () =>
                    targetSelectionSetting
                        ? restoreFoundrySetting(page, targetSelectionSetting)
                        : Promise.resolve(),
            },
            {
                name: 'restore damage types',
                run: () =>
                    damageTypesSetting
                        ? restoreFoundrySetting(page, damageTypesSetting)
                        : Promise.resolve(),
            },
            {
                name: 'restore LEP mode',
                run: () =>
                    lepSystemSetting
                        ? restoreFoundrySetting(page, lepSystemSetting)
                        : Promise.resolve(),
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
        ])
    })

    for (const healingMode of ['wounds', 'lep', 'exhaustion'] as const) {
        test(`Balsam heals the ${healingMode} pool through its dialog`, async ({ page }) => {
            const lepSystem = healingMode === 'lep'
            const healthKey = healingMode === 'exhaustion' ? 'erschoepfung' : 'wunden'
            if (healingMode === 'exhaustion') {
                lepSystemSetting = await setFoundrySettingForTest(
                    page,
                    'Ilaris',
                    'lepSystem',
                    false,
                )
                await page.evaluate(async () => {
                    const raw = game.settings.get('Ilaris', 'damageTypes')
                    const types = JSON.parse(raw || '[]')
                    const healingType = types.find((type: any) => type.value === 'HEALING_WOUND')
                    if (!healingType) throw new Error('HEALING_WOUND damage type is unavailable')
                    healingType.behavior = {
                        ...healingType.behavior,
                        healing: true,
                        targetsErschoepfung: true,
                        bypassesArmor: false,
                    }
                    await game.settings.set('Ilaris', 'damageTypes', JSON.stringify(types))
                    const actor = game.actors.getName('HatAlles')
                    await actor?.update({
                        'system.gesundheit.wunden': 0,
                        'system.gesundheit.erschoepfung': 1,
                    })
                })
            } else if (lepSystem) {
                lepSystemSetting = await setFoundrySettingForTest(page, 'Ilaris', 'lepSystem', true)
            }
            const actorWindow = await openActorSheet(page, ACTOR_NAME)
            await openSpellDialog(actorWindow, SPELL_NAME)

            const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
            await expect(spellDialog).toBeVisible({ timeout: 15000 })

            await spellDialog.locator('button[data-action="showNearby"]').click()
            const targetDialog = page.locator('.target-selection-dialog').last()
            await expect(targetDialog).toBeVisible({ timeout: 5000 })
            await targetDialog
                .locator('.target-sel-row')
                .filter({ hasText: ACTOR_NAME })
                .first()
                .click()
            await targetDialog.locator('button.submit').click()

            const neutralMod = await page.evaluate(
                ({ actorName, spellName }) => {
                    const actor = game.actors.getName(actorName)
                    const spell = actor?.items.find((item) => item.name === spellName)
                    return -(spell?.system?.pw ?? 0)
                },
                { actorName: ACTOR_NAME, spellName: SPELL_NAME },
            )
            const modInput = spellDialog.locator('input[id^="modifikator-"]')
            await modInput.fill(String(neutralMod))
            await modInput.dispatchEvent('change')
            await page.evaluate(() => {
                CONFIG.Dice.randomUniform = () => 0.01
            })

            const healthBefore = await page.evaluate(
                ({ actorName, key }) => {
                    const actor = game.actors.getName(actorName) as any
                    return Number(actor?.system?.gesundheit?.[key] ?? 0)
                },
                { actorName: ACTOR_NAME, key: healthKey },
            )
            const messageCount = await page.evaluate(() => game.messages.contents.length)
            const rollButton = spellDialog.locator(
                '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
            )
            await rollButton.click()

            const chatIncreased = await page
                .waitForFunction(
                    (baseline) => game.messages.contents.length > baseline,
                    messageCount,
                    {
                        timeout: 4000,
                    },
                )
                .then(() => true)
                .catch(() => false)

            if (!chatIncreased) {
                await page.evaluate(() => {
                    const node = document.querySelector(
                        '.application.uebernatuerlich-dialog .modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
                    )
                    node?.dispatchEvent(
                        new MouseEvent('click', { bubbles: true, cancelable: true }),
                    )
                })
            }

            await page.waitForFunction(
                (baseline) => game.messages.contents.length >= baseline + 1,
                messageCount,
                {
                    timeout: 20000,
                },
            )

            await page.waitForFunction(
                ({ name, key, before }) => {
                    const actor = game.actors.getName(name) as any
                    return (actor?.system?.gesundheit?.[key] ?? before) < before
                },
                { name: ACTOR_NAME, key: healthKey, before: healthBefore },
                { timeout: 20000 },
            )

            const healthAfter = await page.evaluate(
                ({ actorName, key }) => {
                    const actor = game.actors.getName(actorName) as any
                    return Number(actor?.system?.gesundheit?.[key] ?? 0)
                },
                { actorName: ACTOR_NAME, key: healthKey },
            )
            const healingAmount = await page.evaluate(
                ({ baseline, lepSystem, healingMode }) => {
                    const healingMessage = game.messages.contents
                        .slice(baseline)
                        .find(
                            (message: any) =>
                                (message.content ?? '').includes(
                                    lepSystem ? 'LEP zurück' : 'heilt',
                                ) &&
                                (lepSystem ||
                                    (message.content ?? '').includes(
                                        healingMode === 'exhaustion' ? 'Erschöpfung' : 'Wunde',
                                    )),
                        )
                    const match = lepSystem
                        ? (healingMessage?.content ?? '').match(/erhält\s*(\d+)\s*LEP zurück/)
                        : (healingMessage?.content ?? '').match(/Heilung:\s*(\d+)/)
                    if (!match)
                        throw new Error(
                            `Healing amount missing in chat: ${JSON.stringify(game.messages.contents.slice(baseline).map((message: any) => message.content))}`,
                        )
                    return Number(match?.[1] ?? NaN)
                },
                { baseline: messageCount, lepSystem, healingMode },
            )
            const ws = await page.evaluate((name) => {
                const actor = game.actors.getName(name) as any
                return actor?.system?.abgeleitete?.ws ?? 0
            }, ACTOR_NAME)
            const expectedReduction = lepSystem
                ? healingAmount
                : healingAmount > ws
                  ? Math.floor((healingAmount - 1) / ws)
                  : 0
            expect(healingAmount).toBeGreaterThan(0)
            expect(healthAfter).toBe(Math.max(0, healthBefore - expectedReduction))
            expect(healthAfter).toBe(0)

            const hasHealingMessage = await page.evaluate(
                ({ baseline, lepSystem, healingMode }) => {
                    return game.messages.contents.slice(baseline).some((message: any) => {
                        const content = message.content ?? ''
                        return lepSystem
                            ? content.includes('LEP zurück') && !content.includes('Wunde')
                            : healingMode === 'exhaustion'
                              ? content.includes('heilt') && content.includes('Erschöpfung')
                              : content.includes('heilt') && content.includes('Wunde')
                    })
                },
                { baseline: messageCount, lepSystem, healingMode },
            )
            expect(hasHealingMessage).toBe(true)
            if (healingMode === 'exhaustion') {
                await openChatSidebar(page)
                const exhaustionMessage = page
                    .locator('.chat-message')
                    .filter({ hasText: 'Erschöpfung' })
                    .last()
                await expect(exhaustionMessage).toBeVisible()
                await expect(exhaustionMessage).toContainText('heilt 1 Erschöpfung')
            }
        })
    }
})
