import { getArmedAttackContext } from '../../effects/pre-effects/armed-combat-effects.js'
import {
    dispatchArmedDefenseOutcome,
    registerArmedAttackResolution,
    resolveArmedDefenseOutcome,
} from '../armed-defense-resolution.js'
import { openDefenseForTarget } from '../combat-api.js'
import { CombatDialog } from '../dialogs/combat-dialog.js'

describe('charged attacks resolved by a target-owned defense', () => {
    function setupAttack(resolutionId = 'armed-attack-1') {
        const effect = {
            id: 'falkenauge',
            system: {
                ilarisArmedCombat: {
                    trigger: 'nextSuccessfulAttack',
                    scope: 'ranged',
                    remainingCharges: 1,
                    attackBonus: 4,
                    damage: { units: 2, perInput: 'W6' },
                },
            },
        }
        const actor = {
            effects: new Map([[effect.id, effect]]),
            appliedEffects: [effect],
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
            updateEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }
        const dialog = {
            armedDamageFormula: '',
            armedAttackResolutionId: resolutionId,
            updateModifierDisplay: jest.fn(),
        }
        global.window = { _ilarisCombatDialogs: new Map([['attack-dialog', dialog]]) }
        game.socket = { emit: jest.fn() }
        game.user = { id: 'attacker-user' }
        const context = getArmedAttackContext(actor, 'ranged')
        const descriptor = registerArmedAttackResolution({
            resolutionId,
            initiatorUserId: 'attacker-user',
            actor,
            context,
            dialogId: 'attack-dialog',
        })
        return { actor, dialog, descriptor }
    }

    it('waits for the attacker client, then spends one charge after successful Akrobatik', async () => {
        const { actor, dialog, descriptor } = setupAttack()
        game.user = { id: 'defender-user' }

        await dispatchArmedDefenseOutcome({ ...descriptor, defended: true })

        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(game.socket.emit).toHaveBeenCalledWith('system.Ilaris', {
            type: 'resolveArmedAttackDefense',
            data: { ...descriptor, defended: true },
        })

        game.user = { id: 'attacker-user' }
        await expect(resolveArmedDefenseOutcome({ ...descriptor, defended: true })).resolves.toBe(
            true,
        )
        await expect(resolveArmedDefenseOutcome({ ...descriptor, defended: true })).resolves.toBe(
            false,
        )
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['falkenauge'])
        expect(dialog.updateModifierDisplay).toHaveBeenCalledTimes(1)
        expect(game.socket.emit).toHaveBeenCalledWith('system.Ilaris', {
            type: 'armedAttackResolved',
            data: {
                dialogId: 'attack-dialog',
                resolutionId: descriptor.resolutionId,
                damageFormula: '',
            },
        })
    })

    it('retains hit damage on failed Akrobatik and rejects a forged resolution ID', async () => {
        const { actor, dialog, descriptor } = setupAttack('armed-attack-2')

        await expect(
            resolveArmedDefenseOutcome({
                ...descriptor,
                resolutionId: 'other-attack',
                defended: false,
            }),
        ).resolves.toBe(false)
        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()

        await expect(resolveArmedDefenseOutcome({ ...descriptor, defended: false })).resolves.toBe(
            true,
        )
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['falkenauge'])
        expect(dialog.armedDamageFormula).toBe('2d6')
        expect(dialog.updateModifierDisplay).toHaveBeenCalledTimes(1)
        expect(game.socket.emit).toHaveBeenCalledWith('system.Ilaris', {
            type: 'armedAttackResolved',
            data: {
                dialogId: 'attack-dialog',
                resolutionId: descriptor.resolutionId,
                damageFormula: '2d6',
            },
        })
    })

    it('does not carry hit damage into a later defended attack', async () => {
        const { actor, dialog, descriptor } = setupAttack('armed-attack-with-damage')

        await expect(resolveArmedDefenseOutcome({ ...descriptor, defended: false })).resolves.toBe(
            true,
        )
        expect(dialog.armedDamageFormula).toBe('2d6')

        const nextEffect = {
            id: 'falkenauge-next',
            system: {
                ilarisArmedCombat: {
                    trigger: 'nextSuccessfulAttack',
                    scope: 'ranged',
                    remainingCharges: 1,
                    attackBonus: 1,
                },
            },
        }
        actor.effects.set(nextEffect.id, nextEffect)
        actor.appliedEffects = [nextEffect]
        const nextResolutionId = CombatDialog.prototype.startArmedAttackResolution.call(dialog)
        const nextDescriptor = registerArmedAttackResolution({
            resolutionId: nextResolutionId,
            initiatorUserId: 'attacker-user',
            actor,
            context: getArmedAttackContext(actor, 'ranged'),
            dialogId: 'attack-dialog',
        })
        expect(dialog.armedDamageFormula).toBe('')

        await expect(
            resolveArmedDefenseOutcome({ ...nextDescriptor, defended: true }),
        ).resolves.toBe(true)

        expect(dialog.armedDamageFormula).toBe('')
        expect(dialog.updateModifierDisplay).toHaveBeenCalledTimes(2)
        expect(game.socket.emit).toHaveBeenLastCalledWith('system.Ilaris', {
            type: 'armedAttackResolved',
            data: {
                dialogId: 'attack-dialog',
                resolutionId: nextDescriptor.resolutionId,
                damageFormula: '',
            },
        })
    })

    it('consumes an older attack while ignoring its late damage for the current attack', async () => {
        const { actor, dialog, descriptor } = setupAttack('older-attack')
        CombatDialog.prototype.startArmedAttackResolution.call(dialog)

        await expect(resolveArmedDefenseOutcome({ ...descriptor, defended: false })).resolves.toBe(
            true,
        )

        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['falkenauge'])
        expect(dialog.armedDamageFormula).toBe('')
    })

    it('routes explicit ranged no-defense through the owner-bound outcome', async () => {
        const { actor, descriptor } = setupAttack('armed-attack-3')
        game.user = { id: 'defender-user' }

        await expect(
            openDefenseForTarget(
                {},
                actor,
                'no-defense',
                {
                    ilarisArmedAttackResolution: descriptor,
                },
                'ranged',
                null,
            ),
        ).resolves.toBeNull()

        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(game.socket.emit).toHaveBeenCalledWith('system.Ilaris', {
            type: 'resolveArmedAttackDefense',
            data: { ...descriptor, defended: false },
        })
    })

    it('settles a multi-target attack only once when outcomes arrive together', async () => {
        const { actor, descriptor } = setupAttack('armed-multiple-targets')

        const results = await Promise.all([
            resolveArmedDefenseOutcome({ ...descriptor, defended: false }),
            resolveArmedDefenseOutcome({ ...descriptor, defended: false }),
        ])

        expect(results).toEqual([true, false])
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledTimes(1)
    })
})
