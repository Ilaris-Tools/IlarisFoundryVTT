import {
    getArmedAttackBonus,
    getArmedAttackContext,
    getArmedDamageFormula,
    materializeArmedCombat,
    resolveArmedAttack,
} from '../armed-combat-effects.js'

const nineStrokes = {
    enabled: true,
    trigger: 'nextSuccessfulAttack',
    scope: 'any',
    inputs: [{ key: 'previousHits', default: 0, min: 0, max: 8 }],
    damage: { input: 'previousHits', perInput: 'W6' },
    charges: { base: 1, amplifiedByMaechtigeMagie: true, maechtigBonus: 1 },
}

describe('armed combat effects', () => {
    it('adds +2 AT per purchased Mächtige QS without changing its one charge', () => {
        const falkenauge = {
            enabled: true,
            trigger: 'nextSuccessfulAttack',
            scope: 'ranged',
            attackBonus: 4,
            attackBonusAmplification: {
                amplifiedByMaechtigeMagie: true,
                maechtigBonus: 2,
            },
            charges: { base: 1, amplifiedByMaechtigeMagie: false, maechtigBonus: 0 },
        }

        expect(materializeArmedCombat(falkenauge, {}, 0)).toMatchObject({
            attackBonus: 4,
            remainingCharges: 1,
        })
        expect(materializeArmedCombat(falkenauge, {}, 1)).toMatchObject({
            attackBonus: 6,
            remainingCharges: 1,
        })
        expect(materializeArmedCombat(falkenauge, {}, 2)).toMatchObject({
            attackBonus: 8,
            remainingCharges: 1,
        })
        expect(
            materializeArmedCombat(
                {
                    ...falkenauge,
                    attackBonusAmplification: {
                        amplifiedByMaechtigeMagie: false,
                        maechtigBonus: 2,
                    },
                },
                {},
                2,
            ),
        ).toMatchObject({ attackBonus: 4, remainingCharges: 1 })
    })

    it('clamps submitted inputs and only amplifies charges when configured', () => {
        expect(materializeArmedCombat(nineStrokes, { previousHits: 12 }, 2)).toMatchObject({
            inputs: { previousHits: 8 },
            remainingCharges: 3,
            damage: { units: 8, perInput: 'W6' },
        })
        expect(
            materializeArmedCombat({ ...nineStrokes, charges: { base: 1 } }, {}, 9)
                .remainingCharges,
        ).toBe(1)
    })

    it('snapshots only matching effects and retains hit-only damage separately', () => {
        const actor = {
            appliedEffects: [
                {
                    id: 'armed',
                    system: {
                        ilarisArmedCombat: {
                            scope: 'ranged',
                            remainingCharges: 2,
                            attackBonus: 4,
                            damage: { units: 5, perInput: 'W6' },
                        },
                    },
                },
            ],
        }
        const context = getArmedAttackContext(actor, 'ranged')
        expect(getArmedAttackBonus(context)).toBe(4)
        expect(getArmedDamageFormula(context)).toBe('5d6')
        expect(getArmedAttackContext(actor, 'melee').effects).toEqual([])
    })

    it('uses the same source classification as ordinary Ilaris modifier resolution', () => {
        const actor = {
            appliedEffects: [
                {
                    id: 'vorteil-parent',
                    parent: { type: 'vorteil' },
                    system: {
                        ilarisSource: 'uebernatuerlich',
                        ilarisArmedCombat: { scope: 'melee', remainingCharges: 1, attackBonus: 1 },
                    },
                },
                {
                    id: 'vorteil-flag',
                    flags: { ilaris: { sourceType: 'vorteil' } },
                    system: {
                        ilarisSource: 'uebernatuerlich',
                        ilarisArmedCombat: { scope: 'melee', remainingCharges: 1, attackBonus: 1 },
                    },
                },
                {
                    id: 'system-ordinary',
                    system: {
                        ilarisSource: 'ordinary',
                        ilarisArmedCombat: { scope: 'melee', remainingCharges: 1, attackBonus: 1 },
                    },
                },
                {
                    id: 'flags-supernatural',
                    flags: { ilaris: { sourceType: 'uebernatuerlich' } },
                    system: {
                        ilarisArmedCombat: { scope: 'melee', remainingCharges: 1, attackBonus: 1 },
                    },
                },
                {
                    id: 'system-supernatural',
                    system: {
                        ilarisSource: 'uebernatuerlich',
                        ilarisArmedCombat: { scope: 'melee', remainingCharges: 1, attackBonus: 1 },
                    },
                },
                {
                    id: 'unclassified',
                    system: {
                        ilarisArmedCombat: { scope: 'melee', remainingCharges: 1, attackBonus: 1 },
                    },
                },
            ],
        }

        expect(
            getArmedAttackContext(actor, 'melee').effects.map(({ effectId, source }) => [
                effectId,
                source,
            ]),
        ).toEqual([
            ['vorteil-parent', 'ordinary'],
            ['vorteil-flag', 'ordinary'],
            ['system-ordinary', 'ordinary'],
            ['flags-supernatural', 'uebernatuerlich'],
            ['system-supernatural', 'uebernatuerlich'],
            ['unclassified', 'ordinary'],
        ])
    })

    it('turns the authored Ilaris W6 damage into a Foundry-rollable dice term', () => {
        const context = {
            effects: [{ damage: { units: 5, perInput: 'W6' } }],
        }

        expect(getArmedDamageFormula(context)).toBe('5d6')
    })

    it('consumes one snapshotted charge on a miss and deletes only the final charge', async () => {
        const effect = { id: 'armed', system: { ilarisArmedCombat: { remainingCharges: 2 } } }
        const actor = {
            effects: new Map([['armed', effect]]),
            updateEmbeddedDocuments: jest.fn(),
            deleteEmbeddedDocuments: jest.fn(),
        }
        const context = { effects: [{ effectId: 'armed', damage: { units: 3, perInput: 'W6' } }] }
        await expect(resolveArmedAttack(actor, context, { confirmedHit: false })).resolves.toBe('')
        expect(actor.updateEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            { _id: 'armed', 'system.ilarisArmedCombat.remainingCharges': 1 },
        ])
        effect.system.ilarisArmedCombat.remainingCharges = 1
        await expect(resolveArmedAttack(actor, context, { confirmedHit: true })).resolves.toBe(
            '3d6',
        )
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['armed'])
    })

    it.each(['a miss', 'a successful defense'])(
        'consumes a matching charge after %s without adding damage',
        async (_outcome) => {
            // The resolver receives both outcomes as confirmedHit: false.
            const effect = { id: 'armed', system: { ilarisArmedCombat: { remainingCharges: 2 } } }
            const actor = {
                effects: new Map([['armed', effect]]),
                updateEmbeddedDocuments: jest.fn(),
                deleteEmbeddedDocuments: jest.fn(),
            }
            const context = {
                effects: [{ effectId: 'armed', damage: { units: 3, perInput: 'W6' } }],
            }

            await expect(resolveArmedAttack(actor, context, { confirmedHit: false })).resolves.toBe(
                '',
            )

            expect(actor.updateEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
                { _id: 'armed', 'system.ilarisArmedCombat.remainingCharges': 1 },
            ])
            expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        },
    )

    it('only arms Phexens Wurfstern itself and deletes its item with the linked marker', async () => {
        const sourceEffect = {
            id: 'phex-charge',
            parent: {
                documentName: 'Item',
                id: 'wurfstern',
                flags: { ilaris: { applicationId: 'phex' } },
            },
            system: {
                ilarisArmedCombat: {
                    scope: 'ranged',
                    remainingCharges: 1,
                    sourceItemOnly: true,
                    onExhaust: 'deleteOwningItem',
                },
            },
        }
        const marker = {
            id: 'summon-marker',
            flags: {
                ilaris: {
                    sourceType: 'summonItemMarker',
                    applicationId: 'phex',
                    summonedItemId: 'wurfstern',
                },
            },
        }
        const actor = {
            appliedEffects: [sourceEffect],
            effects: [marker],
            deleteEmbeddedDocuments: jest.fn(),
            updateEmbeddedDocuments: jest.fn(),
        }

        expect(getArmedAttackContext(actor, 'ranged', 'other-weapon').effects).toEqual([])
        const context = getArmedAttackContext(actor, 'ranged', 'wurfstern')
        await expect(resolveArmedAttack(actor, context, { confirmedHit: false })).resolves.toBe('')

        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            'summon-marker',
        ])
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('Item', ['wurfstern'])
        expect(actor.updateEmbeddedDocuments).not.toHaveBeenCalled()
    })
})
