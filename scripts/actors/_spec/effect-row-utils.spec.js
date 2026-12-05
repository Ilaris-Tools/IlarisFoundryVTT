import {
    countEffectRows,
    effectRowOrigins,
    filterEffectRows,
    prepareEffectRows,
} from '../sheets/effect-row-utils.js'

describe('Held effect rows', () => {
    it('explains the pending Nachbrennen consequence and its owner-turn countdown', () => {
        const [row] = prepareEffectRows([
            {
                id: 'burning',
                name: 'Nachbrennen',
                system: {
                    ilarisCondition: {
                        statusId: 'Nachbrennen',
                        sources: [
                            {
                                id: 'fire',
                                type: 'nachbrennen',
                                timing: { durationType: 'ownerTurns', remaining: 3 },
                            },
                        ],
                    },
                },
                duration: {},
            },
        ])
        expect(row.isPermanent).toBe(false)
        expect(row.effectDurationLabel).toBe('Noch 3 eigene Züge')
        expect(row.effectRuleLabel).toContain('1 Wunde')
    })

    it('shows owner-turn and native duration independently from armed charges', () => {
        const prepared = prepareEffectRows([
            {
                id: 'owner',
                name: 'Owner turns',
                system: {
                    ilarisTiming: { durationType: 'ownerTurns', remaining: 3 },
                    ilarisArmedCombat: { remainingCharges: 2 },
                },
                duration: { remaining: 12 },
            },
            {
                id: 'condition',
                name: 'Sehr schlechte Position (Liegend)',
                system: {
                    ilarisCondition: {
                        statusId: 'Position4',
                        sources: [
                            { id: 'manual', type: 'manual' },
                            {
                                id: 'maneuver',
                                type: 'preEffect',
                                spellName: 'Fluch des Gewürms',
                                castSkill: 'Hexerei',
                            },
                        ],
                    },
                },
                duration: {},
            },
            { id: 'native', name: 'Native', system: {}, duration: { remaining: 4 } },
            { id: 'indefinite', name: 'Indefinite', system: {}, duration: {} },
        ])
        // Rows are sorted temporary-first, so look them up by id instead of by position.
        const byId = Object.fromEntries(prepared.map((row) => [row._id, row]))
        const { owner: ownerTurns, condition, native: nativeDuration, indefinite } = byId

        expect(ownerTurns).toMatchObject({
            effectDurationLabel: 'Dauer: 3 Runden',
            armedChargesLabel: 'Ladungen: 2',
        })
        expect(condition.conditionSourcesLabel).toBe(
            'Quellen: manuell, Fluch des Gewürms (Hexerei)',
        )
        expect(nativeDuration.effectDurationLabel).toBe('Dauer: 4 Runden')
        expect(nativeDuration.armedChargesLabel).toBe('')
        expect(indefinite.effectDurationLabel).toBe('')
        expect(indefinite.armedChargesLabel).toBe('')
    })

    it('marks effects without duration or charges as permanent', () => {
        const prepared = prepareEffectRows([
            {
                id: 'owner',
                name: 'Owner turns',
                system: { ilarisTiming: { durationType: 'ownerTurns', remaining: 3 } },
                duration: {},
            },
            {
                id: 'condition',
                name: 'Zustand',
                system: { ilarisCondition: { statusId: 'Position4', sources: [] } },
                duration: {},
            },
            { id: 'native', name: 'Native', system: {}, duration: { remaining: 4 } },
            {
                id: 'charges',
                name: 'Nur Ladungen',
                system: { ilarisArmedCombat: { remainingCharges: 2 } },
                duration: {},
            },
        ])
        const byId = Object.fromEntries(prepared.map((row) => [row._id, row]))

        // Only counters decide; origin and condition sources are irrelevant here.
        expect(byId.owner.isPermanent).toBe(false)
        expect(byId.native.isPermanent).toBe(false)
        expect(byId.charges.isPermanent).toBe(false)
        expect(byId.condition.isPermanent).toBe(true)
    })

    it('does not treat armed charges as a duration', () => {
        const [row] = prepareEffectRows([
            {
                id: 'charges',
                name: 'Nur Ladungen',
                system: { ilarisArmedCombat: { remainingCharges: 2 } },
                duration: {},
            },
        ])

        expect(row.effectDurationLabel).toBe('')
        expect(row.armedChargesLabel).toBe('Ladungen: 2')
        expect(row.isPermanent).toBe(false)
    })

    it('labels the origin from flags.ilaris.sourceType', () => {
        const rows = prepareEffectRows([
            { id: '1', name: 'a', flags: { ilaris: { sourceType: 'vorteil' } } },
            { id: '2', name: 'b', flags: { ilaris: { sourceType: 'uebernatuerlich' } } },
            { id: '3', name: 'c', flags: { ilaris: { sourceType: 'maneuver' } } },
            { id: '4', name: 'd', flags: { ilaris: { sourceType: 'manual' } } },
            { id: '5', name: 'e', flags: { ilaris: { sourceType: 'spellSphereMarker' } } },
            { id: '6', name: 'f', flags: { ilaris: { sourceType: 'summonCreatureMarker' } } },
            { id: '7', name: 'g', flags: { ilaris: { sourceType: 'summonItemMarker' } } },
            { id: '8', name: 'h' },
            { id: '9', name: 'i', flags: { ilaris: { sourceType: 'etwasNeues' } } },
        ])

        expect(rows.map((row) => row.sourceLabel)).toEqual([
            'Vorteil',
            'Zauber',
            'Manöver',
            'Manuell',
            'Zauberkugel',
            'Beschworene Kreatur',
            'Beschworener Gegenstand',
            'Unbekannt',
            'Unbekannt',
        ])
    })

    it('passes the disabled state through without inventing one', () => {
        const [plain, disabled] = prepareEffectRows([
            { id: '1', name: 'aktiv' },
            { id: '2', name: 'aus', disabled: true },
        ])

        expect(plain.disabled).toBe(false)
        expect(disabled.disabled).toBe(true)
    })

    it('keeps the incoming order inside each lifetime group', () => {
        const rows = prepareEffectRows([
            { id: 'p1', name: 'dauerhaft 1', duration: {} },
            { id: 't1', name: 'temporär 1', duration: { remaining: 2 } },
            { id: 'p2', name: 'dauerhaft 2', duration: {} },
            { id: 't2', name: 'temporär 2', duration: { remaining: 1 } },
        ])

        expect(rows.map((row) => row._id)).toEqual(['t1', 't2', 'p1', 'p2'])
    })
})

