describe('UebernatuerlichDialog summary context', () => {
    let UebernatuerlichDialog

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
                xd20_choice: {},
                schips_choice: {},
                trefferzonen: {},
                distance_choice: {},
            },
            Dice: { rollModes: {} },
        }
        const module = await import('../dialogs/uebernatuerlich.js')
        UebernatuerlichDialog = module.UebernatuerlichDialog
    })

    beforeEach(() => {
        jest.clearAllMocks()
        game.settings.get.mockReturnValue(false)
    })

    function createDialog(system = {}, options = {}) {
        const actor = {
            type: 'held',
            system: {
                abgeleitete: { globalermod: -1, asp_stern: 9, kap_stern: 7 },
                schips: { schips_stern: 0 },
            },
            vorteil: {
                kampf: [],
                magie: [],
            },
            uebernatuerlich: {
                zauber: [],
            },
            getEnergyState(key) {
                const paths = {
                    asp: 'system.abgeleitete.asp_stern',
                    kap: 'system.abgeleitete.kap_stern',
                    gup: 'system.abgeleitete.gup_stern',
                }
                const currentPath = paths[key]
                return { current: foundry.utils.getProperty(this, currentPath), currentPath }
            },
        }

        const item = {
            name: 'Ignifaxius',
            type: 'zauber',
            system: {
                pw: 15,
                kosten: '8',
                schwierigkeit: 'variabel',
                manoever: {},
                ...system,
            },
        }

        return new UebernatuerlichDialog(actor, item, options)
    }

    it('preselects a valid group default and preserves an explicit dialog choice', () => {
        const system = {
            spellModificationGroups: [
                { id: 'attribute', label: 'Attribut', required: true, defaultFormId: 'mu' },
            ],
            spellModifications: [
                { id: 'mu', name: 'MU', group: 'attribute' },
                { id: 'kl', name: 'KL', group: 'attribute' },
            ],
        }
        const dialog = createDialog(system)
        expect(dialog.selectedSpellModificationIds).toEqual(['mu'])
        expect(
            dialog
                ._getSpellModificationTemplateContext()
                .spellModificationGroups[0].forms.map(({ id, selected }) => ({ id, selected })),
        ).toEqual([
            { id: 'mu', selected: true },
            { id: 'kl', selected: false },
        ])

        dialog.element = {
            querySelectorAll: () => [{ value: 'kl' }],
        }
        dialog._updateSpellModificationSelection()
        expect(dialog.selectedSpellModificationIds).toEqual(['kl'])
        expect(
            dialog
                ._getSpellModificationTemplateContext()
                .spellModificationGroups[0].forms.map(({ id, selected }) => ({ id, selected })),
        ).toEqual([
            { id: 'mu', selected: false },
            { id: 'kl', selected: true },
        ])
        expect(dialog.item.system).not.toHaveProperty('selectedSpellModificationIds')

        const resumed = createDialog(system, { selectedSpellModificationIds: ['kl'] })
        expect(resumed.selectedSpellModificationIds).toEqual(['kl'])
    })

    it('does not infer a choice for a required group without a valid default', () => {
        const dialog = createDialog({
            spellModificationGroups: [{ id: 'attribute', label: 'Attribut', required: true }],
            spellModifications: [{ id: 'mu', name: 'MU', group: 'attribute' }],
        })

        expect(dialog.selectedSpellModificationIds).toEqual([])
        expect(dialog.getEffectiveSpellModificationContext().valid).toBe(false)
    })

    it('builds template-ready talent and energy summary data', () => {
        const dialog = createDialog()
        dialog.mod_at = -3
        dialog.mod_energy = 6
        dialog.text_at = 'Mächtige Magie +2\n'
        dialog.text_energy = 'Kosten sparen -2 Energie\n'

        const summary = dialog.getSummaryContext({ basePW: 15 }, -1, 0, '3d20dl1dh1')

        expect(summary.sections).toHaveLength(2)
        expect(summary.sections[0]).toMatchObject({
            action: 'angreifen',
            heading: '🔮 Zauber: 3W20 (Median)+11',
        })
        expect(summary.sections[1]).toMatchObject({
            heading: '⚡ Energiekosten: 6 Energie',
            showDivider: true,
        })
        expect(summary.sections[1].footerRows).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ label: 'Verfügbar', value: '9 Energie' }),
                expect.objectContaining({ label: 'Verbleibend', value: '3 Energie' }),
            ]),
        )
        expect(summary.sections[1].actionButtons).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ action: 'energieErfolg' }),
                expect.objectContaining({ action: 'energieMisserfolg' }),
            ]),
        )
    })

    it('keeps MR guidance visible when target automation is disabled without gating the manual roll', () => {
        const dialog = createDialog()
        dialog.item.system.magicResistance = { enabled: true }
        dialog.spellModificationContext = null
        expect(dialog._getMagicResistanceTemplateContext()).toEqual(
            expect.objectContaining({
                enabled: true,
                status: 'manual',
                message: expect.stringContaining('MR des Ziels + 1W20'),
            }),
        )
        expect(dialog._isAutomaticMagicResistance()).toBe(false)
        expect(dialog._isMagicResistancePending()).toBe(false)
    })

    it('resolves selected session-only Vorteil conditions for the supernatural probe', () => {
        const dialog = createDialog()
        dialog.actor.allApplicableEffects = () => [
            {
                name: 'Passender Ort',
                parent: { type: 'vorteil' },
                system: {
                    ilarisModifiers: [
                        {
                            phase: 'roll',
                            target: 'probe',
                            value: '2',
                            selector: { situation: ['passenderOrt'] },
                        },
                    ],
                },
            },
        ]
        dialog.ilarisSituationSelection = ['passenderOrt']

        const result = dialog.getIlarisModifierResult('probe')

        expect(result.value).toBe(2)
        dialog.ilarisProbeResult = result
        const summary = dialog.getTalentSummaryContext(15, -1, 0, '3d20dl1dh1')
        expect(summary.rows).toEqual(
            expect.arrayContaining([expect.objectContaining({ label: 'Ilaris: Passender Ort' })]),
        )
    })

    it('keeps selected supernatural conditions in dialog state only', () => {
        const dialog = createDialog()
        dialog.actor.update = jest.fn()
        dialog.item.update = jest.fn()
        dialog.ilarisSituationControls = { boolean: [], exclusive: [] }
        dialog.element = {
            querySelectorAll: jest.fn(() => [{ value: 'passenderOrt' }]),
            querySelector: jest.fn(() => null),
        }

        dialog._updateIlarisSituationSelection()

        expect(dialog.ilarisSituationSelection).toEqual(['passenderOrt'])
        expect(dialog.actor.update).not.toHaveBeenCalled()
        expect(dialog.item.update).not.toHaveBeenCalled()
    })
})
