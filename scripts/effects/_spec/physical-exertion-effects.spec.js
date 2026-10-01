import {
    registerPhysicalExertionEffects,
    resolvePhysicalExertion,
} from '../physical-exertion-effects.js'

function effect(interval, progress = 0) {
    return {
        system: { ilarisPhysicalExertion: { interval, progress } },
        update: jest.fn().mockResolvedValue(undefined),
    }
}

function actor(effects, exhaustion = 0) {
    return {
        effects,
        system: { gesundheit: { erschoepfung: exhaustion } },
        update: jest.fn().mockResolvedValue(undefined),
    }
}

describe('physical exertion effects', () => {
    it('requires an explicit physical skill movement context', async () => {
        const held = actor([effect(2)])
        await resolvePhysicalExertion(held, {
            skillCategory: 'koerperlich',
            physicalExertion: false,
        })
        await resolvePhysicalExertion(held, { skillCategory: 'geistig', physicalExertion: true })
        expect(held.update).not.toHaveBeenCalled()
        expect(held.effects[0].update).not.toHaveBeenCalled()
    })

    it('adds one exhaustion at the effect-owned interval and repeats', async () => {
        const held = actor([effect(2)])
        const event = { skillCategory: 'koerperlich', physicalExertion: true }
        await resolvePhysicalExertion(held, event)
        expect(held.effects[0].update).toHaveBeenLastCalledWith({
            'system.ilarisPhysicalExertion.progress': 1,
        })
        await resolvePhysicalExertion(held, event)
        expect(held.update).toHaveBeenCalledWith({ 'system.gesundheit.erschoepfung': 1 })
        expect(held.effects[0].update).toHaveBeenLastCalledWith({
            'system.ilarisPhysicalExertion.progress': 0,
        })
    })

    it('advances concurrent effects independently and qualifies combat automatically', async () => {
        const first = effect(2, 1)
        const second = effect(3, 1)
        const held = actor([first, second])
        await resolvePhysicalExertion(held, { combat: true })
        expect(held.update).toHaveBeenCalledWith({ 'system.gesundheit.erschoepfung': 1 })
        expect(first.update).toHaveBeenCalledWith({
            'system.ilarisPhysicalExertion.progress': 0,
        })
        expect(second.update).toHaveBeenCalledWith({
            'system.ilarisPhysicalExertion.progress': 2,
        })
    })

    it('ignores disabled effects', async () => {
        const inactive = { ...effect(1), disabled: true }
        const held = actor([inactive])
        await resolvePhysicalExertion(held, { combat: true })
        expect(held.update).not.toHaveBeenCalled()
        expect(inactive.update).not.toHaveBeenCalled()
    })

    it('does nothing when the target has no active Corpofesso effect', async () => {
        const held = actor([])
        await resolvePhysicalExertion(held, { combat: true })
        expect(held.update).not.toHaveBeenCalled()
    })

    it('ignores ordinary effects without a positive exertion interval', async () => {
        const ordinary = { system: {}, update: jest.fn() }
        const unconfigured = { system: { ilarisPhysicalExertion: {} }, update: jest.fn() }
        const damageOverTime = {
            system: {},
            changes: [{ key: 'dot', type: 'dot', value: '1' }],
            update: jest.fn(),
        }
        const invalid = effect(0)
        const held = actor([ordinary, unconfigured, damageOverTime, invalid])

        await resolvePhysicalExertion(held, { combat: true })

        expect(held.update).not.toHaveBeenCalled()
        for (const effect of held.effects) expect(effect.update).not.toHaveBeenCalled()
    })

    it('supports the Foundry embedded-effect collection interface', async () => {
        const active = effect(1)
        const held = actor([])
        held.effects = new Map([['effect-id', active]])

        await resolvePhysicalExertion(held, { combat: true })

        expect(held.update).toHaveBeenCalledWith({ 'system.gesundheit.erschoepfung': 1 })
        expect(active.update).toHaveBeenCalledWith({
            'system.ilarisPhysicalExertion.progress': 0,
        })
    })

    it('normalizes skill and combat hooks into one completed activity event', async () => {
        const listeners = new Map()
        global.window = {}
        global.Hooks = {
            on: jest.fn((name, callback) => listeners.set(name, callback)),
            callAll: jest.fn(),
        }
        const held = actor([effect(1)])

        registerPhysicalExertionEffects()
        await listeners.get('Ilaris.postSkillRoll')(
            { actor: held },
            { skillCategory: 'koerperlich', physicalExertion: true },
        )
        await listeners.get('Ilaris.postAngriff')({}, { actor: held })

        expect(Hooks.callAll).toHaveBeenNthCalledWith(
            1,
            'Ilaris.completedActivity',
            held,
            expect.objectContaining({ combat: false, physicalExertion: true }),
        )
        expect(Hooks.callAll).toHaveBeenNthCalledWith(2, 'Ilaris.completedActivity', held, {
            combat: true,
        })

        await listeners.get('Ilaris.completedActivity')(held, { combat: true })
        expect(held.update).toHaveBeenCalledWith({ 'system.gesundheit.erschoepfung': 1 })
    })
})
