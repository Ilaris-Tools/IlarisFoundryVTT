import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    restoreActorFromDefaultSnapshot,
} from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'HatAlles'

test.describe('E2E-033 · armed combat effects', () => {
    let actorSnapshot: ActorDefaultSnapshot
    let originalEffectIds: string[] = []
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        await closeOpenApplications(page).catch(() => {})
        actorSnapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        originalEffectIds = await page.evaluate(
            (name) => game.actors.getName(name)?.effects.map((effect: any) => effect.id) ?? [],
            ACTOR_NAME,
        )
        await clearChatLog(page)
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'armed-combat Active Effects',
                run: () =>
                    page.evaluate(
                        async ({ actorName, baselineIds }) => {
                            const actor = game.actors?.getName(actorName)
                            if (!actor) throw new Error(`Actor not found: ${actorName}`)
                            const createdIds = actor.effects
                                .map((effect: any) => effect.id)
                                .filter((id: string) => !baselineIds.includes(id))
                            if (createdIds.length)
                                await actor.deleteEmbeddedDocuments('ActiveEffect', createdIds)
                        },
                        { actorName: ACTOR_NAME, baselineIds: originalEffectIds },
                    ),
            },
            {
                name: 'armed-combat Actor and Items',
                run: () => restoreActorFromDefaultSnapshot(page, actorSnapshot),
            },
            { name: 'chat log', run: () => clearChatLog(page) },
            { name: 'canonical E2E baseline', run: () => assertE2EBaseline(page) },
        ])
    })

    test('Neun Streiche stores a bounded count, consumes on a hit, and keeps snapshot damage', async () => {
        const page = session!.page
        const result = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            if (!actor) throw new Error('HatAlles wurde nicht gefunden.')
            let spell = actor.items.find((item: any) => item.name === 'Neun Streiche in einem')
            if (!spell) {
                const source = (
                    await game.packs?.get('Ilaris.liturgien-und-mirakel')?.getDocuments()
                )?.find((item: any) => item.name === 'Neun Streiche in einem')
                if (!source) throw new Error('Neun Streiche in einem fehlt im Kompendium.')
                ;[spell] = await actor.createEmbeddedDocuments('Item', [source.toObject()])
            }

            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            const armed =
                await import('/systems/Ilaris/scripts/effects/pre-effects/armed-combat-effects.js')
            const preEffect = spell.system.preEffects[0]
            await processor.createActiveEffectFromPreEffect(
                actor,
                preEffect,
                actor,
                spell,
                2,
                0,
                0,
                foundry.utils.randomID(),
                { previousHits: 99 },
            )

            const effect = Array.from(actor.effects).find(
                (entry: any) => entry.name === spell.name && entry.system.ilarisArmedCombat,
            ) as any
            const context = armed.getArmedAttackContext(actor, 'melee')
            const damage = await armed.resolveArmedAttack(actor, context, { confirmedHit: true })
            return {
                effectId: effect?.id,
                storedHits: effect?.system.ilarisArmedCombat?.inputs?.previousHits,
                damage,
                removed: !actor.effects.get(effect?.id),
            }
        }, ACTOR_NAME)

        expect(result.storedHits).toBe(8)
        expect(result.damage).toBe('8W6')
        expect(result.removed).toBe(true)
    })

    test('Falkenauge affects only a ranged attack and a miss still consumes its charge', async () => {
        const page = session!.page
        const result = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            if (!actor) throw new Error('HatAlles wurde nicht gefunden.')
            let spell = actor.items.find((item: any) => item.name === 'Falkenauge Meisterschuss')
            if (!spell) {
                const source = (
                    await game.packs?.get('Ilaris.zauberspruche-und-rituale')?.getDocuments()
                )?.find((item: any) => item.name === 'Falkenauge Meisterschuss')
                if (!source) throw new Error('Falkenauge Meisterschuss fehlt im Kompendium.')
                ;[spell] = await actor.createEmbeddedDocuments('Item', [source.toObject()])
            }

            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            const armed =
                await import('/systems/Ilaris/scripts/effects/pre-effects/armed-combat-effects.js')
            await processor.createActiveEffectFromPreEffect(
                actor,
                spell.system.preEffects[0],
                actor,
                spell,
                8,
            )
            const effect = Array.from(actor.effects).find(
                (entry: any) => entry.name === spell.name && entry.system.ilarisArmedCombat,
            ) as any
            const melee = armed.getArmedAttackContext(actor, 'melee')
            const ranged = armed.getArmedAttackContext(actor, 'ranged')
            await armed.resolveArmedAttack(actor, ranged, { confirmedHit: false })
            return {
                effectId: effect?.id,
                meleeCount: melee.effects.length,
                rangedBonus: armed.getArmedAttackBonus(ranged),
                removed: !actor.effects.get(effect?.id),
            }
        }, ACTOR_NAME)

        expect(result.meleeCount).toBe(0)
        expect(result.rangedBonus).toBe(4)
        expect(result.removed).toBe(true)
    })
})