describe('Held effect row filter', () => {
    const rows = prepareEffectRows([
        {
            id: 't1',
            name: 'Nachbrennen',
            flags: { ilaris: { sourceType: 'uebernatuerlich' } },
            system: { ilarisArmedCombat: { remainingCharges: 3 } },
            duration: { remaining: 2 },
        },
        {
            id: 't2',
            name: 'Armatrutz',
            flags: { ilaris: { sourceType: 'uebernatuerlich' } },
            duration: { remaining: 5 },
        },
        {
            id: 'p1',
            name: 'Fluch des Gewürms',
            flags: { ilaris: { sourceType: 'vorteil' } },
            duration: {},
        },
    ])

    it('returns every row for the default filter', () => {
        expect(filterEffectRows(rows, {}).map((row) => row._id)).toEqual(['t1', 't2', 'p1'])
    })

    it('filters by lifetime', () => {
        expect(filterEffectRows(rows, { status: 'temporary' }).map((r) => r._id)).toEqual([
            't1',
            't2',
        ])
        expect(filterEffectRows(rows, { status: 'permanent' }).map((r) => r._id)).toEqual(['p1'])
    })

    it('falls back to every row for an unknown lifetime', () => {
        expect(filterEffectRows(rows, { status: 'irgendwas' })).toHaveLength(3)
    })

    it('filters by origin label', () => {
        expect(filterEffectRows(rows, { origin: 'Vorteil' }).map((r) => r._id)).toEqual(['p1'])
        expect(filterEffectRows(rows, { origin: 'Zauber' }).map((r) => r._id)).toEqual(['t1', 't2'])
        expect(filterEffectRows(rows, { origin: '' })).toHaveLength(3)
    })

    it('searches name and origin ignoring case and surrounding blanks', () => {
        expect(filterEffectRows(rows, { query: '  nachBRENNEN ' }).map((r) => r._id)).toEqual([
            't1',
        ])
        expect(filterEffectRows(rows, { query: 'vorteil' }).map((r) => r._id)).toEqual(['p1'])
        expect(filterEffectRows(rows, { query: 'gibtesnicht' })).toHaveLength(0)
    })

    it('combines lifetime, origin and search', () => {
        expect(
            filterEffectRows(rows, { status: 'temporary', origin: 'Zauber', query: 'arm' }).map(
                (r) => r._id,
            ),
        ).toEqual(['t2'])
    })

    it('counts rows over the unfiltered set', () => {
        expect(countEffectRows(rows)).toEqual({ all: 3, temporary: 2, permanent: 1 })
    })

    it('lists the distinct origins present, sorted', () => {
        expect(effectRowOrigins(rows)).toEqual(['Vorteil', 'Zauber'])
    })
})
