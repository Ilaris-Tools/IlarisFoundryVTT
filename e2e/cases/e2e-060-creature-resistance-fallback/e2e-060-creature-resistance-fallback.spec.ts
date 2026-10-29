/**
 * E2E-060 – Creature resistance fallback for missing skills.
 * @spec openspec/changes/support-creature-resistance-fallback/specs/resist-dialog-ux/spec.md
 */
import { expect, test } from '@playwright/test'
import { assertE2EBaseline, E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    closeOpenApplications,
    foundryConfig,
    loginAndJoinWorld,
    openChatSidebar,
} from '../../shared/fixtures/foundry'

const CREATURE_NAME = E2E_BASELINE.actors.npc
const MISSING_SKILL = 'Selbstbeherrschung'
const SPELL_NAME = 'Fluch des Gewürms'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'

test('creature skill resistance uses an owned skill or asks the GM to decide missing data', async ({
    page,
}, testInfo) => {
    const diagnostics: string[] = []
    page.on('console', (message) => {
        if (['warning', 'error'].includes(message.type()))
            diagnostics.push(`${message.type()}: ${message.text()}`)
    })
    page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.stack || error.message}`))

    let creatureId = ''
    let temporarySpellId = ''
    const chatMessageIds: string[] = []
    const initialEffectIds: string[] = []

    try {
        await loginAndJoinWorld(page, foundryConfig)
        await assertE2EBaseline(page)
        await openChatSidebar(page)
        const expandSidebar = page.getByRole('button', { name: 'Expand', exact: true })
        if (await expandSidebar.isVisible().catch(() => false)) {
            await expandSidebar.click()
            await openChatSidebar(page)
        }

        const fixture = await page.evaluate(
            async ({ creatureName, spellName, spellPack }) => {
                const creature = game.actors.getName(creatureName) as any
                const caster = game.actors.getName('HatAlles') as any
                if (!creature || !caster) throw new Error('E2E creature or caster is missing')
                if (creature.type !== 'kreatur')
                    throw new Error(`Expected ${creatureName} to be a creature Actor`)
                const skill = Array.isArray(creature.profan?.fertigkeiten)
                    ? creature.profan.fertigkeiten.find(
                          (entry: any) =>
                              typeof entry?.name === 'string' &&
                              Number.isFinite(Number(entry?.system?.pw)),
                      )
                    : null
                const pack = game.packs.get(spellPack) as any
                if (!pack) throw new Error(`Configured spell pack missing: ${spellPack}`)
                const source = (await pack.getDocuments()).find(
                    (item: any) => item.name === spellName,
                )
                if (!source) throw new Error(`${spellName} is missing from the shipped spell pack`)
                const sourceData = foundry.utils.deepClone(source.toObject())
                const avoidTest = sourceData.system?.preEffects?.[0]?.avoidTest
                if (
                    avoidTest?.fertigkeit !== 'Selbstbeherrschung' ||
                    avoidTest?.talent !== 'Willenskraft'
                ) {
                    throw new Error(`${spellName} does not contain the corrected resistance pair`)
                }
                if (
                    (creature.profan?.fertigkeiten ?? []).some(
                        (entry: any) => entry.name === avoidTest.fertigkeit,
                    )
                ) {
                    throw new Error(
                        `${creatureName} unexpectedly has ${avoidTest.fertigkeit}; missing-skill fallback cannot be exercised`,
                    )
                }
                delete sourceData._id
                sourceData.name = `${spellName} [E2E-060]`
                const [spell] = await Item.createDocuments([sourceData])
                return {
                    creatureId: creature.id,
                    casterId: caster.id,
                    spellId: spell.id,
                    spellUuid: spell.uuid,
                    casterUuid: caster.uuid,
                    avoidTest: foundry.utils.deepClone(avoidTest),
                    skill: skill ? { name: skill.name, pw: Number(skill.system.pw) } : null,
                    effectIds: Array.from(creature.effects, (effect: any) => effect.id),
                }
            },
            { creatureName: CREATURE_NAME, spellName: SPELL_NAME, spellPack: SPELL_PACK },
        )
        creatureId = fixture.creatureId
        temporarySpellId = fixture.spellId
        initialEffectIds.push(...fixture.effectIds)

        if (fixture.skill) {
            const messageId = await createRenderedPrompt(page, {
                targetActorId: creatureId,
                spellUuid: fixture.spellUuid,
                casterUuid: fixture.casterUuid,
                spellName: `E2E-060 ${SPELL_NAME} exact skill`,
                avoidTest: { fertigkeit: fixture.skill.name, resistDifficulty: 12 },
            })
            chatMessageIds.push(messageId)
            const prompt = page
                .locator(`.chat-message[data-message-id="${messageId}"] .resist-button`)
                .last()
            await expect(prompt).toBeVisible()
            await prompt.click()
            const skillDialog = page.locator('.application.fertigkeit-dialog').last()
            await expect(skillDialog).toBeVisible({ timeout: 10000 })
            await expect(skillDialog).toContainText(fixture.skill.name)
            await expect(skillDialog).toContainText(String(fixture.skill.pw))
            await page.keyboard.press('Escape')
            await expect(skillDialog).toHaveCount(0)
        } else {
            testInfo.annotations.push({
                type: 'coverage-note',
                description:
                    'The published creature fixture has no supported exact skill; the corrected Fluch des Gewürms resistance uses the missing-skill GM path below.',
            })
        }

        for (const [decision, expectedOutcome, expectedValue] of [
            ['Widerstand gelungen', 'success', '2'],
            ['Widerstand misslungen', 'failure', '3'],
        ] as const) {
            const messageId = await createRenderedPrompt(page, {
                targetActorId: creatureId,
                spellUuid: fixture.spellUuid,
                casterUuid: fixture.casterUuid,
                spellName: `E2E-060 ${SPELL_NAME} ${expectedOutcome}`,
                avoidTest: fixture.avoidTest,
                baseDuration: 1,
                instant: false,
                changes: [
                    {
                        key: 'system.attribute.KO.pw',
                        type: 'add',
                        value: '1',
                    },
                ],
                resistanceOutcomes: {
                    success: {
                        enabled: true,
                        changes: [{ key: 'system.attribute.KO.pw', type: 'add', value: '2' }],
                        ilarisModifiers: [],
                        marker: { enabled: false },
                        condition: { enabled: false },
                    },
                    failure: {
                        enabled: true,
                        changes: [{ key: 'system.attribute.KO.pw', type: 'add', value: '3' }],
                        ilarisModifiers: [],
                        marker: { enabled: false },
                        condition: { enabled: false },
                    },
                },
            })
            chatMessageIds.push(messageId)
            const prompt = page
                .locator(`.chat-message[data-message-id="${messageId}"] .resist-button`)
                .last()
            await expect(prompt).toBeVisible()
            await prompt.click()

            const manualDialog = page.getByRole('dialog').filter({
                has: page.getByRole('heading', { name: 'Widerstand manuell entscheiden' }),
            })
            await expect(manualDialog).toBeVisible()
            await expect(manualDialog).toContainText(CREATURE_NAME)
            await expect(manualDialog).toContainText(MISSING_SKILL)
            await expect(manualDialog).toContainText(`E2E-060 ${SPELL_NAME} ${expectedOutcome}`)
            await expect(manualDialog).not.toContainText(/PW\s*\d+/)
            await manualDialog.screenshot({
                path: testInfo.outputPath(`manual-resistance-${expectedOutcome}.png`),
            })
            await manualDialog.getByRole('button', { name: decision }).click()
            await expect(manualDialog).toHaveCount(0)

            await expect
                .poll(() =>
                    page.evaluate(
                        ({ actorId, previousIds, expectedOutcome, expectedValue }) => {
                            const actor = game.actors.get(actorId) as any
                            const created = Array.from(actor.effects as any[]).filter(
                                (effect: any) => !previousIds.includes(effect.id),
                            )
                            return created.some((effect: any) => {
                                const change = effect.changes?.find(
                                    (entry: any) => entry.key === 'system.attribute.KO.pw',
                                )
                                return (
                                    effect.flags?.ilaris?.resistanceOutcome === expectedOutcome &&
                                    String(change?.value) === expectedValue
                                )
                            })
                        },
                        {
                            actorId: creatureId,
                            previousIds: initialEffectIds,
                            expectedOutcome,
                            expectedValue,
                        },
                    ),
                )
                .toBe(true)
            const resultEffectId = await page.evaluate(
                ({ actorId, spellUuid, expectedOutcome, expectedValue }) => {
                    const actor = game.actors.get(actorId) as any
                    const effect = Array.from(actor.effects as any[]).find((entry: any) => {
                        const change = entry.changes?.find(
                            (candidate: any) => candidate.key === 'system.attribute.KO.pw',
                        )
                        return (
                            entry.flags?.ilaris?.spellUuid === spellUuid &&
                            entry.flags?.ilaris?.resistanceOutcome === expectedOutcome &&
                            String(change?.value) === expectedValue
                        )
                    }) as any
                    if (!effect) throw new Error(`No ${expectedOutcome} result effect was created`)
                    return effect.id as string
                },
                {
                    actorId: creatureId,
                    spellUuid: fixture.spellUuid,
                    expectedOutcome,
                    expectedValue,
                },
            )
            expect(resultEffectId).toBeTruthy()
        }

        const warnings = diagnostics
            .filter((entry) => entry.startsWith('warning: '))
            .map((entry) => entry.replace(/^warning: /, ''))
        expect(classifyUIRuntimeDiagnostics(warnings).unexpected).toEqual([])
        expect(diagnostics.filter((entry) => !entry.startsWith('warning: '))).toEqual([])
    } finally {
        await runE2ECleanups([
            {
                name: 'close applications',
                run: () => closeOpenApplications(page),
            },
            {
                name: 'delete created result effects',
                run: () =>
                    creatureId
                        ? page.evaluate(
                              async ({ actorId, initialIds, spellId }) => {
                                  const actor = game.actors.get(actorId) as any
                                  const ids = Array.from(actor?.effects ?? [])
                                      .filter(
                                          (effect: any) =>
                                              !initialIds.includes(effect.id) &&
                                              effect.flags?.ilaris?.spellUuid === `Item.${spellId}`,
                                      )
                                      .map((effect: any) => effect.id)
                                  if (ids.length)
                                      await actor.deleteEmbeddedDocuments('ActiveEffect', ids)
                              },
                              {
                                  actorId: creatureId,
                                  initialIds: initialEffectIds,
                                  spellId: temporarySpellId,
                              },
                          )
                        : Promise.resolve(),
            },
            {
                name: 'delete prompt messages',
                run: () =>
                    chatMessageIds.length
                        ? page.evaluate(async (ids) => {
                              await Promise.all(ids.map((id) => game.messages.get(id)?.delete()))
                          }, chatMessageIds)
                        : Promise.resolve(),
            },
            {
                name: 'delete temporary spell',
                run: () =>
                    temporarySpellId
                        ? page.evaluate((id) => game.items.get(id)?.delete(), temporarySpellId)
                        : Promise.resolve(),
            },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
        ])
    }
})

async function createRenderedPrompt(
    page: import('@playwright/test').Page,
    data: Record<string, any>,
) {
    return page.evaluate(async (preEffectData) => {
        const target = game.actors.get(preEffectData.targetActorId) as any
        const speaker = ChatMessage.getSpeaker({ actor: target })
        const encoded = encodeURIComponent(JSON.stringify(preEffectData))
        const [message] = await ChatMessage.createDocuments([
            {
                content: `<div class="ilaris-resist-prompt"><p><strong>${preEffectData.spellName}</strong> — Widerstandsprobe (${preEffectData.avoidTest.fertigkeit})</p><button class="resist-button" data-pre-effect-data="${encoded}">Widerstand leisten (${preEffectData.avoidTest.fertigkeit})</button></div>`,
                speaker,
                whisper: [game.user.id],
                flags: { ilaris: { resistPrompt: true } },
            },
        ])
        return message.id as string
    }, data)
}
