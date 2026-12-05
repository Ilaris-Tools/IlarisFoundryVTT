import { IlarisActiveEffect } from '../active-effect.js'
import { resolveDamageType } from '../../combat/dialogs/shared-dialog-helpers.js'

const damageTypes = [
    { value: 'PROFAN', label: 'Profan', behavior: {} },
    { value: 'STUMPF', label: 'Stumpf', behavior: { targetsErschoepfung: true } },
    { value: 'HEILUNG', label: 'Heilung', behavior: { healing: true } },
]

function actorWithHealth() {
    const actor = {
        name: 'Ziel',
        type: 'held',
        system: {
            abgeleitete: { ws: 5, ws_stern: 5 },
            gesundheit: { wunden: 0, erschoepfung: 0 },
        },
        getRollData: jest.fn(() => ({})),
        update: jest.fn(async (changes) => {
            for (const [key, value] of Object.entries(changes)) {
                actor.system.gesundheit[key.split('.').at(-1)] = value
            }
        }),
    }
    return actor
}

function effectFor(change, damageType) {
    return {
        name: 'Glühende Glut',
        flags: {
            ilaris: {
                dotDamageTypes: damageType ? [{ key: change.key, damageType }] : [],
            },
        },
    }
}

describe('DOT health target and damage type', () => {
    let originalRoll
    let originalUi
    let originalConst
    let originalGameSettingsGet
    let originalEscapeHTML

    beforeEach(() => {
        originalRoll = global.Roll
        originalUi = global.ui
        originalConst = global.CONST
        originalGameSettingsGet = game.settings.get
        originalEscapeHTML = foundry.utils.escapeHTML
        foundry.utils.escapeHTML = (value) => String(value).replace(/</g, '&lt;')
        global.Roll = class {
            constructor(formula) {
                if (formula.includes('invalid')) throw new Error('Invalid formula')
                this.total = 11
            }

            async evaluate() {
                return this
            }
        }
        global.ui = { notifications: { warn: jest.fn() } }
        global.CONST = { CHAT_MESSAGE_STYLES: { OTHER: 0 } }
        game.settings.get = jest.fn((_namespace, key) => {
            if (key === 'damageTypes') return JSON.stringify(damageTypes)
            if (key === 'lepSystem') return false
            return undefined
        })
        jest.spyOn(ChatMessage, 'create').mockResolvedValue(undefined)
        jest.spyOn(ChatMessage, 'getSpeaker').mockReturnValue({ alias: 'Ziel' })
    })

    afterEach(() => {
        jest.restoreAllMocks()
        global.Roll = originalRoll
        global.ui = originalUi
        global.CONST = originalConst
        game.settings.get = originalGameSettingsGet
        foundry.utils.escapeHTML = originalEscapeHTML
    })

    it('discovers only exact supported wound, singular exhaustion and saved plural exhaustion keys', () => {
        const actor = actorWithHealth()
        const keys = [
            'system.gesundheit.wunden',
            'system.gesundheit.erschoepfung',
            'system.gesundheit.erschoepfungen',
            'system.gesundheit.wunden.extra',
            'system.gesundheit.hp',
        ]
        actor.appliedEffects = [
            {
                changes: keys.map((key) => ({ key, type: 'dot', value: '11' })),
            },
            {
                disabled: true,
                changes: [{ key: keys[0], type: 'dot', value: '11' }],
            },
        ]

        expect(IlarisActiveEffect.getDotEffects(actor).map(({ change }) => change.key)).toEqual(
            keys.slice(0, 3),
        )
    })

    it('can resolve an unknown type without a misleading fallback warning while preserving the default warning', () => {
        expect(resolveDamageType('NOT_CONFIGURED', { warnIfMissing: false }).exists).toBe(false)
        expect(ui.notifications.warn).not.toHaveBeenCalled()
        expect(resolveDamageType('NOT_CONFIGURED').exists).toBe(false)
        expect(ui.notifications.warn).toHaveBeenCalledTimes(1)
    })

    it.each(['system.gesundheit.erschoepfung', 'system.gesundheit.erschoepfungen'])(
        'applies %s through the shared damage path and reports rolled typed damage',
        async (key) => {
            const actor = actorWithHealth()
            const change = { key, type: 'dot', value: '11' }

            await IlarisActiveEffect.applyDotDamage(actor, change, effectFor(change, 'STUMPF'))

            expect(actor.system.gesundheit).toEqual({ wunden: 0, erschoepfung: 2 })
            expect(actor.update).toHaveBeenCalledWith({ 'system.gesundheit.erschoepfung': 2 })
            const sourceMessage = ChatMessage.create.mock.calls.at(-1)[0].content
            expect(sourceMessage).toContain('Glühende Glut')
            expect(sourceMessage).toMatch(/11.*[Ss]tumpf/)
            expect(sourceMessage).not.toMatch(/11 Erschöpfung|11 Einschränkungen/)
        },
    )

    it('keeps a missing wound type on the registered PROFAN default', async () => {
        const actor = actorWithHealth()
        const change = { key: 'system.gesundheit.wunden', type: 'dot', value: '11' }

        await IlarisActiveEffect.applyDotDamage(actor, change, effectFor(change))

        expect(actor.system.gesundheit).toEqual({ wunden: 2, erschoepfung: 0 })
        expect(ChatMessage.create.mock.calls.at(-1)[0].content).toMatch(/11.*[Pp]rofan/)
    })

    it('rolls a compound W formula once and applies its resolved typed damage', async () => {
        const formulas = []
        global.Roll = class {
            constructor(formula) {
                formulas.push(formula)
                this.total = 11
            }

            async evaluate() {
                return this
            }
        }
        const actor = actorWithHealth()
        const change = { key: 'system.gesundheit.wunden', type: 'dot', value: '2W6+1W6' }

        await IlarisActiveEffect.applyDotDamage(actor, change, effectFor(change, 'PROFAN'))

        expect(formulas).toEqual(['2d6+1d6'])
        expect(actor.system.gesundheit).toEqual({ wunden: 2, erschoepfung: 0 })
        expect(actor.update).toHaveBeenCalledTimes(1)
        expect(ChatMessage.create.mock.calls.at(-1)[0].content).toMatch(/11.*[Pp]rofan/)
    })

    it('does not use an unregistered PROFAN default for a wound DOT', async () => {
        game.settings.get = jest.fn((_namespace, key) => {
            if (key === 'damageTypes') return '[]'
            if (key === 'lepSystem') return false
            return undefined
        })
        const actor = actorWithHealth()
        const change = { key: 'system.gesundheit.wunden', type: 'dot', value: '11' }

        await IlarisActiveEffect.applyDotDamage(actor, change, effectFor(change))

        expect(actor.update).not.toHaveBeenCalled()
        expect(ChatMessage.create).not.toHaveBeenCalled()
        expect(ui.notifications.warn).toHaveBeenCalledTimes(1)
    })

    it.each([
        ['system.gesundheit.erschoepfung', undefined],
        ['system.gesundheit.erschoepfung', 'PROFAN'],
        ['system.gesundheit.wunden', 'STUMPF'],
        ['system.gesundheit.wunden', 'MISSING'],
        ['system.gesundheit.wunden', 'HEILUNG'],
        ['system.gesundheit.wunden.extra', 'PROFAN'],
    ])('rejects invalid DOT pair %s / %s before rolling or changing health', async (key, type) => {
        const actor = actorWithHealth()
        const change = { key, type: 'dot', value: '11' }
        const roll = jest.fn()
        global.Roll = class {
            constructor() {
                roll()
            }
        }

        await IlarisActiveEffect.applyDotDamage(actor, change, effectFor(change, type))

        expect(roll).not.toHaveBeenCalled()
        expect(actor.update).not.toHaveBeenCalled()
        expect(ChatMessage.create).not.toHaveBeenCalled()
        expect(ui.notifications.warn).toHaveBeenCalled()
    })

    it('rejects an invalid formula without changing health or posting a source message', async () => {
        const actor = actorWithHealth()
        const change = { key: 'system.gesundheit.wunden', type: 'dot', value: 'invalid' }

        await IlarisActiveEffect.applyDotDamage(actor, change, effectFor(change, 'PROFAN'))

        expect(actor.update).not.toHaveBeenCalled()
        expect(ChatMessage.create).not.toHaveBeenCalled()
        expect(ui.notifications.warn).toHaveBeenCalled()
    })
})
