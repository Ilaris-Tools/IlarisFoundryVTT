import {
    registerResistHandler,
    registerResistResolutionListener,
    resolveResistDifficulty,
    resolveInitialResistTalent,
    resolveResistTargetActor,
    sendResistPrompt,
} from '../resist-handler.js'
import { readFileSync } from 'node:fs'
import * as skillsApi from '../../../skills/skills-api.js'
import * as preEffectProcessor from '../pre-effects-processor.js'

const effectCreate = jest.fn().mockResolvedValue([])
let hookCallbacks

function preEffect(overrides = {}) {
    return {
        targetActorId: 'target',
        casterUuid: 'Actor.caster',
        spellUuid: 'Item.spell',
        baseDuration: 3,
        maneuverBonus: 1,
        isSelfCast: false,
        instant: false,
        changes: [{ key: 'system.test', type: 'add', value: '5', diminishedValue: '2' }],
        avoidTest: { diminishedOnly: false },
        ...overrides,
    }
}

beforeEach(() => {
    global.foundry.applications ??= {}
    global.foundry.applications.handlebars ??= { renderTemplate: jest.fn() }
    global.foundry.applications.handlebars.renderTemplate.mockImplementation((path, data) => {
        if (!path.includes('/pre-effects/templates/resistance-'))
            return '<div>Default Template</div>'
        const template = readFileSync(path.replace('systems/Ilaris/', ''), 'utf8')
        return template.replace(/{{(\w+)}}/g, (_match, key) =>
            String(data[key] ?? '').replace(
                /[&<>"']/g,
                (char) =>
                    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
            ),
        )
    })
    hookCallbacks = {}
    global.window = {}
    global.Hooks.on = jest.fn((event, callback) => {
        hookCallbacks[event] = callback
    })
    global.ActiveEffect.createDocuments = effectCreate
    effectCreate.mockClear()
    global.ChatMessage = {
        create: jest.fn().mockResolvedValue(undefined),
        getSpeaker: jest.fn(() => ({ alias: 'Target' })),
    }
    global.game = {
        actors: {
            get: jest.fn((id) =>
                id === 'target'
                    ? { id: 'target', name: 'Target', system: {}, update: jest.fn() }
                    : null,
            ),
        },
        users: [],
    }
    global.canvas = { tokens: { get: jest.fn(() => null) } }
    global.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } }
    global.foundry.utils.fromUuid = jest.fn((uuid) => {
        if (uuid === 'Item.spell') return { name: 'Spell', uuid, system: {} }
        if (uuid === 'Actor.caster') return { uuid }
        return null
    })
})

