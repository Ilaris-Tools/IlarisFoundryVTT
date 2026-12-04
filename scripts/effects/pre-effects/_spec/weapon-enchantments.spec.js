import {
    applyWeaponEnchantment,
    getEligibleWeaponOptions,
    getWeaponEnchantmentCombatContext,
    getWeaponDamageType,
    getWeaponEnchantments,
    getWeaponEnchantmentRows,
    releaseWeaponEnchantment,
    reduceWeaponEnchantmentsForCombatant,
} from '../weapon-enchantments.js'

function weapon(id, name, enchantments = []) {
    const item = {
        id,
        name,
        type: 'nahkampfwaffe',
        flags: { ilaris: { weaponEnchantments: enchantments } },
        update: jest.fn().mockImplementation(async (data) => {
            if (data['flags.ilaris.weaponEnchantments'])
                item.flags.ilaris.weaponEnchantments = data['flags.ilaris.weaponEnchantments']
        }),
    }
    return item
}

function actorWithItems(items) {
    return {
        uuid: 'Actor.caster',
        items: new Map(items.map((item) => [item.id, item])),
    }
}

describe('weapon enchantments', () => {
    it('explains the actual Bannschwert transformation in the weapon row', () => {
        const sword = weapon('sword', 'Schwert', [
            {
                applicationId: 'bind-1',
                source: { spellName: 'Bannschwert' },
                magisch: true,
                banishmentBonus: 2,
                lifecycle: { type: 'persistent' },
            },
        ])
        expect(getWeaponEnchantmentRows(sword)[0]).toMatchObject({
            sourceLabel: 'Bannschwert',
            tooltip: expect.stringContaining('Schadenstyp Magisch'),
        })
    })
    it('lists only owned melee and ranged weapon Items', () => {
        const sword = weapon('sword', 'Schwert')
        const bow = { ...weapon('bow', 'Bogen'), type: 'fernkampfwaffe' }
        const trinket = { id: 'trinket', name: 'Talisman', type: 'gegenstand' }

        expect(getEligibleWeaponOptions(actorWithItems([sword, bow, trinket]))).toEqual([
            { id: 'bow', name: 'Bogen', type: 'fernkampfwaffe' },
            { id: 'sword', name: 'Schwert', type: 'nahkampfwaffe' },
        ])
    })

    it('writes source provenance without changing base weapon fields', async () => {
        const sword = weapon('sword', 'Schwert')
        sword.system = { tp: '1W6+2', wm_at: 1 }
        const caster = actorWithItems([sword])

        await applyWeaponEnchantment({
            caster,
            selectedWeaponId: sword.id,
            spellItem: { uuid: 'Item.bannschwert', name: 'Bannschwert' },
            preEffect: {
                weaponEnchantment: {
                    enabled: true,
                    magisch: true,
                    banishmentBonus: 2,
                    lifecycle: { type: 'persistent' },
                },
            },
            applicationId: 'bind-1',
            preEffectIndex: 0,
        })

        expect(sword.update).toHaveBeenCalledWith({
            'flags.ilaris.weaponEnchantments': [
                expect.objectContaining({
                    applicationId: 'bind-1',
                    magisch: true,
                    banishmentBonus: 2,
                    lifecycle: { type: 'persistent' },
                    source: {
                        spellUuid: 'Item.bannschwert',
                        spellName: 'Bannschwert',
                        casterUuid: 'Actor.caster',
                        preEffectIndex: 0,
                    },
                }),
            ],
        })
        expect(sword.system).toEqual({ tp: '1W6+2', wm_at: 1 })
    })

    it('rejects a non-weapon or weapon not owned by the caster', async () => {
        const sword = weapon('sword', 'Schwert')
        const caster = actorWithItems([sword])

        await expect(
            applyWeaponEnchantment({
                caster,
                selectedWeaponId: 'foreign',
                spellItem: { uuid: 'Item.bannschwert' },
                preEffect: { weaponEnchantment: { enabled: true } },
            }),
        ).rejects.toThrow('eigene Nahkampf- oder Fernkampfwaffe')

        caster.items.set('trinket', { id: 'trinket', type: 'gegenstand' })
        await expect(
            applyWeaponEnchantment({
                caster,
                selectedWeaponId: 'trinket',
                spellItem: { uuid: 'Item.bannschwert' },
                preEffect: { weaponEnchantment: { enabled: true } },
            }),
        ).rejects.toThrow('eigene Nahkampf- oder Fernkampfwaffe')
    })

    it('releases exactly one persistent application and leaves another intact', async () => {
        const first = { applicationId: 'first', lifecycle: { type: 'persistent' } }
        const second = { applicationId: 'second', lifecycle: { type: 'persistent' } }
        const sword = weapon('sword', 'Schwert', [first, second])

        await releaseWeaponEnchantment(sword, 'first')

        expect(sword.update).toHaveBeenCalledWith({
            'flags.ilaris.weaponEnchantments': [second],
        })
    })

    it('marks the weapon magical but adds the banishment bonus only in explicit context', () => {
        const sword = weapon('sword', 'Schwert', [
            {
                applicationId: 'bind-1',
                magisch: true,
                banishmentBonus: 2,
                lifecycle: { type: 'persistent' },
            },
        ])

        expect(
            getWeaponEnchantmentCombatContext(sword, { banishmentAgainstSummoned: false }),
        ).toEqual({ magisch: true, banishmentBonus: 0 })
        expect(
            getWeaponEnchantmentCombatContext(sword, { banishmentAgainstSummoned: true }),
        ).toEqual({ magisch: true, banishmentBonus: 2 })
    })

    it('uses a legacy magic flag only when no active Item damage-type override exists', () => {
        const sword = weapon('sword', 'Schwert', [{ magisch: true }])
        sword.system = { schadenstyp: 'PROFAN' }
        expect(getWeaponDamageType(sword)).toBe('MAGISCH')

        sword.effects = [
            {
                disabled: false,
                isSuppressed: false,
                transfer: false,
                changes: [
                    {
                        key: 'system.schadenstyp',
                        type: 'override',
                        value: 'PROFAN',
                        get mode() {
                            throw new Error('numeric ActiveEffect mode was read')
                        },
                    },
                ],
            },
        ]
        expect(getWeaponDamageType(sword)).toBe('PROFAN')

        sword.effects[0].disabled = true
        expect(getWeaponDamageType(sword)).toBe('MAGISCH')

        sword.effects[0].disabled = false
        sword.effects[0].changes[0].type = 'add'
        expect(getWeaponDamageType(sword)).toBe('MAGISCH')
    })

    it('does not add the legacy banishment bonus again for a linked transferred effect', () => {
        const sword = weapon('sword', 'Schwert', [
            {
                applicationId: 'existing-binding',
                source: { spellUuid: 'Item.bannschwert' },
                magisch: true,
                banishmentBonus: 2,
            },
        ])
        sword.effects = [
            {
                disabled: false,
                isSuppressed: false,
                transfer: true,
                flags: {
                    ilaris: {
                        applicationId: 'existing-binding',
                        spellUuid: 'Item.bannschwert',
                        itemEffectKind: 'transfer',
                    },
                },
            },
        ]

        expect(
            getWeaponEnchantmentCombatContext(sword, { banishmentAgainstSummoned: true }),
        ).toEqual({ magisch: true, banishmentBonus: 0 })
    })

    it('keeps a distinct legacy application even when a new effect has the same spell', () => {
        const sword = weapon('sword', 'Schwert', [
            {
                applicationId: 'old-binding',
                source: { spellUuid: 'Item.bannschwert' },
                magisch: true,
                banishmentBonus: 2,
            },
        ])
        sword.effects = [
            {
                transfer: true,
                flags: {
                    ilaris: {
                        applicationId: 'new-binding',
                        spellUuid: 'Item.bannschwert',
                        itemEffectKind: 'transfer',
                    },
                },
            },
        ]

        expect(
            getWeaponEnchantmentCombatContext(sword, { banishmentAgainstSummoned: true }),
        ).toEqual({ magisch: true, banishmentBonus: 2 })
    })

    it('decrements temporary bindings and preserves persistent ones', async () => {
        const temporary = {
            applicationId: 'temporary',
            lifecycle: { type: 'ownerTurns', remaining: 1 },
        }
        const persistent = { applicationId: 'persistent', lifecycle: { type: 'persistent' } }
        const sword = weapon('sword', 'Schwert', [temporary, persistent])
        const actor = actorWithItems([sword])

        await reduceWeaponEnchantmentsForCombatant({ actor })

        expect(sword.update).toHaveBeenCalledWith({
            'flags.ilaris.weaponEnchantments': [persistent],
        })
        expect(getWeaponEnchantments(sword)).toEqual([persistent])
    })
})
