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

function actor(effects, exhaustion = 0, system = {}) {
    const held = {
        effects,
        system: { gesundheit: { erschoepfung: exhaustion }, ...system },
    }
    held.update = jest.fn().mockImplementation(async (change) => {
        held.system.gesundheit.erschoepfung = change['system.gesundheit.erschoepfung']
    })
    return held
}

describe('Corpofesso phase outcome', () => {
    afterEach(() => jest.restoreAllMocks())

    it('reads the current DH value from its fixed source without losing counted phases', async () => {
        const corpofesso = effect(3, 2)
        corpofesso.system.ilarisPhysicalExertion.intervalSource = 'system.abgeleitete.dh'
        const held = actor([corpofesso], 0, { abgeleitete: { dh: 6 } })

        await advancePhysicalExertionForPhase(held)
        expect(corpofesso.system.ilarisPhysicalExertion.progress).toBe(3)
        expect(held.system.gesundheit.erschoepfung).toBe(0)

        held.system.abgeleitete.dh = 2
        await advancePhysicalExertionForPhase(held)
        expect(corpofesso.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(held.system.gesundheit.erschoepfung).toBe(1)
        expect(corpofesso.system.ilarisPhysicalExertion.intervalSource).toBe(
            'system.abgeleitete.dh',
        )
    })

    it('supports independent MU and WS sources alongside legacy snapshots', async () => {
        const mu = effect(50, 1)
        mu.system.ilarisPhysicalExertion.intervalSource = 'system.attribute.MU.wert'
        const ws = effect(50, 0)
        ws.system.ilarisPhysicalExertion.intervalSource = 'system.abgeleitete.ws'
        const legacy = effect(2, 1)
        const held = actor([mu, ws, legacy], 0, {
            attribute: { MU: { wert: 2 } },
            abgeleitete: { ws: 3 },
        })

        await advancePhysicalExertionForPhase(held)
        expect(held.system.gesundheit.erschoepfung).toBe(2)
        expect(mu.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(ws.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(legacy.system.ilarisPhysicalExertion.progress).toBe(0)
    })

    it.each([
        ['outside actor system', 'name', { abgeleitete: { dh: 2 } }],
        ['missing property', 'system.abgeleitete.dh', { abgeleitete: {} }],
        ['nonnumeric property', 'system.abgeleitete.dh', { abgeleitete: { dh: '2' } }],
        ['nonfinite property', 'system.abgeleitete.dh', { abgeleitete: { dh: Infinity } }],
        ['nonpositive property', 'system.abgeleitete.dh', { abgeleitete: { dh: 0 } }],
    ])('pauses %s without falling back to its snapshot', async (_case, path, system) => {
        const warning = jest.spyOn(console, 'warn').mockImplementation(() => {})
        const invalid = effect(1, 1)
        invalid.system.ilarisPhysicalExertion.intervalSource = path
        const valid = effect(1)
        const held = actor([invalid, valid], 0, system)

        await advancePhysicalExertionForPhase(held)
        expect(invalid.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(invalid.update).not.toHaveBeenCalled()
        expect(held.system.gesundheit.erschoepfung).toBe(1)
        expect(valid.update).toHaveBeenCalledWith({ 'system.ilarisPhysicalExertion.progress': 0 })

        await advancePhysicalExertionForPhase(held)
        expect(warning).toHaveBeenCalledTimes(1)
        expect(warning).toHaveBeenCalledWith(
            'Ilaris: invalid physical-exertion interval source',
            expect.objectContaining({ path }),
        )
    })

    it('floors a positive numeric source and resumes once it becomes valid', async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => {})
        const sourced = effect(1, 1)
        sourced.system.ilarisPhysicalExertion.intervalSource = 'system.abgeleitete.dh'
        const held = actor([sourced], 0, { abgeleitete: { dh: 0 } })

        await advancePhysicalExertionForPhase(held)
        expect(sourced.system.ilarisPhysicalExertion.progress).toBe(1)
        held.system.abgeleitete.dh = 2.8
        await advancePhysicalExertionForPhase(held)
        expect(held.system.gesundheit.erschoepfung).toBe(1)
        expect(sourced.system.ilarisPhysicalExertion.progress).toBe(0)
    })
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
