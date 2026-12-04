import {
    assertCanonicalSubset,
    getOwnedDocumentIds,
    runE2ECleanups,
} from '../../../e2e/shared/isolation.js'

describe('E2E isolation helpers', () => {
    test('accepts a clean canonical subset without rejecting unrelated fields', () => {
        expect(() =>
            assertCanonicalSubset(
                'HatAlles',
                { system: { gesundheit: { wunden: 0, erschoepfung: 0, hp: { max: 9 } } } },
                { system: { gesundheit: { wunden: 0, erschoepfung: 0 } } },
            ),
        ).not.toThrow()
    })

    test('reports the exact persisted field when a case inherits dirty wounds', () => {
        expect(() =>
            assertCanonicalSubset(
                'HatAlles',
                { system: { gesundheit: { wunden: 20 } } },
                { system: { gesundheit: { wunden: 0 } } },
            ),
        ).toThrow(/HatAlles.*system\.gesundheit\.wunden.*expected 0.*received 20/)
    })

    test('selects only documents carrying the exact test-owned flag', () => {
        const docs = [
            { id: 'owned', flags: { Ilaris: { e2eZone: true } } },
            { id: 'other-namespace', flags: { ilaris: { e2eZone: true } } },
            { id: 'unrelated', flags: { Ilaris: { e2eOther: true } } },
        ]
        expect(getOwnedDocumentIds(docs, 'Ilaris', 'e2eZone')).toEqual(['owned'])
    })

    test('runs later cleanups and surfaces an earlier cleanup failure', async () => {
        const completed = []
        await expect(
            runE2ECleanups([
                {
                    name: 'tokens',
                    run: async () => {
                        throw new Error('Token deletion failed')
                    },
                },
                { name: 'setting', run: async () => completed.push('setting') },
            ]),
        ).rejects.toThrow(/tokens.*Token deletion failed/)
        expect(completed).toEqual(['setting'])
    })
})