describe('resist result listener', () => {
    it('marks a generic marker outcome for review when effect creation is not confirmed', async () => {
        const actor = { id: 'target', name: 'Ziel', system: {}, testUserPermission: () => true }
        game.actors.get.mockReturnValue(actor)
        game.users = [{ id: 'gm', active: true, isGM: true }]
        effectCreate.mockResolvedValueOnce([])
        const data = preEffect({
            changes: [],
            eventId: 'unconfirmed-marker-unique',
            resistanceOutcomes: {
                success: {
                    enabled: true,
                    changes: [],
                    ilarisModifiers: [],
                    marker: { enabled: true, id: 'safe', label: 'Standhaft' },
                },
            },
        })
        registerResistResolutionListener()
        await hookCallbacks['Ilaris.postSkillRoll'](
            { _resistContext: { preEffectData: data } },
            { rollResult: { success: true } },
        )
        const result = ChatMessage.create.mock.calls.find(
            ([message]) => message.flags?.ilaris?.resistResult,
        )?.[0]
        expect(result.content).toContain('Standhaft')
        expect(result.content).toContain('Wirkung prüfen')
    })
    it('does not apply an outcome twice if posting its result fails after the mutation', async () => {
        const target = {
            id: 'target',
            name: 'Ziel',
            system: { gesundheit: { erschoepfung: 0 } },
            update: jest.fn().mockResolvedValue({}),
            testUserPermission: () => true,
        }
        game.actors.get.mockReturnValue(target)
        game.users = [{ id: 'gm', active: true, isGM: true }]
        global.ui = { notifications: { error: jest.fn(), warn: jest.fn() } }
        ChatMessage.create.mockRejectedValueOnce(new Error('chat veto'))
        const data = preEffect({
            changes: [],
            elementalSideEffectIds: ['erfrieren'],
            eventId: 'chat-failure-unique',
        })
        registerResistResolutionListener()
        await hookCallbacks['Ilaris.postSkillRoll'](
            { _resistContext: { preEffectData: data } },
            { rollResult: { success: false } },
        )
        await hookCallbacks['Ilaris.postSkillRoll'](
            { _resistContext: { preEffectData: data } },
            { rollResult: { success: false } },
        )
        expect(target.update).toHaveBeenCalledTimes(1)
        expect(ui.notifications.error).toHaveBeenCalledWith(
            expect.stringMatching(/manuell|prüfen/i),
        )
    })
    it('reports independent partial failure and does not repeat a successful side effect', async () => {
        const target = {
            id: 'target',
            name: 'Ziel',
            system: { gesundheit: { erschoepfung: 0 } },
            update: jest.fn().mockResolvedValue({}),
            testUserPermission: () => true,
        }
        game.actors.get.mockReturnValue(target)
        game.users = [{ id: 'gm', active: true, isGM: true }]
        effectCreate.mockRejectedValueOnce(new Error('marker veto'))
        const data = preEffect({
            changes: [],
            elementalSideEffectIds: ['erfrieren', 'fesseln'],
            eventId: 'partial-unique',
        })
        registerResistResolutionListener()
        await hookCallbacks['Ilaris.postSkillRoll'](
            { _resistContext: { preEffectData: data } },
            { rollResult: { success: false } },
        )
        await hookCallbacks['Ilaris.postSkillRoll'](
            { _resistContext: { preEffectData: data } },
            { rollResult: { success: false } },
        )
        expect(target.update).toHaveBeenCalledTimes(1)
        const results = ChatMessage.create.mock.calls.filter(
            ([message]) => message.flags?.ilaris?.resistResult,
        )
        expect(results).toHaveLength(1)
        expect(results[0][0].content).toContain('Erfrieren (angewendet)')
        expect(results[0][0].content).toContain('Fesseln (Wirkung nicht bestätigt)')
    })
    it('delegates a player result to the active GM without applying it locally', async () => {
        const target = { id: 'target', name: 'Ziel', system: {}, testUserPermission: () => true }
        game.actors.get.mockReturnValue(target)
        game.user = { id: 'owner', isGM: false }
        const gm = {
            id: 'gm',
            active: true,
            isGM: true,
            query: jest.fn().mockResolvedValue(undefined),
        }
        game.users = [gm]
        game.users.activeGM = gm
        registerResistResolutionListener()
        await hookCallbacks['Ilaris.postSkillRoll'](
            { _resistContext: { preEffectData: preEffect({ eventId: 'gm-routed-event' }) } },
            { rollResult: { success: false } },
        )
        expect(gm.query).toHaveBeenCalledWith('Ilaris.resolveResistance', {
            eventId: 'gm-routed-event',
            success: false,
        })
        expect(effectCreate).not.toHaveBeenCalled()
    })
    it('accepts only an authorized request against the stored prompt and deduplicates on the GM', async () => {
        const target = {
            id: 'target',
            name: 'Ziel',
            system: { gesundheit: { erschoepfung: 0 } },
            update: jest.fn().mockResolvedValue({}),
            testUserPermission: (user) => user.id === 'owner',
        }
        game.actors.get.mockReturnValue(target)
        game.user = { id: 'gm', isGM: true }
        game.users = [
            { id: 'owner', active: true, isGM: false },
            { id: 'gm', active: true, isGM: true },
        ]
        const data = preEffect({
            changes: [],
            elementalSideEffectIds: ['erfrieren'],
            eventId: 'gm-arbitrated',
        })
        game.messages = {
            contents: [
                {
                    flags: { ilaris: { resistPrompt: true, eventId: data.eventId } },
                    content: `<button data-pre-effect-data="${encodeURIComponent(JSON.stringify(data))}">`,
                },
            ],
        }
        global.CONFIG = { queries: {} }
        registerResistResolutionListener()
        const resolve = CONFIG.queries['Ilaris.resolveResistance']
        await expect(
            resolve(
                { eventId: data.eventId, success: false },
                { user: { id: 'intruder', isGM: false } },
            ),
        ).rejects.toThrow(/Berechtigung/)
        await Promise.all([
            resolve(
                { eventId: data.eventId, success: false },
                { user: { id: 'owner', isGM: false } },
            ),
            resolve(
                { eventId: data.eventId, success: false },
                { user: { id: 'owner', isGM: false } },
            ),
        ])
        expect(target.update).toHaveBeenCalledTimes(1)
        expect(
            ChatMessage.create.mock.calls.filter(
                ([message]) => message.flags?.ilaris?.resistResult,
            ),
        ).toHaveLength(1)
    })
    it('reports the actual failed resistance once and routes it to owner and GMs', async () => {
        const target = {
            id: 'target',
            name: 'Ziel',
            system: { gesundheit: { erschoepfung: 0 } },
            update: jest.fn().mockResolvedValue({}),
            testUserPermission: () => true,
        }
        game.actors.get.mockReturnValue(target)
        game.users = [
            { id: 'player', active: true, isGM: false },
            { id: 'gm', active: true, isGM: true },
        ]
        const payload = preEffect({
            changes: [],
            elementalSideEffectIds: ['erfrieren'],
            eventId: 'unique-result-1',
        })
        registerResistResolutionListener()
        await hookCallbacks['Ilaris.postSkillRoll'](
            { _resistContext: { preEffectData: payload } },
            { rollResult: { success: false } },
        )
        await hookCallbacks['Ilaris.postSkillRoll'](
            { _resistContext: { preEffectData: payload } },
            { rollResult: { success: false } },
        )
        const results = ChatMessage.create.mock.calls.filter(
            ([message]) => message.flags?.ilaris?.resistResult,
        )
        expect(results).toHaveLength(1)
        expect(results[0][0].whisper).toEqual(['player', 'gm'])
        expect(results[0][0].content).toContain('Widerstand misslungen')
        expect(results[0][0].content).toContain('Erfrieren')
        expect(target.update).toHaveBeenCalledTimes(1)
    })

    it('does not report a cancelled resistance or claim a failed application succeeded', async () => {
        const target = {
            id: 'target',
            name: 'Ziel',
            system: { gesundheit: { erschoepfung: 0 } },
            update: jest.fn().mockRejectedValue(new Error('veto')),
            testUserPermission: () => true,
        }
        game.actors.get.mockReturnValue(target)
        game.users = [{ id: 'gm', active: true, isGM: true }]
        registerResistResolutionListener()
        await hookCallbacks['Ilaris.postSkillRoll'](
            {
                _resistContext: {
                    preEffectData: preEffect({
                        changes: [],
                        elementalSideEffectIds: ['erfrieren'],
                        eventId: 'unique-result-2',
                    }),
                },
            },
            { rollResult: { success: false } },
        )
        expect(
            ChatMessage.create.mock.calls.some(
                ([message]) =>
                    message.flags?.ilaris?.resistResult && /angewendet/.test(message.content),
            ),
        ).toBe(false)
        await hookCallbacks['Ilaris.postSkillRoll'](
            { _resistContext: { preEffectData: preEffect({ eventId: 'unique-result-3' }) } },
            { rollResult: {} },
        )
        expect(
            ChatMessage.create.mock.calls.some(
                ([message]) => message.flags?.ilaris?.eventId === 'unique-result-3',
            ),
        ).toBe(false)
    })
    it('applies explicit no-damage elemental outcomes once after one failed check', async () => {
        const actor = {
            id: 'target',
            name: 'Target',
            system: { gesundheit: { erschoepfung: 0 } },
            update: jest.fn(),
            effects: [],
        }
        global.game.actors.get.mockReturnValue(actor)
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({
                    changes: [],
                    elementalSideEffectIds: ['erfrieren', 'fesseln'],
                    eventId: 'single-check',
                }),
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: false } })

        expect(actor.update).toHaveBeenCalledTimes(1)
        expect(actor.update).toHaveBeenCalledWith({ 'system.gesundheit.erschoepfung': 1 })
        expect(effectCreate).toHaveBeenCalledTimes(1)
        expect(effectCreate).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    flags: { ilaris: { markerId: 'gefesselt', sourceId: 'single-check:fesseln' } },
                }),
            ],
            { parent: actor },
        )
    })

    it('applies no elemental outcome after a successful check', async () => {
        const actor = {
            id: 'target',
            name: 'Target',
            system: { gesundheit: { erschoepfung: 0 } },
            update: jest.fn(),
        }
        global.game.actors.get.mockReturnValue(actor)
        registerResistResolutionListener()
        const dialog = {
            _resistContext: { preEffectData: preEffect({ elementalSideEffectIds: ['erfrieren'] }) },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: true } })

        expect(actor.update).not.toHaveBeenCalled()
        expect(effectCreate).not.toHaveBeenCalled()
    })

    it('applies a full non-instant effect when the resist roll fails', async () => {
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({
                    zoneRegionId: 'zone-region',
                    targetTokenId: 'target-token',
                }),
                spellUuid: 'Item.spell',
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: false } })

        expect(effectCreate).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    changes: [expect.objectContaining({ value: '5' })],
                    flags: expect.objectContaining({
                        ilaris: expect.objectContaining({
                            zoneRegionId: 'zone-region',
                            targetTokenId: 'target-token',
                        }),
                    }),
                }),
            ],
            expect.any(Object),
        )
        expect(dialog._resistContext).toBeUndefined()
    })

    it('does not apply an effect when the resist roll succeeds normally', async () => {
        registerResistResolutionListener()
        const dialog = { _resistContext: { preEffectData: preEffect(), spellUuid: 'Item.spell' } }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: true } })

        expect(effectCreate).not.toHaveBeenCalled()
    })

    it('applies a resistance result to the structured unlinked Token Actor before its world Actor', async () => {
        const tokenActor = {
            id: 'synthetic-target',
            name: 'Synthetic Target',
            system: {},
            effects: [],
        }
        const worldActor = { id: 'target', name: 'World Target', system: {}, effects: [] }
        global.canvas.tokens.get.mockReturnValue({
            actor: tokenActor,
            document: { actorLink: false },
        })
        global.game.actors.get.mockReturnValue(worldActor)
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({
                    target: { actorId: 'target', tokenId: 'token-1', actorLink: false },
                }),
                spellUuid: 'Item.spell',
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: false } })

        expect(effectCreate).toHaveBeenCalledWith(expect.any(Array), { parent: tokenActor })
        expect(global.game.actors.get).not.toHaveBeenCalled()
    })

    it('routes legacy off-scene linked instant damage by the verified world Actor identity', async () => {
        const worldActor = { id: 'target', uuid: 'Actor.target', documentName: 'Actor', system: {} }
        global.foundry.utils.fromUuid = jest.fn((uuid) =>
            uuid === 'Actor.target' ? worldActor : { uuid, system: {} },
        )
        const apply = jest.spyOn(preEffectProcessor, 'applyInstantPreEffect').mockResolvedValue()
        try {
            registerResistResolutionListener()
            const data = preEffect({
                instant: true,
                target: { actorId: 'target', tokenId: 'old-token', actorLink: true },
                targetActorUuid: 'Actor.target',
            })
            await hookCallbacks['Ilaris.postSkillRoll'](
                { _resistContext: { preEffectData: data } },
                { rollResult: { success: false } },
            )
            expect(apply).toHaveBeenCalledWith(
                worldActor,
                expect.any(Object),
                0,
                expect.any(Object),
                { actorId: 'target', actorLink: true },
            )
        } finally {
            apply.mockRestore()
        }
    })

    it('resolves a wall traversal through its narrow Zone marker lifecycle', async () => {
        const noticeTemplate = readFileSync(
            'scripts/combat/zones/templates/traversal-failure-notice.hbs',
            'utf8',
        )
        global.foundry.applications.handlebars.renderTemplate.mockResolvedValueOnce(noticeTemplate)
        const actor = {
            id: 'target',
            name: 'Target',
            system: {},
            effects: [],
            createEmbeddedDocuments: jest.fn(async (_type, [data]) => {
                const effect = { id: 'wall-marker', ...data }
                actor.effects.push(effect)
                return [effect]
            }),
            deleteEmbeddedDocuments: jest.fn(async (_type, ids) => {
                actor.effects = actor.effects.filter((effect) => !ids.includes(effect.id))
            }),
        }
        const region = {
            id: 'wall-region',
            flags: { Ilaris: { zone: { applicationId: 'cast-a', spellUuid: 'Item.spell' } } },
        }
        global.game.actors.get.mockReturnValue(actor)
        global.game.scenes = {
            get: jest.fn(() => ({ regions: new Map([[region.id, region]]) })),
        }
        global.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } }
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                spellUuid: 'Item.spell',
                preEffectData: preEffect({
                    target: { actorId: 'target' },
                    traversal: {
                        sceneId: 'scene-a',
                        regionId: 'wall-region',
                        tokenId: 'target-token',
                        applicationId: 'cast-a',
                        spellUuid: 'Item.spell',
                        spellName: 'Wand aus Dornen',
                    },
                }),
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: false } })

        expect(actor.createEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(effectCreate).not.toHaveBeenCalled()
        expect(global.ChatMessage.create).toHaveBeenCalledWith(
            expect.objectContaining({ content: expect.stringContaining('Token vor der Wand') }),
        )
        expect(global.foundry.applications.handlebars.renderTemplate).toHaveBeenCalledWith(
            'systems/Ilaris/scripts/combat/zones/templates/traversal-failure-notice.hbs',
            {},
        )
    })

    it('routes Zone movement resistance to the neutral marker lifecycle without applying a pre-effect', async () => {
        const actor = {
            id: 'target',
            name: 'Target',
            system: {},
            effects: [],
            createEmbeddedDocuments: jest.fn(async (_type, [data]) => {
                const marker = { id: 'movement-marker', ...data, update: jest.fn() }
                actor.effects.push(marker)
                return [marker]
            }),
            deleteEmbeddedDocuments: jest.fn(async (_type, ids) => {
                actor.effects = actor.effects.filter((effect) => !ids.includes(effect.id))
            }),
        }
        const region = {
            id: 'zone-region',
            parent: { tokens: new Map([['target-token', { id: 'target-token' }]]) },
        }
        global.game.actors.get.mockReturnValue(actor)
        global.game.scenes = { get: jest.fn(() => ({ regions: new Map([[region.id, region]]) })) }
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                spellUuid: 'Item.spell',
                preEffectData: preEffect({
                    target: { actorId: 'target' },
                    zoneMovementResistance: {
                        sceneId: 'scene-a',
                        regionId: 'zone-region',
                        tokenId: 'target-token',
                        applicationId: 'cast-a',
                        spellUuid: 'Item.spell',
                        spellName: 'Pandämonium',
                        origin: { x: 10, y: 20 },
                    },
                }),
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: false } })

        expect(effectCreate).not.toHaveBeenCalled()
        expect(actor.createEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            expect.objectContaining({
                changes: [],
                flags: expect.objectContaining({
                    ilaris: expect.objectContaining({
                        zoneMovementResistanceMarker: true,
                        zoneMovementOrigin: { x: 10, y: 20 },
                    }),
                }),
            }),
        ])
    })

    it('applies diminished values when a diminished resist succeeds', async () => {
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({ avoidTest: { diminishedOnly: true } }),
                spellUuid: 'Item.spell',
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: true } })

        expect(effectCreate).toHaveBeenCalledWith(
            [expect.objectContaining({ changes: [expect.objectContaining({ value: '2' })] })],
            expect.any(Object),
        )
    })

    it('applies only the explicit failure marker and keeps its spell provenance', async () => {
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({
                    castSkill: 'Dämonisch',
                    resistanceOutcomes: {
                        failure: {
                            enabled: true,
                            changes: [],
                            ilarisModifiers: [],
                            marker: {
                                enabled: true,
                                id: 'handlungsunfaehig',
                                label: 'Handlungsunfähig',
                            },
                            condition: { enabled: false, statusId: '' },
                        },
                    },
                }),
                spellUuid: 'Item.spell',
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: false } })

        expect(effectCreate).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    name: 'Handlungsunfähig — Spell',
                    changes: [],
                    flags: expect.objectContaining({
                        ilaris: expect.objectContaining({
                            sourceItemUuid: 'Item.spell',
                            spellUuid: 'Item.spell',
                            castSkill: 'Dämonisch',
                            resistanceOutcome: 'failure',
                            markerId: 'handlungsunfaehig',
                        }),
                    }),
                }),
            ],
            expect.any(Object),
        )
    })

    it('keeps a failed Sturm outcome traceable and asks the table to reposition manually', async () => {
        const targetActor = {
            id: 'target',
            uuid: 'Actor.target',
            name: 'Target',
            system: {},
            update: jest.fn(),
            testUserPermission: jest.fn(() => true),
        }
        global.game.actors.get.mockReturnValue(targetActor)
        global.game.users = [
            { id: 'owner', active: true, isGM: false },
            { id: 'gm', active: true, isGM: true },
        ]
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({
                    castSkill: 'Elementar',
                    spellModificationId: 'sturm',
                    resistanceOutcomes: {
                        failure: {
                            enabled: true,
                            changes: [],
                            ilarisModifiers: [],
                            marker: {
                                enabled: true,
                                id: 'zurueckgestossen',
                                label: 'Zurückgestoßen',
                            },
                            condition: { enabled: false, statusId: '' },
                            tableManagedDisplacement: { enabled: true },
                        },
                    },
                }),
                spellUuid: 'Item.spell',
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: false } })

        expect(effectCreate).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    flags: expect.objectContaining({
                        ilaris: expect.objectContaining({
                            spellUuid: 'Item.spell',
                            spellModificationId: 'sturm',
                            castSkill: 'Elementar',
                            resistanceOutcome: 'failure',
                            markerId: 'zurueckgestossen',
                        }),
                    }),
                }),
            ],
            expect.any(Object),
        )
        expect(ChatMessage.create).toHaveBeenCalledWith(
            expect.objectContaining({
                content: expect.stringContaining('Zurückstoßen (Spielleitung)'),
                whisper: ['owner', 'gm'],
                flags: expect.objectContaining({
                    ilaris: expect.objectContaining({
                        tableManagedDisplacement: true,
                        spellModificationId: 'sturm',
                    }),
                }),
            }),
        )
        expect(targetActor.update).not.toHaveBeenCalled()
    })

    it('applies an explicit success payload instead of diminished values', async () => {
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({
                    castSkill: 'Dämonisch',
                    avoidTest: { diminishedOnly: true },
                    resistanceOutcomes: {
                        success: {
                            enabled: true,
                            changes: [],
                            ilarisModifiers: [
                                {
                                    phase: 'roll',
                                    target: 'probe',
                                    value: '-4',
                                    selector: {},
                                },
                            ],
                            marker: { enabled: false, id: '', label: '' },
                            condition: { enabled: false, statusId: '' },
                        },
                    },
                }),
                spellUuid: 'Item.spell',
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: true } })

        expect(effectCreate).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    changes: [],
                    system: expect.objectContaining({
                        ilarisModifiers: [expect.objectContaining({ value: '-4' })],
                    }),
                    flags: expect.objectContaining({
                        ilaris: expect.objectContaining({
                            resistanceOutcome: 'success',
                            castSkill: 'Dämonisch',
                        }),
                    }),
                }),
            ],
            expect.any(Object),
        )
    })

    it('warns and falls back to legacy behavior for a malformed enabled marker', async () => {
        global.ui = { notifications: { warn: jest.fn() } }
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({
                    resistanceOutcomes: {
                        failure: {
                            enabled: true,
                            changes: [],
                            ilarisModifiers: [],
                            marker: { enabled: true, id: '', label: '' },
                            condition: { enabled: false, statusId: '' },
                        },
                    },
                }),
                spellUuid: 'Item.spell',
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: false } })

        expect(ui.notifications.warn).toHaveBeenCalled()
        expect(effectCreate).toHaveBeenCalledWith(
            [expect.objectContaining({ changes: [expect.objectContaining({ value: '5' })] })],
            expect.any(Object),
        )
    })

    it('keeps the zero-value marker when a diminished-only resist fails', async () => {
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({
                    changes: [
                        {
                            key: 'system.modifikatoren.manuellermod',
                            type: 'add',
                            value: '0',
                            diminishedValue: '-4',
                        },
                    ],
                    avoidTest: { diminishedOnly: true },
                }),
                spellUuid: 'Item.spell',
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: false } })

        expect(effectCreate).toHaveBeenCalledWith(
            [expect.objectContaining({ changes: [expect.objectContaining({ value: '0' })] })],
            expect.any(Object),
        )
    })

    it('uses the diminished global modifier when a diminished-only resist succeeds', async () => {
        registerResistResolutionListener()
        const dialog = {
            _resistContext: {
                preEffectData: preEffect({
                    changes: [
                        {
                            key: 'system.modifikatoren.manuellermod',
                            type: 'add',
                            value: '0',
                            diminishedValue: '-4',
                        },
                    ],
                    avoidTest: { diminishedOnly: true },
                }),
                spellUuid: 'Item.spell',
            },
        }

        await hookCallbacks['Ilaris.postSkillRoll'](dialog, { rollResult: { success: true } })

        expect(effectCreate).toHaveBeenCalledWith(
            [expect.objectContaining({ changes: [expect.objectContaining({ value: '-4' })] })],
            expect.any(Object),
        )
    })

    it('warns and re-enables the prompt button when the target actor is missing', async () => {
        global.ui = { notifications: { warn: jest.fn() } }
        global.game.actors.get.mockReturnValue(null)
        registerResistHandler()
        const button = {
            dataset: { actorId: 'missing', preEffectData: encodeURIComponent(JSON.stringify({})) },
            disabled: false,
            addEventListener: jest.fn((_, callback) => {
                button.clickHandler = callback
            }),
        }
        const htmlDOM = {
            querySelectorAll: jest.fn(() => [button]),
            closest: jest.fn(() => ({ classList: { remove: jest.fn(), add: jest.fn() } })),
        }

        hookCallbacks.renderChatMessageHTML({}, htmlDOM)
        await button.clickHandler.call(button)

        expect(global.ui.notifications.warn).toHaveBeenCalled()
        expect(button.disabled).toBe(false)
    })

    it('uses the structured unlinked Token Actor for the prompt click before its world Actor', async () => {
        const tokenActor = { id: 'synthetic-target', name: 'Synthetic Target', system: {} }
        global.ui = { notifications: { warn: jest.fn() } }
        global.canvas.tokens.get.mockReturnValue({
            actor: tokenActor,
            document: { actorLink: false },
        })
        registerResistHandler()
        const classList = { remove: jest.fn(), add: jest.fn() }
        const button = {
            dataset: {
                preEffectData: encodeURIComponent(
                    JSON.stringify({
                        target: { actorId: 'target', tokenId: 'token-1', actorLink: false },
                        avoidTest: {},
                    }),
                ),
            },
            disabled: false,
            addEventListener: jest.fn((_, callback) => {
                button.clickHandler = callback
            }),
        }
        const htmlDOM = {
            querySelectorAll: jest.fn(() => [button]),
            closest: jest.fn(() => ({ classList })),
        }

        hookCallbacks.renderChatMessageHTML({}, htmlDOM)
        await button.clickHandler.call(button)

        expect(classList.add).toHaveBeenCalledWith('resist-handled')
        expect(global.game.actors.get).not.toHaveBeenCalled()
    })
})

