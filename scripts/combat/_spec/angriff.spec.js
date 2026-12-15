describe('AngriffDialog summary context', () => {
    let AngriffDialog

    beforeAll(async () => {
        global.foundry.applications.api = {
            ApplicationV2: class ApplicationV2 {
                static DEFAULT_OPTIONS = { actions: {} }

                constructor(options = {}) {
                    this.options = options
                }

                async _prepareContext() {
                    return {}
                }

                async _onRender() {}

                async render() {
                    return this
                }
            },
            HandlebarsApplicationMixin: (BaseApplication) => class extends BaseApplication {},
        }

        global.ChatMessage = {
            getSpeaker: jest.fn(() => ({ actor: 'test-actor' })),
        }

        global.Hooks = {
            call: jest.fn(),
        }

        global.CONFIG = {
            ILARIS: {
                lcht_choice: {},
                schips_choice: {},
                trefferzonen: {},
                distance_choice: {},
            },
            Dice: { rollModes: {} },
        }

        const module = await import('../dialogs/angriff.js')
        AngriffDialog = module.AngriffDialog
    })

    beforeEach(() => {
        jest.clearAllMocks()
        game.settings.get.mockReturnValue(false)
        game.user = { isGM: true }
    })

    function createDialog(options = {}) {
        const actor = {
            type: 'held',
            system: {
                abgeleitete: { globalermod: -2 },
                modifikatoren: { nahkampfmod: 1, verteidigungmod: 2 },
                schips: { schips_stern: 0 },
            },
            vorteil: { kampf: [] },
        }

        const item = {
            name: 'Schwert',
            system: {
                at: 14,
                vt: 13,
                manoverausgleich: {},
                manoever: {
                    km_gzsl: { selected: '0' },
                    vlof: { offensiver_kampfstil: false },
                },
                computed: {},
            },
            actor,
            getTp: jest.fn(() => '1W6+4'),
        }

        return new AngriffDialog(actor, item, options)
    }

    it('uses current effects for a future preview while preserving an explicit in-flight snapshot', () => {
        const dialog = createDialog()
        dialog.armedAttackContext = {
            attackType: 'melee',
            effects: [
                {
                    sourceName: 'Klingenfunke',
                    source: 'uebernatuerlich',
                    attackBonus: 4,
                },
            ],
        }
        dialog.actor.appliedEffects = [
            {
                id: 'armed-effect',
                name: 'Klingenfunke',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisArmedCombat: {
                        scope: 'melee',
                        attackBonus: 4,
                        remainingCharges: 0,
                    },
                },
            },
        ]

        expect(dialog.getIlarisModifierResult('at').value).toBe(0)
        expect(dialog.getIlarisModifierResult('at', dialog.armedAttackContext).value).toBe(4)
    })

    it('applies selected situations only to matching combat actions and preserves damage selection for an attack', () => {
        const dialog = createDialog()
        dialog.actor.allApplicableEffects = () => [
            {
                name: 'Segen',
                system: {
                    ilarisSource: 'ordinary',
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'at',
                            value: '2',
                            selector: { situation: ['sozialesDuell'] },
                        },
                        {
                            phase: 'roll',
                            target: 'damage',
                            value: '1W6',
                            selector: { situation: ['sozialesDuell'] },
                        },
                    ],
                },
            },
        ]

        expect(dialog.getCombatSituationControls(['at', 'damage']).boolean).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'sozialesDuell',
                    detail: expect.stringContaining('AT +2 (Segen 2)'),
                }),
            ]),
        )
        expect(dialog.getIlarisModifierResult('at').value).toBe(0)
        dialog.combatSituationSelection = ['sozialesDuell']
        expect(dialog.getIlarisModifierResult('at').value).toBe(2)
        expect(dialog.getIlarisModifierResult('vt').value).toBe(0)
        dialog.startArmedAttackResolution()
        dialog.combatSituationSelection = []
        expect(dialog.getIlarisModifierResult('damage').diceFormulas).toEqual(['1W6'])
        expect(dialog.getDamageRollFormula()).toContain('+1d6')
        expect(dialog.getDamageSummaryContext().rows).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    label: 'Schaden beim nächsten Angriff',
                    value: '1W6+4',
                }),
            ]),
        )
        expect(dialog.getIlarisModifierResult('at').value).toBe(0)
    })

    it('uses the unified melee modifier ledger for the preview total and suppressed rows', () => {
        const dialog = createDialog()
        dialog.actor.appliedEffects = [
            {
                id: 'armed-snapshot',
                name: 'Klingenfunke',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisArmedCombat: {
                        scope: 'melee',
                        attackBonus: 2,
                        remainingCharges: 1,
                    },
                },
            },
        ]
        dialog.actor.allApplicableEffects = () => [
            {
                name: 'Starker Segen',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisModifiers: [{ phase: 'roll', target: 'at', value: '4' }],
                },
            },
        ]

        const attack = dialog.getAttackSummaryContext(14, 0, 0, '1d20')

        expect(attack.heading).toContain('1W20+18')
        expect(attack.rows).toEqual(
            expect.arrayContaining([expect.objectContaining({ label: 'Ilaris: Starker Segen' })]),
        )
        expect(attack.suppression.entries).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ sourceName: 'Klingenfunke', value: '2' }),
            ]),
        )
        expect(attack.rows.filter((row) => row.label.includes('Klingenfunke'))).toHaveLength(0)
    })

    it('builds attack, defense, and damage sections for the summaries template', () => {
        const dialog = createDialog()
        dialog.mod_at = -3
        dialog.mod_vt = 2
        dialog.mod_dm = 1
        dialog.vt_abzuege_mod = -1
        dialog.text_at = 'Sturmangriff +4\n'
        dialog.text_vt = 'Volle Defensive +4\n'
        dialog.text_dm = 'Wuchtschlag +1\n'
        dialog.schaden = '1W6+4'

        const summary = dialog.getSummaryContext({ baseAT: 14, baseVT: 13 }, -2, 1, '1d20')

        expect(summary.sections).toHaveLength(3)
        expect(summary.sections[0]).toMatchObject({
            action: 'angreifen',
            heading: '🗡️ Angriff: 1W20+10',
        })
        expect(summary.sections[1]).toMatchObject({
            action: 'verteidigen',
            heading: '🛡️ Verteidigung: 1W20+16',
        })
        expect(summary.sections[2]).toMatchObject({
            action: 'schaden',
            heading: '🩸 Schaden: 1W6+4 +1',
        })
    })

    it('starts melee damage routing from the selected weapon prepared damage type', async () => {
        const dialog = createDialog()
        dialog.item.system.schadenstyp = 'MAGISCH'
        dialog.item.system.manoever = {
            kbak: { selected: false },
            vlof: { selected: false },
            vldf: { selected: false },
            pssl: { selected: false },
            rwdf: { selected: false },
            rkaz: { selected: false },
            lcht: { selected: '0', angepasst: 0 },
        }
        dialog.item.manoever = []
        dialog.applyCommonDamageLogic = jest.fn(async (context) => context)

        await dialog.updateManoeverMods()

        expect(dialog.applyCommonDamageLogic).toHaveBeenCalledWith(
            expect.objectContaining({ damageType: 'MAGISCH' }),
        )
        expect(dialog.damageType).toBe('MAGISCH')
    })

    it('disables attack and damage summary actions in defense mode without riposte', () => {
        const dialog = createDialog({ isDefenseMode: true })

        const summary = dialog.getSummaryContext({ baseAT: 14, baseVT: 13 }, 0, 0, '1d20')

        expect(summary.sections[0].action).toBeNull()
        expect(summary.sections[0].headingClass).toBe('disabled')
        expect(summary.sections[2].action).toBeNull()
        expect(summary.sections[2].headingClass).toBe('disabled')
        expect(summary.sections[1].action).toBe('verteidigen')
    })

    it('disables damage summary actions when no damage formula exists', () => {
        const dialog = createDialog()
        dialog.item.getTp.mockReturnValue('')
        dialog.schaden = ''

        const damageSummary = dialog.getDamageSummaryContext()

        expect(damageSummary.action).toBeNull()
        expect(damageSummary.heading).toBe('🩸 Schaden: Kein Schadenwert')
        expect(damageSummary.headingClass).toBe('disabled')
        expect(damageSummary.rows[0].value).toBe('Nicht gesetzt')
    })

    it('shows applied effect sources while keeping suppressed components in a disclosure ledger', () => {
        const dialog = createDialog()
        dialog.actor.allApplicableEffects = () => [
            {
                name: 'Mirakel',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'at',
                            value: '4',
                        },
                        {
                            phase: 'roll',
                            target: 'damage',
                            value: '3',
                        },
                        {
                            phase: 'roll',
                            target: 'vt',
                            value: '3',
                        },
                    ],
                },
            },
            {
                name: 'Attributo',
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'at',
                            value: '2',
                        },
                        {
                            phase: 'roll',
                            target: 'waffenschaden',
                            value: '2',
                        },
                    ],
                },
            },
        ]

        const summary = dialog.getSummaryContext({ baseAT: 14, baseVT: 13 }, 0, 0, '1d20')
        const attack = summary.sections[0]
        const defense = summary.sections[1]
        const damage = summary.sections[2]

        expect(attack.heading).toContain('1W20+18')
        expect(attack.rows).toEqual(
            expect.arrayContaining([expect.objectContaining({ label: 'Ilaris: Mirakel' })]),
        )
        expect(attack.suppression.entries).toEqual(
            expect.arrayContaining([expect.objectContaining({ sourceName: 'Attributo' })]),
        )
        expect(defense.rows).toEqual(
            expect.arrayContaining([expect.objectContaining({ label: 'Ilaris: Mirakel' })]),
        )
        expect(damage.heading).toContain('+3')
        expect(damage.suppression.entries).toEqual(
            expect.arrayContaining([expect.objectContaining({ sourceName: 'Attributo' })]),
        )
    })

    it('dispatches a selected confirmed-hit maneuver only to the resolved defender', async () => {
        global.game.user = { isGM: true }
        const attacker = { id: 'attacker', uuid: 'Actor.attacker', system: {} }
        const defender = { id: 'defender', name: 'Defender', effects: [], system: {} }
        global.game.actors = { get: jest.fn((id) => (id === 'defender' ? defender : null)) }
        global.ActiveEffect.createDocuments = jest.fn().mockResolvedValue([])

        const dialog = Object.create(AngriffDialog.prototype)
        dialog.item = {
            manoever: [
                {
                    id: 'niederwerfen',
                    uuid: 'Compendium.Ilaris.manover.Item.niederwerfen',
                    name: 'Niederwerfen',
                    inputValue: { field: 'CHECKBOX', value: true },
                    system: {
                        preEffects: [
                            {
                                activation: 'onConfirmedHit',
                                baseDuration: 1,
                                changes: [
                                    {
                                        key: 'system.modifikatoren.nahkampfmod',
                                        type: 'add',
                                        value: '-4',
                                    },
                                ],
                            },
                        ],
                    },
                },
            ],
        }

        await dialog._dispatchManeuverPreEffects(
            dialog._selectedManeuverPreEffects(),
            'onConfirmedHit',
            defender,
            attacker,
        )

        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    name: 'Niederwerfen',
                    flags: {
                        ilaris: expect.objectContaining({
                            sourceType: 'maneuver',
                            sourceActorUuid: 'Actor.attacker',
                        }),
                    },
                }),
            ],
            { parent: defender },
        )
    })

    it.each([
        ['failed', 12, {}, {}, 'onConfirmedHit'],
        ['successful', 20, {}, {}, 'onSuccessfulDefense'],
        ['critical attack', 20, { crit: true }, {}, 'onConfirmedHit'],
        ['fumbled attack', 12, { fumble: true }, {}, 'onSuccessfulDefense'],
        ['critical defense', 12, {}, { crit: true }, 'onSuccessfulDefense'],
        ['fumbled defense', 20, {}, { fumble: true }, 'onConfirmedHit'],
    ])(
        'passes a confirmed %s defense outcome to maneuver effects',
        async (_outcome, defenseTotal, attackFlags, defenseFlags, activation) => {
            global.game.user = { isGM: true }
            const attacker = { id: 'attacker', name: 'Attacker' }
            const defender = { id: 'defender', name: 'Defender' }
            const dialog = Object.create(AngriffDialog.prototype)
            dialog.actor = defender
            dialog.attackingActor = attacker
            dialog.item = { manoever: [] }
            dialog.attackRoll = {
                success: false,
                roll: { total: 18 },
                ilarisManeuverPreEffects: [{ id: 'niederwerfen' }],
                ...attackFlags,
            }
            dialog.lastDefenseRoll = {
                success: false,
                actor: defender,
                roll: { total: defenseTotal },
                ...defenseFlags,
            }
            dialog._dispatchManeuverPreEffects = jest.fn()
            dialog.updateModifierDisplay = jest.fn()
            global.ChatMessage.create = jest.fn().mockResolvedValue(undefined)
            global.CONST = { CHAT_MESSAGE_STYLES: { OTHER: 0 } }

            await dialog.resolveAttackVsDefense()

            expect(dialog._dispatchManeuverPreEffects).toHaveBeenCalledWith(
                expect.anything(),
                activation,
                activation === 'onSuccessfulDefense' ? attacker : defender,
                activation === 'onSuccessfulDefense' ? defender : attacker,
                expect.objectContaining({
                    success: true,
                    roll: { total: activation === 'onConfirmedHit' ? 18 : defenseTotal },
                }),
            )
            expect(dialog._dispatchManeuverPreEffects).toHaveBeenCalledTimes(1)
        },
    )

    it('dispatches a selected successful-defense maneuver only to the attacker', async () => {
        global.game.user = { isGM: true }
        const defender = { id: 'defender', uuid: 'Actor.defender', system: {} }
        const attacker = { id: 'attacker', name: 'Attacker', effects: [], system: {} }
        global.game.actors = { get: jest.fn((id) => (id === 'attacker' ? attacker : null)) }
        global.ActiveEffect.createDocuments = jest.fn().mockResolvedValue([])

        const dialog = Object.create(AngriffDialog.prototype)
        dialog.item = {
            uuid: 'Actor.defender.Item.weapon',
            manoever: [
                {
                    id: 'binden',
                    uuid: 'Compendium.Ilaris.manover.Item.bind',
                    name: 'Binden',
                    inputValue: { field: 'NUMBER', value: 2 },
                    system: {
                        preEffects: [
                            {
                                activation: 'onSuccessfulDefense',
                                baseDuration: 1,
                                ilarisModifiers: [
                                    {
                                        target: 'vt',
                                        value: '-1',
                                        scaleWithInput: true,
                                    },
                                ],
                            },
                        ],
                    },
                },
            ],
        }

        await dialog._dispatchManeuverPreEffects(
            dialog._selectedManeuverPreEffects(),
            'onSuccessfulDefense',
            attacker,
            defender,
        )

        const effect = global.ActiveEffect.createDocuments.mock.calls[0][0][0]
        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledTimes(1)
        expect(effect.system.ilarisModifiers).toEqual([
            expect.objectContaining({ target: 'vt', value: '-2' }),
        ])
        expect(effect.flags.ilaris.sourceActorUuid).toBe('Actor.defender')
        expect(global.ActiveEffect.createDocuments.mock.calls[0][1]).toEqual({ parent: attacker })
    })

    it('routes a successful-defense effect through the GM when the defender cannot edit the attacker', async () => {
        const defender = { id: 'defender', uuid: 'Actor.defender', system: {} }
        const attacker = {
            id: 'attacker',
            uuid: 'Actor.attacker',
            canUserModify: jest.fn(() => false),
        }
        global.game.user = { id: 'defender-user', isGM: false }
        global.game.socket = { emit: jest.fn() }
        global.ActiveEffect.createDocuments = jest.fn()

        const dialog = Object.create(AngriffDialog.prototype)
        dialog.lastDefenseMessageId = 'defense-message'
        dialog.item = {
            manoever: [
                {
                    id: 'binden',
                    uuid: 'Compendium.Ilaris.manover.Item.bind',
                    name: 'Binden',
                    inputValue: { field: 'NUMBER', value: 2 },
                    applicationId: 'application-1',
                    system: {
                        preEffects: [{ activation: 'onSuccessfulDefense', baseDuration: 1 }],
                    },
                },
            ],
        }

        await dialog._dispatchManeuverPreEffects(
            dialog._selectedManeuverPreEffects(),
            'onSuccessfulDefense',
            attacker,
            defender,
            { success: true, roll: { total: 18 } },
        )

        expect(global.game.socket.emit).toHaveBeenCalledWith('system.Ilaris', {
            type: 'applyManeuverDefenseEffect',
            data: { defenseMessageId: 'defense-message' },
        })
        expect(global.ActiveEffect.createDocuments).not.toHaveBeenCalled()
    })

    it.each([
        ['onConfirmedHit', 18],
        ['onSuccessfulDefense', 16],
    ])(
        'preserves the %s maneuver roll total for a resistance prompt',
        async (activation, total) => {
            global.game.user = { isGM: true }
            const sourceActor = { id: 'source', uuid: 'Actor.source', system: {} }
            const targetActor = { id: 'target', name: 'Target', effects: [], system: {} }
            global.game.actors = { get: jest.fn((id) => (id === 'target' ? targetActor : null)) }
            global.game.users = [{ id: 'gm-id', active: true, isGM: true }]
            global.ChatMessage.create = jest.fn().mockResolvedValue(undefined)

            const dialog = Object.create(AngriffDialog.prototype)
            dialog.item = {
                manoever: [
                    {
                        id: 'resist-test',
                        uuid: 'Item.resist-test',
                        name: 'Resistance test',
                        inputValue: { field: 'CHECKBOX', value: true },
                        system: {
                            preEffects: [
                                {
                                    activation,
                                    baseDuration: 0,
                                    changes: [],
                                    avoidTest: {
                                        enabled: true,
                                        attribut: 'KK',
                                        resistDifficultySource: 'triggeringRoll',
                                    },
                                },
                            ],
                        },
                    },
                ],
            }

            await dialog._dispatchManeuverPreEffects(
                dialog._selectedManeuverPreEffects(),
                activation,
                targetActor,
                sourceActor,
                { success: true, roll: { total } },
            )

            const content = global.ChatMessage.create.mock.calls[0][0].content
            const serialized = content.match(/data-pre-effect-data="([^"]+)"/)[1]
            expect(JSON.parse(decodeURIComponent(serialized))).toMatchObject({
                triggeringRollTotal: total,
            })
        },
    )

    it('does not materialize the same maneuver application twice', async () => {
        global.game.user = { isGM: true }
        const attacker = { id: 'attacker', uuid: 'Actor.attacker', system: {} }
        const defender = { id: 'defender', name: 'Defender', effects: [], system: {} }
        global.game.actors = { get: jest.fn(() => defender) }
        global.ActiveEffect.createDocuments = jest.fn(async ([data]) => {
            defender.effects.push({ id: 'created', ...data })
        })
        const dialog = Object.create(AngriffDialog.prototype)
        dialog.item = {
            manoever: [
                {
                    id: 'test',
                    uuid: 'Item.test',
                    name: 'Test',
                    inputValue: { field: 'CHECKBOX', value: true },
                    system: {
                        preEffects: [
                            {
                                activation: 'onConfirmedHit',
                                baseDuration: 1,
                                changes: [{ key: 'system.test', type: 'add', value: '1' }],
                            },
                        ],
                    },
                },
            ],
        }
        const snapshot = dialog._selectedManeuverPreEffects()

        await dialog._dispatchManeuverPreEffects(snapshot, 'onConfirmedHit', defender, attacker)
        await dialog._dispatchManeuverPreEffects(snapshot, 'onConfirmedHit', defender, attacker)

        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledTimes(1)
    })
})
