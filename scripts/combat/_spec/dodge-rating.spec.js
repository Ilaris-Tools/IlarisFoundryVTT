import { getConfiguredDodgeRating } from '../dodge-rating.js'
import { handleAkrobatikDefense } from '../combat-api.js'

describe('configured ranged dodge rating', () => {
    it('uses a creature free talent rating and preserves zero', () => {
        expect(
            getConfiguredDodgeRating(
                { type: 'kreatur', freietalente: [{ name: 'Akrobatik', system: { pw: 0 } }] },
                'Akrobatik',
                'Athletik',
            ),
        ).toBe(0)
    })

    it('uses the hero talent rating when present, otherwise the skill rating', () => {
        const hero = {
            profan: {
                fertigkeiten: [
                    {
                        name: 'Athletik',
                        system: { pw: 7, pwt: 11, talente: [{ name: 'Akrobatik' }] },
                    },
                ],
            },
        }
        expect(getConfiguredDodgeRating(hero, 'Akrobatik', 'Athletik')).toBe(11)
        hero.profan.fertigkeiten[0].system.talente = []
        expect(getConfiguredDodgeRating(hero, 'Akrobatik', 'Athletik')).toBe(7)
    })

    it('supports configured attributes and distinguishes missing data', () => {
        expect(
            getConfiguredDodgeRating(
                { type: 'kreatur', system: { attribute: { GE: { kampfPw: 0, wert: 16 } } } },
                '',
                '',
                'GE',
            ),
        ).toBe(0)
        expect(
            getConfiguredDodgeRating({ system: { attribute: {} } }, '', '', 'GE'),
        ).toBeUndefined()
        expect(
            getConfiguredDodgeRating({ type: 'kreatur' }, 'Akrobatik', 'Athletik'),
        ).toBeUndefined()
    })
})

describe('ranged-defense prompt with a missing rating', () => {
    let buttons
    let message
    let root
    let defender
    let settings

    beforeEach(() => {
        buttons = [{ disabled: false }, { disabled: false }]
        const classes = new Set(['ilaris-defense-prompt-highlight'])
        message = {
            classList: {
                add: (value) => classes.add(value),
                remove: (value) => classes.delete(value),
                contains: (value) => classes.has(value),
            },
        }
        root = { closest: () => message, querySelectorAll: () => buttons }
        defender = { name: 'Kreatur', type: 'kreatur', isOwner: true }
        settings = jest.spyOn(game.settings, 'get').mockReturnValue('')
        ChatMessage.getSpeaker = jest.fn()
        ChatMessage.create = jest.fn()
        global.CONFIG = { ILARIS: {}, ChatMessage: { modes: {} }, sounds: {} }
        global.ui = { notifications: { warn: jest.fn() } }
        foundry.applications.handlebars.renderTemplate = jest.fn().mockResolvedValue('dialog')
        foundry.applications.api.DialogV2 = { wait: jest.fn().mockResolvedValue(null) }
    })

    afterEach(() => settings.mockRestore())

    test.each([null, ''])(
        'restores both actions after close or invalid input (%s)',
        async (input) => {
            if (input !== null) {
                foundry.applications.api.DialogV2.wait.mockImplementation(({ buttons: actions }) =>
                    actions[0].callback(null, null, {
                        element: {
                            querySelector: (selector) =>
                                selector.includes('manual-defense') ? { value: input } : null,
                        },
                    }),
                )
            }
            await handleAkrobatikDefense(defender, { roll: { total: 15 } }, root)
            expect(buttons.every((button) => !button.disabled)).toBe(true)
            expect(message.classList.contains('defense-handled')).toBe(false)
            expect(ChatMessage.create).not.toHaveBeenCalled()
        },
    )
})
