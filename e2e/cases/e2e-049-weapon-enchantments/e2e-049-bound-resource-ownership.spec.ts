import { expect, test } from '@playwright/test'
import { E2E_BASELINE } from '../../shared/baseline'
import {
    closeOpenApplications,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
} from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

test('a weapon owner releases a different caster’s energy through the GM, including direct deletion', async ({
    page: gm,
    browser,
}, testInfo) => {
    const context = await browser.newContext()
    const player = await context.newPage()
    const diagnostics: string[] = []
    const pageErrors: string[] = []
    const actorIds: string[] = []
    let expectedDenial = ''
    try {
        await loginAndJoinWorld(gm)
        await loginAndJoinWorld(player, { ...foundryConfig, username: E2E_BASELINE.users.player })
        for (const page of [gm, player]) {
            page.on('pageerror', (error) => pageErrors.push(error.message))
            page.on('console', (message) => {
                if (!['error', 'warning'].includes(message.type())) return
                if (
                    page === player &&
                    expectedDenial &&
                    message.text().trimEnd() === expectedDenial
                )
                    return
                diagnostics.push(message.text())
            })
        }
        actorIds.push(
            ...(await gm.evaluate(() => [foundry.utils.randomID(), foundry.utils.randomID()])),
        )
        const fixture = await gm.evaluate(
            async ({ ids, playerName, heroName }) => {
                const user = game.users.getName(playerName)
                const weapon = game.actors
                    .getName(heroName)
                    ?.items.find((entry: any) => entry.type === 'nahkampfwaffe')
                const spell = (await foundry.utils.fromUuid(
                    'Compendium.Ilaris.zauberspruche-und-rituale.Item.YjKGD5RL5gfkTgy5',
                )) as any
                if (!user || !weapon || !spell)
                    throw new Error('Bannschwert, Testwaffe oder Spielerkonto fehlt.')
                const names = ids.map(
                    (id: string, i: number) => `E2E ${i ? 'Waffenbesitzer' : 'Zaubernder'} ${id}`,
                )
                const actors = await game.actors.documentClass.createDocuments(
                    [
                        {
                            _id: ids[0],
                            name: names[0],
                            type: 'held',
                            ownership: { default: 0 },
                            system: { abgeleitete: { asp_zugekauft: 64, gasp: 1, asp_stern: 7 } },
                        },
                        {
                            _id: ids[1],
                            name: names[1],
                            type: 'held',
                            ownership: { default: 0, [user.id]: 3 },
                        },
                    ],
                    { keepId: true },
                )
                const caster = actors.find((actor: any) => actor.id === ids[0])
                const target = actors.find((actor: any) => actor.id === ids[1])
                const labels = ['Freigabe', 'Löschung', 'Fehlende Quelle']
                const weapons = await target.createEmbeddedDocuments(
                    'Item',
                    labels.map((label) => {
                        const data = weapon.toObject()
                        delete data._id
                        return { ...data, name: label, flags: {}, effects: [] }
                    }),
                )
                const weaponIds = labels.map(
                    (label) => weapons.find((entry: any) => entry.name === label).id,
                )
                // Arrange three real reservations. Casting and ordinary costs are covered
                // by 049/058. This case's player actions start on the target owner's sheet.
                const modulePath =
                    '/systems/Ilaris/scripts/effects/pre-effects/item-target-effects.js'
                const { createItemTargetEffects } = await import(modulePath)
                for (const id of weaponIds) {
                    await createItemTargetEffects({
                        caster,
                        targetActor: target,
                        spellItem: spell,
                        applicationId: foundry.utils.randomID(),
                        itemTarget: {
                            ...spell.system.preEffects[0].itemTarget,
                            selectedItemId: id,
                        },
                    })
                }
                return { targetName: target.name, casterName: caster.name, weaponIds }
            },
            {
                ids: actorIds,
                playerName: E2E_BASELINE.users.player,
                heroName: E2E_BASELINE.actors.hero,
            },
        )

        const [casterId, targetId] = actorIds
        const [releaseId, deleteId, missingId] = fixture.weaponIds
        const energy = () =>
            gm.evaluate((id) => {
                const actor = game.actors.get(id)
                return {
                    bound: actor.system.abgeleitete.gasp,
                    current: actor.system.abgeleitete.asp_stern,
                    receipts: Object.keys(actor.flags.ilaris.itemEnchantmentBindings).length,
                }
            }, casterId)
        await expect.poll(energy).toEqual({ bound: 13, current: 7, receipts: 3 })
        await expect
            .poll(() =>
                player.evaluate(
                    ([casterId, targetId]) => [
                        game.user.isGM,
                        Boolean(game.actors.get(casterId)?.isOwner),
                        Boolean(game.actors.get(targetId)?.isOwner),
                    ],
                    actorIds,
                ),
            )
            .toEqual([false, false, true])

        const sheet = await openActorSheet(player, fixture.targetName)
        await sheet.locator('nav [data-tab="kampf"]').click()
        const openWeapon = async (id: string) => {
            const edit = sheet.locator(
                `section.tab.kampf [data-action="itemEdit"][data-itemid="${id}"]`,
            )
            await expect(edit).toBeVisible()
            await edit.click()
            const weapon = player.locator('.application.waffe').last()
            await expect(weapon.locator('.item-effect-entry')).toContainText(
                `4 gAsP · ${fixture.casterName}`,
            )
            return weapon
        }
        const first = await openWeapon(releaseId)
        await first.screenshot({ path: testInfo.outputPath('player-foreign-binding.png') })
        await first.getByRole('button', { name: 'Bindung lösen' }).click()
        await expect(first.locator('.item-effect-entry')).toHaveCount(0)
        await expect.poll(energy).toEqual({ bound: 9, current: 7, receipts: 2 })
        await first.locator('.window-header [data-action="close"]').click()

        // Weapon sheets expose one group removal action. Delete a single native
        // document to exercise this lower-level edge, then use the visible trash control.
        await gm.evaluate(
            async ([target, id]) => {
                const weapon = game.actors.get(target).items.get(id)
                if (weapon.effects.size !== 2)
                    throw new Error('Zwei Bannschwert-Komponenten erwartet.')
                await weapon.effects.find((effect: any) => effect.transfer)?.delete()
            },
            [targetId, deleteId],
        )
        const second = await openWeapon(deleteId)
        await expect.poll(energy).toEqual({ bound: 9, current: 7, receipts: 2 })
        await second.locator('.window-header [data-action="close"]').click()
        const trash = sheet.locator(
            `section.tab.kampf [data-action="itemDelete"][data-itemid="${deleteId}"]`,
        )
        await expect(trash).toBeVisible()
        await trash.click()
        await expect(trash).toHaveCount(0)
        await expect.poll(energy).toEqual({ bound: 5, current: 7, receipts: 1 })

        const third = await openWeapon(missingId)
        // Simulate loss of the test-owned caster while its last enchantment still exists.
        await gm.evaluate((id) => game.actors.get(id).delete(), casterId)
        await player.waitForFunction((id) => !game.actors.has(id), casterId)
        expectedDenial = `Der Zaubernde (Actor.${casterId}) ist nicht erreichbar. Bitte die Bindung mit der Spielleitung prüfen.`
        await third.getByRole('button', { name: 'Bindung lösen' }).click()
        await expect(player.locator('#notifications')).toContainText(expectedDenial)
        await expect(third.locator('.item-effect-entry')).toContainText(fixture.casterName)
        expect(
            await gm.evaluate(
                ([target, id]) => game.actors.get(target).items.get(id).effects.size,
                [targetId, missingId],
            ),
        ).toBe(2)
        await third.screenshot({ path: testInfo.outputPath('missing-caster-binding.png') })
    } finally {
        await runE2ECleanups([
            { name: 'close player sheets', run: () => closeOpenApplications(player) },
            {
                name: 'remove only the dedicated actors',
                run: () =>
                    gm.evaluate(async (ids) => {
                        for (const id of ids.slice().reverse()) await game.actors.get(id)?.delete()
                    }, actorIds),
            },
            { name: 'close player session', run: () => context.close() },
            {
                name: 'inspect both clients',
                run: () => {
                    expect(pageErrors).toEqual([])
                    expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
                },
            },
        ])
    }
})