describe('resolveResistTargetActor', () => {
    it('prefers the structured unlinked Token Actor over UUID and world Actor fallbacks', async () => {
        const tokenActor = { id: 'synthetic-target', name: 'Synthetic Target', system: {} }
        global.canvas.tokens.get.mockReturnValue({
            actor: tokenActor,
            document: { actorLink: false },
        })

        const resolved = await resolveResistTargetActor({
            target: { actorId: 'target', tokenId: 'token-1', actorLink: false },
            targetActorUuid: 'Actor.target',
            targetActorId: 'target',
        })

        expect(resolved).toBe(tokenActor)
        expect(global.foundry.utils.fromUuid).not.toHaveBeenCalled()
        expect(global.game.actors.get).not.toHaveBeenCalled()
    })

    it('resolves synthetic token actors via UUID', async () => {
        const tokenActor = {
            name: 'Unlinked Goblin',
            uuid: 'Scene.s1.Token.t1.Actor.a1',
            documentName: 'Actor',
        }
        global.foundry.utils.fromUuid = jest.fn((uuid) =>
            uuid === 'Scene.s1.Token.t1.Actor.a1' ? tokenActor : null,
        )

        const resolved = await resolveResistTargetActor({
            targetActorUuid: 'Scene.s1.Token.t1.Actor.a1',
        })

        expect(resolved).toBe(tokenActor)
        expect(global.game.actors.get).not.toHaveBeenCalled()
    })

    it('resolves a legacy off-scene token by UUID only when the token identity matches', async () => {
        const tokenActor = {
            documentName: 'Actor',
            uuid: 'Scene.s1.Token.t1.Actor.a1',
            token: { id: 't1', parent: { id: 's1' } },
        }
        global.canvas.tokens.get.mockReturnValue(null)
        global.foundry.utils.fromUuid.mockResolvedValue(tokenActor)
        const payload = {
            target: { actorId: 'a1', tokenId: 't1', actorLink: false },
            targetActorUuid: tokenActor.uuid,
            targetActorId: 'a1',
        }
        expect(await resolveResistTargetActor(payload)).toBe(tokenActor)
        expect(
            await resolveResistTargetActor({
                ...payload,
                target: { ...payload.target, tokenId: 'other' },
            }),
        ).toBeNull()
        expect(
            await resolveResistTargetActor({
                ...payload,
                target: { ...payload.target, sceneId: 'other' },
            }),
        ).toBeNull()
        global.foundry.utils.fromUuid.mockResolvedValue({ documentName: 'Actor', uuid: 'Actor.a1' })
        expect(await resolveResistTargetActor(payload)).toBeNull()
        expect(global.game.actors.get).not.toHaveBeenCalled()
    })

    it('accepts a linked world Actor UUID only when its Actor ID matches the card', async () => {
        const actor = { id: 'target', uuid: 'Actor.target', documentName: 'Actor' }
        global.foundry.utils.fromUuid.mockResolvedValue(actor)
        const payload = {
            target: { actorId: 'target', tokenId: 'old-token', actorLink: true },
            targetActorUuid: 'Actor.target',
        }
        expect(await resolveResistTargetActor(payload)).toBe(actor)
        expect(
            await resolveResistTargetActor({
                ...payload,
                target: { ...payload.target, actorId: 'other' },
            }),
        ).toBeNull()
        expect(
            await resolveResistTargetActor({
                ...payload,
                target: { ...payload.target, actorLink: false },
            }),
        ).toBeNull()
        expect(global.game.actors.get).not.toHaveBeenCalled()
    })

    it('falls back to the world collection for legacy payloads', async () => {
        const resolved = await resolveResistTargetActor({ targetActorId: 'target' })

        expect(resolved).toEqual(expect.objectContaining({ id: 'target' }))
    })

    it('returns null when nothing resolves', async () => {
        expect(await resolveResistTargetActor({})).toBeNull()
        expect(await resolveResistTargetActor({ targetActorId: 'missing' })).toBeNull()
    })

    it('does not use a non-Actor UUID document as a resistance target', async () => {
        global.foundry.utils.fromUuid.mockResolvedValue({ documentName: 'Item' })

        const resolved = await resolveResistTargetActor({
            targetActorUuid: 'Item.spell',
            targetActorId: 'target',
        })

        expect(resolved).toEqual(expect.objectContaining({ id: 'target' }))
    })
})

