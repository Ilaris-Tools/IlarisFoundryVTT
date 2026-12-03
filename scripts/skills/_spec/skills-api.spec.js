import { jest } from '@jest/globals'

function setupSkillDialogGlobals() {
    class MockApplicationV2 {
        constructor(options = {}) {
            const defaultOptions = this.constructor.DEFAULT_OPTIONS || {}
            this.options = {
                ...defaultOptions,
                ...options,
                window: {
                    ...(defaultOptions.window || {}),
                    ...(options.window || {}),
                },
            }
        }

        async render(force) {
            this._renderCalledWith = force

            const renderOptions = typeof force === 'boolean' ? { force } : force || {}

            if (!this.element) {
                return this
            }

            const context = await this._prepareContext(renderOptions)
            this._lastRenderContext = context

            const configuredParts = this.constructor.PARTS || {}
            const partIds = renderOptions.parts || Object.keys(configuredParts)
            this._preparedPartContexts = {}

            for (const partId of partIds) {
                if (!configuredParts[partId]) continue

                const partContext = this._preparePartContext
                    ? await this._preparePartContext(partId, context, renderOptions)
                    : context
                this._preparedPartContexts[partId] = partContext
            }

            await this._onRender(context, renderOptions)
            return this
        }

        async _prepareContext() {
            return {}
        }

        async _onRender() {}
    }

    global.foundry = {
        utils: {
            randomID: jest.fn().mockReturnValue('random-id'),
        },
        applications: {
            ux: {
                FormDataExtended: class {
                    constructor(form) {
                        this.object = {
                            hoheQualitaet: form.querySelector('[name="hoheQualitaet"]')?.value,
                        }
                    }
                },
            },
            api: {
                ApplicationV2: MockApplicationV2,
                HandlebarsApplicationMixin: (Base) => class extends Base {},
            },
            handlebars: {
                renderTemplate: jest.fn().mockResolvedValue('<div>Roll</div>'),
            },
        },
    }

    global.CONFIG = {
        ILARIS: {
            xd20_choice: {},
            schips_choice: {},
        },
        ChatMessage: {
            modes: {
                roll: 'roll',
            },
        },
    }

    global.ChatMessage = {
        getSpeaker: jest.fn().mockReturnValue({ alias: 'Test' }),
    }

    global.game = {
        i18n: { localize: jest.fn((key) => key) },
        settings: {
            get: jest.fn((namespace, key) => {
                if (namespace === 'Ilaris' && key === 'realFumbleCrits') return false
                if (namespace === 'core' && key === 'messageMode') return 'roll'
                return null
            }),
        },
    }

    global.Hooks = {
        call: jest.fn().mockReturnValue(true),
        callAll: jest.fn(),
        on: jest.fn(),
        once: jest.fn(),
        off: jest.fn(),
    }
}

function createActor() {
    return {
        items: { get: jest.fn() },
        system: {
            abgeleitete: {
                globalermod: 2,
            },
            schips: {
                schips_stern: 2,
            },
        },
        profan: {
            fertigkeiten: {},
        },
        update: jest.fn().mockResolvedValue(undefined),
    }
}

function createDialogElement(dialogId, overrides = {}) {
    const modifierSummary = { innerHTML: '' }
    const talentWarning = { style: { display: 'none' } }
    const listenerInput = { addEventListener: jest.fn() }
    const fields = {
        [`input[name="xd20-${dialogId}"]:checked`]: { value: overrides.xd20 ?? '1' },
        [`input[name="schips-${dialogId}"]:checked`]: { value: overrides.schips ?? '0' },
        [`#hohequalitaet-${dialogId}`]: { value: overrides.hoheQualitaet ?? '0' },
        '[name="hoheQualitaet"]': { value: overrides.hoheQualitaet ?? '0' },
        [`#modifikator-${dialogId}`]: { value: overrides.modifikator ?? '0' },
        [`#rollMode-${dialogId}`]: { value: overrides.rollMode ?? 'roll' },
        [`#situation-${dialogId}`]: { value: overrides.situation ?? '' },
        [`#talent-${dialogId}`]: overrides.includeTalentField
            ? { value: overrides.talentValue ?? '-2' }
            : null,
    }

    return {
        querySelector: jest.fn((selector) => {
            if (selector === '#modifier-summary') return modifierSummary
            if (selector === '.talent-warning') return talentWarning
            return fields[selector] ?? null
        }),
        querySelectorAll: jest.fn((selector) => {
            if (selector === 'input, select') return [listenerInput]
            return []
        }),
    }
}

