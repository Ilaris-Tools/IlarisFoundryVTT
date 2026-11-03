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

const { UebernatuerlichTalentSheet } = require('../uebernatuerlich-talent.js')
const { PreEffectItemSheet } = require('../pre-effect-item.js')
const { createPreEffectReview } = require('../../../effects/utils/llm-pre-effect-proposal.js')

describe('UebernatuerlichTalentSheet shared Pre-Effect composition', () => {
    it('uses group designations as option labels and retains stable serialized references', () => {
        const sheet = Object.create(UebernatuerlichTalentSheet.prototype)
        sheet.item = {
            system: {
                spellModificationGroups: [
                    { id: 'anti', label: 'Antimagie' },
                    { id: 'blank', label: '' },
                ],
                spellModifications: [
                    {
                        id: 'form-key',
                        name: 'Gegenzauber',
                        group: 'anti',
                        profile: { cost: { mode: 'set', value: 4 } },
                    },
                    { id: 'blank-form', name: '' },
                ],
            },
        }
        expect(sheet._getSpellModificationGroups()).toEqual([
            expect.objectContaining({ id: 'anti', title: 'Antimagie' }),
            expect.objectContaining({ id: 'blank', title: 'Neue Gruppe' }),
        ])
        const [form, blank] = sheet._getSpellModificationForms()
        expect(form).toMatchObject({
            id: 'form-key',
            title: 'Gegenzauber',
            group: 'anti',
            groupOptions: [
                { value: 'anti', label: 'Antimagie' },
                { value: 'blank', label: 'Neue Gruppe' },
            ],
            profile: { cost: { mode: 'set', value: 4 } },
        })
        expect(blank.title).toBe('Neue Zaubermodifikation')
    })

    it('prepares the related-skill preview for nested form pre-effects without persisting view data', () => {
        const modifier = {
            target: 'probe',
            selector: { probeKind: 'fertigkeit', attribute: 'MU' },
        }
        const sheet = Object.create(UebernatuerlichTalentSheet.prototype)
        sheet._relatedSkillAttributeIndex = {
            available: true,
            skillsByAttribute: { MU: ['Selbstbeherrschung'] },
        }
        sheet.item = {
            system: {
                spellModifications: [
                    {
                        name: 'Mut',
                        preEffects: [{ ilarisModifiers: [modifier] }],
                    },
                ],
            },
        }

        const [form] = sheet._getSpellModificationForms()

        expect(form.preEffects[0].pathPrefix).toBe('system.spellModifications.0.preEffects.0')
        expect(form.preEffects[0].ilarisModifiers[0].relatedSkillPreview.message).toBe(
            'Gilt für: Selbstbeherrschung',
        )
        expect(sheet.item.system.spellModifications[0].preEffects[0].ilarisModifiers[0]).toEqual(
            modifier,
        )
        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )
        expect(template).toContain('data-related-skill-preview>{{relatedSkillPreview.message}}')
        expect(template).toContain('.selector.attribute" value="{{selector.attribute}}"')
        expect(template).toContain('.selector.probeKind" value="{{selector.probeKind}}"')
        expect(template).not.toContain(
            'name="{{../pathPrefix}}.ilarisModifiers.{{@index}}.relatedSkillPreview',
        )
    })

    it('keeps the supernatural form while inheriting the shared Pre-Effects part', () => {
        expect(UebernatuerlichTalentSheet.prototype).toBeInstanceOf(PreEffectItemSheet)
        expect(UebernatuerlichTalentSheet.PARTS).toMatchObject({
            form: {
                template: 'systems/Ilaris/scripts/items/templates/uebernatuerlich_talent.hbs',
            },
            preEffects: PreEffectItemSheet.PARTS.preEffects,
        })
        expect(Object.keys(UebernatuerlichTalentSheet.PARTS)).toEqual(['form', 'preEffects'])
    })

    it('keeps the round-start Zone opt-in in the automation area with shared zone editor', () => {
        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'pre-effects.hbs'),
            'utf8',
        )
        const zoneTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'zone-editor.hbs'),
            'utf8',
        )
        const createIndex = zoneTemplate.indexOf('{{pathPrefix}}.trigger.triggerOnCreate')
        const enterIndex = zoneTemplate.indexOf('{{pathPrefix}}.trigger.onEnter')
        const roundIndex = zoneTemplate.indexOf('{{pathPrefix}}.trigger.onRoundStart')
        const resistanceIndex = zoneTemplate.indexOf('{{pathPrefix}}.movementResistance.enabled')
        const removalIndex = template.indexOf('clear-zone-profile')
        const modificationIndex = template.indexOf('spell-modification-editor')

        expect(createIndex).toBeGreaterThan(-1)
        expect(enterIndex).toBeGreaterThan(createIndex)
        expect(roundIndex).toBeGreaterThan(enterIndex)
        expect(resistanceIndex).toBeGreaterThan(roundIndex)
        expect(removalIndex).toBeGreaterThan(-1)
        expect(modificationIndex).toBeGreaterThan(removalIndex)
        expect(zoneTemplate).toContain('Zu Rundenbeginn auslösen')
        expect(zoneTemplate.indexOf('{{pathPrefix}}.movementResistance.enabled')).toBeGreaterThan(
            zoneTemplate.indexOf('{{pathPrefix}}.trigger.onRoundStart'),
        )
    })

    it('exposes LLM generation only for a configured GM', async () => {
        global.CONFIG = { ILARIS: { attribute: [] }, statusEffects: {} }
        global.game.user = { isGM: true }
        global.game.packs = new Map()
        global.game.settings.get.mockImplementation((_namespace, key) => {
            if (key === 'llmApiUrl') return 'https://llm.example.test'
            if (key === 'llmApiKey') return 'configured-key'
            return '[]'
        })
        const sheet = new UebernatuerlichTalentSheet()
        sheet.item = {}
        sheet.document = { actor: null }

        await expect(sheet._prepareContext({})).resolves.toMatchObject({
            hasLLMPreEffectGeneration: true,
        })
    })

    it('prepares exact source beta coverage for the read-only sheet panel', async () => {
        global.CONFIG = { ILARIS: { attribute: [] }, statusEffects: {} }
        global.game.user = { isGM: true }
        global.game.packs = new Map()
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                'Compendium.Ilaris.zauberspruche-und-rituale.Item.test': {
                    decision: 'bounded-partial',
                    label: 'Teilweise',
                    description: 'Rest manuell.',
                },
            }),
        })
        const sheet = new UebernatuerlichTalentSheet()
        sheet.item = { system: {} }
        sheet.document = {
            actor: null,
            inCompendium: true,
            uuid: 'Compendium.Ilaris.zauberspruche-und-rituale.Item.test',
            type: 'zauber',
        }
        const context = await sheet._prepareContext({})
        expect(context.betaCoverage).toMatchObject({
            label: 'Teilweise',
            description: 'Rest manuell.',
            isTemplate: false,
        })
        delete global.fetch
    })
})

