import {
    addConditionSource,
    removeConditionSource,
    toggleManualCondition,
} from '../status-conditions.js'
import '../combat-turn-hooks.js'

function createActor(overrides = {}) {
    return {
        id: 'target',
        effects: [],
        deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        ...overrides,
    }
}

beforeEach(() => {
    global.foundry = {
        utils: {
            deepClone: (value) => JSON.parse(JSON.stringify(value)),
            randomID: () => 'generated-source',
        },
    }
    global.CONFIG = {
        statusEffects: {
            Position4: {
                id: 'Position4',
                name: 'Sehr schlechte Position (Liegend)',
                img: 'falling.svg',
                changes: [
                    { key: 'system.modifikatoren.nahkampfmod', mode: 2, value: -4 },
                    { key: 'system.modifikatoren.verteidigungmod', mode: 2, value: -4 },
                ],
            },
        },
    }
    global.ActiveEffect = { createDocuments: jest.fn().mockResolvedValue([]) }
    global.ui = { notifications: { warn: jest.fn() } }
})

describe('status condition service', () => {
    it('creates one Position4 effect from the status template for the first source', async () => {
        const actor = createActor()

        await addConditionSource(actor, 'Position4', { id: 'maneuver', type: 'preEffect' })

        expect(ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    name: 'Sehr schlechte Position (Liegend)',
                    img: 'falling.svg',
                    statuses: ['Position4'],
                    changes: CONFIG.statusEffects.Position4.changes,
                    system: expect.objectContaining({
                        ilarisCondition: {
                            statusId: 'Position4',
                            sources: [{ id: 'maneuver', type: 'preEffect' }],
                        },
                    }),
                }),
            ],
            { parent: actor },
        )
    })

    it('merges a new source into a legacy Position4 status instead of duplicating changes', async () => {
        const legacy = {
            id: 'legacy',
            statuses: new Set(['Position4']),
            system: {},
            update: jest.fn().mockResolvedValue(undefined),
        }
        const actor = createActor({ effects: [legacy] })

        await addConditionSource(actor, 'Position4', { id: 'maneuver', type: 'preEffect' })

        expect(ActiveEffect.createDocuments).not.toHaveBeenCalled()
        expect(legacy.update).toHaveBeenCalledWith({
            'system.ilarisCondition': {
                statusId: 'Position4',
                sources: [
                    { id: 'legacy-Position4', type: 'manual' },
                    { id: 'maneuver', type: 'preEffect' },
                ],
            },
        })
    })

    it('retains spell and resistance provenance on a condition source', async () => {
        const actor = createActor()
        const source = {
            id: 'cast-1:0',
            type: 'preEffect',
            origin: 'Actor.caster',
            sourceItemUuid: 'Item.spell',
            spellUuid: 'Item.spell',
            spellName: 'Fluch des Gewürms',
            casterUuid: 'Actor.caster',
            preEffectIndex: 0,
            applicationId: 'cast-1',
            castSkill: 'Hexerei',
            resistanceOutcome: 'failure',
        }

        await addConditionSource(actor, 'Position4', source)

        expect(ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    system: expect.objectContaining({
                        ilarisCondition: expect.objectContaining({ sources: [source] }),
                    }),
                }),
            ],
            { parent: actor },
        )
    })

    it('retains the effect until its final source is removed', async () => {
        const effect = {
            id: 'condition',
            system: {
                ilarisCondition: {
                    statusId: 'Position4',
                    sources: [
                        { id: 'manual', type: 'manual' },
                        { id: 'maneuver', type: 'preEffect' },
                    ],
                },
            },
            update: jest.fn().mockResolvedValue(undefined),
        }
        const actor = createActor({ effects: [effect] })

        await removeConditionSource(actor, effect, 'maneuver')

        expect(effect.update).toHaveBeenCalledWith({
            'system.ilarisCondition.sources': [{ id: 'manual', type: 'manual' }],
        })
        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()

        effect.system.ilarisCondition.sources = [{ id: 'manual', type: 'manual' }]
        await removeConditionSource(actor, effect, 'manual')
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['condition'])
    })

    it('extinguishes only the Nachbrennen source while retaining an unrelated source', async () => {
        const effect = {
            id: 'condition',
            system: {
                ilarisCondition: {
                    statusId: 'Nachbrennen',
                    sources: [
                        { id: 'burning', type: 'nachbrennen' },
                        { id: 'unrelated', type: 'manual' },
                    ],
                },
            },
            update: jest.fn().mockResolvedValue(undefined),
        }
        const actor = createActor({ effects: [effect] })

        await removeConditionSource(actor, effect, 'burning')

        expect(effect.update).toHaveBeenCalledWith({
            'system.ilarisCondition.sources': [{ id: 'unrelated', type: 'manual' }],
        })
        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it('does not let a manual toggle remove an automated-only condition', async () => {
        const effect = {
            id: 'condition',
            system: {
                ilarisCondition: {
                    statusId: 'Position4',
                    sources: [{ id: 'maneuver', type: 'preEffect' }],
                },
            },
        }
        const actor = createActor({ effects: [effect] })

        const result = await toggleManualCondition(actor, 'Position4', { active: false })

        expect(result).toBeUndefined()
        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(ui.notifications.warn).toHaveBeenCalledWith(
            'Liegend bleibt durch einen automatischen Effekt aktiv.',
        )
    })

    it('preserves the normal removal behavior for a legacy manually toggled status', async () => {
        const legacy = {
            id: 'legacy',
            statuses: new Set(['Position4']),
            system: {},
        }
        const actor = createActor({ effects: [legacy] })

        const result = await toggleManualCondition(actor, 'Position4', { active: false })

        expect(result).toBe(false)
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['legacy'])
    })
})

