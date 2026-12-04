import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    captureDiceRandomUniform,
    createE2ESession,
    openActorSheet,
    openSpellDialog,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

const ardare = 'Segen der Heiligen Ardare'
const sternenwurf = 'Phexens Sternenwurf'

for (const order of [
    [ardare, sternenwurf],
    [sternenwurf, ardare],
]) {
    test(`E2E-034 · shared main hand for ${order.join(' then ')}`, async ({
        browser,
    }, testInfo) => {
        const session = await createE2ESession(browser)
        const page = session.page
        let actorId = ''
        let setting: Awaited<ReturnType<typeof setFoundrySettingForTest>> | undefined
        const diagnostics: string[] = []
        page.on('pageerror', (error) => diagnostics.push(error.message))
        page.on('console', (msg) => {
            if (['warning', 'error'].includes(msg.type())) diagnostics.push(msg.text())
        })
        try {
            await assertE2EBaseline(page)
            await captureDiceRandomUniform(page)
            setting = await setFoundrySettingForTest(page, 'Ilaris', 'useTargetSelection', false)
            const fixture = await page.evaluate(async (names) => {
                const data = game.actors.getName('HatAlles').toObject()
                delete data._id
                data.name = 'E2E Waffenbeschwörung ' + foundry.utils.randomID()
                data.system.abgeleitete.kap_stern = 100
                const pack = game.packs.get('Ilaris.liturgien-und-mirakel')
                const sources = await pack.getDocuments()
                for (const name of names) {
                    const spell = sources.find((item: any) => item.name === name).toObject()
                    spell._id = foundry.utils.randomID()
                    spell.name = 'E2E ' + name
                    data.items.push(spell)
                }
                CONFIG.Dice.randomUniform = () => 0.5
                const actor = await game.actors.documentClass.create(data)
                return { id: actor.id, name: actor.name }
            }, order)
            actorId = fixture.id
            const sheet = await openActorSheet(page, fixture.name)
            const summoned = new Map<string, { id: string; marker: string }>()
            for (const name of order) {
                await openSpellDialog(sheet, 'E2E ' + name)
                const dialog = page.locator('.application.uebernatuerlich-dialog').last()
                await expect(dialog).toBeVisible()
                await dialog.locator('input[id^="modifikator-"]').fill('100')
                const cast = dialog.locator('.talent-summary[data-action="angreifen"]')
                await expect(cast).toBeVisible()
                await cast.click()
                const result = await page.waitForFunction(
                    ({ id, name }) => {
                        const actor = game.actors.get(id)
                        const spell = actor.items.getName('E2E ' + name)
                        const item = actor.items.find(
                            (doc: any) =>
                                doc.flags?.ilaris?.summon &&
                                doc.flags.ilaris.spellUuid === spell.uuid &&
                                doc.system.hauptwaffe,
                        )
                        const marker =
                            item &&
                            actor.effects.find(
                                (doc: any) => doc.flags?.ilaris?.summonedItemId === item.id,
                            )
                        return marker && { id: item.id, marker: marker.id }
                    },
                    { id: actorId, name },
                )
                const linked = (await result.jsonValue()) as { id: string; marker: string }
                await dialog.locator('button[data-action="close"]').click()
                await sheet.locator('nav [data-tab="kampf"]').click()
                const hands = sheet.locator('section.tab.kampf a.hw')
                await expect(hands.and(sheet.locator('.true'))).toHaveCount(1)
                await expect(sheet.locator(`a.hw.true[data-itemid="${linked.id}"]`)).toBeVisible()
                for (const previous of summoned.values()) {
                    await expect(
                        sheet.locator(`a.hw.false[data-itemid="${previous.id}"]`),
                    ).toBeVisible()
                }
                summoned.set(name, linked)
            }
            await sheet.screenshot({ path: testInfo.outputPath('shared-main-hand.png') })
            const star = summoned.get(sternenwurf)!
            const sword = summoned.get(ardare)!
            const attackAction = sheet.locator(
                `[data-rolltype="fernkampf_diag"][data-itemid="${star.id}"]`,
            )
            await expect(attackAction).toBeVisible()
            await attackAction.click()
            const attack = page.locator('.application.fernkampf-dialog').last()
            const roll = attack.locator('.attack-summary[data-action="angreifen"]')
            await expect(roll).toBeVisible()
            await roll.click()
            await expect(sheet.locator(`a.hw[data-itemid="${star.id}"]`)).toHaveCount(0)
            await expect(sheet.locator(`a.hw[data-itemid="${sword.id}"]`)).toHaveClass(
                order[1] === ardare ? /\btrue\b/ : /\bfalse\b/,
            )
            await expect
                .poll(() =>
                    page.evaluate(
                        ({ actorId, star, sword }) => {
                            const actor = game.actors.get(actorId)
                            return [actor.effects.has(star.marker), actor.effects.has(sword.marker)]
                        },
                        { actorId, star, sword },
                    ),
                )
                .toEqual([false, true])
            expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
        } finally {
            await runE2ECleanups([
                {
                    name: 'remove actor and its messages',
                    run: () =>
                        page.evaluate(async (id) => {
                            if (!id) return
                            const ids = game.messages
                                .filter((doc: any) => doc.speaker.actor === id)
                                .map((doc: any) => doc.id)
                            if (ids.length) await ChatMessage.deleteDocuments(ids)
                            await game.actors.get(id)?.delete()
                        }, actorId),
                },
                {
                    name: 'restore target selection',
                    run: () => setting && restoreFoundrySetting(page, setting),
                },
                { name: 'restore dice', run: () => restoreDiceRandomUniform(page) },
                { name: 'close session', run: () => session.close() },
            ])
        }
    })
}
