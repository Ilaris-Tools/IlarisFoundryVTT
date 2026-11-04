import { expireEffect, retryCombatTurnTransitions } from '../combat-turn-hooks.js'
import { IlarisActiveEffect } from '../active-effect.js'
import { reduceConditionSourcesForCombatant } from '../status-conditions.js'
import * as spellSpheres from '../pre-effects/spell-spheres.js'

// These fixtures use the documented v14 combatTurnChange history shape. The
// boundary fakes apply embedded Document updates so assertions inspect the
// persisted result rather than an implementation's in-memory plan.
function ownerTurnFixture(effectDefinitions = []) {
    const actors = new Map()
    const combatants = []
    for (const [id, definitions] of effectDefinitions) {
        const actor = {
            id,
            uuid: `Actor.${id}`,
            name: id,
            effects: new Map(),
            appliedEffects: [],
            items: new Map(),
            updateEmbeddedDocuments: jest.fn(async (_type, updates) => {
                for (const update of updates) {
                    const effect = actor.effects.get(update._id)
                    for (const [key, value] of Object.entries(update)) {
                        if (key === '_id') continue
                        foundry.utils.setProperty(effect, key, value)
                    }
                }
                return updates
            }),
            deleteEmbeddedDocuments: jest.fn(async (_type, ids) => {
                for (const effectId of ids) actor.effects.delete(effectId)
                return ids
            }),
        }
        for (const definition of definitions) {
            const effect = {
                id: definition.id,
                name: definition.id,
                parent: actor,
                disabled: false,
                isSuppressed: false,
                hasDotChanges: false,
                system: {
                    ilarisTiming: {
                        durationType: 'ownerTurns',
                        expiresOn: definition.expiresOn,
                        remaining: definition.remaining ?? 3,
                    },
                },
                update: jest.fn(),
                delete: jest.fn(async () => actor.effects.delete(definition.id)),
            }
            actor.effects.set(effect.id, effect)
            actor.appliedEffects.push(effect)
        }
        actors.set(id, actor)
        combatants.push({ id, _id: id, actor })
    }
    combatants.get = (id) => combatants.find((combatant) => combatant.id === id)
    const combat = {
        id: 'owner-turn-test',
        started: true,
        combatants,
        turns: combatants,
    }
    return { combat, actors }
}

function turnHistory(round, turn, combatantId) {
    return { round, turn, combatantId, tokenId: null }
}

function turnChangeHook() {
    const callback = Hooks.on.mock.calls.find(([name]) => name === 'combatTurnChange')?.[1]
    expect(callback).toBeDefined()
    return callback
}

function combatWithActors(owner, other = { effects: [], appliedEffects: [], items: new Map() }) {
    const combatants = [
        { id: 'A', _id: 'A', actor: owner },
        { id: 'B', _id: 'B', actor: other },
    ]
    combatants.get = (id) => combatants.find((combatant) => combatant.id === id)
    return { id: 'bespoke-transition', started: true, combatants, turns: combatants }
}

