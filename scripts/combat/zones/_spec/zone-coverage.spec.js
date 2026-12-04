import { reconcileZoneCoverage } from '../zone-lifecycle.js'

describe('persisted Zone coverage', () => {
    test('updates only managed Regions needing the display change and is idempotent', async () => {
        global.game = { users: [{ id: 'gm', active: true, isGM: true }], user: { id: 'gm' } }
        const make = (flags, highlightMode) => ({
            flags,
            highlightMode,
            update: jest.fn(async function (data) {
                Object.assign(this, data)
            }),
        })
        const oldZone = make({ Ilaris: { zone: { applicationId: 'cast' } } }, 'standard')
        const draft = make({ Ilaris: { zoneDraft: { draftId: 'draft' } } }, 'standard')
        const already = make({ Ilaris: { zone: {} } }, 'coverage')
        const foreign = make({}, 'standard')
        const scene = { regions: [oldZone, draft, already, foreign] }
        await reconcileZoneCoverage(scene)
        await reconcileZoneCoverage(scene)
        expect(oldZone.update).toHaveBeenCalledTimes(1)
        expect(oldZone.update).toHaveBeenCalledWith({ highlightMode: 'coverage' })
        expect(draft.update).toHaveBeenCalledTimes(1)
        expect(already.update).not.toHaveBeenCalled()
        expect(foreign.update).not.toHaveBeenCalled()
    })

    test('does not update as a non-authoritative user', async () => {
        global.game = { users: [{ id: 'gm', active: true, isGM: true }], user: { id: 'player' } }
        const region = { flags: { Ilaris: { zone: {} } }, update: jest.fn() }
        await reconcileZoneCoverage({ regions: [region] })
        expect(region.update).not.toHaveBeenCalled()
    })
})
