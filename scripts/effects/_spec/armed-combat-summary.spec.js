import { hasMeaningfulArmedCombat } from '../armed-combat-summary.js'

describe('hasMeaningfulArmedCombat', () => {
    it('hides the model default empty payload', () => {
        expect(hasMeaningfulArmedCombat({})).toBe(false)
    })

    it('hides a partial payload without an armed trigger and scope', () => {
        expect(hasMeaningfulArmedCombat({ attackBonus: 4, remainingCharges: 1 })).toBe(false)
    })

    it('recognizes a charged armed effect even with a zero bonus', () => {
        expect(
            hasMeaningfulArmedCombat({
                trigger: 'nextSuccessfulAttack',
                scope: 'ranged',
                attackBonus: 0,
                remainingCharges: 1,
            }),
        ).toBe(true)
    })

    it('recognizes an armed attack bonus', () => {
        expect(
            hasMeaningfulArmedCombat({
                trigger: 'nextSuccessfulAttack',
                scope: 'ranged',
                attackBonus: 4,
            }),
        ).toBe(true)
    })
})