describe('UebernatuerlichTalentSheet LLM review flow', () => {
    const marker = { baseDuration: 16, durationType: 'ownerTurns', marker: { enabled: true } }
    const response = (updates = { preEffects: [marker] }, classification = 'marker-only') => ({
        ok: true,
        text: async () =>
            JSON.stringify({
                choices: [
                    {
                        message: {
                            content: JSON.stringify({
                                classification,
                                ruleAssessment: [
                                    {
                                        source: 'Ziel bleibt sichtbar',
                                        status: 'automated',
                                        explanation: 'Marker',
                                        updateFields: ['preEffects'],
                                    },
                                ],
                                updates,
                            }),
                        },
                    },
                ],
            }),
    })

    function makeSheet() {
        global.CONFIG = { Actor: { dataModels: {} }, ILARIS: { attribute: [] }, statusEffects: {} }
        global.game.user = { isGM: true }
        global.game.settings.get.mockImplementation(
            (_scope, key) =>
                ({
                    llmApiUrl: 'https://llm.example.test',
                    llmApiKey: 'secret-value',
                    llmModel: 'test-model',
                    fertigkeitenPacks: '["Ilaris.skills"]',
                    talentePacks: '["Ilaris.talents"]',
                })[key],
        )
        global.game.packs = new Map([
            [
                'Ilaris.skills',
                {
                    index: [],
                    getIndex: jest.fn(async function () {
                        this.index = [{ name: 'Wahrnehmung', type: 'fertigkeit' }]
                    }),
                },
            ],
            [
                'Ilaris.talents',
                {
                    index: [],
                    getIndex: jest.fn(async function () {
                        this.index = [
                            {
                                name: 'Wachsamkeit',
                                type: 'talent',
                                system: { fertigkeit: 'Wahrnehmung' },
                            },
                        ]
                    }),
                },
            ],
        ])
        global.foundry.utils.escapeHTML = (value) => value.replaceAll('<', '&lt;')
        global.ui = { notifications: { warn: jest.fn(), error: jest.fn(), info: jest.fn() } }
        const button = { textContent: '🤖 Generieren', disabled: false }
        const sheet = new UebernatuerlichTalentSheet()
        sheet.document = {
            id: 'spell-1',
            type: 'zauber',
            name: 'Test',
            system: {
                text: 'Ziel bleibt sichtbar',
                preEffects: [{ marker: { enabled: true, label: 'Alt' } }],
            },
            update: jest.fn().mockResolvedValue(undefined),
        }
        sheet.element = {
            querySelector: jest.fn().mockReturnValue(button),
            querySelectorAll: jest.fn().mockReturnValue([]),
        }
        sheet._getDamageTypeOptions = jest.fn().mockReturnValue([])
        sheet.render = jest.fn().mockResolvedValue(undefined)
        return { sheet, button }
    }

    afterEach(() => {
        delete global.fetch
    })

    it('shows a review before updating and requires opt-in to replace existing effects', async () => {
        const { sheet, button } = makeSheet()
        global.fetch = jest.fn().mockResolvedValue(response())
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        expect(sheet.document.update).not.toHaveBeenCalled()
        expect(sheet._getLLMReviewContext().fields[0].selectedByDefault).toBe(false)
        expect(button.disabled).toBe(false)
        sheet.element.querySelectorAll.mockReturnValue([{ dataset: { field: 'preEffects' } }])
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.acceptLLMPreEffect.call(sheet)
        expect(sheet.document.update).toHaveBeenCalledWith({ 'system.preEffects': [marker] })
    })

    it('cancel leaves the Item unchanged', async () => {
        const { sheet } = makeSheet()
        global.fetch = jest.fn().mockResolvedValue(response())
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.cancelLLMPreEffect.call(sheet)
        expect(sheet.document.update).not.toHaveBeenCalled()
        expect(sheet._llmReview).toBeNull()
    })

    it('rejects a no-op response, restores button and does not expose the key', async () => {
        const { sheet, button } = makeSheet()
        global.fetch = jest.fn().mockResolvedValue(response({ preEffects: [{}] }))
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        expect(sheet.document.update).not.toHaveBeenCalled()
        expect(button.disabled).toBe(false)
        expect(global.ui.notifications.error).toHaveBeenCalled()
        expect(global.ui.notifications.error.mock.calls[0][0]).not.toContain('secret-value')
    })

    it('shows the catalog pairing error and leaves the Item unchanged on resistance rejection', async () => {
        const { sheet } = makeSheet()
        const invalidResistance = {
            baseDuration: 1,
            avoidTest: { enabled: true, fertigkeit: 'Wahrnehmung', talent: 'Falsches Talent' },
            resistanceOutcomes: {
                failure: { enabled: true, ilarisModifiers: [{ target: 'vt', value: '-2' }] },
            },
        }
        global.fetch = jest
            .fn()
            .mockResolvedValue(response({ preEffects: [invalidResistance] }, 'complete'))
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        expect(sheet.document.update).not.toHaveBeenCalled()
        expect(sheet._llmReview.proposal.applicable).toBe(false)
        expect(sheet._llmReview.fields).toEqual([])
        expect(sheet._llmReview.proposal.ruleAssessment[0].explanation).toContain(
            'gehört nicht zu „Wahrnehmung“',
        )
        expect(global.ui.notifications.warn).toHaveBeenCalled()
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.acceptLLMPreEffect.call(sheet)
        expect(sheet.document.update).not.toHaveBeenCalled()
    })

    it('does not accept a reviewed effect after the configured catalog changes', async () => {
        const { sheet } = makeSheet()
        const resistanceEffect = {
            baseDuration: 1,
            avoidTest: { enabled: true, fertigkeit: 'Wahrnehmung', talent: 'Wachsamkeit' },
            resistanceOutcomes: {
                failure: { enabled: true, ilarisModifiers: [{ target: 'vt', value: '-2' }] },
            },
        }
        global.fetch = jest
            .fn()
            .mockResolvedValue(response({ preEffects: [resistanceEffect] }, 'complete'))
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        sheet.element.querySelectorAll.mockReturnValue([{ dataset: { field: 'preEffects' } }])
        global.game.settings.get.mockImplementation((_scope, key) => {
            if (key === 'fertigkeitenPacks') return '[]'
            if (key === 'talentePacks') return '[]'
            return undefined
        })

        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.acceptLLMPreEffect.call(sheet)

        expect(sheet.document.update).not.toHaveBeenCalled()
        expect(global.ui.notifications.error).toHaveBeenCalledWith(
            'Der Fertigkeitenkatalog hat sich geändert; bitte den KI-Vorschlag erneut erzeugen.',
        )
    })

    it('also rechecks the catalog for a resistance nested in a selected spell form', async () => {
        const { sheet } = makeSheet()
        const proposal = {
            applicable: true,
            classification: 'complete',
            ruleAssessment: [],
            updates: {
                spellModifications: [
                    {
                        id: 'test-form',
                        preEffects: [
                            {
                                avoidTest: {
                                    enabled: true,
                                    fertigkeit: 'Wahrnehmung',
                                    talent: 'Wachsamkeit',
                                },
                            },
                        ],
                    },
                ],
            },
        }
        sheet._llmReview = createPreEffectReview(proposal, sheet.document)
        sheet._llmReview.skillCatalog = [{ fertigkeit: 'Wahrnehmung', talente: ['Wachsamkeit'] }]
        sheet.element.querySelectorAll.mockReturnValue([
            { dataset: { field: 'spellModifications' } },
        ])
        global.game.settings.get.mockReturnValue('[]')

        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.acceptLLMPreEffect.call(sheet)

        expect(sheet.document.update).not.toHaveBeenCalled()
        expect(global.ui.notifications.error).toHaveBeenCalledWith(
            'Der Fertigkeitenkatalog hat sich geändert; bitte den KI-Vorschlag erneut erzeugen.',
        )
    })

    it('does not request the provider for a player', async () => {
        const { sheet } = makeSheet()
        global.game.user.isGM = false
        global.fetch = jest.fn()
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        expect(global.fetch).not.toHaveBeenCalled()
    })

    it('does not start overlapping requests from one sheet', async () => {
        const { sheet } = makeSheet()
        let finish
        const pending = new Promise((resolve) => {
            finish = resolve
        })
        global.fetch = jest.fn().mockReturnValue(pending)
        const first =
            UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        const second =
            UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        await second
        try {
            for (let attempt = 0; attempt < 20 && !global.fetch.mock.calls.length; attempt++) {
                await new Promise(setImmediate)
            }
            expect(global.fetch).toHaveBeenCalledTimes(1)
        } finally {
            finish(response())
            await first
        }
    })

    it('keeps a manual-only assessment viewable without acceptance', async () => {
        const { sheet } = makeSheet()
        const content = JSON.stringify({
            classification: 'needs-runtime',
            ruleAssessment: [
                {
                    source: 'Zeitsprung',
                    status: 'manual',
                    explanation: 'Neue Logik nötig',
                    updateFields: [],
                },
            ],
            updates: {},
        })
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            text: async () => JSON.stringify({ choices: [{ message: { content } }] }),
        })
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        expect(sheet._getLLMReviewContext()).toMatchObject({ applicable: false })
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.acceptLLMPreEffect.call(sheet)
        expect(sheet.document.update).not.toHaveBeenCalled()
    })

    it('labels recognized automation separately from written fields and exposes form conflicts', () => {
        const { sheet } = makeSheet()
        sheet._llmReview = {
            proposal: {
                classification: 'bounded-partial',
                applicable: true,
                ruleAssessment: [
                    {
                        source: 'Ballistischer Zauber',
                        status: 'automated',
                        explanation: 'Zur Übernahme vorgeschlagen.',
                        updateFields: ['ballistic'],
                    },
                    {
                        source: 'Flugbahn',
                        status: 'manual',
                        explanation: 'Bleibt manuell.',
                        updateFields: [],
                    },
                ],
            },
            fields: [
                {
                    name: 'ballistic',
                    previous: { enabled: false },
                    next: { enabled: true },
                    requiresOptIn: false,
                    conflicts: [],
                },
                {
                    name: 'spellModifications',
                    previous: [{ id: 'same', name: 'Gezielter Strahl' }],
                    next: [{ id: 'generated', name: 'Gezielter Strahl' }],
                    requiresOptIn: true,
                    conflicts: [
                        {
                            id: 'generated',
                            name: 'Gezielter Strahl',
                            existingId: 'same',
                            reason: 'name',
                        },
                    ],
                },
            ],
        }

        const context = sheet._getLLMReviewContext()
        expect(context.rules[0]).toMatchObject({
            statusLabel: 'Regel erkannt · zur automatischen Übernahme vorgeschlagen',
            updateLabels: ['Ballistischer Zauber'],
        })
        expect(context.rules[1].statusLabel).toBe('Regel erkannt · bleibt manuell')
        expect(context.fields[0]).toMatchObject({
            label: 'Ballistischer Zauber',
            selectedByDefault: true,
        })
        expect(context.fields[1]).toMatchObject({
            mergeMode: true,
            hasConflicts: true,
            selectedByDefault: false,
        })
    })

    it('reports an HTTP failure without displaying provider text or the API key', async () => {
        const { sheet, button } = makeSheet()
        global.fetch = jest
            .fn()
            .mockResolvedValue({ ok: false, status: 503, text: async () => 'secret-value' })
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        expect(sheet.document.update).not.toHaveBeenCalled()
        expect(button.disabled).toBe(false)
        expect(global.ui.notifications.error.mock.calls[0][0]).toContain('HTTP 503')
        expect(global.ui.notifications.error.mock.calls[0][0]).not.toContain('secret-value')
    })

    it('redacts credentials and escapes markup in a malformed proposal excerpt', async () => {
        const { sheet } = makeSheet()
        const content = 'Bearer remote-token <script> secret-value'
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            text: async () => JSON.stringify({ choices: [{ message: { content } }] }),
        })
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
        const message = global.ui.notifications.error.mock.calls[0][0]
        expect(message).toContain('Bearer [geschützt]')
        expect(message).not.toContain('remote-token')
        expect(message).not.toContain('secret-value')
        expect(message).not.toContain('<script>')
        expect(sheet.document.update).not.toHaveBeenCalled()
    })

    it('aborts a timed-out request and restores the button', async () => {
        jest.useFakeTimers()
        try {
            const { sheet, button } = makeSheet()
            global.fetch = jest.fn().mockImplementation(
                (_url, { signal }) =>
                    new Promise((_resolve, reject) => {
                        const abort = () => {
                            const error = new Error('aborted')
                            error.name = 'AbortError'
                            reject(error)
                        }
                        if (signal.aborted) abort()
                        else signal.addEventListener('abort', abort)
                    }),
            )
            const request =
                UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.generatePreEffect.call(sheet)
            await jest.advanceTimersByTimeAsync(30_000)
            await request
            expect(button.disabled).toBe(false)
            expect(global.ui.notifications.error.mock.calls[0][0]).toContain('Zeitüberschreitung')
            expect(sheet.document.update).not.toHaveBeenCalled()
        } finally {
            jest.useRealTimers()
        }
    })
})