describe('condition source owner phases', () => {
    it("keeps another combatant's end from advancing the owner source and retains a manual source at expiry", async () => {
        const condition = {
            id: 'condition',
            system: {
                ilarisTiming: { durationType: 'infinite', expiresOn: 'turnEnd', remaining: 0 },
                ilarisCondition: {
                    statusId: 'Position4',
                    sources: [
                        { id: 'manual', type: 'manual' },
                        {
                            id: 'maneuver',
                            type: 'preEffect',
                            timing: {
                                durationType: 'ownerTurns',
                                expiresOn: 'turnEnd',
                                remaining: 2,
                            },
                        },
                    ],
                },
            },
            update: jest.fn(),
        }
        const owner = createActor({
            id: 'A',
            effects: new Map([[condition.id, condition]]),
            appliedEffects: [condition],
            items: new Map(),
            updateEmbeddedDocuments: jest.fn(async (_type, updates) => {
                const sources = updates[0]['system.ilarisCondition.sources']
                condition.system.ilarisCondition.sources = sources
                return updates
            }),
        })
        const other = createActor({
            id: 'B',
            appliedEffects: [],
            items: new Map(),
            updateEmbeddedDocuments: jest.fn(),
        })
        const combatants = [
            { id: 'A', _id: 'A', actor: owner },
            { id: 'B', _id: 'B', actor: other },
        ]
        combatants.get = (id) => combatants.find((combatant) => combatant.id === id)
        const combat = { id: 'condition-owner-test', started: true, combatants, turns: combatants }
        const turn = (round, index, id) => ({ round, turn: index, combatantId: id, tokenId: null })
        global.game = { user: { id: 'gm', isGM: true } }
        global.ChatMessage = { create: jest.fn().mockResolvedValue(undefined) }
        const change = Hooks.on.mock.calls.find(([name]) => name === 'combatTurnChange')?.[1]
        expect(change).toBeDefined()

        await change(combat, turn(1, 1, 'B'), turn(2, 0, 'A'))
        expect(condition.system.ilarisCondition.sources[1].timing.remaining).toBe(2)
        expect(owner.updateEmbeddedDocuments).not.toHaveBeenCalled()
        expect(condition.update).not.toHaveBeenCalled()

        await change(combat, turn(2, 0, 'A'), turn(2, 1, 'B'))
        expect(condition.system.ilarisCondition.sources[1].timing.remaining).toBe(1)

        await change(combat, turn(2, 1, 'B'), turn(3, 0, 'A'))
        expect(condition.system.ilarisCondition.sources[1].timing.remaining).toBe(1)

        await change(combat, turn(3, 0, 'A'), turn(3, 1, 'B'))
        expect(condition.system.ilarisCondition.sources).toEqual([{ id: 'manual', type: 'manual' }])
        expect(owner.deleteEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it('retries a failed Nachbrennen announcement without a second wound', async () => {
        const condition = {
            id: 'burning',
            system: {
                ilarisTiming: { durationType: 'infinite', expiresOn: 'turnEnd', remaining: 0 },
                ilarisCondition: {
                    statusId: 'Nachbrennen',
                    sources: [
                        { id: 'manual', type: 'manual' },
                        {
                            id: 'flame',
                            type: 'nachbrennen',
                            timing: {
                                durationType: 'ownerTurns',
                                expiresOn: 'turnStart',
                                remaining: 1,
                            },
                        },
                    ],
                },
            },
        }
        const actor = createActor({
            id: 'A',
            uuid: 'Actor.A',
            name: 'Ziel',
            effects: new Map([[condition.id, condition]]),
            appliedEffects: [condition],
            items: new Map(),
            system: { gesundheit: { wunden: 2 } },
            update: jest.fn(async (change) => {
                actor.system.gesundheit.wunden = change['system.gesundheit.wunden']
            }),
            updateEmbeddedDocuments: jest.fn(async (_type, updates) => {
                condition.system.ilarisCondition.sources =
                    updates[0]['system.ilarisCondition.sources']
                return updates
            }),
        })
        const other = createActor({ id: 'B', appliedEffects: [], items: new Map() })
        const combatants = [
            { id: 'A', _id: 'A', actor },
            { id: 'B', _id: 'B', actor: other },
        ]
        combatants.get = (id) => combatants.find((entry) => entry.id === id)
        const combat = { id: 'nachbrennen-retry', started: true, combatants, turns: combatants }
        const prior = { round: 1, turn: 1, combatantId: 'B', tokenId: null }
        const current = { round: 2, turn: 0, combatantId: 'A', tokenId: null }
        global.game = { user: { id: 'gm', isGM: true } }
        global.CONST = { CHAT_MESSAGE_STYLES: { OTHER: 0 } }
        global.ChatMessage = {
            create: jest
                .fn()
                .mockRejectedValueOnce(new Error('chat failed'))
                .mockResolvedValue(undefined),
            getSpeaker: jest.fn(() => ({ actor: 'A' })),
        }
        const change = Hooks.on.mock.calls.find(([name]) => name === 'combatTurnChange')?.[1]
        expect(change).toBeDefined()

        await expect(change(combat, prior, current)).rejects.toThrow('chat failed')
        expect(actor.system.gesundheit.wunden).toBe(3)
        expect(condition.system.ilarisCondition.sources).toEqual([{ id: 'manual', type: 'manual' }])
        expect(actor.update).toHaveBeenCalledTimes(1)
        expect(ChatMessage.create).toHaveBeenCalledTimes(1)

        await change(combat, prior, current)
        expect(actor.system.gesundheit.wunden).toBe(3)
        expect(actor.update).toHaveBeenCalledTimes(1)
        expect(ChatMessage.create).toHaveBeenCalledTimes(2)
    })
})
