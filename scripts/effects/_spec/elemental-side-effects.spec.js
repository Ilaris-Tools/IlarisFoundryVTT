import {
    applyElementalSideEffectOutcomes,
    requestDamageElementalCheck,
    resolveDamageElementalCheck,
    resolveNoDamageElementalCheck,
} from '../elemental-side-effects.js'
import '../combat-turn-hooks.js'
import { readFileSync } from 'node:fs'

const defaults = [
    ['nachbrennen', 'KO'],
    ['erfrieren', 'KO'],
    ['ertraenken', 'GE'],
    ['fesseln', 'GE'],
    ['niederschmettern', 'KK'],
    ['zurueckstossen', 'KK'],
]

describe('elemental side-effect check selection', () => {
    it('resolves a configured ID through one of the six implemented behaviors', () => {
        const previousGame = global.game
        global.game = {
            settings: {
                get: jest.fn(() =>
                    JSON.stringify([
                        {
                            id: 'glut',
                            label: 'Glutprobe',
                            attribute: 'MU',
                            behaviorKind: 'nachbrennen',
                        },
                    ]),
                ),
            },
        }
        try {
            expect(resolveDamageElementalCheck({ effectId: 'glut', woundsInflicted: 2 })).toEqual({
                effectIds: ['glut'],
                attribute: 'MU',
                difficulty: 20,
            })
            expect(
                resolveDamageElementalCheck({ effectId: 'nachbrennen', woundsInflicted: 2 }),
            ).toBeNull()
        } finally {
            global.game = previousGame
        }
    })
    it.each(defaults)('%s uses its default attribute and the wound threshold', (id, attribute) => {
        const input = { effectId: id, behavior: {}, woundsInflicted: 0 }
        expect(resolveDamageElementalCheck(input)).toBeNull()
        expect(resolveDamageElementalCheck({ ...input, woundsInflicted: 1 })).toBeNull()
        for (const [woundsInflicted, difficulty] of [
            [2, 20],
            [3, 24],
            [4, 28],
        ]) {
            expect(resolveDamageElementalCheck({ ...input, woundsInflicted })).toEqual({
                effectIds: [id],
                attribute,
                difficulty,
            })
        }
    })

    it('uses the GM attribute even when the effect id has a different default', () => {
        expect(
            resolveDamageElementalCheck({
                effectId: 'zurueckstossen',
                behavior: { elementalSideEffectAttribute: 'GE' },
                woundsInflicted: 3,
            }),
        ).toEqual({ effectIds: ['zurueckstossen'], attribute: 'GE', difficulty: 24 })
    })

    it('does not dispatch an unknown or unset id', () => {
        for (const effectId of [null, '', 'unbekannt']) {
            expect(resolveDamageElementalCheck({ effectId, woundsInflicted: 3 })).toBeNull()
        }
    })

    it('keeps a source-owned Fertigkeit and Talent over the damage-type attribute', () => {
        expect(
            resolveNoDamageElementalCheck({
                effectIds: ['zurueckstossen'],
                avoidTest: {
                    enabled: true,
                    fertigkeit: 'Athletik',
                    talent: 'Klettern',
                    resistDifficulty: 16,
                },
                behavior: { elementalSideEffectAttribute: 'KO' },
            }),
        ).toEqual(
            expect.objectContaining({
                effectIds: ['zurueckstossen'],
                avoidTest: expect.objectContaining({
                    fertigkeit: 'Athletik',
                    talent: 'Klettern',
                    resistDifficulty: 16,
                }),
            }),
        )
    })

    it('falls back from an absent source check to damage type, then effect id', () => {
        const input = { effectIds: ['niederschmettern'], avoidTest: { resistDifficulty: 16 } }
        expect(
            resolveNoDamageElementalCheck({
                ...input,
                behavior: { elementalSideEffectAttribute: 'GE' },
            }).avoidTest.attribut,
        ).toBe('GE')
        expect(resolveNoDamageElementalCheck(input).avoidTest.attribut).toBe('KK')
    })

    it('requires an explicit check for multiple ids with different fallback attributes', () => {
        expect(() =>
            resolveNoDamageElementalCheck({
                effectIds: ['erfrieren', 'zurueckstossen'],
                avoidTest: { resistDifficulty: 12 },
            }),
        ).toThrow(/Attribut|Fertigkeit/)
        expect(() =>
            resolveNoDamageElementalCheck({
                effectIds: ['erfrieren', 'zurueckstossen'],
                avoidTest: { resistDifficulty: 12 },
                behavior: { elementalSideEffectAttribute: 'GE' },
            }),
        ).toThrow(/Attribut|Fertigkeit/)
    })

    it('preserves one check for multiple ids sharing a source check', () => {
        expect(
            resolveNoDamageElementalCheck({
                effectIds: ['niederschmettern', 'zurueckstossen'],
                avoidTest: { enabled: true, attribut: 'KK', resistDifficulty: 16 },
            }),
        ).toEqual(
            expect.objectContaining({
                effectIds: ['niederschmettern', 'zurueckstossen'],
                avoidTest: expect.objectContaining({ attribut: 'KK', resistDifficulty: 16 }),
            }),
        )
    })
})

