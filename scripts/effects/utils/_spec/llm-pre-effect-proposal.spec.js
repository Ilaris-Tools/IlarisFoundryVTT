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

    it('rejects a disabled avoidTest and accepts an enabled independent resistance', () => {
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

        const accepted = parsePreEffectProposal(
            proposal(
                {
                    preEffects: [
                        {
                            ...effect,
                            avoidTest: {
                                enabled: true,
                                fertigkeit: 'Ausweichen',
                                resistDifficulty: 12,
                            },
                        },
                    ],
                },
                'complete',
            ),
            options,
        )
        expect(accepted.applicable).toBe(true)
        expect(accepted.updates.preEffects[0].avoidTest).toEqual({
            enabled: true,
            fertigkeit: 'Ausweichen',
            resistDifficulty: 12,
        })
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
})