describe('post-update owner turn transitions', () => {
    afterEach(() => jest.restoreAllMocks())

    beforeEach(() => {
        global.game = { user: { id: 'gm', isGM: true } }
        global.ChatMessage = { create: jest.fn().mockResolvedValue(undefined) }
    })

    it('ticks only the prior owner end and current owner start, including first turn', async () => {
        const { combat, actors } = ownerTurnFixture([
            [
                'A',
                [
                    { id: 'A-start', expiresOn: 'turnStart' },
                    { id: 'A-end', expiresOn: 'turnEnd' },
                ],
            ],
            [
                'B',
                [
                    { id: 'B-start', expiresOn: 'turnStart' },
                    { id: 'B-end', expiresOn: 'turnEnd' },
                ],
            ],
        ])
        const change = turnChangeHook()

        await change(combat, turnHistory(0, null, null), turnHistory(1, 0, 'A'))
        expect(actors.get('A').effects.get('A-start').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('A').effects.get('A-end').system.ilarisTiming.remaining).toBe(3)
        expect(actors.get('B').effects.get('B-start').system.ilarisTiming.remaining).toBe(3)

        await change(combat, turnHistory(1, 0, 'A'), turnHistory(1, 1, 'B'))
        expect(actors.get('A').effects.get('A-start').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('A').effects.get('A-end').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('B').effects.get('B-start').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('B').effects.get('B-end').system.ilarisTiming.remaining).toBe(3)
    })

    it('runs both phases once in order when one combatant wraps to the next round', async () => {
        const { combat, actors } = ownerTurnFixture([
            [
                'A',
                [
                    { id: 'start', expiresOn: 'turnStart' },
                    { id: 'end', expiresOn: 'turnEnd' },
                ],
            ],
        ])
        const change = turnChangeHook()
        const update = actors.get('A').updateEmbeddedDocuments

        await change(combat, turnHistory(1, 0, 'A'), turnHistory(2, 0, 'A'))

        expect(actors.get('A').effects.get('start').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('A').effects.get('end').system.ilarisTiming.remaining).toBe(2)
        expect(update).toHaveBeenCalledTimes(2)
        expect(update.mock.calls[0][1][0]).toEqual(expect.objectContaining({ _id: 'end' }))
        expect(update.mock.calls[1][1][0]).toEqual(expect.objectContaining({ _id: 'start' }))
    })

    it('groups eligible effects by their owning Actor or Item with no pending write', async () => {
        const definitions = Array.from({ length: 10 }, (_, index) => ({
            id: `effect-${index}`,
            expiresOn: 'turnEnd',
        }))
        const { combat, actors } = ownerTurnFixture([
            ['A', definitions],
            ['B', []],
        ])
        const actor = actors.get('A')
        const itemOne = { id: 'item-one', effects: new Map(), updateEmbeddedDocuments: jest.fn() }
        const itemTwo = { id: 'item-two', effects: new Map(), updateEmbeddedDocuments: jest.fn() }
        for (const item of [itemOne, itemTwo]) {
            const effect = {
                id: `effect-${item.id}`,
                name: item.id,
                parent: item,
                disabled: false,
                isSuppressed: false,
                hasDotChanges: false,
                system: {
                    ilarisTiming: {
                        durationType: 'ownerTurns',
                        expiresOn: 'turnEnd',
                        remaining: 3,
                    },
                },
                update: jest.fn(),
            }
            item.effects.set(effect.id, effect)
            item.updateEmbeddedDocuments.mockImplementation(async (_type, updates) => {
                for (const update of updates)
                    effect.system.ilarisTiming.remaining = update['system.ilarisTiming.remaining']
                return updates
            })
            actor.items.set(item.id, item)
        }
        const change = turnChangeHook()

        await change(combat, turnHistory(1, 0, 'A'), turnHistory(1, 1, 'B'))

        expect(actor.updateEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(actor.updateEmbeddedDocuments).toHaveBeenCalledWith(
            'ActiveEffect',
            expect.arrayContaining(
                definitions.map(({ id }) => ({
                    _id: id,
                    'system.ilarisTiming.remaining': 2,
                })),
            ),
        )
        expect(actor.updateEmbeddedDocuments.mock.calls[0][1]).toHaveLength(10)
        for (const item of [itemOne, itemTwo]) {
            expect(item.updateEmbeddedDocuments).toHaveBeenCalledTimes(1)
            expect(item.updateEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
                {
                    _id: `effect-${item.id}`,
                    'system.ilarisTiming.remaining': 2,
                },
            ])
        }
        expect(actor.appliedEffects.every((effect) => !effect.update.mock.calls.length)).toBe(true)
        for (const [, updates] of [actor, itemOne, itemTwo].map(
            (parent) => parent.updateEmbeddedDocuments.mock.calls[0],
        )) {
            expect(JSON.stringify(updates)).not.toMatch(/_pendingExpiry|_pendingDurationChange/)
        }
    })

    it("reduces the entering owner's weapon enchantment once between prior end and current start changes", async () => {
        const { combat, actors } = ownerTurnFixture([
            ['A', [{ id: 'A-end', expiresOn: 'turnEnd', remaining: 2 }]],
            ['B', [{ id: 'B-start', expiresOn: 'turnStart', remaining: 2 }]],
        ])
        const previous = actors.get('A')
        const current = actors.get('B')
        const weapon = {
            id: 'blade',
            type: 'nahkampfwaffe',
            flags: {
                ilaris: {
                    weaponEnchantments: [
                        {
                            applicationId: 'bannschwert',
                            magisch: true,
                            lifecycle: { type: 'ownerTurns', remaining: 2 },
                        },
                    ],
                },
            },
            update: jest.fn(async (change) => {
                foundry.utils.setProperty(
                    weapon,
                    'flags.ilaris.weaponEnchantments',
                    change['flags.ilaris.weaponEnchantments'],
                )
            }),
        }
        current.items.set(weapon.id, weapon)
        const condition = {
            id: 'position',
            system: {
                ilarisTiming: { durationType: 'infinite', remaining: 0 },
                ilarisCondition: {
                    statusId: 'Position4',
                    sources: [
                        {
                            id: 'maneuver',
                            type: 'preEffect',
                            timing: {
                                durationType: 'ownerTurns',
                                expiresOn: 'turnStart',
                                remaining: 2,
                            },
                        },
                    ],
                },
            },
        }
        current.effects.set(condition.id, condition)
        current.appliedEffects.push(condition)
        const prior = turnHistory(1, 0, 'A')
        const next = turnHistory(1, 1, 'B')
        const change = turnChangeHook()

        await change(combat, prior, next)
        await change(combat, prior, next)

        expect(previous.effects.get('A-end').system.ilarisTiming.remaining).toBe(1)
        expect(weapon.flags.ilaris.weaponEnchantments[0].lifecycle.remaining).toBe(1)
        expect(current.effects.get('B-start').system.ilarisTiming.remaining).toBe(1)
        expect(condition.system.ilarisCondition.sources[0].timing.remaining).toBe(1)
        expect(previous.updateEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(weapon.update).toHaveBeenCalledTimes(1)
        expect(current.updateEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(previous.updateEmbeddedDocuments.mock.invocationCallOrder[0]).toBeLessThan(
            weapon.update.mock.invocationCallOrder[0],
        )
        expect(weapon.update.mock.invocationCallOrder[0]).toBeLessThan(
            current.updateEmbeddedDocuments.mock.invocationCallOrder[0],
        )
    })

    it('does not process duplicate, unchanged, or rewind deliveries', async () => {
        const { combat, actors } = ownerTurnFixture([
            ['A', [{ id: 'A-end', expiresOn: 'turnEnd' }]],
            ['B', [{ id: 'B-start', expiresOn: 'turnStart' }]],
        ])
        const change = turnChangeHook()
        const prior = turnHistory(1, 0, 'A')
        const current = turnHistory(1, 1, 'B')

        await Promise.all([change(combat, prior, current), change(combat, prior, current)])
        await change(combat, current, current)
        await change(combat, current, prior)

        expect(actors.get('A').effects.get('A-end').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('B').effects.get('B-start').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('A').updateEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(actors.get('B').updateEmbeddedDocuments).toHaveBeenCalledTimes(1)
    })

    it('counts a repeated forward transition after a rewind without repeating a duplicate notification', async () => {
        const { combat, actors } = ownerTurnFixture([
            ['A', [{ id: 'A-end', expiresOn: 'turnEnd', remaining: 3 }]],
            ['B', []],
        ])
        const actor = actors.get('A')
        const effect = actor.effects.get('A-end')
        effect.hasDotChanges = true
        effect.dotChanges = [{ key: 'system.gesundheit.wunden', type: 'dot', value: '1' }]
        const applyDot = jest
            .spyOn(IlarisActiveEffect, 'applyDotDamage')
            .mockResolvedValue(undefined)
        const change = turnChangeHook()
        const before = turnHistory(1, 0, 'A')
        const after = turnHistory(1, 1, 'B')

        combat.current = after
        await change(combat, before, after)
        await change(combat, before, after)
        expect(effect.system.ilarisTiming.remaining).toBe(2)
        expect(applyDot).toHaveBeenCalledTimes(1)

        combat.current = before
        await change(combat, after, before)
        expect(effect.system.ilarisTiming.remaining).toBe(2)
        expect(applyDot).toHaveBeenCalledTimes(1)

        combat.current = after
        await change(combat, before, after)
        expect(effect.system.ilarisTiming.remaining).toBe(1)
        expect(applyDot).toHaveBeenCalledTimes(2)
        expect(actor.updateEmbeddedDocuments).toHaveBeenCalledTimes(2)
    })

    it('retries a failed phase without double-counting completed work', async () => {
        const { combat, actors } = ownerTurnFixture([
            ['A', [{ id: 'A-end', expiresOn: 'turnEnd' }]],
            ['B', []],
        ])
        const actor = actors.get('A')
        const persist = actor.updateEmbeddedDocuments.getMockImplementation()
        actor.updateEmbeddedDocuments
            .mockRejectedValueOnce(new Error('write failed'))
            .mockImplementation(persist)
        const change = turnChangeHook()
        const prior = turnHistory(1, 0, 'A')
        const current = turnHistory(1, 1, 'B')

        await expect(change(combat, prior, current)).rejects.toThrow('write failed')
        expect(actor.effects.get('A-end').system.ilarisTiming.remaining).toBe(3)

        await change(combat, prior, current)
        expect(actor.effects.get('A-end').system.ilarisTiming.remaining).toBe(2)
        expect(actor.updateEmbeddedDocuments).toHaveBeenCalledTimes(2)
    })

    it('recovers a failed transition before processing the next distinct turn', async () => {
        const { combat, actors } = ownerTurnFixture([
            ['A', [{ id: 'burning', expiresOn: 'turnEnd' }]],
            [
                'B',
                [
                    { id: 'B-start', expiresOn: 'turnStart' },
                    { id: 'B-end', expiresOn: 'turnEnd' },
                ],
            ],
            ['C', [{ id: 'C-start', expiresOn: 'turnStart' }]],
        ])
        const actor = actors.get('A')
        const effect = actor.effects.get('burning')
        effect.hasDotChanges = true
        effect.dotChanges = [{ key: 'damage' }]
        const damage = jest.spyOn(IlarisActiveEffect, 'applyDotDamage').mockResolvedValue()
        const persist = actor.updateEmbeddedDocuments.getMockImplementation()
        actor.updateEmbeddedDocuments
            .mockRejectedValueOnce(new Error('write failed'))
            .mockImplementation(persist)
        const change = turnChangeHook()

        await expect(
            change(combat, turnHistory(1, 0, 'A'), turnHistory(1, 1, 'B')),
        ).rejects.toThrow('write failed')
        await change(combat, turnHistory(1, 1, 'B'), turnHistory(1, 2, 'C'))

        expect(damage).toHaveBeenCalledTimes(1)
        expect(effect.system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('B').effects.get('B-start').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('B').effects.get('B-end').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('C').effects.get('C-start').system.ilarisTiming.remaining).toBe(2)
        expect(actors.get('B').updateEmbeddedDocuments.mock.invocationCallOrder[0]).toBeLessThan(
            actors.get('B').updateEmbeddedDocuments.mock.invocationCallOrder[1],
        )
    })

    it('retains all later turns through repeated failures and permits an explicit retry', async () => {
        const { combat, actors } = ownerTurnFixture([
            ['A', [{ id: 'A-end', expiresOn: 'turnEnd' }]],
            [
                'B',
                [
                    { id: 'B-start', expiresOn: 'turnStart' },
                    { id: 'B-end', expiresOn: 'turnEnd' },
                ],
            ],
            ['C', [{ id: 'C-start', expiresOn: 'turnStart' }]],
        ])
        const actor = actors.get('A')
        const persist = actor.updateEmbeddedDocuments.getMockImplementation()
        actor.updateEmbeddedDocuments
            .mockRejectedValueOnce(new Error('write failed'))
            .mockRejectedValueOnce(new Error('write failed again'))
            .mockImplementation(persist)
        const onError = jest.fn()
        Hooks.onError = onError
        const change = turnChangeHook()
        try {
            await expect(
                change(combat, turnHistory(1, 0, 'A'), turnHistory(1, 1, 'B')),
            ).rejects.toThrow('write failed')
            await expect(
                change(combat, turnHistory(1, 1, 'B'), turnHistory(1, 2, 'C')),
            ).rejects.toThrow('write failed again')
            await retryCombatTurnTransitions(combat)
            expect(actor.effects.get('A-end').system.ilarisTiming.remaining).toBe(2)
            expect(actors.get('B').effects.get('B-start').system.ilarisTiming.remaining).toBe(2)
            expect(actors.get('B').effects.get('B-end').system.ilarisTiming.remaining).toBe(2)
            expect(actors.get('C').effects.get('C-start').system.ilarisTiming.remaining).toBe(2)
            expect(onError).toHaveBeenCalledTimes(2)
            expect(onError).toHaveBeenCalledWith(
                'Ilaris.combatTurnChange',
                expect.any(Error),
                expect.objectContaining({ notify: 'error' }),
            )
        } finally {
            delete Hooks.onError
        }
    })

    it('applies the final DOT before natural expiry and announces it once', async () => {
        const { combat, actors } = ownerTurnFixture([
            ['A', [{ id: 'burning', expiresOn: 'turnEnd', remaining: 1 }]],
            ['B', []],
        ])
        const actor = actors.get('A')
        const effect = actor.effects.get('burning')
        effect.hasDotChanges = true
        effect.dotChanges = [{ key: 'system.gesundheit.wunden', type: 'dot', value: '1' }]
        const applyDot = jest
            .spyOn(IlarisActiveEffect, 'applyDotDamage')
            .mockResolvedValue(undefined)
        const change = turnChangeHook()
        const prior = turnHistory(1, 0, 'A')
        const current = turnHistory(1, 1, 'B')

        await change(combat, prior, current)
        await change(combat, prior, current)

        const deletion = actor.deleteEmbeddedDocuments.mock.calls.length
            ? actor.deleteEmbeddedDocuments
            : effect.delete
        expect(applyDot).toHaveBeenCalledTimes(1)
        expect(deletion).toHaveBeenCalledTimes(1)
        expect(actor.effects.has('burning')).toBe(false)
        expect(ChatMessage.create).toHaveBeenCalledTimes(1)
        expect(applyDot.mock.invocationCallOrder[0]).toBeLessThan(
            deletion.mock.invocationCallOrder[0],
        )
        expect(deletion.mock.invocationCallOrder[0]).toBeLessThan(
            ChatMessage.create.mock.invocationCallOrder[0],
        )
    })

    it('removes a linked summoned Item before its final marker and chat', async () => {
        const { combat, actors } = ownerTurnFixture([
            ['A', [{ id: 'summon', expiresOn: 'turnEnd', remaining: 1 }]],
            ['B', []],
        ])
        const actor = actors.get('A')
        const marker = actor.effects.get('summon')
        marker.flags = { ilaris: { summonedItemId: 'summoned-sword' } }
        actor.items.set('summoned-sword', { id: 'summoned-sword' })
        const deleteDocuments = actor.deleteEmbeddedDocuments.getMockImplementation()
        actor.deleteEmbeddedDocuments.mockImplementation(async (type, ids) => {
            if (type === 'Item') {
                for (const id of ids) actor.items.delete(id)
                return ids
            }
            return deleteDocuments(type, ids)
        })
        const change = turnChangeHook()

        await change(combat, turnHistory(1, 0, 'A'), turnHistory(1, 1, 'B'))

        expect(actor.items.has('summoned-sword')).toBe(false)
        expect(actor.effects.has('summon')).toBe(false)
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('Item', ['summoned-sword'])
        expect(actor.deleteEmbeddedDocuments.mock.invocationCallOrder[0]).toBeLessThan(
            marker.delete.mock.invocationCallOrder[0],
        )
        expect(marker.delete.mock.invocationCallOrder[0]).toBeLessThan(
            ChatMessage.create.mock.invocationCallOrder[0],
        )
    })
})

describe('owned Item effect timing', () => {
    it('expires an Item effect at the owner turn end without deleting another application', async () => {
        const item = {
            id: 'armor',
            effects: new Map(),
            deleteEmbeddedDocuments: jest.fn(async (_type, ids) => {
                for (const id of ids) item.effects.delete(id)
                return ids
            }),
        }
        const expired = {
            id: 'adamantium',
            name: 'Adamantium Erzstruktur',
            parent: item,
            disabled: false,
            isSuppressed: false,
            hasDotChanges: false,
            system: {
                ilarisTiming: { durationType: 'ownerTurns', expiresOn: 'turnEnd', remaining: 1 },
            },
            update: jest.fn().mockImplementation(async (changes) => {
                Object.entries(changes).forEach(([key, value]) => {
                    expired.system.ilarisTiming[key.split('.').at(-1)] = value
                })
            }),
            delete: jest.fn().mockImplementation(async () => item.effects.delete(expired.id)),
        }
        const other = {
            id: 'other',
            parent: item,
            system: { ilarisTiming: { durationType: 'infinite' } },
            delete: jest.fn(),
        }
        item.effects.set(expired.id, expired)
        item.effects.set(other.id, other)
        const actor = {
            id: 'owner',
            name: 'Held',
            appliedEffects: [],
            items: new Map([[item.id, item]]),
        }
        global.ChatMessage = { create: jest.fn() }
        global.game = { user: { id: 'gm', isGM: true } }
        const combat = combatWithActors(actor)

        await turnChangeHook()(combat, turnHistory(1, 0, 'A'), turnHistory(1, 1, 'B'))

        expect(item.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [expired.id])
        expect(item.effects.has(expired.id)).toBe(false)
        expect(item.effects.has(other.id)).toBe(true)
        expect(other.delete).not.toHaveBeenCalled()
    })
})

describe('spell sphere owner-turn expiry', () => {
    afterEach(() => jest.restoreAllMocks())

    it('detonates the linked sphere only at natural turn-end expiry', async () => {
        const marker = {
            id: 'marker',
            name: 'Ignisphaero',
            flags: {
                ilaris: {
                    sourceType: 'spellSphereMarker',
                    summonedSceneUuid: 'Scene.test',
                    summonedTokenId: 'sphere-token',
                    concentration: {
                        casterUuid: 'Actor.caster',
                        applicationId: 'concentration-cast',
                    },
                },
            },
            system: {
                ilarisTiming: { durationType: 'ownerTurns', expiresOn: 'turnEnd', remaining: 1 },
            },
            delete: jest.fn(),
        }
        const actor = {
            uuid: 'Actor.caster',
            name: 'Zauberer',
            appliedEffects: [marker],
            effects: new Map([[marker.id, marker]]),
        }
        const sphere = {
            id: 'sphere',
            flags: {
                ilaris: {
                    spellSphere: {
                        casterUuid: actor.uuid,
                        applicationId: 'sphere-cast',
                        tokenId: 'sphere-token',
                        sceneId: 'test',
                    },
                    concentration: {
                        casterUuid: actor.uuid,
                        applicationId: 'concentration-cast',
                    },
                },
            },
        }
        const token = {
            id: 'sphere-token',
            actorId: sphere.id,
            flags: { ilaris: { spellSphere: { actorId: sphere.id } } },
        }
        global.game = { user: { id: 'gm', isGM: true }, actors: new Map([[sphere.id, sphere]]) }
        const scene = {
            id: 'test',
            tokens: new Map([[token.id, token]]),
            deleteEmbeddedDocuments: jest.fn(),
        }
        global.fromUuid = jest.fn().mockResolvedValue(scene)
        global.ChatMessage = { create: jest.fn() }
        const detonate = jest
            .spyOn(spellSpheres, 'detonateSpellSphere')
            .mockImplementation(async () => {
                expect(scene.tokens.has(token.id)).toBe(true)
                return true
            })

        await turnChangeHook()(
            combatWithActors(actor),
            turnHistory(1, 0, 'A'),
            turnHistory(1, 1, 'B'),
        )

        expect(detonate).toHaveBeenCalledWith({ sphereActorId: sphere.id, userId: 'gm' })
        expect(scene.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(marker.delete).not.toHaveBeenCalled()
    })

    it('keeps concentration cleanup separate and removes a stale marker without a blast', async () => {
        const scene = { tokens: new Map(), deleteEmbeddedDocuments: jest.fn() }
        global.fromUuid = jest.fn().mockResolvedValue(scene)
        const marker = {
            flags: {
                ilaris: {
                    sourceType: 'spellSphereMarker',
                    summonedSceneUuid: 'Scene.test',
                    summonedTokenId: 'gone',
                },
            },
            delete: jest.fn(),
        }
        const detonate = jest.spyOn(spellSpheres, 'detonateSpellSphere')
        await expireEffect({}, marker)
        await expireEffect({}, marker, { naturalExpiry: true })
        expect(detonate).not.toHaveBeenCalled()
        expect(scene.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(marker.delete).toHaveBeenCalledTimes(2)
    })

    it('cleans an orphan sphere Token when its Actor is already gone', async () => {
        const token = {
            id: 'orphan-token',
            actorId: 'missing-sphere',
            flags: { ilaris: { spellSphere: { actorId: 'missing-sphere' } } },
        }
        const scene = {
            id: 'test',
            tokens: new Map([[token.id, token]]),
            deleteEmbeddedDocuments: jest.fn(),
        }
        global.game = { user: { id: 'gm', isGM: true }, actors: new Map() }
        global.fromUuid = jest.fn().mockResolvedValue(scene)
        const marker = {
            flags: {
                ilaris: {
                    sourceType: 'spellSphereMarker',
                    summonedSceneUuid: 'Scene.test',
                    summonedTokenId: token.id,
                },
            },
            delete: jest.fn(),
        }
        const detonate = jest.spyOn(spellSpheres, 'detonateSpellSphere')

        await expireEffect({ uuid: 'Actor.caster' }, marker, { naturalExpiry: true })

        expect(detonate).not.toHaveBeenCalled()
        expect(scene.deleteEmbeddedDocuments).toHaveBeenCalledWith('Token', [token.id])
        expect(marker.delete).toHaveBeenCalledTimes(1)
    })

    it('ignores a stale marker snapshot after concentration removed the effect', async () => {
        const marker = {
            id: 'removed-marker',
            name: 'Ignisphaero',
            flags: { ilaris: { sourceType: 'spellSphereMarker', summonedTokenId: 'old-token' } },
            system: {
                ilarisTiming: { durationType: 'ownerTurns', expiresOn: 'turnEnd', remaining: 1 },
            },
            delete: jest.fn(),
        }
        const actor = {
            uuid: 'Actor.caster',
            name: 'Zauberer',
            appliedEffects: [marker],
            effects: new Map(),
        }
        global.game = { user: { id: 'gm', isGM: true }, actors: new Map() }
        global.fromUuid = jest.fn()
        global.ChatMessage = { create: jest.fn() }

        await turnChangeHook()(
            combatWithActors(actor),
            turnHistory(1, 0, 'A'),
            turnHistory(1, 1, 'B'),
        )

        expect(fromUuid).not.toHaveBeenCalled()
        expect(marker.delete).not.toHaveBeenCalled()
        expect(ChatMessage.create).not.toHaveBeenCalled()
    })
})

describe('summoned item expiry', () => {
    it('deletes only the recorded timed creature token before its marker', async () => {
        const scene = {
            tokens: new Map([['summoned-creature', { id: 'summoned-creature' }]]),
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }
        global.fromUuid = jest.fn().mockResolvedValue(scene)
        const marker = {
            flags: {
                ilaris: {
                    summonedSceneUuid: 'Scene.test',
                    summonedTokenId: 'summoned-creature',
                },
            },
            delete: jest.fn().mockResolvedValue(undefined),
        }

        await expireEffect({}, marker)

        expect(scene.deleteEmbeddedDocuments).toHaveBeenCalledWith('Token', ['summoned-creature'])
        expect(marker.delete).toHaveBeenCalledTimes(1)
    })

    it('treats a manually deleted timed creature token as a successful expiry', async () => {
        const scene = { tokens: new Map(), deleteEmbeddedDocuments: jest.fn() }
        global.fromUuid = jest.fn().mockResolvedValue(scene)
        const marker = {
            flags: {
                ilaris: {
                    summonedSceneUuid: 'Scene.test',
                    summonedTokenId: 'already-removed',
                    summonedTokenUuid: 'Scene.test.Token.already-removed',
                },
            },
            delete: jest.fn().mockResolvedValue(undefined),
        }

        await expect(expireEffect({}, marker)).resolves.toBeUndefined()

        expect(scene.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(marker.delete).toHaveBeenCalledTimes(1)
    })

    it('expires only the token recorded by its marker', async () => {
        const scene = {
            tokens: new Map([
                ['first', { id: 'first' }],
                ['second', { id: 'second' }],
            ]),
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }
        global.fromUuid = jest.fn().mockResolvedValue(scene)
        const marker = {
            flags: { ilaris: { summonedSceneUuid: 'Scene.test', summonedTokenId: 'first' } },
            delete: jest.fn().mockResolvedValue(undefined),
        }

        await expireEffect({}, marker)

        expect(scene.deleteEmbeddedDocuments).toHaveBeenCalledWith('Token', ['first'])
        expect(scene.deleteEmbeddedDocuments).not.toHaveBeenCalledWith('Token', ['second'])
    })

    it('deletes the linked summoned item before deleting its owner-turn marker', async () => {
        const actor = {
            items: new Map([['summoned-item', { id: 'summoned-item' }]]),
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }
        const marker = {
            flags: { ilaris: { summonedItemId: 'summoned-item' } },
            delete: jest.fn().mockResolvedValue(undefined),
        }

        await expireEffect(actor, marker)

        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('Item', ['summoned-item'])
        expect(marker.delete).toHaveBeenCalledTimes(1)
        expect(actor.deleteEmbeddedDocuments.mock.invocationCallOrder[0]).toBeLessThan(
            marker.delete.mock.invocationCallOrder[0],
        )
    })

    it('still deletes the marker when its linked item was removed beforehand', async () => {
        const actor = {
            items: new Map(),
            deleteEmbeddedDocuments: jest.fn(),
        }
        const marker = {
            flags: { ilaris: { summonedItemId: 'already-removed' } },
            delete: jest.fn().mockResolvedValue(undefined),
        }

        await expireEffect(actor, marker)

        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(marker.delete).toHaveBeenCalledTimes(1)
    })
})

describe('condition source expiry', () => {
    it('expires an automated source without removing its independent manual source', async () => {
        const effect = {
            id: 'condition',
            system: {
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
                                remaining: 1,
                            },
                        },
                    ],
                },
            },
            update: jest.fn().mockResolvedValue(undefined),
        }
        const actor = {
            effects: [effect],
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }

        await reduceConditionSourcesForCombatant({ actor }, 'turnEnd')

        expect(effect.update).toHaveBeenCalledWith({
            'system.ilarisCondition.sources': [{ id: 'manual', type: 'manual' }],
        })
        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it('completes Nachbrennen once after four owner turns and retains an unrelated source', async () => {
        const effect = {
            id: 'condition',
            system: {
                ilarisCondition: {
                    statusId: 'Nachbrennen',
                    sources: [
                        { id: 'unrelated', type: 'manual' },
                        {
                            id: 'burning',
                            type: 'nachbrennen',
                            timing: {
                                durationType: 'ownerTurns',
                                expiresOn: 'turnStart',
                                remaining: 4,
                            },
                        },
                    ],
                },
            },
            update: jest.fn().mockImplementation(async (data) => {
                effect.system.ilarisCondition.sources = data['system.ilarisCondition.sources']
            }),
        }
        const actor = {
            id: 'target',
            uuid: 'Actor.target',
            name: 'Ziel',
            effects: [effect],
            system: { gesundheit: { wunden: 2 } },
            update: jest.fn().mockResolvedValue(undefined),
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }
        global.ChatMessage = {
            create: jest.fn().mockResolvedValue(undefined),
            getSpeaker: jest.fn(() => ({ actor: 'target' })),
        }
        global.CONST = { CHAT_MESSAGE_STYLES: { OTHER: 0 } }

        await reduceConditionSourcesForCombatant({ actor }, 'turnStart')
        await reduceConditionSourcesForCombatant({ actor }, 'turnStart')
        await reduceConditionSourcesForCombatant({ actor }, 'turnStart')
        await reduceConditionSourcesForCombatant({ actor }, 'turnStart')
        await reduceConditionSourcesForCombatant({ actor }, 'turnStart')

        expect(actor.update).toHaveBeenCalledTimes(1)
        expect(actor.update).toHaveBeenCalledWith({ 'system.gesundheit.wunden': 3 })
        expect(ChatMessage.create).toHaveBeenCalledTimes(1)
        expect(effect.system.ilarisCondition.sources).toEqual([{ id: 'unrelated', type: 'manual' }])
        expect(actor.deleteEmbeddedDocuments).not.toHaveBeenCalled()
    })
})

describe('infinite passive Zone DOT timing', () => {
    afterEach(() => jest.restoreAllMocks())

    it('applies finite and infinite exhaustion ticks on their owner turn without changing wounds or infinite timing', async () => {
        const previous = {
            Roll: global.Roll,
            ChatMessage: global.ChatMessage,
            ui: global.ui,
            CONST: global.CONST,
            game: global.game,
            escapeHTML: foundry.utils.escapeHTML,
        }
        global.Roll = class {
            constructor() {
                this.total = 11
            }
            async evaluate() {
                return this
            }
        }
        global.ChatMessage = { create: jest.fn(), getSpeaker: jest.fn(() => ({})) }
        global.ui = { notifications: { warn: jest.fn() } }
        global.CONST = { CHAT_MESSAGE_STYLES: { OTHER: 0 } }
        foundry.utils.escapeHTML = (value) => String(value)
        global.game = { ...global.game, settings: { ...global.game?.settings } }
        game.settings.get = jest.fn((_namespace, key) => {
            if (key === 'damageTypes')
                return JSON.stringify([
                    { value: 'PROFAN', label: 'Profan', behavior: {} },
                    { value: 'STUMPF', label: 'Stumpf', behavior: { targetsErschoepfung: true } },
                ])
            if (key === 'lepSystem') return false
            return undefined
        })
        try {
            const dotChanges = [{ key: 'system.gesundheit.erschoepfung', type: 'dot', value: '11' }]
            const flags = {
                ilaris: {
                    dotDamageTypes: [
                        { key: 'system.gesundheit.erschoepfung', damageType: 'STUMPF' },
                    ],
                },
            }
            const finite = {
                id: 'finite-exhaustion',
                name: 'Finite Quelle',
                hasDotChanges: true,
                dotChanges,
                flags,
                system: {
                    ilarisTiming: {
                        durationType: 'ownerTurns',
                        expiresOn: 'turnEnd',
                        remaining: 2,
                    },
                },
                update: jest.fn(async (changes) => {
                    for (const [key, value] of Object.entries(changes))
                        finite.system.ilarisTiming[key.split('.').at(-1)] = value
                }),
            }
            const infinite = {
                id: 'infinite-exhaustion',
                name: 'Unendliche Quelle',
                hasDotChanges: true,
                dotChanges,
                flags,
                system: { ilarisTiming: { durationType: 'infinite', remaining: 0 } },
                update: jest.fn(),
            }
            const actor = {
                id: 'target',
                uuid: 'Actor.target',
                name: 'Ziel',
                type: 'held',
                system: {
                    abgeleitete: { ws: 5, ws_stern: 5 },
                    gesundheit: { wunden: 0, erschoepfung: 0 },
                },
                getRollData: jest.fn(() => ({})),
                appliedEffects: [finite, infinite],
                effects: new Map([
                    [finite.id, finite],
                    [infinite.id, infinite],
                ]),
                items: new Map(),
                updateEmbeddedDocuments: jest.fn(async (_type, updates) => {
                    for (const update of updates)
                        finite.system.ilarisTiming.remaining =
                            update['system.ilarisTiming.remaining']
                    return updates
                }),
                deleteEmbeddedDocuments: jest.fn(async (_type, ids) => {
                    for (const id of ids) actor.effects.delete(id)
                    return ids
                }),
                update: jest.fn(async (changes) => {
                    actor.system.gesundheit.erschoepfung = changes['system.gesundheit.erschoepfung']
                }),
            }
            game.user = { id: 'gm', isGM: true }
            const combat = combatWithActors(actor)
            const change = turnChangeHook()

            await change(combat, turnHistory(1, 0, 'A'), turnHistory(1, 1, 'B'))
            expect(actor.system.gesundheit).toEqual({ wunden: 0, erschoepfung: 4 })
            expect(finite.system.ilarisTiming.remaining).toBe(1)

            await change(combat, turnHistory(1, 1, 'B'), turnHistory(2, 0, 'A'))
            await change(combat, turnHistory(2, 0, 'A'), turnHistory(2, 1, 'B'))
            expect(actor.system.gesundheit).toEqual({ wunden: 0, erschoepfung: 8 })
            expect(infinite.update).not.toHaveBeenCalled()
            expect(infinite.system.ilarisTiming.remaining).toBe(0)
            expect(actor.effects.has(finite.id)).toBe(false)
        } finally {
            global.Roll = previous.Roll
            global.ChatMessage = previous.ChatMessage
            global.ui = previous.ui
            global.CONST = previous.CONST
            global.game = previous.game
            foundry.utils.escapeHTML = previous.escapeHTML
        }
    })

    it('ticks an infinite Zone DOT once without mutating timing and retains finite timing behavior', async () => {
        const infiniteDot = {
            id: 'zone-dot',
            disabled: false,
            isSuppressed: false,
            hasDotChanges: true,
            dotChanges: [{ key: 'system.gesundheit.wunden', type: 'dot', value: '2W6' }],
            system: { ilarisTiming: { durationType: 'infinite', remaining: 0 } },
            update: jest.fn(),
        }
        const finiteEffect = {
            id: 'finite',
            disabled: false,
            isSuppressed: false,
            hasDotChanges: false,
            system: {
                ilarisTiming: { durationType: 'ownerTurns', expiresOn: 'turnEnd', remaining: 2 },
            },
            update: jest.fn(),
        }
        const actor = {
            id: 'target',
            uuid: 'Actor.target',
            appliedEffects: [infiniteDot, finiteEffect],
            effects: new Map([
                [infiniteDot.id, infiniteDot],
                [finiteEffect.id, finiteEffect],
            ]),
            items: new Map(),
            updateEmbeddedDocuments: jest.fn(async (_type, updates) => {
                finiteEffect.system.ilarisTiming.remaining =
                    updates[0]['system.ilarisTiming.remaining']
                return updates
            }),
        }
        const applyDotDamage = jest
            .spyOn(IlarisActiveEffect, 'applyDotDamage')
            .mockResolvedValue(undefined)
        global.game = { user: { id: 'gm', isGM: true } }
        const combat = combatWithActors(actor)
        const change = turnChangeHook()

        await change(combat, turnHistory(1, 0, 'A'), turnHistory(1, 1, 'B'))
        await change(combat, turnHistory(1, 0, 'A'), turnHistory(1, 1, 'B'))

        expect(applyDotDamage).toHaveBeenCalledTimes(1)
        expect(infiniteDot.update).not.toHaveBeenCalled()
        expect(infiniteDot.system.ilarisTiming.remaining).toBe(0)
        expect(finiteEffect.system.ilarisTiming.remaining).toBe(1)
        expect(actor.updateEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            {
                _id: finiteEffect.id,
                'system.ilarisTiming.remaining': 1,
            },
        ])
    })
})

describe('Corpofesso completed Encounter phases', () => {
    let combatSequence = 0

    function encounter({ started = true, interval = 2, intervalSource, progress = 0 } = {}) {
        const effect = {
            id: 'corpofesso',
            disabled: false,
            isSuppressed: false,
            system: { ilarisPhysicalExertion: { interval, intervalSource, progress } },
            update: jest.fn().mockImplementation(async (change) => {
                effect.system.ilarisPhysicalExertion.progress =
                    change['system.ilarisPhysicalExertion.progress']
            }),
        }
        const actor = {
            id: 'target',
            uuid: 'Actor.target',
            name: 'Ziel',
            effects: new Map([[effect.id, effect]]),
            appliedEffects: [effect],
            items: new Map(),
            system: { gesundheit: { erschoepfung: 0 }, abgeleitete: { dh: 3 } },
            update: jest.fn().mockImplementation(async (change) => {
                actor.system.gesundheit.erschoepfung = change['system.gesundheit.erschoepfung']
            }),
            updateEmbeddedDocuments: jest.fn(async (_type, updates) => {
                for (const update of updates)
                    effect.system.ilarisTiming.remaining = update['system.ilarisTiming.remaining']
                return updates
            }),
            deleteEmbeddedDocuments: jest.fn(async (_type, ids) => {
                for (const id of ids) actor.effects.delete(id)
                return ids
            }),
        }
        const combatant = { id: 'target-combatant', actor }
        const other = { id: 'other-combatant', actor: { effects: [], appliedEffects: [] } }
        const combatants = [combatant, other]
        combatants.get = (id) => combatants.find((entry) => entry.id === id)
        const combat = {
            id: `corpofesso-test-${++combatSequence}`,
            started,
            turns: combatants,
            combatants,
        }
        global.game = { user: { id: 'gm', isGM: true } }
        return { combat, combatant, actor, effect }
    }

    it('counts only a completed participating owner phase in a started Encounter', async () => {
        const { combat, actor, effect } = encounter()
        const change = turnChangeHook()
        await change(
            { ...combat, started: false },
            turnHistory(0, null, null),
            turnHistory(1, 0, 'target-combatant'),
        )
        await change(combat, turnHistory(0, null, null), turnHistory(0, null, null))
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)

        await change(combat, turnHistory(0, null, null), turnHistory(1, 0, 'target-combatant'))
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(effect.update).not.toHaveBeenCalled()
        await change(
            combat,
            turnHistory(1, 0, 'target-combatant'),
            turnHistory(1, 1, 'other-combatant'),
        )
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(actor.system.gesundheit.erschoepfung).toBe(0)
    })

    it('handles round wrap and exact DH* maturity without a roll', async () => {
        const { combat, actor, effect } = encounter()
        const change = turnChangeHook()

        await change(combat, turnHistory(0, null, null), turnHistory(1, 0, 'target-combatant'))
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)
        await change(
            combat,
            turnHistory(1, 0, 'target-combatant'),
            turnHistory(1, 1, 'other-combatant'),
        )
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)

        await change(
            combat,
            turnHistory(1, 1, 'other-combatant'),
            turnHistory(2, 0, 'target-combatant'),
        )
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
        await change(
            combat,
            turnHistory(2, 0, 'target-combatant'),
            turnHistory(2, 1, 'other-combatant'),
        )
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(actor.system.gesundheit.erschoepfung).toBe(1)
    })

    it('skips duplicate and rewind but counts a forward owner phase repeated after rewind', async () => {
        const { combat, actor, effect } = encounter({ interval: 3 })
        const change = turnChangeHook()
        const before = turnHistory(2, 0, 'target-combatant')
        const after = turnHistory(2, 1, 'other-combatant')

        combat.current = after
        await change(combat, before, after)
        await change(combat, before, after)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(effect.update).toHaveBeenCalledTimes(1)

        combat.current = before
        await change(combat, after, before)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(effect.update).toHaveBeenCalledTimes(1)

        combat.current = after
        await change(combat, before, after)

        expect(effect.system.ilarisPhysicalExertion.progress).toBe(2)
        expect(actor.system.gesundheit.erschoepfung).toBe(0)
        expect(effect.update).toHaveBeenCalledTimes(2)
    })

    it('uses live DH on forward phases and neither duplicate delivery nor rewind adds a point', async () => {
        const { combat, actor, effect } = encounter({
            interval: 1,
            intervalSource: 'system.abgeleitete.dh',
            progress: 1,
        })
        const change = turnChangeHook()
        const initial = turnHistory(0, null, null)
        const first = turnHistory(1, 0, 'target-combatant')
        const second = turnHistory(1, 1, 'other-combatant')

        actor.system.abgeleitete.dh = 4
        await change(combat, initial, first)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
        await change(combat, first, second)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(2)
        expect(actor.system.gesundheit.erschoepfung).toBe(0)

        await change(combat, first, second)
        await change(combat, second, first)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(2)

        actor.system.abgeleitete.dh = 2
        await change(combat, first, second)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(actor.system.gesundheit.erschoepfung).toBe(1)
    })

    it('a live threshold change is read at the next completed owner phase', async () => {
        const { combat, actor, effect } = encounter({
            intervalSource: 'system.abgeleitete.dh',
            progress: 1,
        })
        const change = turnChangeHook()
        const target = turnHistory(1, 0, 'target-combatant')
        const other = turnHistory(1, 1, 'other-combatant')
        actor.system.abgeleitete.dh = 4
        await change(combat, turnHistory(0, null, null), target)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
        actor.system.abgeleitete.dh = 2
        await change(combat, target, other)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(actor.system.gesundheit.erschoepfung).toBe(1)
    })

    it('settles the final active phase before natural expiry', async () => {
        const { combat, actor, effect } = encounter({
            interval: 8,
            intervalSource: 'system.abgeleitete.dh',
            progress: 2,
        })
        effect.name = 'Corpofesso'
        effect.system.ilarisTiming = {
            durationType: 'ownerTurns',
            expiresOn: 'turnEnd',
            remaining: 1,
        }
        global.ChatMessage = { create: jest.fn() }
        const change = turnChangeHook()

        await change(combat, turnHistory(0, null, null), turnHistory(1, 0, 'target-combatant'))
        await change(
            combat,
            turnHistory(1, 0, 'target-combatant'),
            turnHistory(1, 1, 'other-combatant'),
        )

        expect(actor.system.gesundheit.erschoepfung).toBe(1)
        expect(actor.effects.has(effect.id)).toBe(false)
        expect(actor.update.mock.invocationCallOrder[0]).toBeLessThan(
            actor.deleteEmbeddedDocuments.mock.invocationCallOrder[0],
        )
    })

    it('retries failed Corpofesso progress persistence without another exhaustion point', async () => {
        const { combat, actor, effect } = encounter({ interval: 2, progress: 1 })
        effect.update.mockRejectedValueOnce(new Error('progress write failed'))
        global.ChatMessage = { create: jest.fn().mockResolvedValue(undefined) }
        const change = turnChangeHook()
        const prior = turnHistory(1, 0, 'target-combatant')
        const current = turnHistory(1, 1, 'other-combatant')

        await expect(change(combat, prior, current)).rejects.toThrow('progress write failed')
        expect(actor.system.gesundheit.erschoepfung).toBe(1)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(ChatMessage.create).not.toHaveBeenCalled()

        await change(combat, prior, current)
        expect(actor.system.gesundheit.erschoepfung).toBe(1)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(actor.update).toHaveBeenCalledTimes(1)
        expect(ChatMessage.create).not.toHaveBeenCalled()
    })

    it('lets only the first active GM process an Encounter transition', async () => {
        const { combat, effect } = encounter()
        const change = turnChangeHook()
        const users = new Map([
            ['gm-one', { id: 'gm-one', isGM: true, active: true }],
            ['gm-two', { id: 'gm-two', isGM: true, active: true }],
        ])
        global.game = { user: users.get('gm-two'), users }

        await change(
            combat,
            turnHistory(1, 0, 'target-combatant'),
            turnHistory(1, 1, 'other-combatant'),
        )
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)

        game.user = users.get('gm-one')
        await change(
            combat,
            turnHistory(1, 0, 'target-combatant'),
            turnHistory(1, 1, 'other-combatant'),
        )
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
    })
})
