import {
    getArmedAttackContext,
    resolveArmedAttack,
} from '../../effects/pre-effects/armed-combat-effects.js'
import { resolveIlarisModifiers } from '../../effects/utils/ilaris-modifier-resolver.js'

describe('armed combat attack resolution', () => {
    function createActor(remainingCharges = 1) {
        const effect = {
            id: 'armed-effect',
            system: {
                ilarisArmedCombat: {
                    scope: 'melee',
                    remainingCharges,
                    attackBonus: 2,
                    damage: { units: 4, perInput: 'W6' },
                },
            },
        }
        return {
            effect,
            actor: {
                effects: new Map([[effect.id, effect]]),
                appliedEffects: [effect],
                updateEmbeddedDocuments: jest.fn().mockResolvedValue(undefined),
                deleteEmbeddedDocuments: jest.fn().mockResolvedValue(undefined),
            },
        }
    }

    it('only consumes matching snapshotted effects, including misses and successful defenses', async () => {
        const { actor } = createActor(2)
        const context = getArmedAttackContext(actor, 'melee')
        await expect(resolveArmedAttack(actor, context, { confirmedHit: false })).resolves.toBe('')
        expect(actor.updateEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            { _id: 'armed-effect', 'system.ilarisArmedCombat.remainingCharges': 1 },
        ])

        await expect(
            resolveArmedAttack(actor, { effects: [] }, { confirmedHit: false }),
        ).resolves.toBe('')
        expect(actor.updateEmbeddedDocuments).toHaveBeenCalledTimes(1)
    })

    it('retains hit-only damage after consuming and removes the final charge once', async () => {
        const { actor } = createActor(1)
        const context = getArmedAttackContext(actor, 'melee')
        await expect(resolveArmedAttack(actor, context, { confirmedHit: true })).resolves.toBe(
            '4d6',
        )
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['armed-effect'])
        expect(actor.updateEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it('filters wrong attack scope and wrong source item before the snapshot', async () => {
        const { actor, effect } = createActor(2)
        effect.parent = { documentName: 'Item', id: 'weapon-a' }
        effect.system.ilarisArmedCombat.sourceItemOnly = true

        for (const [type, item] of [
            ['ranged', 'weapon-a'],
            ['melee', 'weapon-b'],
        ]) {
            const context = getArmedAttackContext(actor, type, item)
            expect(context.effects).toEqual([])
            expect(await resolveArmedAttack(actor, context, { confirmedHit: true })).toBe('')
        }
        expect(actor.updateEmbeddedDocuments).not.toHaveBeenCalled()
        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(getArmedAttackContext(actor, 'melee', 'weapon-a').effects).toHaveLength(1)
    })

    it('spends a suppressed armed effect on a miss and keeps its damage hit-only', async () => {
        const { actor, effect } = createActor(2)
        effect.name = 'Klinge'
        effect.system.ilarisSource = 'uebernatuerlich'
        const competing = {
            name: 'Segen',
            system: {
                ilarisSource: 'uebernatuerlich',
                ilarisModifiers: [{ phase: 'roll', target: 'at', value: '4' }],
            },
        }
        actor.allApplicableEffects = () => [competing]
        const context = getArmedAttackContext(actor, 'melee')
        const result = resolveIlarisModifiers({
            actor,
            phase: 'roll',
            target: 'at',
            stackingMode: 'ilaris',
            attackType: 'melee',
            armedAttackContext: context,
        })
        expect(result.value).toBe(4)
        expect(result.suppressed.map((entry) => entry.sourceName)).toEqual(['Klinge'])
        expect(await resolveArmedAttack(actor, context, { confirmedHit: false })).toBe('')
        expect(actor.updateEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            { _id: 'armed-effect', 'system.ilarisArmedCombat.remainingCharges': 1 },
        ])
    })

    it('keeps the attack-start damage configuration when the source changes later', async () => {
        const { actor, effect } = createActor(2)
        const context = getArmedAttackContext(actor, 'melee')

        effect.system.ilarisArmedCombat.damage.units = 9
        effect.system.ilarisArmedCombat.damage.perInput = 'W20'

        await expect(resolveArmedAttack(actor, context, { confirmedHit: true })).resolves.toBe(
            '4d6',
        )
    })

    it('deletes the exhausted owning item and only its matching summoned marker', async () => {
        const { actor, effect } = createActor(1)
        effect.parent = {
            documentName: 'Item',
            id: 'weapon-a',
            flags: { ilaris: { applicationId: 'cast-a' } },
        }
        effect.system.ilarisArmedCombat.onExhaust = 'deleteOwningItem'
        const marker = (id, applicationId) => ({
            id,
            flags: {
                ilaris: {
                    sourceType: 'summonItemMarker',
                    applicationId,
                    summonedItemId: 'weapon-a',
                },
            },
        })
        actor.effects.set('marker-a', marker('marker-a', 'cast-a'))
        actor.effects.set('marker-b', marker('marker-b', 'cast-b'))

        const context = getArmedAttackContext(actor, 'melee', 'weapon-a')
        expect(await resolveArmedAttack(actor, context, { confirmedHit: true })).toBe('4d6')
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['marker-a'])
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('Item', ['weapon-a'])
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledTimes(2)
    })
})
