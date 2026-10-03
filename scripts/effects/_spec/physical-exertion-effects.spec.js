import { advancePhysicalExertionForPhase } from '../physical-exertion-effects.js'

function effect(interval, progress = 0, extra = {}) {
    const entry = {
        system: { ilarisPhysicalExertion: { interval, progress } },
        ...extra,
    }
    entry.update = jest.fn().mockImplementation(async (change) => {
        entry.system.ilarisPhysicalExertion.progress =
            change['system.ilarisPhysicalExertion.progress']
    })
    return entry
}

function actor(effects, exhaustion = 0) {
    const held = {
        effects,
        system: { gesundheit: { erschoepfung: exhaustion } },
    }
    held.update = jest.fn().mockImplementation(async (change) => {
        held.system.gesundheit.erschoepfung = change['system.gesundheit.erschoepfung']
    })
    return held
}

describe('Corpofesso phase outcome', () => {
    it('counts a phase without a roll and awards one direct exhaustion at the target interval', async () => {
        const corpofesso = effect(2)
        const held = actor([corpofesso])

        await advancePhysicalExertionForPhase(held)
        expect(corpofesso.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(held.system.gesundheit.erschoepfung).toBe(0)

        await advancePhysicalExertionForPhase(held)
        expect(corpofesso.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(held.system.gesundheit.erschoepfung).toBe(1)
        expect(held.update).toHaveBeenCalledWith({ 'system.gesundheit.erschoepfung': 1 })
    })

    it('advances concurrent effects independently and adds both matured outcomes', async () => {
        const first = effect(2, 1)
        const second = effect(3, 1)
        const held = actor([first, second], 4)

        await advancePhysicalExertionForPhase(held)
        expect(held.system.gesundheit.erschoepfung).toBe(5)
        expect(first.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(second.system.ilarisPhysicalExertion.progress).toBe(2)

        await advancePhysicalExertionForPhase(held)
        expect(held.system.gesundheit.erschoepfung).toBe(6)
        expect(first.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(second.system.ilarisPhysicalExertion.progress).toBe(0)
    })

    it('ignores disabled, suppressed, invalid, and ordinary effects', async () => {
        const ignored = [
            effect(1, 0, { disabled: true }),
            effect(1, 0, { isSuppressed: true }),
            effect(0),
            effect(-1),
            effect(1.5),
            effect(Infinity),
            { system: {}, changes: [{ type: 'dot', value: '1' }], update: jest.fn() },
        ]
        const held = actor(ignored)

        await advancePhysicalExertionForPhase(held)

        expect(held.update).not.toHaveBeenCalled()
        for (const entry of ignored) expect(entry.update).not.toHaveBeenCalled()
    })

    it('uses the Foundry embedded-effect collection', async () => {
        const corpofesso = effect(1)
        const held = actor(new Map([['effect-id', corpofesso]]))

        await advancePhysicalExertionForPhase(held)

        expect(held.system.gesundheit.erschoepfung).toBe(1)
        expect(corpofesso.system.ilarisPhysicalExertion.progress).toBe(0)
    })
})