describe('UebernatuerlichTalentSheet damage type options', () => {
    beforeEach(() => {
        global.game.settings.get.mockReset()
    })

    it('returns an empty option list without crashing when the registry is empty', () => {
        global.game.settings.get.mockReturnValue('[]')
        const sheet = Object.create(UebernatuerlichTalentSheet.prototype)

        expect(sheet._getDamageTypeOptions()).toEqual([])
    })
})

describe('UebernatuerlichTalentSheet resistance options', () => {
    beforeEach(() => {
        global.game.settings.get.mockImplementation((namespace, key) => {
            if (namespace !== 'Ilaris') return '[]'
            if (key === 'fertigkeitenPacks') return '["Ilaris.skills"]'
            if (key === 'talentePacks') return '["Ilaris.talents"]'
            return '[]'
        })
        global.game.packs = new Map([
            [
                'Ilaris.skills',
                {
                    getIndex: jest.fn(),
                    index: [
                        { name: 'Athletik', type: 'fertigkeit' },
                        { name: 'Magie', type: 'uebernatuerlicheFertigkeit' },
                    ],
                    metadata: { label: 'Fertigkeiten' },
                },
            ],
            [
                'Ilaris.talents',
                {
                    getIndex: jest.fn(),
                    index: [
                        { name: 'Akrobatik', type: 'talent', system: { fertigkeit: 'Athletik' } },
                        { name: 'Zauber', type: 'zauber', system: { fertigkeit: 'Magie' } },
                    ],
                    metadata: { label: 'Talente' },
                },
            ],
        ])
    })

    it('returns only profane skills and talents with their parent skill', async () => {
        const sheet = Object.create(UebernatuerlichTalentSheet.prototype)

        await expect(sheet._buildAvoidTestSkillOptions()).resolves.toEqual([
            {
                packName: 'Fertigkeiten',
                skills: [{ name: 'Athletik', type: 'fertigkeit' }],
            },
        ])
        await expect(sheet._buildAvoidTestTalentOptions()).resolves.toEqual([
            {
                packName: 'Talente',
                talents: [{ name: 'Akrobatik', fertigkeit: 'Athletik' }],
            },
        ])
    })
})

