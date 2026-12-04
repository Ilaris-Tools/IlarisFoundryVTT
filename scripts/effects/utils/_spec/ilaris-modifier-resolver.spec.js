import {
    getIlarisComparisonMagnitude,
    parseIlarisModifierValue,
    resolveIlarisMultipliers,
    resolveIlarisModifiers,
} from '../ilaris-modifier-resolver.js'
import { IlarisModifierTarget } from '../ilaris-modifier-constants.js'
import {
    getIlarisSituationTags,
    getRelevantSupernaturalSituationControls,
    IlarisRollSituation,
} from '../ilaris-roll-situations.js'

function effect(name, modifiers, source = 'uebernatuerlich', extra = {}) {
    return {
        name,
        system: { ilarisSource: source, ilarisModifiers: modifiers },
        ...extra,
    }
}

function resolve(effects, context = {}) {
    return resolveIlarisModifiers({
        actor: { allApplicableEffects: () => effects },
        phase: 'roll',
        target: 'at',
        fertigkeit: 'Klingenwaffen',
        stackingMode: 'ilaris',
        ...context,
    })
}

describe('resolveIlarisModifiers', () => {
    it('resolves snapshotted armed candidates in the attack context with the ordinary ledger', () => {
        const effects = [effect('Zauber', [{ phase: 'roll', target: 'at', value: '4' }])]
        const armedAttackContext = {
            attackType: 'melee',
            effects: [
                { effectId: 'a', sourceName: 'Klinge', source: 'uebernatuerlich', attackBonus: 2 },
                { effectId: 'b', sourceName: 'Übung', source: 'ordinary', attackBonus: 1 },
            ],
        }
        const result = resolve(effects, { attackType: 'melee', armedAttackContext })
        expect(result.value).toBe(5)
        expect(result.suppressed.map((entry) => entry.sourceName)).toEqual(['Klinge'])
        expect(result.ledger.find((entry) => entry.sourceName === 'Klinge').status).toBe(
            'suppressed',
        )
        expect(
            resolve(effects, { attackType: 'melee', armedAttackContext, stackingMode: 'foundry' })
                .value,
        ).toBe(7)
        expect(resolve(effects, { attackType: 'ranged', armedAttackContext }).value).toBe(4)
    })

    it.each([
        ['ilaris', -3, ['Malus'], ['Fluch']],
        ['foundry', -5, ['Fluch', 'Malus'], []],
    ])(
        'combines negative armed candidates in %s stacking mode',
        (stackingMode, total, applied, suppressed) => {
            const effects = [effect('Fluch', [{ phase: 'roll', target: 'at', value: '-2' }])]
            const armedAttackContext = {
                attackType: 'ranged',
                effects: [
                    {
                        effectId: 'a',
                        sourceName: 'Malus',
                        source: 'uebernatuerlich',
                        attackBonus: -3,
                    },
                ],
            }
            const result = resolve(effects, {
                attackType: 'ranged',
                armedAttackContext,
                stackingMode,
            })
            expect(result.value).toBe(total)
            expect(
                result.ledger
                    .filter((entry) => entry.status === 'applied')
                    .map((entry) => entry.sourceName)
                    .sort(),
            ).toEqual(applied.sort())
            expect(result.suppressed.map((entry) => entry.sourceName)).toEqual(suppressed)
        },
    )
    it('uses the world rule for supernatural modifiers without a local stacking field', () => {
        const effects = [
            effect('Schwächer', [{ phase: 'roll', target: 'at', value: '2' }]),
            effect('Stärker', [{ phase: 'roll', target: 'at', value: '4' }]),
        ]
        expect(resolve(effects).value).toBe(4)
        expect(resolve(effects).suppressed.map((entry) => entry.sourceName)).toEqual(['Schwächer'])
        expect(resolve(effects, { stackingMode: 'foundry' }).value).toBe(6)
    })

    it.each(['ilaris', 'foundry'])(
        'separates direct attribute and related skill bonuses in %s mode',
        (stackingMode) => {
            const effects = [
                effect('Attributo MU', [
                    {
                        phase: 'roll',
                        target: 'mu',
                        value: '+2',
                        selector: { probeKind: ['attribut'] },
                    },
                    {
                        phase: 'roll',
                        target: 'probe',
                        value: '+1',
                        selector: { probeKind: ['fertigkeit'], attribute: ['MU'] },
                    },
                ]),
            ]
            const context = {
                target: ['mu', 'probe'],
                attributes: ['mu'],
                stackingMode,
            }
            expect(resolve(effects, { ...context, probeKind: 'attribut' }).value).toBe(2)
            expect(resolve(effects, { ...context, probeKind: 'fertigkeit' }).value).toBe(1)
            expect(
                resolve(effects, {
                    ...context,
                    probeKind: 'fertigkeit',
                    attributes: ['kl'],
                }).value,
            ).toBe(0)
        },
    )

    it('keeps attribute selectors without probeKind on their previous matching path', () => {
        const effects = [
            effect('Unrestricted attribute modifier', [
                {
                    phase: 'roll',
                    target: 'probe',
                    value: '+3',
                    selector: { attribute: ['MU'] },
                },
            ]),
        ]

        expect(
            resolve(effects, {
                target: ['probe', 'mu'],
                probeKind: 'attribut',
                attributes: ['mu'],
            }).value,
        ).toBe(3)
    })

    it('compares supernatural general and talent targets for one selected talent check', () => {
        const effects = [
            effect('Allgemeine Selbstbeherrschung', [
                {
                    phase: 'roll',
                    target: 'probe',
                    value: '1',
                    selector: { fertigkeit: ['Selbstbeherrschung'] },
                },
            ]),
            effect('Zähigkeit', [
                {
                    phase: 'roll',
                    target: 'talent',
                    value: '10',
                    selector: { talent: ['Zähigkeit'] },
                },
            ]),
        ]
        const result = resolve(effects, {
            target: ['probe', 'talent'],
            fertigkeit: 'Selbstbeherrschung',
            talent: 'Zähigkeit',
        })
        expect(result.value).toBe(10)
        expect(result.selected.map((entry) => entry.sourceName)).toEqual(['Zähigkeit'])
        expect(result.suppressed.map((entry) => entry.sourceName)).toEqual([
            'Allgemeine Selbstbeherrschung',
        ])
        expect(result.ledger.map((entry) => entry.status)).toEqual(['applied', 'suppressed'])

        const generalOnly = resolve(effects, {
            target: 'probe',
            fertigkeit: 'Selbstbeherrschung',
            talent: '',
        })
        expect(generalOnly.value).toBe(1)
    })

    it('suppresses a same-effect general +1 AT behind a matching +2 Klingenwaffen component', () => {
        const result = resolve([
            effect('Attributo', [
                { phase: 'roll', target: 'at', value: '1' },
                {
                    phase: 'roll',
                    target: 'at',
                    value: '2',
                    selector: { fertigkeit: ['Klingenwaffen'] },
                },
            ]),
        ])

        expect(result.value).toBe(2)
        expect(result.selected).toHaveLength(1)
        expect(result.suppressed).toHaveLength(1)
    })

    it('keeps the general component where its specialized selector does not match', () => {
        const result = resolve(
            [
                effect('Attributo', [
                    { phase: 'roll', target: 'at', value: '1' },
                    {
                        phase: 'roll',
                        target: 'at',
                        value: '2',
                        selector: { fertigkeit: ['Klingenwaffen'] },
                    },
                ]),
            ],
            { fertigkeit: 'Stangenwaffen' },
        )

        expect(result.value).toBe(1)
        expect(result.hasSuppression).toBe(false)
    })

    it('selects the strongest positive and strongest negative components independently', () => {
        const result = resolve([
            effect('Mirakel', [{ phase: 'roll', target: 'at', value: '8' }]),
            effect('Fluch -3', [{ phase: 'roll', target: 'at', value: '-3' }]),
            effect('Fluch -5', [{ phase: 'roll', target: 'at', value: '-5' }]),
        ])

        expect(result.value).toBe(3)
        expect(result.selected.map((entry) => entry.sourceName)).toEqual(['Mirakel', 'Fluch -5'])
        expect(result.suppressed.map((entry) => entry.sourceName)).toEqual(['Fluch -3'])
    })

    it('adds ordinary and Vorteil modifiers while competing supernatural components do not stack', () => {
        const result = resolve([
            effect('Ordinary', [{ phase: 'roll', target: 'at', value: '1' }], 'ordinary'),
            effect(
                'Magischer Vorteil',
                [{ phase: 'roll', target: 'at', value: '2' }],
                'uebernatuerlich',
                {
                    parent: { type: 'vorteil' },
                },
            ),
            effect('Mirakel', [{ phase: 'roll', target: 'at', value: '4' }]),
            effect('Attributo', [{ phase: 'roll', target: 'at', value: '3' }]),
        ])

        expect(result.value).toBe(7)
        expect(result.suppressed.map((entry) => entry.sourceName)).toEqual(['Attributo'])
    })

    it('adds every matching component in Foundry stack mode', () => {
        const result = resolve(
            [
                effect('Mirakel', [{ phase: 'roll', target: 'at', value: '4' }]),
                effect('Attributo', [{ phase: 'roll', target: 'at', value: '3' }]),
            ],
            { stackingMode: 'foundry' },
        )

        expect(result.value).toBe(7)
        expect(result.hasSuppression).toBe(false)
    })

    it('resolves MR with the same strongest-effect policy as other prepare targets', () => {
        expect(IlarisModifierTarget.MR).toBe('mr')

        const effects = [
            effect('Psychostabilis', [{ phase: 'prepare', target: 'mr', value: '4' }]),
            effect('Kleiner Schutz', [{ phase: 'prepare', target: 'mr', value: '2' }]),
            effect('Fluch', [{ phase: 'prepare', target: 'mr', value: '-3' }]),
        ]

        expect(resolve(effects, { phase: 'prepare', target: 'mr' }).value).toBe(1)
        expect(
            resolve(effects, { phase: 'prepare', target: 'mr', stackingMode: 'foundry' }).value,
        ).toBe(3)
    })

    it('resolves RS with the same preparation and supernatural stacking policy', () => {
        expect(IlarisModifierTarget.RS).toBe('rs')

        const armatrutz = effect('Armatrutz', [{ phase: 'prepare', target: 'rs', value: '1' }])
        const greaterProtection = effect('Größerer Schutz', [
            { phase: 'prepare', target: 'rs', value: '2' },
        ])
        const mundaneProtection = effect(
            'Schutztrank',
            [{ phase: 'prepare', target: 'rs', value: '1' }],
            'ordinary',
        )

        const resolved = resolve([armatrutz, greaterProtection, mundaneProtection], {
            phase: 'prepare',
            target: 'rs',
        })

        expect(resolved.value).toBe(3)
        expect(resolved.selected.map((entry) => entry.sourceName)).toEqual([
            'Schutztrank',
            'Größerer Schutz',
        ])
        expect(resolved.suppressed.map((entry) => entry.sourceName)).toEqual(['Armatrutz'])
    })

    it('reactivates the next strongest component after the stronger effect expires', () => {
        const mirakel = effect('Mirakel', [{ phase: 'roll', target: 'at', value: '8' }])
        const attributo = effect('Attributo', [{ phase: 'roll', target: 'at', value: '4' }])

        expect(resolve([mirakel, attributo]).value).toBe(8)
        mirakel.disabled = true
        expect(resolve([mirakel, attributo]).value).toBe(4)
    })

    it('resolves transferred item effects and compares TP with Waffenschaden as one damage group', () => {
        const result = resolve(
            [
                effect(
                    'Waffensegen',
                    [
                        {
                            phase: 'roll',
                            target: 'tp',
                            value: '3',
                        },
                    ],
                    'uebernatuerlich',
                    { parent: { type: 'nahkampfwaffe' } },
                ),
                effect('Kleiner Schaden', [
                    {
                        phase: 'roll',
                        target: 'waffenschaden',
                        value: '2',
                    },
                ]),
            ],
            { target: 'damage', maneuver: 'Hammerschlag' },
        )

        expect(result.value).toBe(3)
        expect(result.selected.map((entry) => entry.sourceName)).toEqual(['Waffensegen'])
        expect(result.suppressed.map((entry) => entry.sourceName)).toEqual(['Kleiner Schaden'])
    })
})

