import { jest } from '@jest/globals'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

describe('combat dialog presentation contract', () => {
    test('empty numeric maneuver remains a numeric zero while selectors retain their empty state', async () => {
        const { CombatDialog } = await import('../dialogs/combat-dialog.js')
        const previousDocument = global.document
        global.document = { getElementById: jest.fn(() => ({ value: '' })) }
        const dialog = {
            dialogId: 'numeric',
            element: { querySelector: jest.fn(() => ({ value: 'public' })) },
            item: {
                manoever: [
                    { id: 'number', inputValue: { field: 'NUMBER', value: 2 } },
                    { id: 'selector', inputValue: { field: 'SELECTOR', value: 'a' } },
                ],
            },
        }
        try {
            await CombatDialog.prototype.manoeverAuswaehlen.call(dialog)
            expect(dialog.item.manoever[0].inputValue.value).toBe(0)
            expect(dialog.item.manoever[1].inputValue.value).toBe(false)
        } finally {
            global.document = previousDocument
        }
    })
    test('keeps mode values while giving current message modes German labels', async () => {
        const { getGermanRollModes } = await import('../dialogs/combat-dialog.js')
        const modes = {
            public: { label: 'CHAT.MODES.public' },
            gm: { label: 'CHAT.MODES.gm' },
            blind: { label: 'CHAT.MODES.blind' },
            self: { label: 'CHAT.MODES.self' },
            ic: { label: 'CHAT.MODES.ic' },
        }
        expect(getGermanRollModes(modes)).toEqual({
            public: 'Öffentlich',
            gm: 'Spielleitung',
            blind: 'Blindwurf (Spielleitung)',
            self: 'Selbst',
            ic: 'Öffentlich als Charakter',
        })
        expect(Object.keys(getGermanRollModes(modes))).toEqual(Object.keys(modes))
    })

    test('keeps Magieresistenz outside target selection and uses semantic result buttons', () => {
        const template = readFileSync(
            resolve(process.cwd(), 'scripts/combat/templates/dialogs/uebernatuerlich.hbs'),
            'utf8',
        )
        const selection = template.slice(
            template.indexOf('{{#if useTargetSelection}}'),
            template.indexOf('{{#if maneuvers.length}}'),
        )
        expect(selection).toMatch(/{{\/if}}\s*{{#if magicResistance.enabled}}/)
        const summary = readFileSync(
            resolve(process.cwd(), 'scripts/combat/templates/dialogs/summaries.hbs'),
            'utf8',
        )
        expect(summary).toMatch(/<button[^>]*type="button"[^>]*data-action="{{section.action}}"/)
        expect(summary).toMatch(/<button[^>]*type="button"[^>]*data-action="{{button.action}}"/)
    })

    test('localizes added message modes from their documented label field', async () => {
        game.i18n = { localize: jest.fn((key) => `German ${key}`) }
        const { getGermanRollModes } = await import('../dialogs/combat-dialog.js')
        expect(
            getGermanRollModes({
                extension: { label: 'Extension.Mode', icon: 'fa-icon' },
                legacy: 'Legacy.Mode',
            }),
        ).toEqual({ extension: 'German Extension.Mode', legacy: 'German Legacy.Mode' })
        expect(game.i18n.localize).toHaveBeenCalledWith('Extension.Mode')
    })

    test('preserves the attack action when activated through its button', async () => {
        const { CombatDialog } = await import('../dialogs/combat-dialog.js')
        const dialog = { _angreifenKlick: jest.fn() }
        const event = { preventDefault: jest.fn() }
        await CombatDialog.DEFAULT_OPTIONS.actions.angreifen.call(dialog, event, {
            dataset: { action: 'angreifen' },
        })
        expect(dialog._angreifenKlick).toHaveBeenCalledTimes(1)
    })

    test('records an owner-authored melee attack and its targets for later defense verification', async () => {
        const { CombatDialog } = await import('../dialogs/combat-dialog.js')
        const previousGame = global.game
        const previousCanvas = global.canvas
        global.game = {
            ...previousGame,
            settings: { get: jest.fn(() => true) },
        }
        game.settings.get.mockReturnValue(true)
        game.user = { id: 'attacker-owner', isGM: false }
        game.users = [
            { id: 'attacker-owner', active: true, isGM: false },
            { id: 'gm-user', active: true, isGM: true },
        ]
        game.actors = { get: jest.fn(() => ({ uuid: 'Actor.defender' })) }
        global.canvas = { tokens: { get: jest.fn(() => null) } }
        const toMessage = jest.fn().mockResolvedValue({ id: 'attack-message' })
        const rollResult = {
            roll: { toMessage },
            templateData: { text: '' },
            templatePath: 'test-template',
            success: true,
        }
        const dialog = {
            actor: { uuid: 'Actor.attacker' },
            item: { uuid: 'Actor.attacker.Item.weapon' },
            selectedActors: [{ actorId: 'defender' }],
            speaker: { actor: 'attacker' },
            rollmode: 'public',
        }

        try {
            await CombatDialog.prototype.handleTargetSelection.call(dialog, rollResult, 'melee')

            expect(toMessage).toHaveBeenCalledWith(
                expect.objectContaining({
                    blind: true,
                    whisper: ['attacker-owner', 'gm-user'],
                    flags: {
                        Ilaris: {
                            attackResolution: {
                                actorUuid: 'Actor.attacker',
                                itemUuid: 'Actor.attacker.Item.weapon',
                                targetActorUuids: ['Actor.defender'],
                            },
                        },
                    },
                }),
            )
            expect(dialog.lastAttackMessageId).toBe('attack-message')
        } finally {
            global.game = previousGame
            global.canvas = previousCanvas
        }
    })
})

describe('combat dialog defense prompt handlers', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        global.window = {}
        global.canvas = { tokens: { get: jest.fn().mockReturnValue(null) } }
        global.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } }
        global.foundry.utils.randomID = jest.fn().mockReturnValue('defense-event')
        global.ChatMessage = {
            create: jest.fn().mockResolvedValue({}),
            getSpeaker: jest.fn(({ actor }) => ({ actor: actor.id })),
            getWhisperRecipients: jest.fn().mockReturnValue(['gm-user']),
        }
        global.game = {
            settings: { get: jest.fn().mockReturnValue(true) },
            user: { id: 'gm-user', isGM: true },
            users: [{ id: 'gm-user', active: true, isGM: true }],
            actors: { get: jest.fn() },
            socket: { emit: jest.fn() },
        }
        global.Hooks = {
            call: jest.fn().mockReturnValue(true),
            callAll: jest.fn(),
            on: jest.fn(),
            once: jest.fn(),
            off: jest.fn(),
        }
    })

    test('authorizes Binden from owner-authored melee roll messages and derives the defense outcome', async () => {
        const attacker = {
            id: 'attacker',
            uuid: 'Actor.attacker',
            documentName: 'Actor',
            testUserPermission: jest.fn(() => true),
        }
        const defender = {
            id: 'defender',
            uuid: 'Actor.defender',
            documentName: 'Actor',
            testUserPermission: jest.fn(() => true),
        }
        const attackerItem = {
            uuid: 'Actor.attacker.Item.attack',
            parent: attacker,
            type: 'nahkampfwaffe',
            system: { computed: { combatMechanics: { fumbleThreshold: 1 } } },
        }
        const defenderItem = {
            uuid: 'Actor.defender.Item.defense',
            parent: defender,
            type: 'nahkampfwaffe',
            system: { computed: { combatMechanics: { fumbleThreshold: 1 } } },
        }
        const maneuver = {
            id: 'binden',
            uuid: 'Compendium.Ilaris.manover.Item.binden',
            pack: 'Ilaris.manover',
            type: 'manoever',
            name: 'Binden',
            system: {
                gruppe: 13,
                input: { field: 'NUMBER', min: 1, max: 8 },
                preEffects: [{ activation: 'onSuccessfulDefense', baseDuration: 1 }],
            },
            _manoeverRequirementsFulfilled: jest.fn(() => true),
        }
        const attackMessage = {
            id: 'attack-message',
            author: { id: 'attacker-owner' },
            speaker: { actor: 'attacker' },
            flags: {
                Ilaris: {
                    attackResolution: {
                        actorUuid: attacker.uuid,
                        itemUuid: attackerItem.uuid,
                        targetActorUuids: [defender.uuid],
                    },
                },
            },
            rolls: [{ total: 16, dice: [{ results: [{ active: true, result: 12 }] }] }],
            setFlag: jest.fn(async (_scope, _key, actorUuids) => {
                attackMessage.flags.Ilaris.defenseResolutionConsumedActors = actorUuids
            }),
        }
        const defenseMessage = {
            id: 'defense-message',
            author: { id: 'defender-owner' },
            speaker: { actor: 'defender' },
            flags: {
                Ilaris: {
                    defenseResolution: {
                        attackMessageId: 'attack-message',
                        actorUuid: defender.uuid,
                        itemUuid: defenderItem.uuid,
                        selectedManeuvers: [
                            {
                                uuid: maneuver.uuid,
                                inputValue: { field: 'NUMBER', value: 2 },
                            },
                        ],
                    },
                },
            },
            rolls: [{ total: 18, dice: [{ results: [{ active: true, result: 14 }] }] }],
            update: jest.fn(async () => {
                defenseMessage.flags.Ilaris.defenseResolutionConsumed = true
            }),
        }
        const messages = new Map([
            ['attack-message', attackMessage],
            ['defense-message', defenseMessage],
        ])
        game.messages = { get: jest.fn((id) => messages.get(id)) }
        game.users = [
            { id: 'gm-user', active: true, isGM: true },
            { id: 'attacker-owner', active: true },
            { id: 'defender-owner', active: true },
        ]
        game.settings.get.mockReturnValue('["Ilaris.manover"]')
        global.fromUuid = jest.fn(async (uuid) =>
            new Map([
                [attacker.uuid, attacker],
                [attackerItem.uuid, attackerItem],
                [defender.uuid, defender],
                [defenderItem.uuid, defenderItem],
                [maneuver.uuid, maneuver],
            ]).get(uuid),
        )

        const { authorizeManeuverDefenseMessage } =
            await import('../hooks/combat_dialog_handlers.js')
        const evidence = await authorizeManeuverDefenseMessage('defense-message')

        expect(evidence).toMatchObject({
            attacker,
            defender,
            defenseTotal: 18,
            maneuvers: [
                {
                    maneuver,
                    input: { field: 'NUMBER', value: 2 },
                    applicationId: 'defense-message:0',
                },
            ],
        })
        expect(defenseMessage.update).toHaveBeenCalledWith({
            'flags.Ilaris.defenseResolutionConsumed': true,
        })
        expect(attackMessage.setFlag).toHaveBeenCalledWith(
            'Ilaris',
            'defenseResolutionConsumedActors',
            [defender.uuid],
        )
        expect(attacker.testUserPermission).toHaveBeenCalledWith(attackMessage.author, 3)
        expect(await authorizeManeuverDefenseMessage('defense-message')).toBeNull()
        expect(await authorizeManeuverDefenseMessage('another-users-message')).toBeNull()

        // Reopening the defender's own message must not bypass the attacker's record.
        defenseMessage.flags.Ilaris.defenseResolutionConsumed = false
        expect(await authorizeManeuverDefenseMessage('defense-message')).toBeNull()

        attackMessage.flags.Ilaris.defenseResolutionConsumedActors = []
        attackMessage.flags.Ilaris.attackResolution.targetActorUuids = []
        expect(await authorizeManeuverDefenseMessage('defense-message')).toBeNull()

        attackMessage.flags.Ilaris.attackResolution.targetActorUuids = [defender.uuid]
        attackMessage.flags.Ilaris.defenseResolutionConsumedActors = []
        defenseMessage.flags.Ilaris.defenseResolution.selectedManeuvers[0].uuid =
            'Compendium.Ilaris.manover.Item.not-binden'
        expect(await authorizeManeuverDefenseMessage('defense-message')).toBeNull()

        defenseMessage.flags.Ilaris.defenseResolution.selectedManeuvers[0].uuid = maneuver.uuid
        defenseMessage.flags.Ilaris.defenseResolutionConsumed = false
        attackMessage.flags.Ilaris.defenseResolutionConsumedActors = []
        attackMessage.rolls[0] = {
            total: 8,
            dice: [{ results: [{ active: true, result: 1 }] }],
        }
        defenseMessage.rolls[0] = {
            total: 10,
            dice: [{ results: [{ active: true, result: 1 }] }],
        }
        expect(await authorizeManeuverDefenseMessage('defense-message')).toMatchObject({
            defenseTotal: 10,
            attacker,
            defender,
        })
        defenseMessage.flags.Ilaris.defenseResolutionConsumed = false
        attackMessage.flags.Ilaris.defenseResolutionConsumedActors = []
        attackMessage.rolls[0].total = 12
        expect(await authorizeManeuverDefenseMessage('defense-message')).toBeNull()

        // Two messages for one attack/defender must never create two effects.
        attackMessage.rolls[0] = {
            total: 16,
            dice: [{ results: [{ active: true, result: 12 }] }],
        }
        defenseMessage.rolls[0] = {
            total: 18,
            dice: [{ results: [{ active: true, result: 14 }] }],
        }
        const secondDefenseMessage = {
            ...defenseMessage,
            id: 'defense-message-2',
            flags: {
                Ilaris: {
                    defenseResolution: structuredClone(
                        defenseMessage.flags.Ilaris.defenseResolution,
                    ),
                },
            },
            update: jest.fn().mockResolvedValue(undefined),
        }
        messages.set(secondDefenseMessage.id, secondDefenseMessage)
        let markFirstEntered
        let releaseFirstMark
        const firstMarkEntered = new Promise((resolve) => {
            markFirstEntered = resolve
        })
        attackMessage.setFlag = jest.fn((_scope, _key, actorUuids) => {
            markFirstEntered()
            return new Promise((resolve) => {
                releaseFirstMark = () => {
                    attackMessage.flags.Ilaris.defenseResolutionConsumedActors = actorUuids
                    resolve()
                }
            })
        })
        const processor = await import('../../effects/pre-effects/pre-effects-processor.js')
        const apply = jest.spyOn(processor, 'applyPreEffects').mockResolvedValue(undefined)
        const { handleManeuverDefenseEffectRequest } =
            await import('../hooks/combat_dialog_handlers.js')
        try {
            const firstRequest = handleManeuverDefenseEffectRequest({
                defenseMessageId: 'defense-message',
            })
            await firstMarkEntered
            await handleManeuverDefenseEffectRequest({
                defenseMessageId: 'defense-message-2',
            })
            releaseFirstMark()
            await firstRequest
            expect(attackMessage.setFlag).toHaveBeenCalledTimes(1)
            expect(apply).toHaveBeenCalledTimes(1)
        } finally {
            apply.mockRestore()
        }
    })

    test('adds an owner-routed Nicht verteidigen outcome only for ballistic ranged prompts', async () => {
        const targetActor = {
            id: 'target-actor',
            name: 'Target',
            type: 'held',
            items: [],
            canUserModify: jest.fn().mockReturnValue(true),
            testUserPermission: jest.fn().mockReturnValue(true),
        }
        game.actors.get.mockReturnValue(targetActor)
        canvas.tokens.get.mockImplementation((id) =>
            id === 'target-token' ? { actor: targetActor, document: { actorLink: true } } : null,
        )
        const { registerCombatDialogHandlers } = await import('../hooks/combat_dialog_handlers.js')
        registerCombatDialogHandlers()
        const handler = Hooks.on.mock.calls.find(([name]) => name === 'Ilaris.postAngriff')[1]
        const dialog = {
            attackType: 'ranged',
            actor: { id: 'caster', name: 'Caster' },
            item: { name: 'Ignifaxius' },
            selectedActors: [{ actorId: 'target-actor', tokenId: 'target-token', name: 'Target' }],
            createBallisticTargetRoll: jest.fn().mockReturnValue({
                roll: { total: 18 },
                success: true,
                ilarisBallisticSpell: {
                    resolutionId: 'resolution-1',
                    initiatorUserId: 'caster-user',
                },
            }),
        }

        await handler({ roll: { total: 18 }, success: true }, dialog)

        expect(dialog.createBallisticTargetRoll).toHaveBeenCalledWith(
            expect.objectContaining({ success: true }),
            dialog.selectedActors[0],
        )
        expect(ChatMessage.create).toHaveBeenCalledWith(
            expect.objectContaining({
                content: expect.stringContaining('Nicht verteidigen'),
            }),
        )
    })
})