describe('UebernatuerlichTalentSheet summon-item options', () => {
    beforeEach(() => {
        global.game.settings.get.mockImplementation((namespace, key) => {
            if (namespace !== 'Ilaris') return '[]'
            if (key === 'waffenPacks') return '["Ilaris.waffen"]'
            if (key === 'gegenstandPacks') return '["Ilaris.gegenstande"]'
            return '[]'
        })
        global.game.packs = new Map([
            [
                'Ilaris.waffen',
                {
                    collection: 'Ilaris.waffen',
                    getIndex: jest.fn(),
                    index: [
                        { _id: 'armalion', name: 'Armalion', type: 'nahkampfwaffe' },
                        { _id: 'wurfstern', name: 'Phexens Wurfstern', type: 'fernkampfwaffe' },
                    ],
                    metadata: { label: 'Waffen' },
                },
            ],
            [
                'Ilaris.gegenstande',
                {
                    collection: 'Ilaris.gegenstande',
                    getIndex: jest.fn(),
                    index: [{ _id: 'ring', name: 'Firuns Ring', type: 'gegenstand' }],
                    metadata: { label: 'Gegenstände' },
                },
            ],
        ])
    })

    it('lists configured weapon and Gegenstände-pack Items as stable summon source UUIDs', async () => {
        const sheet = Object.create(UebernatuerlichTalentSheet.prototype)

        await expect(sheet._buildSummonItemOptions('waffe')).resolves.toEqual([
            {
                packName: 'Waffen',
                items: [
                    {
                        name: 'Armalion',
                        type: 'nahkampfwaffe',
                        uuid: 'Compendium.Ilaris.waffen.Item.armalion',
                    },
                    {
                        name: 'Phexens Wurfstern',
                        type: 'fernkampfwaffe',
                        uuid: 'Compendium.Ilaris.waffen.Item.wurfstern',
                    },
                ],
            },
        ])
        await expect(sheet._buildSummonItemOptions('gegenstand')).resolves.toEqual([
            {
                packName: 'Gegenstände',
                items: [
                    {
                        name: 'Firuns Ring',
                        type: 'gegenstand',
                        uuid: 'Compendium.Ilaris.gegenstande.Item.ring',
                    },
                ],
            },
        ])
    })

    it('renders summon sources as an autocomplete input with a shared datalist', () => {
        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'pre-effects.hbs'),
            'utf8',
        )
        const cardTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )

        expect(cardTemplate).toContain('summonItem.sourceKind')
        expect(template).toContain('ilaris-summon-item-sources-waffe')
        expect(template).toContain('ilaris-summon-item-sources-gegenstand')
        expect(template).toContain('ilaris-summon-creature-sources')
        expect(cardTemplate).toContain('add-summon-creature-override')
        expect(template).toContain('@root.hasLLMPreEffectGeneration')
    })
})