describe('skills-api', () => {
    beforeEach(() => {
        jest.resetModules()
        jest.clearAllMocks()
        setupSkillDialogGlobals()
    })

    it('returns null when the pre-open hook cancels the dialog', async () => {
        Hooks.call.mockImplementation((hookName) => {
            if (hookName === 'Ilaris.preSkillDialog') return false
            return true
        })

        const { openSkillDialog } = await import('../skills-api.js')
        const actor = createActor()
        const dialog = await openSkillDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Probe',
        })

        expect(dialog).toBeNull()
        expect(Hooks.call).toHaveBeenCalledWith(
            'Ilaris.preSkillDialog',
            actor,
            expect.objectContaining({ probeType: 'simple', fertigkeitName: 'Probe' }),
        )
    })

    it('renders the dialog through the public API', async () => {
        const { openSkillDialog } = await import('../skills-api.js')
        const actor = createActor()
        const dialog = await openSkillDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Sinnesschärfe',
            pw: 12,
        })

        expect(dialog).not.toBeNull()
        expect(dialog.actor).toBe(actor)
        expect(dialog._renderCalledWith).toBe(true)
    })
})

describe('FertigkeitDialog hooks', () => {
    let FertigkeitDialog
    let actor

    beforeEach(async () => {
        jest.resetModules()
        jest.clearAllMocks()
        setupSkillDialogGlobals()

        global.Roll = jest.fn().mockImplementation(() => ({
            total: 17,
            evaluate: jest.fn().mockResolvedValue({ _total: 17 }),
            dice: [
                {
                    results: [{ active: true, result: 15 }],
                },
            ],
            toMessage: jest.fn().mockResolvedValue({ id: 'chat-1' }),
        }))
        ;({ FertigkeitDialog } = await import('../dialogs/fertigkeit.js'))
        actor = createActor()
    })

    it('compares supernatural probe and talent components once per Zähigkeit roll', () => {
        const general = {
            name: 'Allgemeine Selbstbeherrschung',
            system: {
                ilarisSource: 'uebernatuerlich',
                ilarisModifiers: [
                    {
                        phase: 'roll',
                        target: 'probe',
                        value: '1',
                        selector: { fertigkeit: ['Selbstbeherrschung'] },
                    },
                ],
            },
        }
        const specific = {
            name: 'Zähigkeit',
            system: {
                ilarisSource: 'uebernatuerlich',
                ilarisModifiers: [
                    {
                        phase: 'roll',
                        target: 'talent',
                        value: '10',
                        selector: { talent: ['Zähigkeit'] },
                    },
                ],
            },
        }
        actor.allApplicableEffects = () => [general, specific]
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitName: 'Selbstbeherrschung',
            pw: 10,
        })
        const supernatural = dialog._getIlarisProbeResult('Zähigkeit')
        expect(supernatural.value).toBe(10)
        expect(supernatural.selected.map((entry) => entry.sourceName)).toEqual(['Zähigkeit'])
        expect(supernatural.suppressed.map((entry) => entry.sourceName)).toEqual([
            'Allgemeine Selbstbeherrschung',
        ])
        expect(dialog._getIlarisProbeResult('').value).toBe(1)

        general.system.ilarisSource = 'ordinary'
        const ordinary = dialog._getIlarisProbeResult('Zähigkeit')
        expect(ordinary.value).toBe(11)
        expect(ordinary.suppressed).toHaveLength(0)

        general.system.ilarisSource = 'uebernatuerlich'
        game.settings.get.mockImplementation((_namespace, key) =>
            key === 'supernaturalEffectStacking' ? 'foundry' : null,
        )
        expect(dialog._getIlarisProbeResult('Zähigkeit').value).toBe(11)
    })

    it('emits rendered and state hooks after the initial preview is built', async () => {
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Wahrnehmung',
            pw: 10,
        })
        dialog.element = createDialogElement(dialog.dialogId, { modifikator: '1' })

        await dialog._onRender({}, {})
        await dialog._initialPreviewPromise

        expect(Hooks.callAll).toHaveBeenCalledWith(
            'Ilaris.skillDialogStateChanged',
            dialog,
            expect.objectContaining({
                reason: 'render',
                diceFormula: '3d20dl1dh1',
                finalPW: 13,
                effectivePW: 10,
                label: 'Wahrnehmung',
            }),
        )
        expect(Hooks.callAll).toHaveBeenCalledWith(
            'Ilaris.skillDialogRendered',
            dialog,
            expect.objectContaining({ reason: 'render', finalPW: 13 }),
        )
    })

    it.each([
        ['-3', true, 10, false],
        ['-2', false, 10, false],
        ['-1', false, 14, true],
        ['0', false, 14, true],
    ])(
        'talent selection %s preserves its PW and conscious warning state',
        async (value, warning, pw, usesTalent) => {
            actor.items.get.mockReturnValue({ system: { pw: 10, pwt: 14 } })
            const dialog = new FertigkeitDialog(actor, {
                probeType: 'fertigkeit',
                fertigkeitKey: 'athletik-id',
                fertigkeitName: 'Athletik',
                pw: 10,
                talentList: { 0: 'Akrobatik' },
            })
            dialog.element = createDialogElement(dialog.dialogId, {
                includeTalentField: true,
                talentValue: value,
                hoheQualitaet: '2',
                modifikator: '3',
            })
            const state = dialog._calculateModifiers()
            expect(state).toEqual(
                expect.objectContaining({
                    noTalentSelected: warning,
                    effectivePW: pw,
                    usesTalent,
                    hoheQualitaet: 2,
                    hoheQualitaetMod: -8,
                    totalMod: -3,
                    finalPW: pw - 3,
                }),
            )
            await dialog._updateModifierDisplay()
            expect(dialog.element.querySelector('.talent-warning').hidden).toBe(!warning)
            expect(state.modLines.filter((line) => line.label === 'Hohe Qualität')).toEqual([
                { label: 'Hohe Qualität', value: -8 },
            ])
        },
    )

    it('uses named form data for quality exactly once in the submitted roll', async () => {
        const dialog = new FertigkeitDialog(actor, { probeType: 'simple', pw: 10 })
        dialog.element = createDialogElement(dialog.dialogId, {
            hoheQualitaet: '2',
            modifikator: '3',
            xd20: '0',
        })
        dialog.element.querySelector(`#hohequalitaet-${dialog.dialogId}`).value = '99'
        await dialog._executeRoll()
        expect(Hooks.call).toHaveBeenCalledWith(
            'Ilaris.preSkillRoll',
            dialog,
            expect.objectContaining({
                formula: '1d20 + 10 + 2 + -8 + 3',
                modifiers: expect.objectContaining({ hoheQualitaet: 2 }),
            }),
        )
    })

    it('uses PWT for a valid initial specific talent', () => {
        actor.items.get.mockReturnValue({ system: { pw: 10, pwt: 14 } })
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitKey: 'athletik-id',
            fertigkeitName: 'Athletik',
            pw: 10,
            talentList: { 0: 'Akrobatik' },
            initialTalent: 'Akrobatik',
        })
        dialog.element = createDialogElement(dialog.dialogId, {
            includeTalentField: true,
            talentValue: dialog.initialTalentKey,
        })

        expect(dialog._calculateModifiers()).toEqual(
            expect.objectContaining({
                effectivePW: 14,
                label: 'Athletik (Akrobatik)',
                usesTalent: true,
            }),
        )
    })

    it('uses PW but retains talent context for a named unpurchased talent', () => {
        actor.items.get.mockReturnValue({ system: { pw: 10, pwt: 14 } })
        actor.allApplicableEffects = () => [
            {
                name: 'Zähigkeitseffekt',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'talent',
                            value: '2',
                            selector: { talent: ['Zähigkeit'] },
                        },
                    ],
                },
            },
        ]
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitKey: 'athletik-id',
            fertigkeitName: 'Selbstbeherrschung',
            pw: 10,
            talentOptions: [{ name: 'Zähigkeit', owned: false }],
            initialTalent: 'Zähigkeit',
        })
        dialog.element = createDialogElement(dialog.dialogId, {
            includeTalentField: true,
            talentValue: dialog.initialTalentKey,
        })

        const state = dialog._calculateModifiers()
        expect(state).toEqual(
            expect.objectContaining({
                effectivePW: 10,
                label: 'Selbstbeherrschung (Zähigkeit)',
                usesTalent: true,
                usesPWT: false,
                finalPW: 14,
            }),
        )
        expect(dialog._buildSummaryContext(state).sections[0].rows[0].label).toBe('Basis PW')
        expect(dialog._buildStatePayload(state).usesTalent).toBe(true)
        expect(dialog._getTalentSelection()).toEqual(
            expect.objectContaining({ selectedName: 'Zähigkeit' }),
        )
    })

    it('uses PWT for purchased named talent in structured options', () => {
        actor.items.get.mockReturnValue({ system: { pw: 10, pwt: 14 } })
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitKey: 'athletik-id',
            fertigkeitName: 'Selbstbeherrschung',
            pw: 10,
            talentOptions: [{ name: 'Zähigkeit', owned: true }],
            initialTalent: 'Zähigkeit',
        })
        dialog.element = createDialogElement(dialog.dialogId, {
            includeTalentField: true,
            talentValue: dialog.initialTalentKey,
        })

        expect(dialog._calculateModifiers()).toEqual(
            expect.objectContaining({ effectivePW: 14, usesTalent: true, usesPWT: true }),
        )
    })

    it.each([
        ['owned named talent', '0', true, 10, 0],
        ['general talent', '-1', true, 10, 0],
        ['unowned named talent', '0', false, 0, 14],
        ['skill without talent', '-2', true, 0, 14],
    ])('keeps a zero value for %s', (_label, talentValue, owned, pw, pwt) => {
        actor.items.get.mockReturnValue({ system: { pw, pwt } })
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitKey: 'athletik-id',
            fertigkeitName: 'Selbstbeherrschung',
            pw: 10,
            talentOptions: [{ name: 'Zähigkeit', owned }],
        })
        dialog.element = createDialogElement(dialog.dialogId, {
            includeTalentField: true,
            talentValue,
        })

        expect(dialog._calculateModifiers().effectivePW).toBe(0)
    })

    it('does not allow the generic PWT choice without an owned talent', async () => {
        actor.items.get.mockReturnValue({ system: { pw: 10, pwt: 14 } })
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitKey: 'athletik-id',
            fertigkeitName: 'Selbstbeherrschung',
            pw: 10,
            talentOptions: [{ name: 'Zähigkeit', owned: false }],
        })
        dialog.element = createDialogElement(dialog.dialogId, {
            includeTalentField: true,
            talentValue: '-1',
        })

        const context = await dialog._prepareContext({})
        expect(context.hasOwnedTalents).toBe(false)
        expect(dialog._calculateModifiers()).toEqual(
            expect.objectContaining({ effectivePW: 10, usesTalent: false }),
        )
        expect(dialog._getTalentSelection().selectedName).toBeNull()
    })

    it('uses PW when the requested initial talent is unavailable', () => {
        actor.items.get.mockReturnValue({ system: { pw: 10, pwt: 14 } })
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitKey: 'athletik-id',
            fertigkeitName: 'Athletik',
            pw: 10,
            talentList: { 0: 'Laufen' },
            initialTalent: 'Akrobatik',
        })
        dialog.element = createDialogElement(dialog.dialogId, {
            includeTalentField: true,
            talentValue: dialog.initialTalentKey,
        })

        expect(dialog._calculateModifiers()).toEqual(
            expect.objectContaining({
                effectivePW: 10,
                label: 'Athletik',
                usesTalent: false,
            }),
        )
    })

    it('allows a resistance check to explicitly start without a talent', () => {
        actor.items.get.mockReturnValue({ system: { pw: 10, pwt: 14 } })
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitKey: 'athletik-id',
            fertigkeitName: 'Athletik',
            pw: 10,
            talentList: { 0: 'Akrobatik' },
            initialTalentKey: '-2',
        })
        dialog.element = createDialogElement(dialog.dialogId, {
            includeTalentField: true,
            talentValue: dialog.initialTalentKey,
        })

        expect(dialog.initialTalentKey).toBe('-2')
        expect(dialog._calculateModifiers()).toEqual(
            expect.objectContaining({ effectivePW: 10, label: 'Athletik', usesTalent: false }),
        )
    })

    it('applies semantic attribute modifiers only to matching probes and honors social-duel selectors', () => {
        actor.allApplicableEffects = () => [
            {
                name: 'Attributo GE',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'ge',
                            value: '2',
                        },
                    ],
                },
            },
            {
                name: 'Rededuell',
                system: {
                    ilarisSource: 'ordinary',
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'probe',
                            value: '3',
                            selector: { situation: ['sozialesDuell'] },
                        },
                    ],
                },
            },
            {
                name: 'Schwaches Attributo GE',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'ge',
                            value: '1',
                        },
                    ],
                },
            },
        ]
        const geDialog = new FertigkeitDialog(actor, {
            probeType: 'attribut',
            fertigkeitName: 'GE',
            pw: 10,
            attributeTargets: ['GE'],
            situation: 'sozialesDuell',
        })
        geDialog.element = createDialogElement(geDialog.dialogId, {
            situation: 'sozialesDuell',
        })

        const kkDialog = new FertigkeitDialog(actor, {
            probeType: 'attribut',
            fertigkeitName: 'KK',
            pw: 10,
            attributeTargets: ['KK'],
        })
        kkDialog.element = createDialogElement(kkDialog.dialogId)

        expect(geDialog._calculateModifiers()).toEqual(
            expect.objectContaining({ totalMod: 7, finalPW: 17 }),
        )
        expect(kkDialog._calculateModifiers()).toEqual(
            expect.objectContaining({ totalMod: 2, finalPW: 12 }),
        )

        const summary = geDialog._buildSummaryContext(geDialog._calculateModifiers())
        expect(summary.sections[0].rows).toEqual(
            expect.arrayContaining([expect.objectContaining({ label: 'Ilaris: Attributo GE' })]),
        )
        expect(summary.sections[0].rows).not.toEqual(
            expect.arrayContaining([
                expect.objectContaining({ label: 'Ilaris: Schwaches Attributo GE' }),
            ]),
        )
        expect(summary.sections[0].suppression.entries).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ sourceName: 'Schwaches Attributo GE' }),
            ]),
        )
    })

    it('distinguishes direct attribute checks from attribute-based skill checks', () => {
        actor.system.abgeleitete.globalermod = 0
        actor.allApplicableEffects = () => [
            {
                name: 'Attributo MU',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'mu',
                            value: '+2',
                            selector: { probeKind: 'attribut' },
                        },
                        {
                            phase: 'roll',
                            target: 'probe',
                            value: '+1',
                            selector: { probeKind: 'fertigkeit', attribute: ['MU'] },
                        },
                    ],
                },
            },
        ]
        const direct = new FertigkeitDialog(actor, {
            probeType: 'attribut',
            fertigkeitName: 'MU',
            pw: 10,
            attributeTargets: ['MU'],
        })
        direct.element = createDialogElement(direct.dialogId)

        const relatedSkill = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitName: 'Selbstbeherrschung',
            pw: 10,
            attributeTargets: ['MU', 'KO', 'KK'],
        })
        relatedSkill.element = createDialogElement(relatedSkill.dialogId)

        const unrelatedSkill = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitName: 'Schleichen',
            pw: 10,
            attributeTargets: ['GE', 'FF'],
        })
        unrelatedSkill.element = createDialogElement(unrelatedSkill.dialogId)

        expect(direct._calculateModifiers()).toEqual(
            expect.objectContaining({ totalMod: 2, finalPW: 12 }),
        )
        expect(relatedSkill._calculateModifiers()).toEqual(
            expect.objectContaining({ totalMod: 1, finalPW: 11 }),
        )
        expect(unrelatedSkill._calculateModifiers()).toEqual(
            expect.objectContaining({ totalMod: 0, finalPW: 10 }),
        )
    })

    it('expands a waited social duel so general and specific Vorteil effects both apply', async () => {
        actor.allApplicableEffects = () => [
            {
                name: 'Eindrucksvoll I',
                parent: { type: 'vorteil' },
                system: {
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'probe',
                            value: '2',
                            selector: { situation: ['sozialesDuell'] },
                        },
                    ],
                },
            },
            {
                name: 'Bedächtig',
                parent: { type: 'vorteil' },
                system: {
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'probe',
                            value: '4',
                            selector: { situation: ['sozialesDuellAbwartend'] },
                        },
                    ],
                },
            },
        ]
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Überreden',
            pw: 10,
            situation: 'sozialesDuellAbwartend',
        })
        dialog.element = createDialogElement(dialog.dialogId, {
            situation: 'sozialesDuellAbwartend',
        })

        expect(dialog._calculateModifiers()).toEqual(
            expect.objectContaining({ totalMod: 8, finalPW: 18 }),
        )

        const context = await dialog._prepareContext({})
        expect(context.situationOptions).toEqual(
            expect.arrayContaining([expect.objectContaining({ id: 'sozialesDuellAbwartend' })]),
        )
    })

    it('applies Corpofrigo only to movement-labelled Athletik rolls', () => {
        actor.allApplicableEffects = () => [
            {
                name: 'Corpofrigo Kälteschock',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'probe',
                            value: '-4',
                            selector: {
                                fertigkeit: ['Athletik'],
                                situation: ['bewegung'],
                            },
                        },
                    ],
                },
            },
        ]
        const movement = new FertigkeitDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Athletik',
            pw: 10,
        })
        movement.element = createDialogElement(movement.dialogId, { situation: 'bewegung' })
        const ordinaryAthletics = new FertigkeitDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Athletik',
            pw: 10,
        })
        ordinaryAthletics.element = createDialogElement(ordinaryAthletics.dialogId)
        const movementElsewhere = new FertigkeitDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Klettern',
            pw: 10,
        })
        movementElsewhere.element = createDialogElement(movementElsewhere.dialogId, {
            situation: 'bewegung',
        })

        expect(movement._calculateModifiers()).toEqual(
            expect.objectContaining({ totalMod: -2, finalPW: 8 }),
        )
        expect(ordinaryAthletics._calculateModifiers()).toEqual(
            expect.objectContaining({ totalMod: 2, finalPW: 12 }),
        )
        expect(movementElsewhere._calculateModifiers()).toEqual(
            expect.objectContaining({ totalMod: 2, finalPW: 12 }),
        )
    })

    it('prepares the computed summary context for summaries-only rerenders', async () => {
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Wahrnehmung',
            pw: 10,
        })
        dialog.element = createDialogElement(dialog.dialogId, { modifikator: '1' })

        const statePayload = await dialog._updateModifierDisplay('change')

        expect(dialog._renderCalledWith).toEqual({ parts: ['summaries'] })
        expect(dialog._preparedPartContexts.summaries.summary).toEqual(dialog.summary)
        expect(dialog._preparedPartContexts.summaries.summary).toEqual(
            expect.objectContaining({
                title: 'Würfelaktionen:',
                isEmpty: false,
                isError: false,
                sections: [
                    expect.objectContaining({
                        action: 'previewClick',
                        heading: '🎲 Wahrnehmung: 3W20 (Median)+13',
                        rows: expect.arrayContaining([
                            expect.objectContaining({
                                label: 'Basis PW',
                                value: '10',
                            }),
                            expect.objectContaining({
                                label: 'Status (Wunden/Furcht)',
                                value: '+2',
                            }),
                            expect.objectContaining({
                                label: 'Modifikator',
                                value: '+1',
                            }),
                        ]),
                        totalRow: expect.objectContaining({
                            text: 'Addierte Modifikatoren: +3',
                        }),
                    }),
                ],
            }),
        )
        expect(statePayload).toEqual(
            expect.objectContaining({
                reason: 'change',
                finalPW: 13,
                totalMod: 3,
            }),
        )
    })

    it('stops the roll when the pre-roll hook cancels it', async () => {
        Hooks.call.mockImplementation((hookName) => {
            if (hookName === 'Ilaris.preSkillRoll') return false
            return true
        })

        const dialog = new FertigkeitDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Wahrnehmung',
            pw: 10,
        })
        dialog.element = createDialogElement(dialog.dialogId, { schips: '1', modifikator: '1' })

        await dialog._executeRoll()

        expect(Roll).not.toHaveBeenCalled()
        expect(actor.update).not.toHaveBeenCalled()
        expect(Hooks.call).toHaveBeenCalledWith(
            'Ilaris.preSkillRoll',
            dialog,
            expect.objectContaining({
                formula: '4d20dl2dh1 + 10 + 2 + 0 + 1',
                schips: expect.objectContaining({ applied: true }),
            }),
        )
    })

    it('emits schips and post-roll hooks with a structured payload', async () => {
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'simple',
            fertigkeitName: 'Wahrnehmung',
            pw: 10,
        })
        dialog.element = createDialogElement(dialog.dialogId, { schips: '1', modifikator: '1' })

        await dialog._executeRoll()

        expect(Hooks.call).toHaveBeenCalledWith(
            'Ilaris.preSkillSchipsConsumption',
            dialog,
            expect.objectContaining({
                amount: 1,
                remainingBefore: 2,
                remainingAfter: 1,
            }),
        )
        expect(actor.update).toHaveBeenCalledWith({ 'system.schips.schips_stern': 1 })
        expect(Hooks.callAll).toHaveBeenCalledWith(
            'Ilaris.postSkillSchipsConsumption',
            dialog,
            expect.objectContaining({ amount: 1, remainingAfter: 1 }),
        )
        expect(Hooks.callAll).toHaveBeenCalledWith(
            'Ilaris.postSkillRoll',
            dialog,
            expect.objectContaining({
                formula: '4d20dl2dh1 + 10 + 2 + 0 + 1',
                total: 17,
                success: false,
                schipsConsumed: true,
                chatMessage: { id: 'chat-1' },
            }),
        )
    })

    it('publishes declared physical exertion only for physical skills', () => {
        const dialog = new FertigkeitDialog(actor, {
            probeType: 'fertigkeit',
            fertigkeitName: 'Athletik',
            skillCategory: 'koerperlich',
            pw: 10,
        })
        dialog.element = createDialogElement(dialog.dialogId, {
            situation: 'koerperlicheAnstrengung',
        })

        expect(dialog._buildStatePayload(dialog._calculateModifiers())).toEqual(
            expect.objectContaining({
                skillCategory: 'koerperlich',
                physicalExertion: true,
            }),
        )
    })
})
