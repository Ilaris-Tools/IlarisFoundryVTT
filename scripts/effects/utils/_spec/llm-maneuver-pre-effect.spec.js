import {
    buildAcceptedManeuverPreEffectUpdate,
    createManeuverPreEffectReview,
    parseManeuverPreEffectProposal,
} from '../llm-maneuver-pre-effect.js'
import { parsePreEffectProposal } from '../llm-pre-effect-proposal.js'

const makeResponse = (activation = 'onSuccessfulDefense', targetDirection = 'attacker') =>
    JSON.stringify({
        classification: 'complete',
        ruleAssessment: [
            {
                source: 'Bei erfolgreicher Verteidigung',
                status: 'automated',
                explanation: 'Der Angreifer erhält einen Malus.',
                updateFields: ['preEffects'],
            },
        ],
        updates: {
            preEffects: [
                {
                    activation,
                    targetDirection,
                    ilarisModifiers: [{ target: 'at', phase: 'roll', value: '-2' }],
                },
            ],
        },
    })

describe('maneuver Pre-Effect proposal contract', () => {
    it('accepts successful-defense effects only when they target the attacker', () => {
        const parsed = parseManeuverPreEffectProposal(makeResponse(), { systemKeys: [] })
        expect(parsed.applicable).toBe(true)
        expect(parsed.updates.preEffects).toEqual([
            {
                activation: 'onSuccessfulDefense',
                ilarisModifiers: [{ target: 'at', phase: 'roll', value: '-2' }],
            },
        ])
    })

    it('rejects mismatched trigger direction and spell-only update fields', () => {
        expect(() =>
            parseManeuverPreEffectProposal(makeResponse('onSuccessfulDefense', 'defender'), {
                systemKeys: [],
            }),
        ).toThrow(/Zielrichtung/)
        const spellUpdate = JSON.parse(makeResponse())
        spellUpdate.updates.zone = { shape: 'circle' }
        expect(() =>
            parseManeuverPreEffectProposal(JSON.stringify(spellUpdate), { systemKeys: [] }),
        ).toThrow(/ausschließlich Pre-Effects/)
    })

    it('rejects unknown triggers, empty effects, and the wrong Item-type parser', () => {
        expect(() =>
            parseManeuverPreEffectProposal(makeResponse('onUnknownTrigger', 'attacker'), {
                systemKeys: [],
            }),
        ).toThrow(/Auslöser/)
        const empty = JSON.parse(makeResponse())
        empty.updates.preEffects = [
            { activation: 'onSuccessfulDefense', targetDirection: 'attacker' },
        ]
        expect(() =>
            parseManeuverPreEffectProposal(JSON.stringify(empty), { systemKeys: [] }),
        ).toThrow(/ohne unterstützte Wirkung/)
        expect(() => parsePreEffectProposal(makeResponse(), { itemType: 'manoever' })).toThrow(
            /Item-Typ/,
        )
    })

    it('captures maneuver inputs and modifications as stale-review guards and writes only preEffects', () => {
        const item = {
            id: 'maneuver-1',
            name: 'Binden',
            system: {
                text: 'Bei erfolgreicher Verteidigung ...',
                gruppe: 'Abwehr',
                input: { choices: ['Schild'] },
                modifications: { 0: { value: 1 } },
                preEffects: [],
            },
        }
        const proposal = parseManeuverPreEffectProposal(makeResponse(), { systemKeys: [] })
        const review = createManeuverPreEffectReview(proposal, item)
        expect(buildAcceptedManeuverPreEffectUpdate(review, ['preEffects'], item)).toEqual({
            'system.preEffects': proposal.updates.preEffects,
        })
        expect(buildAcceptedManeuverPreEffectUpdate(review, [], item)).toEqual({})
        const changed = structuredClone(item)
        changed.system.input.choices.push('Parierwaffe')
        expect(() => buildAcceptedManeuverPreEffectUpdate(review, ['preEffects'], changed)).toThrow(
            /geändert/,
        )
    })
})