describe('UebernatuerlichTalentSheet Ilaris modifier removal', () => {
    it('removes a modifier when Foundry supplies object-indexed pre-effect form data', async () => {
        const sheet = new UebernatuerlichTalentSheet()
        const firstModifier = { target: 'at', value: '1' }
        const secondModifier = { target: 'vt', value: '2' }
        sheet.document = {
            system: {
                preEffects: {
                    0: {
                        ilarisModifiers: {
                            0: firstModifier,
                            1: secondModifier,
                        },
                    },
                },
            },
            update: jest.fn(),
        }

        await PreEffectItemSheet.DEFAULT_OPTIONS.actions.deleteAuthoringEntry.call(
            sheet,
            {},
            {
                dataset: {
                    action: 'deleteAuthoringEntry',
                    path: 'system.preEffects.0.ilarisModifiers',
                    entryIndex: '0',
                },
            },
        )

        expect(sheet.document.update).toHaveBeenCalledWith({
            'system.preEffects': [{ ilarisModifiers: [secondModifier] }],
        })
    })
})

describe('UebernatuerlichTalentSheet structured spell forms', () => {
    it('reorders complete forms with their group references, costs and IDs', async () => {
        const sheet = new UebernatuerlichTalentSheet()
        const first = {
            id: 'first',
            name: 'Erste Form',
            group: 'group-key',
            profile: { cost: { value: 2 } },
        }
        const second = {
            id: 'second',
            name: 'Zweite Form',
            group: 'group-key',
            profile: { cost: { value: 4 } },
        }
        sheet.document = { system: { spellModifications: [first, second] }, update: jest.fn() }
        const button = {
            dataset: { formIndex: '1', direction: '-1' },
            closest: (selector) =>
                selector === 'button' || selector === '.move-spell-modification' ? button : null,
        }
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.spellModificationAction.call(
            sheet,
            {},
            button,
        )
        expect(sheet.document.update).toHaveBeenCalledWith({
            'system.spellModifications': [second, first],
        })
    })

    it('builds form pre-effect view models with form-scoped path prefixes', () => {
        global.CONFIG = { ILARIS: { attribute: [] }, statusEffects: {} }
        const sheet = new UebernatuerlichTalentSheet()
        sheet.item = {
            system: { spellModifications: [{ preEffects: [{ baseDuration: 1 }] }] },
        }

        const forms = sheet._getSpellModificationForms()

        expect(forms[0].preEffects[0].pathPrefix).toBe('system.spellModifications.0.preEffects.0')
        expect(forms[0].preEffects[0].resistanceOutcomes).toMatchObject({
            failure: expect.any(Object),
            success: expect.any(Object),
        })
    })
    it('persists group/form array edits and exposes the nested Pre-Effect authoring controls', async () => {
        const sheet = new UebernatuerlichTalentSheet()
        sheet.document = {
            system: {
                spellModificationGroups: { 0: { id: 'attribute', label: 'Attribut' } },
                spellModifications: {
                    0: { id: 'ff', name: 'FF', preEffects: { 0: { baseDuration: 1 } } },
                },
            },
            update: jest.fn().mockResolvedValue(undefined),
        }
        const addGroup = {
            dataset: {},
            closest: jest.fn((selector) => {
                if (selector === 'button') return addGroup
                if (selector === '.add-spell-modification-group') return addGroup
                return null
            }),
        }
        const addNestedPreEffect = {
            dataset: { formIndex: '0' },
            closest: jest.fn((selector) => {
                if (selector === 'button') return addNestedPreEffect
                if (selector === '.add-spell-modification-pre-effect') return addNestedPreEffect
                return null
            }),
        }

        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.spellModificationAction.call(
            sheet,
            {},
            addGroup,
        )
        await UebernatuerlichTalentSheet.DEFAULT_OPTIONS.actions.spellModificationAction.call(
            sheet,
            {},
            addNestedPreEffect,
        )

        expect(sheet.document.update).toHaveBeenNthCalledWith(1, {
            'system.spellModificationGroups': [
                { id: 'attribute', label: 'Attribut' },
                expect.objectContaining({ id: expect.stringMatching(/^gruppe-/) }),
            ],
        })
        expect(sheet.document.update).toHaveBeenNthCalledWith(2, {
            'system.spellModifications': [
                expect.objectContaining({
                    id: 'ff',
                    preEffects: [expect.objectContaining({ baseDuration: 1 }), expect.any(Object)],
                }),
            ],
        })

        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'pre-effects.hbs'),
            'utf8',
        )
        const cardTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )
        const zoneTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'zone-editor.hbs'),
            'utf8',
        )
        expect(template).toContain('spell-modification-editor')
        expect(template).toContain('add-spell-modification-pre-effect')
        expect(zoneTemplate).toContain('Dauerquelle')
        expect(template).toContain('inheritMode=true')
        expect(cardTemplate).toContain('Zurückstoßen (Spielleitung)')
        expect(cardTemplate).toContain('add-spell-modification-domination-check')
        expect(cardTemplate).toContain('add-spell-modification-summon-creature-override')
        expect(template).toContain('ilaris-summon-creature-sources')
    })

    it('renders spell-modification pre-effect controls with correct nested indices', () => {
        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'pre-effects.hbs'),
            'utf8',
        )
        const cardTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )

        expect(template).toContain(
            'pathPrefix=(concat "system.spellModifications." @../index ".preEffects." @index)',
        )
        expect(cardTemplate).toContain('name="{{pathPrefix}}.avoidTest.fertigkeit"')
        expect(cardTemplate).toContain(
            'name="{{../pathPrefix}}.resistanceOutcomes.failure.enabled"',
        )
        expect(template).not.toContain('system.spellModifications..preEffects')
    })

    it('keeps structured creature, domination, and probe fields behind their active branches', () => {
        const cardTemplate = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )

        expect(cardTemplate).toContain('{{#if preEffect.summonCreature.enabled}}')
        expect(cardTemplate).toContain('{{#if preEffect.summonCreature.dominationChecks.enabled}}')
        expect(cardTemplate).toContain('{{#if (ifEq probeType "attribut")}}')
        expect(cardTemplate).toContain('name="{{pathPrefix}}.summonCreature.sourceUuid"')
    })
})
