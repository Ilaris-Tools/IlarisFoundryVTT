import {
    getOpposedEscapeAttributeOptions,
    normalizeOpposedEscapeFailureDamage,
    resolveOpposedEscapeCounterCheck,
    sendOpposedEscapeCounterPrompt,
} from '../opposed-escape.js'

function createEffect(overrides = {}) {
    return {
        id: 'hold',
        name: 'Umklammern',
        system: { ilarisEnding: { type: 'opposedEscape', sourceActorUuid: 'Actor.source' } },
        flags: {
            ilaris: {
                opposedEscapeAttempt: {
                    nonce: 'single-use',
                    state: 'pending',
                    sourceActorUuid: 'Actor.source',
                },
            },
        },
        update: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    }
}

describe('opposed escape resolution', () => {
    let target
    let effect

    beforeEach(() => {
        global.CONFIG = { ILARIS: { label: {} } }
        global.CONST = {
            DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 },
            CHAT_MESSAGE_STYLES: { OTHER: 0 },
        }
        effect = createEffect()
        target = {
            uuid: 'Actor.target',
            effects: new Map([[effect.id, effect]]),
            system: {
                gesundheit: { wunden: 0, erschoepfung: 0 },
                abgeleitete: { ws: 5, ws_stern: 5 },
            },
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue(undefined),
            update: jest.fn().mockResolvedValue(undefined),
        }
        foundry.utils.fromUuid = jest.fn(async (uuid) =>
            uuid === 'Actor.target' ? target : { uuid: 'Actor.source' },
        )
    })

    it('deletes exactly the linked ActiveEffect when the escape roll wins', async () => {
        effect.system.ilarisEnding.failureDamage = { formula: '2W6', damageType: 'PROFAN' }
        global.Roll = jest.fn()

        await resolveOpposedEscapeCounterCheck(
            {
                nonce: 'single-use',
                effectId: 'hold',
                targetActorUuid: 'Actor.target',
                sourceActorUuid: 'Actor.source',
                escapeRoll: { roll: { total: 19 } },
            },
            { roll: { total: 17 } },
        )

        expect(target.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['hold'])
        expect(effect.update).not.toHaveBeenCalled()
        expect(Roll).not.toHaveBeenCalled()
    })

    it('rejects stale nonces without deleting an effect', async () => {
        await resolveOpposedEscapeCounterCheck(
            {
                nonce: 'stale',
                effectId: 'hold',
                targetActorUuid: 'Actor.target',
                sourceActorUuid: 'Actor.source',
                escapeRoll: { roll: { total: 20 } },
            },
            { roll: { total: 1 } },
        )

        expect(target.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(effect.update).not.toHaveBeenCalled()
    })

    it('keeps the linked effect after a failed escape', async () => {
        await resolveOpposedEscapeCounterCheck(
            {
                nonce: 'single-use',
                effectId: 'hold',
                targetActorUuid: 'Actor.target',
                sourceActorUuid: 'Actor.source',
                escapeRoll: { roll: { total: 12 } },
            },
            { roll: { total: 12 } },
        )

        expect(target.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(effect.update).toHaveBeenCalledWith({
            'flags.ilaris.opposedEscapeAttempt.state': 'resolved',
        })
    })

    it('applies supported failure damage once and keeps the restraint after a failed escape', async () => {
        effect.system.ilarisEnding.failureDamage = {
            formula: '2W6',
            damageType: 'PROFAN',
            label: 'Dornenfessel',
        }
        global.Roll = jest.fn().mockImplementation(function (formula) {
            this.formula = formula
            this.total = 6
            this.evaluate = async () => {
                return this
            }
        })
        global.ChatMessage = {
            create: jest.fn().mockResolvedValue(undefined),
            getSpeaker: jest.fn(() => ({})),
        }
        global.game.settings.get.mockImplementation((_namespace, key) => {
            if (key === 'lepSystem') return false
            if (key === 'damageTypes')
                return JSON.stringify([{ value: 'PROFAN', label: 'Profan', behavior: {} }])
            return undefined
        })

        const context = {
            nonce: 'single-use',
            effectId: 'hold',
            targetActorUuid: 'Actor.target',
            sourceActorUuid: 'Actor.source',
            escapeRoll: { roll: { total: 12 } },
        }
        await resolveOpposedEscapeCounterCheck(context, { roll: { total: 12 } })
        await resolveOpposedEscapeCounterCheck(context, { roll: { total: 12 } })

        expect(target.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(target.update).toHaveBeenCalledTimes(1)
        expect(target.update).toHaveBeenCalledWith({ 'system.gesundheit.wunden': 1 })
        expect(Roll).toHaveBeenCalledWith('2d6')
        expect(effect.update).toHaveBeenCalledWith({
            'flags.ilaris.opposedEscapeAttempt.state': 'resolved',
        })
    })

    it('leaves ordinary failed escapes unchanged when failure damage is absent or malformed', async () => {
        effect.system.ilarisEnding.failureDamage = { formula: '2W8', damageType: 'PROFAN' }

        await resolveOpposedEscapeCounterCheck(
            {
                nonce: 'single-use',
                effectId: 'hold',
                targetActorUuid: 'Actor.target',
                sourceActorUuid: 'Actor.source',
                escapeRoll: { roll: { total: 12 } },
            },
            { roll: { total: 12 } },
        )

        expect(target.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(target.update).not.toHaveBeenCalled()
        expect(effect.update).toHaveBeenCalledWith({
            'flags.ilaris.opposedEscapeAttempt.state': 'resolved',
        })
    })

    it('normalizes only bounded declarative failure-damage payloads', () => {
        expect(
            normalizeOpposedEscapeFailureDamage({
                formula: ' 2w6 ',
                damageType: 'profan',
                label: ' Dornenfessel ',
            }),
        ).toEqual({ formula: '2W6', damageType: 'PROFAN', label: 'Dornenfessel' })
        expect(normalizeOpposedEscapeFailureDamage({ formula: '2W8' })).toBeNull()
        expect(normalizeOpposedEscapeFailureDamage({ formula: '2W6;evil()' })).toBeNull()
    })

    it('offers GE and KK using their current PW values', () => {
        expect(
            getOpposedEscapeAttributeOptions({
                system: { attribute: { GE: { pw: 13 }, KK: { pw: 15 } } },
            }),
        ).toEqual([
            { key: 'GE', label: 'GE', pw: 13 },
            { key: 'KK', label: 'KK', pw: 15 },
        ])
    })

    it('routes a counter prompt to an active GM when the source has no active owner', async () => {
        const source = { uuid: 'Actor.source', testUserPermission: jest.fn(() => false) }
        game.users = [{ id: 'gm', active: true, isGM: true }]
        ChatMessage.create = jest.fn().mockResolvedValue(undefined)
        ChatMessage.getSpeaker = jest.fn(() => ({}))
        foundry.utils.fromUuid = jest.fn(async (uuid) =>
            uuid === 'Actor.target' ? target : source,
        )

        await sendOpposedEscapeCounterPrompt(
            {
                nonce: 'single-use',
                effectId: 'hold',
                effectName: 'Umklammern',
                targetActorUuid: 'Actor.target',
                sourceActorUuid: 'Actor.source',
            },
            { roll: { total: 14 } },
        )

        expect(ChatMessage.create).toHaveBeenCalledWith(
            expect.objectContaining({ whisper: ['gm'] }),
        )
    })
})