describe('sendResistPrompt', () => {
    it('shows configured failure side effects and manual movement in the routed prompt', async () => {
        const target = { id: 'target', testUserPermission: () => true }
        game.users = [{ id: 'gm', active: true, isGM: true }]
        await sendResistPrompt(
            target,
            {
                avoidTest: { attribut: 'KK' },
                elementalSideEffectIds: ['niederschmettern', 'zurueckstossen'],
            },
            'Aeolitus',
            {},
        )
        const message = ChatMessage.create.mock.calls[0][0]
        expect(message.whisper).toEqual(['gm'])
        expect(message.content).toContain('Bei Erfolg: keine Wirkung')
        expect(message.content).toContain('Bei Misserfolg:')
        expect(message.content).toContain('Niederschmettern')
        expect(message.content).toContain('Zurückstoßen')
        expect(message.content).toContain('Spielleitung')
        expect(message.content.indexOf('Bei Misserfolg:')).toBeLessThan(
            message.content.indexOf('class="resist-button"'),
        )
    })

    it('uses escaped configured labels and does not claim an explicit success has no effect', async () => {
        game.users = [{ id: 'gm', active: true, isGM: true }]
        game.settings = {
            get: () =>
                JSON.stringify([
                    {
                        id: 'custom',
                        label: '<Flamme>',
                        attribute: 'KO',
                        behaviorKind: 'nachbrennen',
                    },
                ]),
        }
        await sendResistPrompt(
            { id: 'target', testUserPermission: () => true },
            {
                avoidTest: { attribut: 'KO', diminishedOnly: true },
                elementalSideEffectIds: ['custom'],
                resistanceOutcomes: {
                    success: {
                        enabled: true,
                        marker: { enabled: true, id: 'safe', label: 'Standhaft' },
                    },
                },
            },
            '<Zauber>',
            {},
        )
        const content = ChatMessage.create.mock.calls[0][0].content
        expect(content).toContain('&lt;Flamme&gt;')
        expect(content).toContain('&lt;Zauber&gt;')
        expect(content).toContain('Standhaft')
        expect(content).not.toContain('Bei Erfolg: keine Wirkung')
    })

    it('does not claim an unknown configured side effect has no outcome', async () => {
        game.users = [{ id: 'gm', active: true, isGM: true }]
        await sendResistPrompt(
            { id: 'target', testUserPermission: () => true },
            {
                avoidTest: { attribut: 'KO' },
                elementalSideEffectIds: ['unknown_effect'],
            },
            'Unbekannt',
            {},
        )
        expect(ChatMessage.create.mock.calls[0][0].content).toContain('Wirkung prüfen')
    })

    it('describes the inherited branch when an explicit outcome is invalid', async () => {
        game.users = [{ id: 'gm', active: true, isGM: true }]
        await sendResistPrompt(
            { id: 'target', testUserPermission: () => true },
            {
                changes: [{ key: 'system.health', value: '2' }],
                avoidTest: { attribut: 'KO' },
                resistanceOutcomes: {
                    failure: {
                        enabled: true,
                        marker: { enabled: true, id: '', label: 'Ungültig' },
                    },
                },
            },
            'Zauber',
            {},
        )
        const content = ChatMessage.create.mock.calls[0][0].content
        expect(content).toContain('konfigurierte Änderung')
        expect(content).not.toContain('Ungültig</em>')
    })
    it('serializes the Actor UUID beside the structured target payload', async () => {
        const targetActor = {
            id: 'target',
            uuid: 'Scene.s1.Token.t1.Actor.target',
            testUserPermission: jest.fn(() => false),
        }
        global.game.users = [{ id: 'gm', active: true, isGM: true }]

        await sendResistPrompt(
            targetActor,
            { target: { actorId: 'target', tokenId: 'token-1', actorLink: false } },
            'Testzauber',
            {},
        )

        const content = global.ChatMessage.create.mock.calls[0][0].content
        const serialized = content.match(/data-pre-effect-data="([^"]+)"/)[1]
        const payload = JSON.parse(decodeURIComponent(serialized))
        expect(payload.target).toEqual({ actorId: 'target', tokenId: 'token-1', actorLink: false })
        expect(payload.targetActorUuid).toBe(targetActor.uuid)
    })
})

