import {
    parsePreEffectProposal,
    createPreEffectReview,
    buildAcceptedPreEffectUpdate,
} from '../llm-pre-effect-proposal.js'
import { buildPreEffectPrompt } from '../llm-prompt-builder.js'

const options = {
    systemKeys: ['system.gesundheit.wunden', 'system.abgeleitete.gs'],
    damageTypes: [{ value: 'FEUER' }],
    itemType: 'zauber',
    skillCatalog: [
        { fertigkeit: 'Wahrnehmung', talente: ['Wachsamkeit'] },
        { fertigkeit: 'Andere Fertigkeit', talente: ['Anderes Talent'] },
    ],
}

const marker = {
    baseDuration: 16,
    durationType: 'ownerTurns',
    instant: false,
    marker: { enabled: true },
}
const assessment = [
    {
        source: 'The target recognizes the caster',
        status: 'automated',
        explanation: 'Visible marker',
        updateFields: ['preEffects'],
    },
]
const proposal = (updates, classification = 'marker-only', ruleAssessment = assessment) =>
    JSON.stringify({ classification, ruleAssessment, updates })

describe('reviewable LLM pre-effect proposal', () => {
    it('rejects malformed JSON with a bounded excerpt', () => {
        try {
            parsePreEffectProposal('{invalid', options)
            throw new Error('Expected invalid JSON to be rejected')
        } catch (error) {
            expect(error.message).toContain('kein gültiges JSON')
            expect(error.responseExcerpt).toBe('{invalid')
        }
    })
    it('accepts a visible marker and leaves omitted fields alone', () => {
        const parsed = parsePreEffectProposal(proposal({ preEffects: [marker] }), options)
        expect(parsed.applicable).toBe(true)
        expect(parsed.updates).toEqual({ preEffects: [marker] })
    })

    it('rejects a syntactically valid no-op and invented properties', () => {
        expect(() => parsePreEffectProposal(proposal({ preEffects: [{}] }), options)).toThrow()
        expect(() =>
            parsePreEffectProposal(proposal({ preEffects: [marker], invented: true }), options),
        ).toThrow()
        expect(() =>
            parsePreEffectProposal(
                JSON.stringify({
                    classification: 'complete',
                    ruleAssessment: assessment,
                    updates: { preEffects: [marker] },
                    secret: 'x',
                }),
                options,
            ),
        ).toThrow()
    })

    it('rejects unsupported system paths and damage types', () => {
        const base = {
            instant: true,
            changes: [
                { key: 'system.gesundheit.wunden', type: 'add', value: '4W6', damageType: 'FEUER' },
            ],
        }
        expect(
            parsePreEffectProposal(proposal({ preEffects: [base] }, 'complete'), options)
                .applicable,
        ).toBe(true)
        expect(() =>
            parsePreEffectProposal(
                proposal(
                    {
                        preEffects: [
                            { ...base, changes: [{ ...base.changes[0], key: 'system.evil' }] },
                        ],
                    },
                    'complete',
                ),
                options,
            ),
        ).toThrow()
        expect(() =>
            parsePreEffectProposal(
                proposal(
                    {
                        preEffects: [
                            { ...base, changes: [{ ...base.changes[0], damageType: 'ICE' }] },
                        ],
                    },
                    'complete',
                ),
                options,
            ),
        ).toThrow()
    })

    it('rejects a disabled or damage-gating avoidTest and accepts separate damage and resistance', () => {
        const effect = {
            instant: true,
            changes: [
                {
                    key: 'system.gesundheit.wunden',
                    type: 'add',
                    value: '4W6',
                    damageType: 'FEUER',
                },
            ],
        }
        expect(() =>
            parsePreEffectProposal(
                proposal(
                    { preEffects: [{ ...effect, avoidTest: { enabled: false } }] },
                    'complete',
                ),
                options,
            ),
        ).toThrow(/avoidTest.enabled muss wahr sein/)

        const resistance = {
            baseDuration: 1,
            avoidTest: {
                enabled: true,
                fertigkeit: 'Wahrnehmung',
                talent: 'Wachsamkeit',
                resistDifficulty: 12,
            },
            resistanceOutcomes: {
                success: { enabled: true, ilarisModifiers: [{ target: 'at', value: '+2' }] },
            },
        }
        expect(() =>
            parsePreEffectProposal(
                proposal(
                    { preEffects: [{ ...effect, avoidTest: resistance.avoidTest }] },
                    'complete',
                ),
                options,
            ),
        ).toThrow(/getrennte Pre-Effects/)
        const accepted = parsePreEffectProposal(
            proposal(
                {
                    preEffects: [effect, resistance],
                },
                'complete',
            ),
            options,
        )
        expect(accepted.applicable).toBe(true)
        expect(accepted.updates.preEffects[0].avoidTest).toBeUndefined()
        expect(accepted.updates.preEffects[1].avoidTest).toEqual({
            enabled: true,
            fertigkeit: 'Wahrnehmung',
            talent: 'Wachsamkeit',
            resistDifficulty: 12,
        })
    })

    it('rejects a wrong skill-talent pair and an orphan resistance', () => {
        const effect = {
            baseDuration: 1,
            avoidTest: { enabled: true, fertigkeit: 'Andere Fertigkeit', talent: 'Wachsamkeit' },
            resistanceOutcomes: {
                failure: { enabled: true, ilarisModifiers: [{ target: 'vt', value: '-2' }] },
            },
        }
        expect(() =>
            parsePreEffectProposal(proposal({ preEffects: [effect] }, 'complete'), options),
        ).toThrow(/gehört nicht zu/)
        expect(() =>
            parsePreEffectProposal(
                proposal(
                    { preEffects: [{ avoidTest: { enabled: true, attribut: 'KO' } }] },
                    'complete',
                ),
                options,
            ),
        ).toThrow(/ohne unterstützte Wirkung/)
    })

    it('rejects missing, unknown, and ambiguous resistance choices before review', () => {
        const effect = {
            baseDuration: 1,
            resistanceOutcomes: {
                failure: { enabled: true, ilarisModifiers: [{ target: 'vt', value: '-2' }] },
            },
        }
        for (const avoidTest of [
            { enabled: true },
            { enabled: true, attribut: 'XY' },
            { enabled: true, attribut: 'KO', fertigkeit: 'Wahrnehmung', talent: 'Wachsamkeit' },
        ]) {
            expect(() =>
                parsePreEffectProposal(
                    proposal({ preEffects: [{ ...effect, avoidTest }] }, 'complete'),
                    options,
                ),
            ).toThrow(/Widerstandsprobe/)
        }
        expect(
            parsePreEffectProposal(
                proposal(
                    { preEffects: [{ ...effect, avoidTest: { enabled: true, attribut: 'KO' } }] },
                    'complete',
                ),
                options,
            ).applicable,
        ).toBe(true)
    })

    it('accepts meaningful resistance outcome branches and rejects empty or unattached branches', () => {
        const resistance = {
            baseDuration: 1,
            avoidTest: { enabled: true, fertigkeit: 'Wahrnehmung', talent: 'Wachsamkeit' },
            resistanceOutcomes: {
                failure: { enabled: true, ilarisModifiers: [{ target: 'vt', value: '-2' }] },
                success: { enabled: true, ilarisModifiers: [{ target: 'vt', value: '+1' }] },
            },
        }
        expect(
            parsePreEffectProposal(proposal({ preEffects: [resistance] }, 'complete'), options)
                .applicable,
        ).toBe(true)
        expect(() =>
            parsePreEffectProposal(
                proposal(
                    {
                        preEffects: [
                            { ...resistance, resistanceOutcomes: { failure: { enabled: true } } },
                        ],
                    },
                    'complete',
                ),
                options,
            ),
        ).toThrow(/wirksame Folge/)
        expect(() =>
            parsePreEffectProposal(
                proposal({ preEffects: [{ ...resistance, avoidTest: undefined }] }, 'complete'),
                options,
            ),
        ).toThrow(/benötigt eine eigenständige/)
        expect(() =>
            parsePreEffectProposal(
                proposal(
                    {
                        preEffects: [
                            {
                                ...resistance,
                                baseDuration: undefined,
                                durationType: undefined,
                            },
                        ],
                    },
                    'complete',
                ),
                options,
            ),
        ).toThrow(/wirksame Dauer/)
    })

    it('keeps instant fire damage separate from the independent resistance outcomes', () => {
        const damage = {
            instant: true,
            changes: [
                {
                    key: 'system.gesundheit.wunden',
                    type: 'add',
                    value: '4W6',
                    damageType: 'FEUER',
                },
            ],
        }
        const resistance = {
            baseDuration: 1,
            avoidTest: { enabled: true, fertigkeit: 'Wahrnehmung', talent: 'Wachsamkeit' },
            resistanceOutcomes: {
                success: { enabled: true, ilarisModifiers: [{ target: 'vt', value: '+1' }] },
                failure: { enabled: true, ilarisModifiers: [{ target: 'vt', value: '-2' }] },
            },
        }
        const parsed = parsePreEffectProposal(
            proposal({ preEffects: [damage, resistance] }, 'complete'),
            options,
        )
        expect(parsed.updates.preEffects[0]).toEqual(damage)
        expect(parsed.updates.preEffects[1]).toEqual(resistance)
        expect(parsed.updates.preEffects[0]).not.toHaveProperty('avoidTest')
    })

    it('prompts Ignifaxius without an independent resistance despite fire side effects', () => {
        const prompt = buildPreEffectPrompt(
            {
                text: 'Ignifaxius verursacht Feuerschaden und Nachbrennen.',
                ballistic: { enabled: true, range: 16 },
            },
            'Ignifaxius',
            [{ value: 'FEUER', label: 'Feuer', behavior: { elementalSideEffect: 'nachbrennen' } }],
            options.systemKeys,
            'gpt-4o',
        )
        expect(prompt.messages[0].content).toContain(
            'Ohne solche Probe avoidTest vollständig weglassen',
        )
        expect(prompt.messages[0].content).toContain(
            'nicht zusätzlich als eigenständige Widerstandsprobe',
        )
        expect(prompt.messages[1].content).toContain('"ballistic":{"enabled":true,"range":16}')
    })

    it('requires a manual remainder for bounded partial proposals', () => {
        expect(() =>
            parsePreEffectProposal(proposal({ preEffects: [marker] }, 'bounded-partial'), options),
        ).toThrow()
        const partial = parsePreEffectProposal(
            proposal({ preEffects: [marker] }, 'bounded-partial', [
                ...assessment,
                {
                    source: 'A later roll grants one more benefit',
                    status: 'manual',
                    explanation: 'Not supported',
                    updateFields: [],
                },
            ]),
            options,
        )
        expect(partial.ruleAssessment[1].status).toBe('manual')
    })

    it('shows unsupported mechanics without an applicable update', () => {
        const parsed = parsePreEffectProposal(
            proposal({}, 'needs-runtime', [
                {
                    source: 'Travel through time',
                    status: 'manual',
                    explanation: 'Requires runtime logic',
                    updateFields: [],
                },
            ]),
            options,
        )
        expect(parsed.applicable).toBe(false)
    })

    it('accepts the beta shapes for a circular zone, owned Item, and structured form', () => {
        const automatic = (field) => [
            {
                source: `Rule for ${field}`,
                status: 'automated',
                explanation: 'Supported',
                updateFields: [field],
            },
        ]
        expect(
            parsePreEffectProposal(
                proposal(
                    {
                        zone: {
                            shape: 'circle',
                            distance: 4,
                            placement: { anchor: 'free', range: 8 },
                        },
                    },
                    'complete',
                    automatic('zone'),
                ),
                options,
            ).applicable,
        ).toBe(true)
        const itemEffect = {
            baseDuration: 16,
            itemTarget: {
                enabled: true,
                types: ['nahkampfwaffe'],
                changes: [{ key: 'system.haerte', type: 'multiply', value: '2' }],
            },
        }
        expect(
            parsePreEffectProposal(
                proposal({ preEffects: [itemEffect] }, 'complete', automatic('preEffects')),
                options,
            ).applicable,
        ).toBe(true)
        const forms = [
            {
                id: 'mu',
                name: 'MU',
                effectMode: 'replace',
                profile: {},
                preEffects: [
                    {
                        baseDuration: 16,
                        ilarisModifiers: [{ phase: 'roll', target: 'mu', value: '+2' }],
                    },
                ],
            },
        ]
        expect(
            parsePreEffectProposal(
                proposal(
                    { spellModifications: forms },
                    'complete',
                    automatic('spellModifications'),
                ),
                options,
            ).applicable,
        ).toBe(true)
    })

    it('validates an opt-in ballistic flag and a profile-only Gezielter Strahl form', () => {
        const ballisticAssessment = [
            {
                source: 'Ballistischer Zauber',
                status: 'automated',
                explanation: 'Schriftlich als ballistisch angegeben.',
                updateFields: ['ballistic'],
            },
        ]
        const parsedBallistic = parsePreEffectProposal(
            proposal({ ballistic: { enabled: true } }, 'complete', ballisticAssessment),
            options,
        )
        expect(parsedBallistic.updates.ballistic).toEqual({ enabled: true })
        expect(() =>
            parsePreEffectProposal(
                proposal({ ballistic: { enabled: false } }, 'complete', ballisticAssessment),
                options,
            ),
        ).toThrow('ballistic.enabled muss wahr sein.')

        const aimedForm = {
            id: 'gezielter-strahl',
            name: 'Gezielter Strahl',
            profile: { difficulty: -4, aimedHitZone: { enabled: true } },
            preEffects: [],
        }
        const parsedForm = parsePreEffectProposal(
            proposal({ spellModifications: [aimedForm] }, 'complete', [
                {
                    source: 'Gezielter Strahl (-4) mit Wahl einer Trefferzone',
                    status: 'automated',
                    explanation: 'Form bildet beide unterstützten Regeln ab.',
                    updateFields: ['spellModifications'],
                },
            ]),
            options,
        )
        expect(parsedForm.updates.spellModifications[0]).toEqual(aimedForm)
    })

    it('rejects malformed aimed profiles, duplicate ids, and contradictory ballistic state', () => {
        const aimed = {
            id: 'gezielter-strahl',
            name: 'Gezielter Strahl',
            profile: { difficulty: -4, aimedHitZone: { enabled: true } },
            preEffects: [],
        }
        const formAssessment = [
            {
                source: 'Gezielter Strahl',
                status: 'automated',
                explanation: 'Supported profile.',
                updateFields: ['spellModifications'],
            },
        ]
        const response = (forms, ballistic) =>
            proposal(
                { ...(ballistic ? { ballistic } : {}), spellModifications: forms },
                'complete',
                [
                    {
                        ...formAssessment[0],
                        updateFields: ballistic
                            ? ['ballistic', 'spellModifications']
                            : ['spellModifications'],
                    },
                ],
            )
        expect(() =>
            parsePreEffectProposal(
                response([{ ...aimed, profile: { ...aimed.profile, invented: true } }]),
                options,
            ),
        ).toThrow(/Unbekanntes Feld/)
        expect(() => parsePreEffectProposal(response([aimed, aimed]), options)).toThrow(/doppelt/)
        expect(() =>
            parsePreEffectProposal(response([aimed], { enabled: false }), options),
        ).toThrow(/ballistic\.enabled muss wahr sein/)
    })

    it('accepts probeKind selector values and rejects unsupported kinds', () => {
        const selectorProposal = (probeKind) =>
            proposal(
                {
                    preEffects: [
                        {
                            ilarisModifiers: [
                                {
                                    phase: 'roll',
                                    target: 'probe',
                                    value: '+2',
                                    selector: { probeKind },
                                },
                            ],
                        },
                    ],
                },
                'complete',
                [{ ...assessment[0], updateFields: ['preEffects'] }],
            )
        expect(
            parsePreEffectProposal(selectorProposal(['attribut', 'fertigkeit']), options)
                .applicable,
        ).toBe(true)
        expect(() => parsePreEffectProposal(selectorProposal(['zauberprobe']), options)).toThrow(
            /probeKind/,
        )
    })

    it('rejects unsupported runtime families and direct main-attribute changes', () => {
        expect(() =>
            parsePreEffectProposal(
                proposal({ preEffects: [{ summonCreature: { enabled: true } }] }, 'complete'),
                options,
            ),
        ).toThrow()
        expect(() =>
            parsePreEffectProposal(
                proposal(
                    {
                        preEffects: [
                            {
                                changes: [
                                    { key: 'system.attribute.MU.wert', type: 'add', value: '2' },
                                ],
                            },
                        ],
                    },
                    'complete',
                ),
                { ...options, systemKeys: [...options.systemKeys, 'system.attribute.MU.wert'] },
            ),
        ).toThrow(/Hauptattribute/)
    })

    it('requires explicit opt-in and refuses a stale Item', () => {
        const parsed = parsePreEffectProposal(proposal({ preEffects: [marker] }), options)
        const item = {
            id: 'spell-1',
            name: 'Old name',
            system: {
                preEffects: [{ marker: { enabled: true, label: 'Old' } }],
                zone: { shape: 'circle' },
            },
        }
        const review = createPreEffectReview(parsed, item)
        expect(review.fields[0].requiresOptIn).toBe(true)
        expect(buildAcceptedPreEffectUpdate(review, [], item)).toEqual({})
        expect(buildAcceptedPreEffectUpdate(review, ['preEffects'], item)).toEqual({
            'system.preEffects': [marker],
        })
        item.system.preEffects = []
        expect(() => buildAcceptedPreEffectUpdate(review, ['preEffects'], item)).toThrow(
            /changed|geändert/i,
        )
        item.system.preEffects = [{ marker: { enabled: true, label: 'Old' } }]
        item.system.text = 'New rule'
        expect(() => buildAcceptedPreEffectUpdate(review, ['preEffects'], item)).toThrow(
            /geändert/i,
        )
        delete item.system.text
        item.name = 'New name'
        expect(() => buildAcceptedPreEffectUpdate(review, ['preEffects'], item)).toThrow(
            /geändert/i,
        )
    })

    it('merges accepted forms without replacing unrelated forms and blocks ID or name collisions', () => {
        const generated = {
            id: 'gezielter-strahl',
            name: 'Gezielter Strahl',
            profile: { difficulty: -4, aimedHitZone: { enabled: true } },
            preEffects: [],
        }
        const parsed = parsePreEffectProposal(
            proposal({ spellModifications: [generated] }, 'complete', [
                {
                    source: 'Gezielter Strahl',
                    status: 'automated',
                    explanation: 'Supported form.',
                    updateFields: ['spellModifications'],
                },
            ]),
            options,
        )
        const item = {
            id: 'spell-1',
            system: { spellModifications: [{ id: 'legacy', name: 'Bestehende Form' }] },
        }
        const review = createPreEffectReview(parsed, item)
        expect(review.fields[0].conflicts).toEqual([])
        expect(buildAcceptedPreEffectUpdate(review, ['spellModifications'], item)).toEqual({
            'system.spellModifications': [item.system.spellModifications[0], generated],
        })

        item.system.spellModifications.push({ id: 'collision', name: generated.name })
        expect(() => buildAcceptedPreEffectUpdate(review, ['spellModifications'], item)).toThrow(
            /geändert/i,
        )
        const conflictReview = createPreEffectReview(parsed, item)
        expect(conflictReview.fields[0].conflicts).toHaveLength(1)
        expect(() =>
            buildAcceptedPreEffectUpdate(conflictReview, ['spellModifications'], item),
        ).toThrow(/kollidieren/)

        const sameIdItem = {
            id: 'spell-1',
            system: { spellModifications: [{ id: generated.id, name: 'Andere Form' }] },
        }
        const sameIdReview = createPreEffectReview(parsed, sameIdItem)
        expect(sameIdReview.fields[0].conflicts[0]).toMatchObject({ reason: 'id' })
        expect(() =>
            buildAcceptedPreEffectUpdate(sameIdReview, ['spellModifications'], sameIdItem),
        ).toThrow(/kollidieren/)
    })

    it('keeps ballistic opt-in separate and preserves unrelated ballistic settings', () => {
        const parsed = parsePreEffectProposal(
            proposal({ ballistic: { enabled: true } }, 'complete', [
                {
                    source: 'Ballistischer Zauber',
                    status: 'automated',
                    explanation: 'Explicit rule.',
                    updateFields: ['ballistic'],
                },
            ]),
            options,
        )
        const item = { id: 'spell-1', system: { ballistic: { enabled: false, range: 12 } } }
        const review = createPreEffectReview(parsed, item)
        expect(review.fields[0].requiresOptIn).toBe(false)
        expect(buildAcceptedPreEffectUpdate(review, [], item)).toEqual({})
        expect(buildAcceptedPreEffectUpdate(review, ['ballistic'], item)).toEqual({
            'system.ballistic.enabled': true,
        })
    })
})