describe('target-owned elemental outcomes', () => {
    let actor

    beforeEach(() => {
        global.foundry = {
            applications: {
                handlebars: {
                    renderTemplate: jest.fn((path, data) =>
                        readFileSync(path.replace('systems/Ilaris/', ''), 'utf8').replace(
                            /{{(\w+)}}/g,
                            (_match, key) => String(data[key] ?? ''),
                        ),
                    ),
                },
            },
            utils: {
                randomID: jest.fn(() => 'elemental-source'),
                deepClone: (value) => JSON.parse(JSON.stringify(value)),
                escapeHTML: (value) =>
                    String(value).replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
            },
        }
        global.CONFIG = {
            statusEffects: {
                Position4: { id: 'Position4', name: 'Liegend', changes: [] },
                Nachbrennen: { id: 'Nachbrennen', name: 'Nachbrennen', changes: [] },
            },
        }
        global.ActiveEffect = { createDocuments: jest.fn().mockResolvedValue([]) }
        global.ChatMessage = {
            create: jest.fn().mockResolvedValue(undefined),
            getSpeaker: jest.fn(() => ({ actor: 'target' })),
        }
        global.CONST = {
            CHAT_MESSAGE_STYLES: { OTHER: 0 },
            DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 },
        }
        global.game = {
            users: [
                { id: 'owner', active: true, isGM: false },
                { id: 'gm', active: true, isGM: true },
            ],
        }
        global.ui = { notifications: { warn: jest.fn() } }
        actor = {
            id: 'target',
            uuid: 'Actor.target',
            name: 'Ziel',
            system: {
                attribute: { KO: { pw: 12 }, GE: { pw: 12 }, KK: { pw: 12 } },
                gesundheit: { erschoepfung: 1, wunden: 0 },
            },
            effects: [],
            update: jest.fn().mockResolvedValue(undefined),
            testUserPermission: jest.fn((user) => user.id === 'owner'),
        }
    })

    it('creates no owner prompt below two inflicted wounds', async () => {
        await requestDamageElementalCheck(actor, {
            effectId: 'erfrieren',
            behavior: {},
            woundsInflicted: 1,
        })
        expect(ChatMessage.create).not.toHaveBeenCalled()
    })

    it('routes one scaled damage check to the owner and GM', async () => {
        await requestDamageElementalCheck(actor, {
            effectId: 'erfrieren',
            behavior: {},
            woundsInflicted: 3,
        })
        expect(ChatMessage.create).toHaveBeenCalledWith(
            expect.objectContaining({
                whisper: ['owner', 'gm'],
                content: expect.stringContaining('Widerstand leisten'),
            }),
        )
        const content = ChatMessage.create.mock.calls[0][0].content
        const encoded = content.match(/data-pre-effect-data="([^"]+)"/)?.[1]
        expect(JSON.parse(decodeURIComponent(encoded))).toEqual(
            expect.objectContaining({
                elementalSideEffectIds: ['erfrieren'],
                avoidTest: expect.objectContaining({ attribut: 'KO', resistDifficulty: 24 }),
            }),
        )
    })

    it('adds exhaustion after Erfrieren and creates a prone condition after Niederschmettern', async () => {
        await applyElementalSideEffectOutcomes(actor, ['erfrieren', 'niederschmettern'])
        expect(actor.update).toHaveBeenCalledWith({ 'system.gesundheit.erschoepfung': 2 })
        expect(ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [expect.objectContaining({ statuses: ['Position4'] })],
            { parent: actor },
        )
    })

    it('distinguishes a vetoed condition from a handled manual displacement', async () => {
        ActiveEffect.createDocuments.mockResolvedValueOnce([])
        const result = await applyElementalSideEffectOutcomes(actor, [
            'niederschmettern',
            'zurueckstossen',
        ])
        expect(result).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ id: 'niederschmettern', status: 'unconfirmed' }),
                expect.objectContaining({ id: 'zurueckstossen', status: 'manual' }),
            ]),
        )
    })

    it('creates the agreed timed markers and a GM movement notice without moving a Token', async () => {
        actor.name = 'Ziel <b>'
        await applyElementalSideEffectOutcomes(actor, ['ertraenken', 'fesseln', 'zurueckstossen'])
        const documents = ActiveEffect.createDocuments.mock.calls.flatMap(([data]) => data)
        expect(documents).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    system: expect.objectContaining({
                        ilarisTiming: expect.objectContaining({
                            remaining: 2,
                            expiresOn: 'turnStart',
                        }),
                    }),
                    flags: expect.objectContaining({
                        ilaris: expect.objectContaining({ markerId: 'handlungsunfaehig' }),
                    }),
                }),
                expect.objectContaining({
                    system: expect.objectContaining({
                        ilarisTiming: expect.objectContaining({
                            remaining: 4,
                            expiresOn: 'turnStart',
                        }),
                    }),
                    flags: expect.objectContaining({
                        ilaris: expect.objectContaining({ markerId: 'gefesselt' }),
                    }),
                }),
            ]),
        )
        expect(ChatMessage.create).toHaveBeenCalledWith(
            expect.objectContaining({
                whisper: ['gm'],
                content: expect.stringContaining('Ziel &lt;b&gt; wird 4 Schritt'),
            }),
        )
        expect(actor.update).not.toHaveBeenCalled()
    })

    it.each([
        ['ertraenken', 2],
        ['fesseln', 4],
    ])('%s marker expires after %i owner turn starts', async (id, duration) => {
        await applyElementalSideEffectOutcomes(actor, [id])
        const data = ActiveEffect.createDocuments.mock.calls[0][0][0]
        const effect = {
            id: 'elemental-marker',
            name: data.name,
            parent: actor,
            disabled: false,
            isSuppressed: false,
            system: data.system,
            delete: jest.fn(async () => actor.effects.delete(effect.id)),
        }
        actor.effects = new Map([[effect.id, effect]])
        actor.appliedEffects = [effect]
        actor.items = new Map()
        actor.updateEmbeddedDocuments = jest.fn(async (_type, updates) => {
            effect.system.ilarisTiming.remaining = updates[0]['system.ilarisTiming.remaining']
            return updates
        })
        actor.deleteEmbeddedDocuments = jest.fn(async (_type, ids) => {
            for (const effectId of ids) actor.effects.delete(effectId)
            return ids
        })
        game.user = game.users.find((user) => user.id === 'gm')
        const combatant = { id: 'target', _id: 'target', actor }
        const combatants = [combatant]
        combatants.get = () => combatant
        const combat = { id: `elemental-${id}`, started: true, combatants, turns: combatants }
        const change = Hooks.on.mock.calls.find(([name]) => name === 'combatTurnChange')?.[1]
        expect(change).toBeDefined()
        const history = (round) => ({
            round,
            turn: round > 0 ? 0 : null,
            combatantId: round > 0 ? 'target' : null,
            tokenId: null,
        })
        for (let turn = 1; turn < duration; turn += 1) {
            await change(combat, history(turn - 1), history(turn))
            expect(actor.effects.has(effect.id)).toBe(true)
        }
        await change(combat, history(duration - 1), history(duration))
        expect(actor.effects.has(effect.id)).toBe(false)
        expect(actor.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [effect.id])
    })
})