describe('resolveIlarisMultipliers', () => {
    function resolveMultiplier(effects, context = {}) {
        return resolveIlarisMultipliers({
            actor: { allApplicableEffects: () => effects },
            phase: 'prepare',
            target: 'gs',
            stackingMode: 'ilaris',
            ...context,
        })
    }

    it('resolves Corpofrigo fractions, combines ordinary factors, and restores GS when it expires', () => {
        const corpofrigo = effect('Corpofrigo Kälteschock', [
            {
                operation: 'multiply',
                phase: 'prepare',
                target: 'gs',
                value: '0.5',
            },
        ])
        const difficultGround = effect(
            'Schwieriger Boden',
            [{ operation: 'multiply', phase: 'prepare', target: 'gs', value: '0.5' }],
            'ordinary',
        )

        expect(resolveMultiplier([corpofrigo]).factor).toBe(0.5)
        corpofrigo.system.ilarisModifiers[0].value = '0.25'
        expect(resolveMultiplier([corpofrigo]).factor).toBe(0.25)
        corpofrigo.system.ilarisModifiers[0].value = '0.125'
        expect(resolveMultiplier([corpofrigo, difficultGround]).factor).toBe(0.0625)

        corpofrigo.disabled = true
        expect(resolveMultiplier([corpofrigo, difficultGround]).factor).toBe(0.5)
    })

    it('does not treat multiplicative components as additive modifiers', () => {
        const frozen = effect('Corpofrigo Kälteschock', [
            { operation: 'multiply', phase: 'prepare', target: 'gs', value: '0.5' },
        ])

        expect(resolve([frozen], { phase: 'prepare', target: 'gs' }).value).toBe(0)
    })

    it('selects the strongest active DH* factor in Ilaris mode and all active factors in Foundry mode', () => {
        const dh = (value, name, extra = {}) =>
            effect(
                name,
                [
                    {
                        operation: 'multiply',
                        phase: 'prepare',
                        target: 'dh',
                        value,
                    },
                ],
                'uebernatuerlich',
                extra,
            )
        const weak = dh('2', 'Lied des Wanderers')
        const strong = dh('4', 'Movimento Dauerlauf')
        const disabled = dh('8', 'Inaktiv', { disabled: true })
        const suppressed = dh('16', 'Unterdrückt', { isSuppressed: true })
        const context = { target: IlarisModifierTarget.DH }

        const ilaris = resolveMultiplier([weak, strong, disabled, suppressed], context)
        expect(ilaris.factor).toBe(4)
        expect(ilaris.selected.map((candidate) => candidate.sourceName)).toEqual([
            'Movimento Dauerlauf',
        ])
        expect(ilaris.suppressed.map((candidate) => candidate.sourceName)).toEqual([
            'Lied des Wanderers',
        ])
        expect(
            resolveMultiplier([weak, strong, disabled, suppressed], {
                ...context,
                stackingMode: 'foundry',
            }).factor,
        ).toBe(8)

        strong.disabled = true
        expect(resolveMultiplier([weak, strong], context).factor).toBe(2)
    })
})

