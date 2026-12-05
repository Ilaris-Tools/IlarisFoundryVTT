/** E2E-063: owner phases persist grouped counters and retain independent condition sources. */
import { expect, test, type Page } from '@playwright/test'
import { E2E_BASELINE, assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import {
    closeOpenApplications,
    createE2ESession,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
} from '../../shared/fixtures/foundry'

const ids = {
    a: 'E2EOwnerActor001',
    b: 'E2EOwnerActor002',
    item: 'E2EOwnerItem0001',
    combat: 'E2EOwnerCombat01',
    tokenA: 'E2EOwnerToken001',
    tokenB: 'E2EOwnerToken002',
}
const playerName = process.env.E2E_PLAYER_USER ?? E2E_BASELINE.users.player

test('visible owner-turn counters advance once per eligible phase with parent-grouped writes', async ({
    browser,
}) => {
    const gm = await createE2ESession(browser)
    const context = await browser.newContext()
    const player = await context.newPage()
    const diagnostics: string[] = []
    for (const page of [gm.page, player]) {
        page.on('pageerror', (error) => diagnostics.push(error.stack || error.message))
        page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(message.text())
            if (message.type() === 'warning') diagnostics.push('warning: ' + message.text())
        })
    }
    let activeCombats: string[] = []
    let wasPaused = false
    let fixtureOwned = false
    try {
        await loginAndJoinWorld(player, { ...foundryConfig, username: playerName })
        await assertE2EBaseline(gm.page)
        // Startup diagnostics precede this fixture and its observed actions.
        diagnostics.length = 0
        const initial = await gm.page.evaluate((ids) => {
            if (
                game.actors.has(ids.a) ||
                game.actors.has(ids.b) ||
                game.combats.has(ids.combat) ||
                canvas.scene?.tokens?.has(ids.tokenA) ||
                canvas.scene?.tokens?.has(ids.tokenB)
            )
                throw new Error(
                    'E2E-063 fixture IDs already exist; recover the prior fixture before running',
                )
            return {
                active: Array.from(game.combats as any)
                    .filter((c: any) => c.active)
                    .map((c: any) => c.id),
                paused: game.paused,
            }
        }, ids)
        activeCombats = initial.active
        wasPaused = initial.paused
        fixtureOwned = true
        await gm.page.evaluate(
            async ({ ids, playerName, hero }) => {
                const source = game.actors.getName(hero) as any
                const user = game.users.getName(playerName) as any
                const scene = canvas.scene as any
                if (!source || !user || !scene || !source.items.contents.length)
                    throw new Error('E2E fixture prerequisites missing')
                if (
                    game.actors.has(ids.a) ||
                    game.actors.has(ids.b) ||
                    game.combats.has(ids.combat) ||
                    scene.tokens.has(ids.tokenA) ||
                    scene.tokens.has(ids.tokenB)
                )
                    throw new Error(
                        'E2E-063 fixture IDs already exist; recover the prior fixture before running',
                    )
                const active = Array.from(game.combats as any)
                    .filter((c: any) => c.active)
                    .map((c: any) => c.id)
                const paused = game.paused
                const data = source.toObject()
                delete data._id
                data.items = []
                data.effects = []
                data.ownership = { default: 0, [user.id]: 3 }
                const actors = await Actor.createDocuments(
                    [
                        { ...data, _id: ids.a, name: 'E2E 063 A' },
                        { ...foundry.utils.deepClone(data), _id: ids.b, name: 'E2E 063 B' },
                    ],
                    { keepId: true },
                )
                const a = actors.find((actor: any) => actor.id === ids.a) as any
                const b = actors.find((actor: any) => actor.id === ids.b) as any
                if (!a || !b) throw new Error('Fixture actors missing')
                const itemData = source.items.contents[0].toObject()
                itemData._id = ids.item
                itemData.effects = []
                await a.createEmbeddedDocuments('Item', [itemData], { keepId: true })
                const makeEffect = (name: string, phase: string) => ({
                    name,
                    transfer: true,
                    changes: [],
                    system: {
                        ilarisTiming: {
                            durationType: 'ownerTurns',
                            expiresOn: phase,
                            remaining: 4,
                            originalValue: 4,
                        },
                    },
                })
                await a.createEmbeddedDocuments('ActiveEffect', [
                    ...Array.from({ length: 10 }, (_, n) => makeEffect(`E2E Ende ${n}`, 'turnEnd')),
                    makeEffect('E2E Anfang A', 'turnStart'),
                ])
                await b.createEmbeddedDocuments('ActiveEffect', [
                    makeEffect('E2E Anfang B', 'turnStart'),
                    makeEffect('E2E Ende B', 'turnEnd'),
                ])
                await a.items
                    .get(ids.item)
                    .createEmbeddedDocuments('ActiveEffect', [
                        makeEffect('E2E Gegenstand', 'turnEnd'),
                    ])
                const { addConditionSource } =
                    await import('/systems/Ilaris/scripts/effects/status-conditions.js')
                await addConditionSource(a, 'Position4', { id: 'e2e-manual', type: 'manual' })
                await addConditionSource(a, 'Position4', {
                    id: 'e2e-timed',
                    type: 'preEffect',
                    timing: { durationType: 'ownerTurns', expiresOn: 'turnEnd', remaining: 1 },
                })
                await scene.createEmbeddedDocuments(
                    'Token',
                    [
                        {
                            _id: ids.tokenA,
                            name: 'E2E 063 A',
                            actorId: ids.a,
                            actorLink: true,
                            x: 0,
                            y: 0,
                        },
                        {
                            _id: ids.tokenB,
                            name: 'E2E 063 B',
                            actorId: ids.b,
                            actorLink: true,
                            x: canvas.grid.size * 2,
                            y: 0,
                        },
                    ],
                    { keepId: true },
                )
                if (active.length)
                    await Combat.updateDocuments(
                        active.map((id: string) => ({ _id: id, active: false })),
                    )
                const combat = await Combat.create(
                    {
                        _id: ids.combat,
                        name: 'E2E 063',
                        scene: scene.id,
                        active: true,
                        round: 0,
                        turn: null,
                    },
                    { keepId: true },
                )
                await combat.createEmbeddedDocuments('Combatant', [
                    { tokenId: ids.tokenA, initiative: 20 },
                    { tokenId: ids.tokenB, initiative: 10 },
                ])
                if (paused) await game.togglePause(false)
                const actorProto = Object.getPrototypeOf(a)
                const item = a.items.get(ids.item)
                const itemProto = Object.getPrototypeOf(item)
                const trace: any = {
                    calls: [],
                    actorProto,
                    itemProto,
                    actorOriginal: actorProto.updateEmbeddedDocuments,
                    itemOriginal: itemProto.updateEmbeddedDocuments,
                }
                for (const [proto, original] of [
                    [actorProto, trace.actorOriginal],
                    [itemProto, trace.itemOriginal],
                ] as any[]) {
                    proto.updateEmbeddedDocuments = function (
                        type: string,
                        updates: any[],
                        ...rest: any[]
                    ) {
                        if (type === 'ActiveEffect' && [ids.a, ids.b, ids.item].includes(this.id))
                            trace.calls.push({
                                parent: this.id,
                                updates: foundry.utils.deepClone(updates),
                            })
                        return original.call(this, type, updates, ...rest)
                    }
                }
                ;(window as any).__e2e063 = trace
                return { active, paused }
            },
            { ids, playerName, hero: E2E_BASELINE.actors.hero },
        )
        await player.waitForFunction((id) => Boolean(game.actors?.get(id)), ids.a)
        const gmSheet = await openActorSheet(gm.page, 'E2E 063 A')
        const playerSheet = await openActorSheet(player, 'E2E 063 A')
        for (const sheet of [gmSheet, playerSheet])
            await sheet.locator('nav [data-tab="effekte"]').click()
        const visibleCounter = async (page: Page, name: string, value: number) => {
            const row = page
                .locator('.application.sheet')
                .filter({ hasText: 'E2E 063 A' })
                .locator('tr.effekt-row')
                .filter({ hasText: name })
            await expect(row).toContainText(`Dauer: ${value} Runden`)
        }
        // Keep the GM's effect rows visible while leaving the combat tracker clickable.
        await gm.page.evaluate((id) => {
            const sheet = game.actors.get(id)?.sheet
            if (!sheet) throw new Error('E2E-063 GM sheet missing')
            sheet.setPosition({ left: 5, top: 40, width: 900 })
        }, ids.a)
        await expect
            .poll(async () => {
                const sheet = await gmSheet.boundingBox()
                const sidebar = await gm.page.locator('#sidebar-tabs').boundingBox()
                return Boolean(sheet && sidebar && sheet.x + sheet.width <= sidebar.x)
            })
            .toBe(true)
        await gm.page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
        const controls = gm.page.locator('#sidebar .combat-controls').last()
        await expect(controls.locator('button[data-action="startCombat"]')).toBeVisible()
        await controls.locator('button[data-action="startCombat"]').click()
        for (const page of [gm.page, player]) {
            await visibleCounter(page, 'E2E Anfang A', 3)
            await visibleCounter(page, 'E2E Ende 0', 4)
        }
        const next = controls.locator('button[data-action="nextTurn"]').last()
        await expect(next).toBeVisible()
        await next.click()
        for (const page of [gm.page, player]) {
            await visibleCounter(page, 'E2E Ende 0', 3)
            await visibleCounter(page, 'E2E Gegenstand', 3)
        }
        await expect
            .poll(() =>
                gm.page.evaluate((id) => {
                    const actor = game.actors.get(id) as any
                    return actor.effects
                        .find((e: any) => e.system?.ilarisCondition?.statusId === 'Position4')
                        ?.system.ilarisCondition.sources.map((s: any) => s.id)
                }, ids.a),
            )
            .toEqual(['e2e-manual'])
        await expect
            .poll(() =>
                gm.page.evaluate((id) => {
                    const actor = game.actors.get(id) as any
                    return Object.fromEntries(
                        Array.from(actor.effects as any).map((effect: any) => [
                            effect.name,
                            effect.system.ilarisTiming.remaining,
                        ]),
                    )
                }, ids.b),
            )
            .toMatchObject({ 'E2E Anfang B': 3, 'E2E Ende B': 4 })
        const firstCalls = await gm.page.evaluate(() => (window as any).__e2e063.calls)
        const actorEnd = firstCalls.filter(
            (call: any) =>
                call.parent === ids.a &&
                call.updates.some((u: any) => u['system.ilarisTiming.remaining'] === 3),
        )
        expect(actorEnd).toHaveLength(2) // A's start and A's end are separate phases.
        expect(
            actorEnd[1].updates.filter((u: any) => u['system.ilarisTiming.remaining'] === 3),
        ).toHaveLength(10)
        expect(firstCalls.filter((call: any) => call.parent === ids.item)).toHaveLength(1)
        expect(JSON.stringify(firstCalls)).not.toMatch(/_pendingExpiry|_pendingDurationChange/)
        await next.click()
        for (const page of [gm.page, player]) {
            await visibleCounter(page, 'E2E Anfang A', 2)
            await visibleCounter(page, 'E2E Ende 0', 3)
        }
        await expect
            .poll(() =>
                gm.page.evaluate(
                    (id) => ({
                        round: game.combats.get(id)?.round,
                        turn: game.combats.get(id)?.turn,
                    }),
                    ids.combat,
                ),
            )
            .toEqual({ round: 2, turn: 0 })
        const warnings = diagnostics
            .filter((entry) => entry.startsWith('warning: '))
            .map((entry) => entry.slice(9))
        const classified = classifyUIRuntimeDiagnostics(warnings)
        expect([
            ...diagnostics.filter((entry) => !entry.startsWith('warning: ')),
            ...classified.unexpected,
        ]).toEqual([])
    } finally {
        await runE2ECleanups([
            { name: 'close player sheets', run: () => closeOpenApplications(player) },
            {
                name: 'restore fixture and instrumentation',
                run: () =>
                    fixtureOwned
                        ? gm.page.evaluate(
                              async ({ ids, activeCombats, wasPaused }) => {
                                  const trace = (window as any).__e2e063
                                  if (trace) {
                                      trace.actorProto.updateEmbeddedDocuments = trace.actorOriginal
                                      trace.itemProto.updateEmbeddedDocuments = trace.itemOriginal
                                      delete (window as any).__e2e063
                                  }
                                  if (game.combats?.has(ids.combat))
                                      await game.combats.get(ids.combat)?.delete()
                                  if (activeCombats.length)
                                      await Combat.updateDocuments(
                                          activeCombats.map((id: string) => ({
                                              _id: id,
                                              active: true,
                                          })),
                                      )
                                  if (wasPaused && !game.paused) await game.togglePause(true)
                                  const tokenIds = [ids.tokenA, ids.tokenB].filter((id) =>
                                      canvas.scene?.tokens?.has(id),
                                  )
                                  if (tokenIds.length)
                                      await canvas.scene.deleteEmbeddedDocuments('Token', tokenIds)
                                  const actorIds = [ids.a, ids.b].filter((id) =>
                                      game.actors?.has(id),
                                  )
                                  if (actorIds.length) await Actor.deleteDocuments(actorIds)
                              },
                              { ids, activeCombats, wasPaused },
                          )
                        : Promise.resolve(),
            },
            {
                name: 'close sessions',
                run: async () => {
                    await context.close()
                    await gm.close()
                },
            },
        ])
    }
})
