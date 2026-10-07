import {
    applyPendingInfiniteDotTicks,
    expireEffect,
    processPhysicalExertionPhase,
    processPendingTurnEndEffects,
    reduceEffectDurationForCombatant,
} from '../combat-turn-hooks.js'
import { IlarisActiveEffect } from '../active-effect.js'
import { reduceConditionSourcesForCombatant } from '../status-conditions.js'
import * as spellSpheres from '../pre-effects/spell-spheres.js'

describe('owned Item effect timing', () => {
    it('expires an Item effect at the owner turn end without deleting another application', async () => {
        const item = { id: 'armor', effects: new Map() }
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
        const combatant = { actor }
        global.ChatMessage = { create: jest.fn() }

        await reduceEffectDurationForCombatant(combatant)
        expect(item.effects.has(expired.id)).toBe(true)
        await processPendingTurnEndEffects({ combatants: [combatant] })

        expect(expired.delete).toHaveBeenCalledTimes(1)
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
            system: { ilarisTiming: { expiresOn: 'turnEnd', remaining: 1, _pendingExpiry: true } },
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

        await processPendingTurnEndEffects({ combatants: [{ actor }] })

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

    it('ignores a stale pending marker snapshot after concentration removed the effect', async () => {
        const marker = {
            id: 'removed-marker',
            name: 'Ignisphaero',
            flags: { ilaris: { sourceType: 'spellSphereMarker', summonedTokenId: 'old-token' } },
            system: { ilarisTiming: { expiresOn: 'turnEnd', remaining: 1, _pendingExpiry: true } },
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

        await processPendingTurnEndEffects({ combatants: [{ actor }] })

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
                update: jest.fn(async (changes) => {
                    actor.system.gesundheit.erschoepfung = changes['system.gesundheit.erschoepfung']
                }),
            }
            const combatant = { actor }

            await reduceEffectDurationForCombatant(combatant)
            await processPendingTurnEndEffects({ combatants: [combatant] })
            expect(actor.system.gesundheit).toEqual({ wunden: 0, erschoepfung: 2 })
            expect(finite.system.ilarisTiming.remaining).toBe(1)

            await applyPendingInfiniteDotTicks({ combatants: [combatant] })
            await applyPendingInfiniteDotTicks({ combatants: [combatant] })
            expect(actor.system.gesundheit).toEqual({ wunden: 0, erschoepfung: 4 })
            expect(infinite.update).not.toHaveBeenCalled()
            expect(infinite.system.ilarisTiming.remaining).toBe(0)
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
        }
        const combatant = { actor }
        const applyDotDamage = jest
            .spyOn(IlarisActiveEffect, 'applyDotDamage')
            .mockResolvedValue(undefined)

        await reduceEffectDurationForCombatant(combatant)
        await applyPendingInfiniteDotTicks({ combatants: [combatant] })
        await applyPendingInfiniteDotTicks({ combatants: [combatant] })

        expect(applyDotDamage).toHaveBeenCalledTimes(1)
        expect(infiniteDot.update).not.toHaveBeenCalled()
        expect(infiniteDot.system.ilarisTiming.remaining).toBe(0)
        expect(finiteEffect.update).toHaveBeenCalledWith({
            'system.ilarisTiming._pendingDurationChange': true,
            'system.ilarisTiming._pendingExpiry': false,
        })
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
            system: { gesundheit: { erschoepfung: 0 }, abgeleitete: { dh: 3 } },
            update: jest.fn().mockImplementation(async (change) => {
                actor.system.gesundheit.erschoepfung = change['system.gesundheit.erschoepfung']
            }),
        }
        const combatant = { id: 'target-combatant', actor }
        const other = { id: 'other-combatant', actor: { effects: [], appliedEffects: [] } }
        const combat = {
            id: `corpofesso-test-${++combatSequence}`,
            started,
            turns: [combatant, other],
            combatants: [combatant, other],
            previous: { round: 0, turn: null },
            current: { round: 1, turn: 0 },
        }
        return { combat, combatant, actor, effect }
    }

    it('counts only a beginning participating owner phase in a started Encounter', async () => {
        const { combat, actor, effect } = encounter()
        await processPhysicalExertionPhase({ ...combat, started: false })
        await processPhysicalExertionPhase({
            ...combat,
            current: { round: 0, turn: null },
        })
        await processPhysicalExertionPhase({
            ...combat,
            turns: [combat.turns[1]],
            current: { round: 1, turn: 0 },
        })
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)

        await processPhysicalExertionPhase(combat)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(actor.system.gesundheit.erschoepfung).toBe(0)
    })

    it('handles round wrap and exact DH* maturity without a roll', async () => {
        const { combat, actor, effect } = encounter()

        await processPhysicalExertionPhase(combat)
        combat.previous = { round: 1, turn: 0 }
        combat.current = { round: 1, turn: 1 }
        await processPhysicalExertionPhase(combat)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)

        combat.previous = { round: 1, turn: 1 }
        combat.current = { round: 2, turn: 0 }
        await processPhysicalExertionPhase(combat)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)
        expect(actor.system.gesundheit.erschoepfung).toBe(1)
    })

    it('does not recount duplicate delivery, rewind, or replay of one phase', async () => {
        const { combat, actor, effect } = encounter()

        await processPhysicalExertionPhase(combat)
        await processPhysicalExertionPhase(combat)
        combat.previous = { round: 1, turn: 1 }
        combat.current = { round: 1, turn: 0 }
        await processPhysicalExertionPhase(combat)
        combat.previous = { round: 0, turn: null }
        combat.current = { round: 1, turn: 0 }
        await processPhysicalExertionPhase(combat)

        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
        expect(actor.system.gesundheit.erschoepfung).toBe(0)
        expect(effect.update).toHaveBeenCalledTimes(1)
    })

    it('uses live DH on forward phases and neither duplicate delivery nor rewind adds a point', async () => {
        const { combat, actor, effect } = encounter({
            interval: 1,
            intervalSource: 'system.abgeleitete.dh',
            progress: 1,
        })

        actor.system.abgeleitete.dh = 4
        await processPhysicalExertionPhase(combat)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(2)
        expect(actor.system.gesundheit.erschoepfung).toBe(0)

        await processPhysicalExertionPhase(combat)
        combat.previous = { round: 1, turn: 1 }
        combat.current = { round: 1, turn: 0 }
        await processPhysicalExertionPhase(combat)
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(2)

        actor.system.abgeleitete.dh = 2
        combat.previous = { round: 1, turn: 1 }
        combat.current = { round: 2, turn: 0 }
        await processPhysicalExertionPhase(combat)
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
            _pendingExpiry: true,
        }
        effect.delete = jest.fn().mockResolvedValue(undefined)
        global.ChatMessage = { create: jest.fn() }

        await processPhysicalExertionPhase(combat)
        await processPendingTurnEndEffects(combat)

        expect(actor.system.gesundheit.erschoepfung).toBe(1)
        expect(effect.delete).toHaveBeenCalledTimes(1)
        expect(actor.update.mock.invocationCallOrder[0]).toBeLessThan(
            effect.delete.mock.invocationCallOrder[0],
        )
    })

    it('lets only the first active GM process an Encounter update', async () => {
        const { combat, effect } = encounter()
        const updateCombat = Hooks.on.mock.calls.find(([name]) => name === 'updateCombat')?.[1]
        expect(updateCombat).toBeDefined()
        const users = new Map([
            ['gm-one', { id: 'gm-one', isGM: true, active: true }],
            ['gm-two', { id: 'gm-two', isGM: true, active: true }],
        ])
        global.game = { user: users.get('gm-two'), users }

        await updateCombat(combat, { turn: 0 }, {}, 'gm-two')
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(0)

        game.user = users.get('gm-one')
        await updateCombat(combat, { turn: 0 }, {}, 'gm-one')
        expect(effect.system.ilarisPhysicalExertion.progress).toBe(1)
    })
})