describe('getIlarisComparisonMagnitude', () => {
    it('uses expected values for linear W6 formulas and supports explicit comparison values', () => {
        expect(getIlarisComparisonMagnitude({ value: '-2W6+1' })).toBe(6)
        expect(getIlarisComparisonMagnitude({ value: '1W6', comparisonValue: '8' })).toBe(8)
        expect(getIlarisComparisonMagnitude({ value: '1W6', comparisonValue: '4+2+2' })).toBe(8)
    })

    it('rejects unsupported formulas instead of silently comparing them', () => {
        expect(() => getIlarisComparisonMagnitude({ value: '1W8' })).toThrow('Unsupported')
    })
})

describe('parseIlarisModifierValue', () => {
    it('accepts additive W3, W6, and W20 terms with their expected values', () => {
        expect(parseIlarisModifierValue('+1W20+2')).toEqual({
            raw: '+1W20+2',
            numericValue: 2,
            diceFormula: '+1W20',
            expectedValue: 12.5,
        })
        expect(parseIlarisModifierValue('2W3+1W6-4')).toEqual({
            raw: '2W3+1W6-4',
            numericValue: -4,
            diceFormula: '2W3+1W6',
            expectedValue: 3.5,
        })
    })

    it('continues to reject unsupported dice and non-linear expressions', () => {
        expect(() => parseIlarisModifierValue('1W8')).toThrow('Unsupported')
        expect(() => parseIlarisModifierValue('2*1W6')).toThrow('Unsupported')
        expect(() => parseIlarisModifierValue('1W20/2')).toThrow('Unsupported')
    })
})