describe('resolveInitialResistTalent', () => {
    it('keeps a configured talent owned by the resolved profane skill', () => {
        expect(
            resolveInitialResistTalent([{ name: 'Akrobatik' }, { name: 'Laufen' }], 'Akrobatik'),
        ).toBe('Akrobatik')
    })

    it('keeps an associated configured talent even when it is not purchased', () => {
        expect(
            resolveInitialResistTalent(
                [
                    { name: 'Laufen', owned: true },
                    { name: 'Akrobatik', owned: false },
                ],
                'Akrobatik',
            ),
        ).toBe('Akrobatik')
    })

    it('falls back to no talent only when the configured name is unavailable', () => {
        expect(resolveInitialResistTalent([{ name: 'Laufen' }], 'Akrobatik')).toBe('')
    })
})

describe('resistance dialog talent options', () => {
    async function clickPrompt(avoidTest, payloadOverrides = {}) {
        registerResistHandler()
        const button = {
            dataset: {
                preEffectData: encodeURIComponent(
                    JSON.stringify({
                        targetActorId: 'target',
                        avoidTest,
                        ...payloadOverrides,
                    }),
                ),
            },
            disabled: false,
            addEventListener: jest.fn((_, callback) => {
                button.clickHandler = callback
            }),
        }
        const htmlDOM = {
            querySelectorAll: jest.fn(() => [button]),
            closest: jest.fn(() => ({ classList: { remove: jest.fn(), add: jest.fn() } })),
        }
        hookCallbacks.renderChatMessageHTML({}, htmlDOM)
        await button.clickHandler.call(button)
    }

    beforeEach(() => {
        global.ui = { notifications: { warn: jest.fn() } }
        global.CONFIG = { ILARIS: { label: { KO: 'Konstitution' } } }
        global.game.settings = { get: jest.fn(() => '["Ilaris.talents"]') }
        global.game.packs = new Map([
            [
                'Ilaris.talents',
                {
                    getIndex: jest.fn(async () => [
                        { name: 'Akrobatik', type: 'talent', system: { fertigkeit: 'Athletik' } },
                    ]),
                },
            ],
        ])
        global.game.actors.get.mockReturnValue({
            id: 'target',
            items: [],
            profan: {
                fertigkeiten: [
                    {
                        id: 'athletik-id',
                        name: 'Athletik',
                        system: {
                            pw: 10,
                            pwt: 14,
                            talente: [],
                            attribut_0: 'GE',
                        },
                    },
                ],
            },
            system: { attribute: { KO: { pw: 9 } } },
        })
    })

    it('preselects a configured associated unpurchased talent', async () => {
        const open = jest.spyOn(skillsApi, 'openSkillDialog').mockResolvedValue({})
        try {
            await clickPrompt({ fertigkeit: 'Athletik', talent: 'Akrobatik' })
            expect(open).toHaveBeenCalledWith(
                expect.any(Object),
                expect.objectContaining({
                    fertigkeitKey: 'athletik-id',
                    talentOptions: [{ name: 'Akrobatik', owned: false }],
                    initialTalent: 'Akrobatik',
                    pw: 10,
                }),
            )
        } finally {
            open.mockRestore()
        }
    })

    it('preserves the attribute resistance alternative', async () => {
        const open = jest.spyOn(skillsApi, 'openSkillDialog').mockResolvedValue({})
        try {
            await clickPrompt({ attribut: 'KO' })
            expect(open).toHaveBeenCalledWith(
                expect.any(Object),
                expect.objectContaining({
                    probeType: 'attribut',
                    fertigkeitKey: 'KO',
                    pw: 9,
                }),
            )
        } finally {
            open.mockRestore()
        }
    })

    it('asks the GM for a manual result when a creature lacks the exact resistance skill', async () => {
        global.game.user = { isGM: true }
        const actor = { id: 'target', name: 'Waldgeist', profan: { fertigkeiten: [] }, system: {} }
        global.game.actors.get.mockReturnValue(actor)
        global.foundry.applications = { api: { DialogV2: { wait: jest.fn(async () => true) } } }
        const open = jest.spyOn(skillsApi, 'openSkillDialog')
        try {
            await clickPrompt({ fertigkeit: 'Selbstbeherrschung' }, { spellName: 'Feuerzauber' })
            expect(global.foundry.applications.api.DialogV2.wait).toHaveBeenCalledWith(
                expect.objectContaining({ content: expect.stringContaining('Selbstbeherrschung') }),
            )
            expect(open).not.toHaveBeenCalled()
            expect(effectCreate).not.toHaveBeenCalled()
        } finally {
            open.mockRestore()
        }
    })

    it('applies the configured outcome after the GM marks missing creature resistance as failed', async () => {
        global.game.user = { isGM: true }
        const actor = { id: 'target', name: 'Waldgeist', profan: {}, system: {} }
        global.game.actors.get.mockReturnValue(actor)
        global.foundry.applications = { api: { DialogV2: { wait: jest.fn(async () => false) } } }
        await clickPrompt(
            { fertigkeit: 'Selbstbeherrschung' },
            preEffect({
                avoidTest: { fertigkeit: 'Selbstbeherrschung' },
                spellName: 'Feuerzauber',
            }),
        )
        expect(effectCreate).toHaveBeenCalledTimes(1)
        expect(effectCreate.mock.calls[0][1]).toEqual({ parent: actor })
    })

    it('does not let a non-GM decide an absent creature skill or fabricate a PW', async () => {
        global.game.user = { isGM: false }
        global.game.actors.get.mockReturnValue({
            id: 'target',
            profan: { fertigkeiten: [] },
            system: {},
        })
        const open = jest.spyOn(skillsApi, 'openSkillDialog')
        try {
            await clickPrompt({ fertigkeit: 'Selbstbeherrschung' })
            expect(open).not.toHaveBeenCalled()
            expect(global.ui.notifications.warn).toHaveBeenCalledWith(
                expect.stringContaining('Spielleiter'),
            )
        } finally {
            open.mockRestore()
        }
    })
})

