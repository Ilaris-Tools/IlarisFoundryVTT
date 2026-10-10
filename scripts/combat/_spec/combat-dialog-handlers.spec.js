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
