import {
    getIlarisSituationTags,
    getRelevantIlarisSituationControls,
    validateIlarisSituations,
} from '../ilaris-roll-situations.js'

describe('world situation catalogue', () => {
    const catalogue = [
        { id: 'duel', label: 'Rededuell', dialogs: ['fertigkeit'] },
        { id: 'wait', label: 'Abwarten', parents: ['duel'], dialogs: ['fertigkeit'] },
        { id: 'water', label: 'Unter Wasser', dialogs: ['fertigkeit'] },
    ]

    beforeEach(() => {
        game.settings.get.mockReturnValue(JSON.stringify(catalogue))
    })

    it('expands configured parents without duplicating selected conditions', () => {
        expect(getIlarisSituationTags(['wait', 'duel', 'water'])).toEqual(['wait', 'duel', 'water'])
    })

    it('rejects unknown and cyclic parent references', () => {
        expect(() => validateIlarisSituations([{ id: 'a', label: 'A', parents: ['b'] }])).toThrow()
        expect(() =>
            validateIlarisSituations([
                { id: 'a', label: 'A', parents: ['b'] },
                { id: 'b', label: 'B', parents: ['a'] },
            ]),
        ).toThrow()
    })

    it('offers implied child conditions while respecting the affected talent', () => {
        const actor = {
            effects: [
                {
                    name: 'Vorausschauend',
                    system: {
                        ilarisModifiers: [
                            {
                                target: 'probe',
                                value: '2',
                                selector: { situation: ['duel'], talent: ['Überreden'] },
                            },
                        ],
                    },
                },
            ],
        }
        const matching = getRelevantIlarisSituationControls(actor, {
            target: 'probe',
            talent: 'Überreden',
            dialog: 'fertigkeit',
        })
        expect(matching.boolean.map((entry) => entry.id)).toEqual(['duel', 'wait'])
        const unrelated = getRelevantIlarisSituationControls(actor, {
            target: 'probe',
            talent: 'Pirschen',
            dialog: 'fertigkeit',
        })
        expect(unrelated.boolean).toEqual([])
    })

    it('makes a configured condition reusable in a different dialog type', () => {
        const actor = {
            effects: [
                {
                    system: {
                        ilarisModifiers: [
                            {
                                target: 'probe',
                                value: '2',
                                selector: { situation: ['duel'] },
                            },
                        ],
                    },
                },
            ],
        }
        const controls = getRelevantIlarisSituationControls(actor, {
            target: 'probe',
            dialog: 'uebernatuerlich',
        })
        expect(controls.boolean.map((entry) => entry.id)).toEqual(['duel', 'wait'])
    })
})