describe('Ilaris roll situations', () => {
    it('exposes movement as a distinct skill-dialog situation', () => {
        expect(getIlarisSituationTags(IlarisRollSituation.Movement)).toEqual([
            IlarisRollSituation.Movement,
        ])
    })
    it('expands a waited social duel to its general social-duel tag', () => {
        expect(getIlarisSituationTags(IlarisRollSituation.SocialDuelWaited)).toEqual([
            IlarisRollSituation.SocialDuelWaited,
            IlarisRollSituation.SocialDuel,
        ])
    })

    it('keeps independent Kraftlinie strength tags exclusive in dialog state', () => {
        expect(getIlarisSituationTags(IlarisRollSituation.Kraftlinie3)).toEqual([
            IlarisRollSituation.Kraftlinie3,
        ])
    })

    it('uses one tag for the shared investigation and research context', () => {
        expect(getIlarisSituationTags(IlarisRollSituation.InvestigationResearch)).toEqual([
            IlarisRollSituation.InvestigationResearch,
        ])
    })

    it('derives only relevant boolean and exclusive controls from transferred Vorteil effects', () => {
        const controls = getRelevantSupernaturalSituationControls(
            {
                allApplicableEffects: () => [
                    effect(
                        'Kraftlinienmagie',
                        [
                            {
                                phase: 'roll',
                                target: 'probe',
                                value: '2',
                                selector: {
                                    fertigkeit: ['Kraft'],
                                    situation: [IlarisRollSituation.Kraftlinie2],
                                },
                            },
                            {
                                phase: 'roll',
                                target: 'probe',
                                value: '3',
                                selector: {
                                    fertigkeit: ['Kraft'],
                                    situation: [IlarisRollSituation.Kraftlinie3],
                                },
                            },
                        ],
                        'ordinary',
                        { parent: { type: 'vorteil' } },
                    ),
                    effect(
                        'Passender Ort',
                        [
                            {
                                phase: 'roll',
                                target: 'probe',
                                value: '2',
                                selector: {
                                    fertigkeit: ['Kraft'],
                                    situation: [IlarisRollSituation.CompatibleLocation],
                                },
                            },
                        ],
                        'ordinary',
                        { parent: { type: 'vorteil' } },
                    ),
                ],
            },
            { fertigkeit: 'Kraft' },
        )

        expect(controls.boolean.map((control) => control.id)).toEqual([
            IlarisRollSituation.CompatibleLocation,
        ])
        expect(controls.exclusive).toEqual([
            expect.objectContaining({
                id: 'kraftlinie',
                optionIds: [IlarisRollSituation.Kraftlinie2, IlarisRollSituation.Kraftlinie3],
            }),
        ])
    })
})
