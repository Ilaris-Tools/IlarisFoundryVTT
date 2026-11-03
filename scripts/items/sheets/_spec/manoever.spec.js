const { readFileSync } = require('node:fs')
const { join } = require('node:path')

global.foundry.applications.sheets = {
    ItemSheetV2: class ItemSheetV2 {
        _onRender() {}

        async _prepareContext() {
            return {}
        }
    },
}

const { ManoeverSheet } = require('../manoever.js')
const { PreEffectItemSheet } = require('../pre-effect-item.js')
const { UebernatuerlichTalentSheet } = require('../uebernatuerlich-talent.js')
const {
    buildAcceptedManeuverPreEffectUpdate,
    buildManeuverPreEffectPrompt,
    createManeuverPreEffectReview,
    parseManeuverPreEffectProposal,
} = require('../../../effects/utils/llm-maneuver-pre-effect.js')

describe('ManoeverSheet pre-effect authoring', () => {
    it('inherits the shared base directly without supernatural generation behavior', () => {
        expect(Object.getPrototypeOf(ManoeverSheet.prototype)).toBe(PreEffectItemSheet.prototype)
        expect(ManoeverSheet.prototype).not.toBeInstanceOf(UebernatuerlichTalentSheet)
        expect(ManoeverSheet.PARTS).toMatchObject({
            form: { template: 'systems/Ilaris/scripts/items/templates/manoever.hbs' },
            preEffects: PreEffectItemSheet.PARTS.preEffects,
        })
        expect(Object.keys(ManoeverSheet.PARTS)).toEqual(['form', 'preEffects'])
    })

    it('exposes generation only to a configured GM and supplies a maneuver label', async () => {
        global.CONFIG = { ILARIS: { attribute: [], manoever: {} }, statusEffects: {} }
        global.game.user = { isGM: true }
        global.game.packs = new Map()
        global.game.settings.get.mockReturnValue('[]')
        const sheet = new ManoeverSheet()
        sheet.item = {}
        sheet.document = { actor: null }

        await expect(sheet._prepareContext({})).resolves.toMatchObject({
            hasLLMPreEffectGeneration: true,
            llmPreEffectButtonLabel: '🤖 Manöver-Automatisierung vorschlagen',
        })
        global.game.user = { isGM: false }
        await expect(sheet._prepareContext({})).resolves.toMatchObject({
            hasLLMPreEffectGeneration: false,
        })
    })

    it('uses the shared pre-effect defaults with a bounded combat activation', () => {
        const sheet = Object.create(ManoeverSheet.prototype)

        expect(sheet._defaultPreEffect()).toMatchObject({
            activation: 'onConfirmedHit',
            operation: '',
            ilarisEnding: { type: '' },
            avoidTest: { enabled: false, resistDifficultySource: 'fixed' },
        })
    })

    it('renders selector choices and the two supported maneuver activations', () => {
        const maneuverTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'manoever.hbs'),
            'utf8',
        )
        const preEffectsTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'pre-effects.hbs'),
            'utf8',
        )
        const cardTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )

        expect(maneuverTemplate).toContain('system.input.choices.')
        expect(cardTemplate).toContain('onConfirmedHit')
        expect(cardTemplate).toContain('onSuccessfulDefense')
        expect(cardTemplate).toContain('deselectEquippedWeapon')
        expect(cardTemplate).toContain('Schwierigkeit aus:')
        expect(cardTemplate).toContain('Ergebnis der auslösenden Probe')
        expect(preEffectsTemplate).toContain('Strukturierte Zaubermodifikationen')
        expect(preEffectsTemplate).toContain('Für Manöver nicht verfügbar.')
        expect(preEffectsTemplate).toContain('Keine weiteren technischen Werte.')
        expect(preEffectsTemplate).toContain('@root.hasLLMPreEffectGeneration')
    })

    it('uses the inherited world-registry options for damage-type changes', () => {
        const maneuverTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'manoever.hbs'),
            'utf8',
        )

        expect(maneuverTemplate).toContain(
            '{{selectOptions ../damageTypeOptions selected=this.value}}',
        )
        expect(maneuverTemplate).not.toContain('../schadenstypen')
    })

    it('builds a maneuver prompt with input/modification context and no spell-only guidance', () => {
        const prompt = buildManeuverPreEffectPrompt(
            {
                gruppe: 'Abwehr',
                text: 'Bei erfolgreicher Verteidigung wird der Angreifer behindert.',
                input: { choices: ['Schild'] },
                modifications: { value: 1 },
                preEffects: [],
            },
            'Binden',
            ['system.gesundheit.erschoepfung'],
            'test-model',
        )
        expect(prompt.messages[0].content).toContain('onSuccessfulDefense zielt auf attacker')
        expect(prompt.messages[0].content).toContain('"choices":["Schild"]')
        expect(prompt.messages[0].content).not.toContain('zauberFormen')
    })

    it('accepts only the reviewed Pre-Effects through Item.update and rejects player acceptance', async () => {
        const item = {
            id: 'binden',
            name: 'Binden',
            system: {
                text: 'Bei erfolgreicher Verteidigung wird der Angreifer behindert.',
                gruppe: 'Abwehr',
                input: { choices: ['Schild'] },
                modifications: {},
                preEffects: [],
            },
        }
        const proposal = parseManeuverPreEffectProposal(
            JSON.stringify({
                classification: 'complete',
                ruleAssessment: [
                    {
                        source: 'Abwehr',
                        status: 'automated',
                        explanation: 'Malus am Angreifer.',
                        updateFields: ['preEffects'],
                    },
                ],
                updates: {
                    preEffects: [
                        {
                            activation: 'onSuccessfulDefense',
                            targetDirection: 'attacker',
                            ilarisModifiers: [{ target: 'at', phase: 'roll', value: '-2' }],
                        },
                    ],
                },
            }),
            { systemKeys: [] },
        )
        const review = createManeuverPreEffectReview(proposal, item)
        const sheet = Object.create(ManoeverSheet.prototype)
        sheet.document = { ...item, update: jest.fn().mockResolvedValue(undefined) }
        sheet._llmReview = review
        sheet.element = {
            querySelectorAll: () => [{ dataset: { field: 'preEffects' } }],
        }
        sheet.render = jest.fn().mockResolvedValue(undefined)
        global.game.user = { isGM: true }
        global.ui = { notifications: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }

        await ManoeverSheet.onAcceptLLMPreEffect.call(sheet)

        expect(buildAcceptedManeuverPreEffectUpdate(review, ['preEffects'], item)).toEqual({
            'system.preEffects': proposal.updates.preEffects,
        })
        expect(sheet.document.update).toHaveBeenCalledWith({
            'system.preEffects': proposal.updates.preEffects,
        })
        expect(Object.keys(sheet.document.update.mock.calls[0][0])).toEqual(['system.preEffects'])
        global.game.user = { isGM: false }
        sheet.document.update.mockClear()
        await ManoeverSheet.onAcceptLLMPreEffect.call(sheet)
        expect(sheet.document.update).not.toHaveBeenCalled()
    })

    it('shows an ambiguous trigger as a non-accepting manual review', async () => {
        global.CONFIG = { Actor: { dataModels: {} }, ILARIS: { attribute: [] } }
        global.game.user = { isGM: true }
        global.game.settings.get.mockImplementation(
            (_scope, key) =>
                ({
                    llmApiUrl: 'https://llm.example.test',
                    llmApiKey: 'test-key',
                    llmModel: 'model',
                })[key],
        )
        global.ui = { notifications: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }
        const button = { disabled: false }
        const sheet = Object.create(ManoeverSheet.prototype)
        sheet.document = {
            id: 'ambiguous',
            name: 'Binden',
            system: { text: 'Der Gegner wird behindert.', preEffects: [] },
            update: jest.fn(),
        }
        sheet.element = { querySelector: () => button, querySelectorAll: () => [] }
        sheet._getDamageTypeOptions = () => []
        sheet.render = jest.fn().mockResolvedValue(undefined)
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            text: async () =>
                JSON.stringify({
                    choices: [
                        {
                            message: {
                                content: JSON.stringify({
                                    classification: 'complete',
                                    ruleAssessment: [
                                        {
                                            source: 'Behinderung',
                                            status: 'automated',
                                            explanation: 'Auslöser geraten.',
                                            updateFields: ['preEffects'],
                                        },
                                    ],
                                    updates: {
                                        preEffects: [
                                            {
                                                activation: 'onUnknownTrigger',
                                                targetDirection: 'attacker',
                                                ilarisModifiers: [
                                                    { target: 'at', phase: 'roll', value: '-2' },
                                                ],
                                            },
                                        ],
                                    },
                                }),
                            },
                        },
                    ],
                }),
        })

        await ManoeverSheet.onGeneratePreEffect.call(sheet)

        expect(sheet._getLLMReviewContext()).toMatchObject({
            applicable: false,
            classification: 'Nur manuell',
        })
        expect(sheet._getLLMReviewContext().rules[0].explanation).toContain(
            'Nicht unterstützter Manöver-Auslöser',
        )
        expect(sheet.document.update).not.toHaveBeenCalled()
        await ManoeverSheet.onAcceptLLMPreEffect.call(sheet)
        expect(sheet.document.update).not.toHaveBeenCalled()
        global.fetch.mockResolvedValue({
            ok: true,
            text: async () =>
                JSON.stringify({
                    choices: [
                        {
                            message: {
                                content: JSON.stringify({
                                    classification: 'complete',
                                    ruleAssessment: [
                                        {
                                            source: 'Widerstand',
                                            status: 'automated',
                                            explanation: 'Gegenprobe',
                                            updateFields: ['preEffects'],
                                        },
                                    ],
                                    updates: {
                                        preEffects: [
                                            {
                                                activation: 'onConfirmedHit',
                                                targetDirection: 'defender',
                                                baseDuration: 1,
                                                avoidTest: { enabled: true },
                                                resistanceOutcomes: {
                                                    failure: {
                                                        enabled: true,
                                                        ilarisModifiers: [
                                                            { target: 'vt', value: '-2' },
                                                        ],
                                                    },
                                                },
                                            },
                                        ],
                                    },
                                }),
                            },
                        },
                    ],
                }),
        })
        await ManoeverSheet.onGeneratePreEffect.call(sheet)
        expect(sheet._getLLMReviewContext()).toMatchObject({
            applicable: false,
            classification: 'Nur manuell',
        })
        expect(sheet._getLLMReviewContext().rules[0].explanation).toContain('Widerstandsprobe')
        expect(sheet.document.update).not.toHaveBeenCalled()
        delete global.fetch
    })
})