describe('resolveResistDifficulty', () => {
    it.each([0, 1, 2])(
        'adds no-damage elemental Mächtige Magie stage %i to the source base',
        (maechtigeQs) => {
            expect(
                resolveResistDifficulty({
                    elementalSideEffectIds: ['niederschmettern'],
                    avoidTest: { resistDifficultySource: 'fixed', resistDifficulty: 16 },
                    maechtigeQs,
                }),
            ).toEqual({ difficulty: 16 + 4 * maechtigeQs, missingTriggeringRoll: false })
        },
    )

    it('adds no-damage elemental stages to a triggering roll without changing ordinary rolls', () => {
        expect(
            resolveResistDifficulty({
                elementalSideEffectIds: ['niederschmettern'],
                avoidTest: { resistDifficultySource: 'triggeringRoll' },
                triggeringRollTotal: 17,
                maechtigeQs: 2,
            }),
        ).toEqual({ difficulty: 25, missingTriggeringRoll: false })
    })

    it('defaults a fixed difficulty to 12 and applies Mächtige Magie quality stages', () => {
        expect(
            resolveResistDifficulty({
                avoidTest: { resistDifficultySource: 'fixed' },
                maechtigeQs: 2,
            }),
        ).toEqual({ difficulty: 20, missingTriggeringRoll: false })
    })

    it('preserves an explicit fixed zero instead of treating it as a source sentinel', () => {
        expect(
            resolveResistDifficulty({
                avoidTest: { resistDifficultySource: 'fixed', resistDifficulty: 0 },
                maechtigeQs: 1,
            }),
        ).toEqual({ difficulty: 4, missingTriggeringRoll: false })
    })

    it('uses the triggering roll total exactly without adding Mächtige Magie', () => {
        expect(
            resolveResistDifficulty({
                avoidTest: { resistDifficultySource: 'triggeringRoll', resistDifficulty: 99 },
                triggeringRollTotal: 17,
                maechtigeQs: 3,
            }),
        ).toEqual({ difficulty: 17, missingTriggeringRoll: false })
    })

    it('falls back to 12 and reports a missing triggering total', () => {
        expect(
            resolveResistDifficulty({
                avoidTest: { resistDifficultySource: 'triggeringRoll' },
                maechtigeQs: 3,
            }),
        ).toEqual({ difficulty: 12, missingTriggeringRoll: true })
    })
})
