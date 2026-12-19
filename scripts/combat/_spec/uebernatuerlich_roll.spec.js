import { jest } from '@jest/globals'
import { resolveBallisticDefenseOutcome } from '../ballistic-spell-resolution.js'

describe('UebernatuerlichDialog roll execution', () => {
    let UebernatuerlichDialog
    let mockRoll

    beforeAll(async () => {
        global.foundry.applications.api = {
            ApplicationV2: class ApplicationV2 {
                constructor(options = {}) {
                    this.options = options
                }

                async _prepareContext() {
                    return {}
                }

                async _onRender() {}

                render() {}
            },
            HandlebarsApplicationMixin: (Base) => class extends Base {},
        }
        ;({ UebernatuerlichDialog } = await import('../dialogs/uebernatuerlich.js'))
    })

    beforeEach(() => {
        jest.clearAllMocks()
        global.foundry.utils.randomID = jest.fn(() => 'zone-request-id')
        global.foundry.utils.escapeHTML = (value) =>
            String(value).replaceAll('<', '&lt;').replaceAll('>', '&gt;')

        mockRoll = {
            evaluate: jest.fn().mockResolvedValue({ _total: 20 }),
            dice: [{ results: [{ active: true, result: 20 }] }],
            toMessage: jest.fn().mockResolvedValue({ id: 'cast-message' }),
        }

        global.Roll = jest.fn().mockImplementation(() => mockRoll)
        global.ChatMessage = {
            getSpeaker: jest.fn().mockReturnValue({ alias: 'Caster' }),
            create: jest.fn().mockResolvedValue({}),
            getWhisperRecipients: jest.fn().mockReturnValue(['GM']),
        }
        global.game = {
            settings: {
                get: jest.fn().mockImplementation((scope, key) => {
                    if (scope === 'core' && key === 'rollMode') return 'roll'
                    return false
                }),
            },
            user: {
                id: 'user-id',
                targets: new Set(),
            },
        }
        global.CONFIG = {
            ILARIS: {},
            Dice: { rollModes: {} },
        }
        global.ui = {
            notifications: {
                error: jest.fn(),
                warn: jest.fn(),
            },
        }
    })

    test('reads armed inputs from Foundry ObjectField data without crashing the casting dialog', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.getEffectiveSpellModificationContext = () => ({
            preEffects: {
                0: {
                    armedCombat: {
                        inputs: {
                            0: { key: 'previousHits', min: 0, max: 8 },
                        },
                    },
                },
            },
        })

        expect(dialog._getArmedInputs()).toEqual([{ key: 'previousHits', min: 0, max: 8 }])
    })

    test('copies the current creature picker UUID into the successful-cast pre-effect snapshot', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.summonCreatureSelections = new Map([
            [0, { uuid: 'Compendium.Ilaris.kreaturen.Actor.Ib9MNRQ9ySd6ah7b' }],
        ])
        const preEffects = [{ summonCreature: { enabled: true, selectedCreatureUuid: '' } }]

        expect(dialog._getPreEffectsForExecution(preEffects)).toEqual([
            {
                summonCreature: {
                    enabled: true,
                    selectedCreatureUuid: 'Compendium.Ilaris.kreaturen.Actor.Ib9MNRQ9ySd6ah7b',
                },
            },
        ])
        expect(preEffects[0].summonCreature.selectedCreatureUuid).toBe('')
    })

    test('charges once and posts one rolled card with outcome and actual cost', async () => {
        const actor = {
            type: 'held',
            system: {
                modifikatoren: {},
                abgeleitete: { asp_stern: 12 },
                schips: { schips_stern: 0 },
            },
            vorteil: {
                kampf: [],
                magie: [],
                karma: [],
            },
            update: jest.fn().mockResolvedValue({}),
            getActiveTokens: jest.fn().mockReturnValue([]),
        }
        const item = {
            name: 'Feuerball',
            type: 'zauber',
            system: {
                pw: 5,
                schwierigkeit: '15',
                kosten: '4',
                manoever: {},
            },
            setManoevers: jest.fn().mockResolvedValue(),
        }

        const dialog = new UebernatuerlichDialog(actor, item)
        dialog.text_at = 'Zaubermod: +2'
        dialog.text_energy = 'Kosten sparen: -1'
        dialog.mod_at = 0
        dialog.fumble_val = 1
        dialog.dialogId = 'test-dialog'
        dialog.element = {
            querySelector: jest.fn().mockImplementation((selector) => {
                if (selector === 'input[name="xd20"]:checked') {
                    return { value: '0' }
                }
                return null
            }),
        }
        dialog.manoeverAuswaehlen = jest.fn().mockResolvedValue()
        dialog.updateManoeverMods = jest.fn().mockResolvedValue()
        dialog.updateStatusMods = jest.fn(() => {
            dialog.at_abzuege_mod = 0
        })
        dialog.initializeEnergyValues = jest.fn().mockResolvedValue()
        dialog.applyEnergyCost = jest.fn().mockResolvedValue({ cost: 3, costModifier: 2 })
        dialog.updateManoeverMods.mockImplementation(async () => {
            dialog.maechtigeMagieQs = 2
            dialog.maneuverDurationBonus = 3
        })
        dialog.refreshActorData = jest.fn().mockImplementation(async () => {
            dialog.maechtigeMagieQs = 0
            dialog.maneuverDurationBonus = 0
        })
        dialog._resolveSuccessfulSpellEffects = jest.fn().mockResolvedValue()

        await dialog._angreifenKlick()

        expect(mockRoll.toMessage).toHaveBeenCalledWith(
            expect.objectContaining({
                speaker: { alias: 'Caster' },
                flavor: '<h3>Kritischer Erfolg</h3>',
                flags: { Ilaris: { spellCast: expect.objectContaining({ success: true }) } },
            }),
            { messageMode: false },
        )
        expect(dialog.applyEnergyCost).toHaveBeenCalledWith(true, true, { postChat: false })
        expect(dialog.applyEnergyCost.mock.invocationCallOrder[0]).toBeLessThan(
            mockRoll.toMessage.mock.invocationCallOrder[0],
        )
        expect(foundry.applications.handlebars.renderTemplate).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({ energyCost: { cost: 3, costModifier: 2 } }),
        )
        expect(ChatMessage.create).not.toHaveBeenCalled()
        expect(dialog.castMessageId).toBe('cast-message')
        expect(Hooks.callAll).toHaveBeenCalledWith(
            'Ilaris.postAngriff',
            expect.objectContaining({ success: true }),
            dialog,
        )
        expect(dialog._resolveSuccessfulSpellEffects).toHaveBeenCalledWith(
            expect.any(Object),
            expect.objectContaining({ singleActorTarget: false }),
        )
        expect(dialog.maechtigeMagieQs).toBe(2)
        expect(dialog.maneuverDurationBonus).toBe(3)

        dialog._resolveSuccessfulSpellEffects.mockClear()
        mockRoll.toMessage.mockClear()
        dialog.applyEnergyCost.mockRejectedValueOnce(new Error('update unavailable'))
        const updateLog = jest.spyOn(console, 'error').mockImplementation(() => {})
        try {
            await dialog._angreifenKlick()
            expect(mockRoll.toMessage).not.toHaveBeenCalled()
            expect(dialog._resolveSuccessfulSpellEffects).not.toHaveBeenCalled()
            expect(ui.notifications.error).toHaveBeenCalledWith(
                expect.stringContaining('nicht abgerechnet'),
            )
        } finally {
            updateLog.mockRestore()
        }

        // A failed post after charging must not apply effects or charge again on retry.
        dialog.applyEnergyCost.mockClear()
        dialog._resolveSuccessfulSpellEffects.mockClear()
        mockRoll.toMessage.mockRejectedValueOnce(new Error('chat unavailable'))
        const log = jest.spyOn(console, 'error').mockImplementation(() => {})
        try {
            await dialog._angreifenKlick()
            expect(dialog.applyEnergyCost).toHaveBeenCalledTimes(1)
            expect(dialog._resolveSuccessfulSpellEffects).not.toHaveBeenCalled()
            expect(ui.notifications.error).toHaveBeenCalledWith(
                expect.stringContaining('Energiekosten wurden abgerechnet'),
            )
            await dialog._angreifenKlick()
            expect(dialog.applyEnergyCost).toHaveBeenCalledTimes(1)
        } finally {
            log.mockRestore()
        }
    })

    test('calculates and applies reduced failed liturgy costs without posting a separate card', async () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = {
            type: 'held',
            vorteil: { karma: [{ name: 'Liturgische Sorgfalt' }], magie: [] },
            system: { misc: { selected_uebernatuerlicher_stil: 'ohne' } },
            misc: { uebernatuerliche_stile_list: [] },
            update: jest.fn().mockResolvedValue({}),
        }
        dialog.item = { type: 'liturgie', system: { kosten: '8' } }
        dialog.getEffectiveSpellProfile = () => ({ cost: 8 })
        dialog.currentEnergy = 12
        dialog.energyPath = 'system.abgeleitete.kap_stern'
        await expect(dialog.applyEnergyCost(false, false, { postChat: false })).resolves.toEqual({
            success: false,
            cost: 2,
            costModifier: 4,
        })
        expect(dialog.actor.update).toHaveBeenCalledTimes(1)
        expect(dialog.actor.update).toHaveBeenCalledWith({ 'system.abgeleitete.kap_stern': 10 })
        expect(ChatMessage.create).not.toHaveBeenCalled()
    })

    test('holds an automatic MR cast until the selected target supplies its D20', async () => {
        const targetActor = {
            id: 'target',
            uuid: 'Actor.target',
            name: 'Ziel',
            type: 'held',
            system: { abgeleitete: { mr: 8 } },
        }
        global.game.settings.get.mockImplementation((scope, key) => {
            if (scope === 'Ilaris' && key === 'useTargetSelection') return true
            return false
        })
        global.game.actors = { get: jest.fn().mockReturnValue(targetActor) }
        global.canvas = { tokens: { get: jest.fn().mockReturnValue(null) } }

        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.item = { system: { schwierigkeit: 'Magieresistenz' } }
        dialog.selectedActors = [{ actorId: 'target' }]
        dialog.magicResistanceChallenge = null
        dialog.getEffectiveSpellProfile = () => ({
            difficulty: 0,
            magicResistance: { enabled: true },
        })

        expect(dialog._getMagicResistanceTemplateContext()).toMatchObject({
            status: 'pending',
            targetName: 'Ziel',
            magicResistance: 8,
        })
        expect(dialog._getCastingDifficulty()).toBeNull()
        expect(dialog._isMagicResistancePending()).toBe(true)

        dialog._isMagicResistancePending = jest.fn().mockReturnValue(true)
        await dialog._angreifenKlick()
        expect(ui.notifications.warn).toHaveBeenCalledWith(
            'Fordere zuerst den W20 für die Magieresistenz an.',
        )
        expect(mockRoll.toMessage).not.toHaveBeenCalled()

        dialog.magicResistanceChallenge = {
            targetActorUuid: targetActor.uuid,
            magicResistance: 8,
            d20: 13,
            difficulty: 21,
        }
        dialog._isMagicResistancePending = UebernatuerlichDialog.prototype._isMagicResistancePending
        expect(dialog._getCastingDifficulty()).toBe(21)
        expect(dialog._getMagicResistanceTemplateContext()).toMatchObject({
            status: 'resolved',
            d20: 13,
            difficulty: 21,
        })
    })

    test('keeps selected spell forms dialog-local and resolves their effective profile', () => {
        const item = {
            name: 'Attributo',
            type: 'zauber',
            system: {
                schwierigkeit: '12',
                kosten: '4',
                ziel: 'Selbst',
                reichweite: 'Beruehrung',
                wirkungsdauer: '1 Stunde',
                spellModificationGroups: [{ id: 'attribute', required: true }],
                spellModifications: [
                    {
                        id: 'ff',
                        name: 'FF',
                        group: 'attribute',
                        profile: { difficulty: -2, cost: { mode: 'set', value: 8 } },
                    },
                ],
            },
            setManoevers: jest.fn(),
        }
        const actor = {
            type: 'held',
            vorteil: { magie: [], karma: [], allgemein: [], zaubertraditionen: [] },
        }
        const dialog = new UebernatuerlichDialog(actor, item)
        dialog.selectedSpellModificationIds = ['ff']
        dialog.spellModificationContext = null

        expect(dialog.getEffectiveSpellProfile()).toMatchObject({ difficulty: 10, cost: 8 })
        expect(dialog.getEffectiveSpellProfileText()).toContain('Zaubermodifikation: FF')
        expect(item.system).not.toHaveProperty('selectedSpellModificationIds')
    })

    test('does not render a selectable creature source for a fixed creature summon', async () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.summonCreatureSelections = new Map()
        dialog.getEffectiveSpellModificationContext = () => ({
            preEffects: [
                {
                    summonCreature: {
                        enabled: true,
                        sourceUuid: 'Compendium.Ilaris.kreaturen.Actor.Kraehenschwarm1',
                    },
                },
            ],
        })

        await expect(dialog._getSummonCreatureSelectors()).resolves.toEqual([])
        expect(dialog.summonCreatureSelections.size).toBe(0)
    })

    test('prepares a dependent creature selector and replaces the effective spell profile', async () => {
        global.game.settings.get.mockImplementation((scope, key) => {
            if (scope === 'Ilaris' && key === 'kreaturenPacks') return '["Ilaris.kreaturen"]'
            return false
        })
        global.game.packs = new Map([
            [
                'Ilaris.kreaturen',
                {
                    collection: 'Ilaris.kreaturen',
                    metadata: { type: 'Actor', label: 'Kreaturen' },
                    index: [
                        {
                            _id: 'azzitai',
                            name: 'Azzitai',
                            type: 'kreatur',
                            system: {
                                kreaturentyp: 'daemon',
                                summoningDifficulty: 16,
                                summoningCost: 6,
                            },
                        },
                    ],
                },
            ],
        ])
        const context = {
            profile: { difficulty: 12, cost: 4 },
            preEffects: [{ summonCreature: { enabled: true, kreaturentypen: ['daemon'] } }],
        }
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.summonCreatureSelections = new Map()
        dialog.spellModificationContext = context
        dialog.getEffectiveSpellModificationContext = () => context

        await expect(dialog._getSummonCreatureSelectors()).resolves.toEqual([
            expect.objectContaining({
                index: 0,
                kreaturentyp: 'daemon',
                selectedUuid: 'Compendium.Ilaris.kreaturen.Actor.azzitai',
            }),
        ])
        expect(context.preEffects[0].summonCreature.selectedCreatureUuid).toBe(
            'Compendium.Ilaris.kreaturen.Actor.azzitai',
        )
        expect(dialog.getEffectiveSpellProfile()).toMatchObject({ difficulty: 16, cost: 6 })
    })

    test('applies a ballistic spell to its selected target without requiring a caster token after an undefended outcome', async () => {
        global.game.user = { id: 'caster-user', targets: new Set() }
        global.foundry.utils.randomID = jest
            .fn()
            .mockReturnValueOnce('defended-target')
            .mockReturnValueOnce('undefended-target')
            .mockReturnValueOnce('removed-target')
        global.game.actors = new Map([['target', { id: 'target' }]])
        global.canvas = {
            tokens: {
                get: jest.fn().mockReturnValue({ center: { x: 200, y: 100 }, document: {} }),
            },
        }
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { id: 'caster' }
        dialog.item = { name: 'Ignifaxius' }
        dialog.speaker = {}
        dialog.armedInputValues = {}
        dialog.getSelectedSpellModificationId = () => ''
        dialog.getEffectiveSpellModificationContext = () => ({
            profile: { ballistic: { enabled: true } },
            preEffects: [{ instant: true }],
        })
        dialog._postBallisticOutcome = jest.fn().mockResolvedValue()
        dialog._applyBallisticPreEffects = jest.fn().mockResolvedValue()
        const target = { actorId: 'target', tokenId: 'target-token', name: 'Ziel' }

        const defendedRoll = dialog.createBallisticTargetRoll({ success: true }, target)
        await resolveBallisticDefenseOutcome({
            ...defendedRoll.ilarisBallisticSpell,
            defended: true,
        })
        expect(dialog._applyBallisticPreEffects).not.toHaveBeenCalled()

        const undefendedRoll = dialog.createBallisticTargetRoll({ success: true }, target)
        await resolveBallisticDefenseOutcome({
            ...undefendedRoll.ilarisBallisticSpell,
            defended: false,
        })
        expect(dialog._applyBallisticPreEffects).toHaveBeenCalledWith(
            expect.objectContaining({ success: true }),
            expect.objectContaining({ targets: [target], applicationId: 'undefended-target' }),
        )

        const removedRoll = dialog.createBallisticTargetRoll({ success: true }, target)
        global.canvas.tokens.get.mockReturnValue(null)
        await resolveBallisticDefenseOutcome({
            ...removedRoll.ilarisBallisticSpell,
            defended: false,
        })
        expect(dialog._applyBallisticPreEffects).toHaveBeenCalledTimes(1)
        expect(dialog._postBallisticOutcome).toHaveBeenCalledTimes(2)
        expect(ui.notifications.warn).toHaveBeenCalledWith(expect.stringContaining('nicht mehr'))
    })

    test('associates an explicitly selected aimed hit zone with the target defense roll', () => {
        global.CONFIG.ILARIS.trefferzonen = { 6: 'Kopf' }
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { id: 'caster' }
        dialog.item = { name: 'Ignifaxius' }
        dialog.selectedSpellModificationIds = ['gezielter-strahl']
        dialog.aimedHitZoneSelection = '6'
        dialog.getSelectedSpellModificationId = () => 'gezielter-strahl'
        dialog.getEffectiveSpellModificationContext = () => ({
            profile: { ballistic: { enabled: true }, aimedHitZone: { enabled: true } },
            preEffects: [],
        })
        const roll = dialog.createBallisticTargetRoll(
            { success: true },
            {
                actorId: 'target-actor',
                tokenId: 'target-token',
                name: 'Ziel',
            },
        )

        expect(roll.ilarisBallisticSpell).toMatchObject({
            targetActorId: 'target-actor',
            targetTokenId: 'target-token',
            hitZone: { value: '6', label: 'Kopf' },
        })
    })

    test.each(['instant', 'persistent'])(
        'offers separate defenses to the geometric occupants of a %s ballistic zone before resistance',
        async (lifecycle) => {
            global.window = {}
            global.CONST = {
                DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 },
                CHAT_MESSAGE_STYLES: { OTHER: 0 },
            }
            let nextId = 0
            foundry.utils.randomID = () => String(++nextId)
            game.user = { id: 'gm', active: true, isGM: true }
            game.users = [game.user]
            game.settings.get.mockReturnValue(true)
            const makeToken = (id) => ({
                id,
                actorLink: false,
                actor: { id: 'shared-actor', name: id, items: [], testUserPermission: () => true },
                testInsideRegion: () => id !== 'outside',
            })
            const tokens = ['caster', 'defends', 'declines', 'outside'].map(makeToken)
            const scene = {
                id: 'scene',
                createEmbeddedDocuments: async (_type, [data]) => [
                    { ...data, id: 'persistent-zone', update: jest.fn() },
                ],
            }
            global.canvas = {
                scene,
                tokens: { placeables: tokens, get: (id) => tokens.find((t) => t.id === id) },
            }
            scene.tokens = canvas.tokens
            game.scenes = { get: () => scene }
            CONFIG.Region = { documentClass: class {} }
            const preEffects = [
                { avoidTest: { enabled: true, attribut: 'KK', resistDifficulty: 16 } },
            ]
            const dialog = Object.create(UebernatuerlichDialog.prototype)
            Object.assign(dialog, {
                actor: { id: 'caster', uuid: 'Actor.caster' },
                item: { name: 'Aeolitus', uuid: 'Actor.caster.Item.spell' },
                castMessageId: 'cast',
                selectedActors: [],
                summonCreatureSelections: new Map(),
                zonePlacement: { regionData: {} },
                zoneCasterTokenId: 'caster',
                _getZoneDraftRegionData: () => ({}),
                updateModifierDisplay: jest.fn(),
                _discardZoneDraft: jest.fn(),
                getSelectedSpellModificationId: () => '',
                getEffectiveSpellModificationContext: () => ({
                    preEffects,
                    profile: { ballistic: { enabled: true } },
                    zone: { lifecycle, duration: { remaining: 3, originalValue: 3 } },
                }),
            })
            foundry.utils.fromUuid = async (uuid) =>
                uuid === dialog.item.uuid ? dialog.item : dialog.actor
            const processor = await import('../../effects/pre-effects/pre-effects-processor.js')
            const apply = jest.spyOn(processor, 'applyPreEffects').mockResolvedValue(undefined)
            try {
                await dialog._resolveSuccessfulSpellEffects({ success: true, roll: { total: 18 } })
                expect(apply).not.toHaveBeenCalled()
                const prompts = ChatMessage.create.mock.calls.map(([message]) => message)
                expect(prompts).toHaveLength(2)
                const outcomes = prompts.map((message) => {
                    const encoded = message.content.match(/data-roll-result='([^']+)'/)[1]
                    const result = JSON.parse(decodeURIComponent(encoded))
                    expect(result.roll.total).toBe(18)
                    return result.ilarisBallisticSpell
                })
                expect(outcomes.map((entry) => entry.targetTokenId)).toEqual([
                    'defends',
                    'declines',
                ])
                await resolveBallisticDefenseOutcome({ ...outcomes[0], defended: true })
                expect(apply).not.toHaveBeenCalled()
                const declined = { ...outcomes[1], defended: false }
                await Promise.all([
                    resolveBallisticDefenseOutcome(declined),
                    resolveBallisticDefenseOutcome(declined),
                ])
                expect(apply).toHaveBeenCalledTimes(1)
                expect(apply.mock.calls[0][3]).toMatchObject({
                    preEffects,
                    targets: [{ tokenId: 'declines', actorLink: false }],
                    ...(lifecycle === 'persistent' ? { zoneRegionId: 'persistent-zone' } : {}),
                })
            } finally {
                apply.mockRestore()
            }
        },
    )

    test('rejects a missing required spell-form choice before mutating maneuver state', async () => {
        const item = {
            name: 'Attributo',
            type: 'zauber',
            system: {
                spellModificationGroups: [{ id: 'attribute', label: 'Attribut', required: true }],
                spellModifications: [{ id: 'ff', group: 'attribute' }],
            },
            setManoevers: jest.fn(),
        }
        const actor = {
            type: 'held',
            vorteil: { magie: [], karma: [], allgemein: [], zaubertraditionen: [] },
        }
        const dialog = new UebernatuerlichDialog(actor, item)
        dialog.element = { querySelectorAll: jest.fn(() => []) }

        await expect(dialog.manoeverAuswaehlen()).resolves.toBe(false)
        expect(ui.notifications.error).toHaveBeenCalledWith(expect.stringContaining('genau eine'))
    })

    test('requires manual handling for substitute energy on a bound enchantment', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { type: 'held', system: { abgeleitete: { asp_stern: 10 } } }
        dialog.getEffectiveSpellModificationContext = () => ({
            preEffects: [
                {
                    itemTarget: {
                        enabled: true,
                        boundResourceCost: { enabled: true, resource: 'gasp', amount: 4 },
                    },
                },
            ],
        })
        dialog.blutmagie = { value: 1 }
        dialog.verbotene_pforten = { activated: false }
        expect(dialog._validateItemBindingEnergy()).toBe(false)
        expect(ui.notifications.error).toHaveBeenCalledWith(expect.stringContaining('manuell'))
        dialog.blutmagie.value = 0
        dialog.verbotene_pforten.activated = true
        expect(dialog._validateItemBindingEnergy()).toBe(false)
        dialog.verbotene_pforten.activated = false
        expect(dialog._validateItemBindingEnergy()).toBe(true)
    })

    test('includes selected form rules text in the cast summary', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.item = {
            system: { ziel: 'Selbst', reichweite: 'BerÃ¼hrung', wirkungsdauer: 'sofort' },
        }
        dialog.getEffectiveSpellModificationContext = () => ({
            selectedForms: [
                {
                    name: 'Zauber aufheben',
                    description: 'Die Aufhebung wird durch Spielleitung und Spieler verwaltet.',
                },
            ],
            profile: {
                target: 'Zauber',
                range: '8 Schritt',
                duration: 'augenblicklich',
                permanentCost: 'Halbe Basiskosten des Zielzaubers',
            },
        })

        expect(dialog.getEffectiveSpellProfileText()).toContain(
            'Die Aufhebung wird durch Spielleitung und Spieler verwaltet.',
        )
    })

    test('requires a placed zone only when target automation and a zone profile are both active', async () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.getEffectiveSpellModificationContext = () => ({ zone: { shape: 'cone' } })
        dialog.zonePlacement = null

        global.game.settings.get.mockReturnValue(true)
        expect(dialog._isZonePlacementMissing()).toBe(true)
        await expect(dialog._requireZonePlacement()).resolves.toBe(false)
        expect(ui.notifications.warn).toHaveBeenCalledWith('Platziere zuerst die Zone.')

        global.game.settings.get.mockReturnValue(false)
        expect(dialog._isZonePlacementMissing()).toBe(false)
        await expect(dialog._requireZonePlacement()).resolves.toBe(true)
    })

    test('does not require placement for a selected non-zone spell form', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.getEffectiveSpellModificationContext = () => ({ zone: null })
        dialog.zonePlacement = null
        global.game.settings.get.mockReturnValue(true)

        expect(dialog._hasZonePlacementRequirement()).toBe(false)
        expect(dialog._isZonePlacementMissing()).toBe(false)
    })

    test('requires one live recipient for an effective single-actor target profile', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { id: 'caster' }
        dialog.selectedActors = []
        dialog.getEffectiveSpellModificationContext = () => ({
            profile: { target: 'Einzelperson' },
            zone: null,
        })
        global.game.settings.get.mockReturnValue(true)
        global.game.actors = { get: jest.fn(() => null) }
        const sceneTokens = new Map()
        global.game.scenes = {
            get: jest.fn(() => ({ tokens: sceneTokens })),
        }

        expect(dialog._resolveCastRecipient()).toMatchObject({ valid: false })
        dialog.selectedActors = [{ actorId: 'stale-target', tokenId: 'gone' }]
        expect(dialog._resolveCastRecipient()).toMatchObject({ valid: false })
        dialog.selectedActors = [{ actorId: 'first' }, { actorId: 'second' }]
        expect(dialog._resolveCastRecipient()).toMatchObject({ valid: false })

        const actor = { id: 'selected-actor' }
        global.game.actors.get.mockReturnValue(actor)
        sceneTokens.set('selected-token', { actor, actorLink: true })
        const selection = { actorId: actor.id, tokenId: 'selected-token', sceneId: 'scene-id' }
        dialog.selectedActors = [selection]
        expect(dialog._resolveCastRecipient()).toEqual({
            valid: true,
            singleActorTarget: true,
            targetingMode: 'automatic',
            targets: [selection],
        })
    })

    test('keeps self spells on the caster despite unrelated selections and disabled targeting', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { id: 'caster' }
        dialog.selectedActors = [{ actorId: 'unrelated' }]
        dialog.getEffectiveSpellModificationContext = () => ({
            profile: { target: 'selbst' },
            zone: null,
        })
        global.game.settings.get.mockReturnValue(false)

        expect(dialog._resolveCastRecipient()).toEqual({
            valid: true,
            singleActorTarget: true,
            targetingMode: 'self',
            targets: [{ actorId: 'caster', isCasterTarget: true }],
        })
    })

    test('uses the selected form target profile instead of the base spell target', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { id: 'caster' }
        dialog.selectedActors = []
        dialog.item = {
            system: {
                ziel: 'Einzelperson',
                spellModifications: [
                    {
                        id: 'self-form',
                        name: 'Selbstform',
                        profile: { target: 'selbst' },
                    },
                ],
            },
        }
        dialog.selectedSpellModificationIds = ['self-form']
        dialog.spellModificationContext = null
        dialog.summonCreatureSelections = new Map()
        global.game.settings.get.mockReturnValue(true)

        expect(dialog._resolveCastRecipient()).toMatchObject({
            valid: true,
            targetingMode: 'self',
        })
    })

    test('preserves the synthetic caster token for self and manual resolution', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        const token = { id: 'caster-token', actor: { id: 'caster' }, parent: { id: 'scene' } }
        dialog.actor = {
            id: 'caster',
            isToken: true,
            token,
            getActiveTokens: jest.fn(),
        }

        expect(dialog._getCasterTargetReference()).toEqual({
            actorId: 'caster',
            tokenId: 'caster-token',
            sceneId: 'scene',
            actorLink: false,
            isCasterTarget: true,
        })
        expect(dialog.actor.getActiveTokens).not.toHaveBeenCalled()
    })

    test('leaves externally targeted spells manual when automation is disabled', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { id: 'caster' }
        dialog.selectedActors = [{ actorId: 'unrelated' }]
        dialog.getEffectiveSpellModificationContext = () => ({
            profile: { target: 'Einzelwesen' },
            zone: null,
        })
        global.game.settings.get.mockReturnValue(false)

        expect(dialog._resolveCastRecipient()).toEqual({
            valid: true,
            singleActorTarget: true,
            targetingMode: 'manual',
            targets: [{ actorId: 'caster', isCasterTarget: true }],
        })
    })

    test('does not treat a placed Zone profile as a selected single recipient', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { id: 'caster' }
        dialog.selectedActors = []
        dialog.zonePlacement = null
        dialog.getEffectiveSpellModificationContext = () => ({
            profile: { target: 'Einzelwesen' },
            zone: { shape: 'cone' },
        })
        global.game.settings.get.mockReturnValue(true)

        expect(dialog._resolveCastRecipient()).toMatchObject({
            valid: true,
            singleActorTarget: false,
        })
    })

    test('keeps item-only Einzelobjekt forms on the existing owned-item selector', () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { id: 'caster' }
        dialog.selectedActors = []
        dialog.getEffectiveSpellModificationContext = () => ({
            profile: { target: 'Einzelobjekt', ballistic: { enabled: false } },
            zone: null,
            preEffects: [{ itemTarget: { enabled: true } }],
        })
        global.game.settings.get.mockReturnValue(true)

        expect(dialog._resolveCastRecipient()).toMatchObject({
            valid: true,
            singleActorTarget: false,
        })
    })

    test('uses the confirmed wall geometry from the Scene when the GM casts successfully', async () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        const shapes = [
            { type: 'rectangle', x: 500, y: 600, width: 400, height: 100, rotation: 45 },
        ]
        const draft = {
            id: 'draft-wall',
            flags: {
                Ilaris: {
                    zoneDraft: { draftId: 'draft-wall', ownerUserId: 'gm', dialogId: 'cast' },
                },
            },
            toObject: () => ({ _id: 'draft-wall', shapes, flags: { Ilaris: { zoneDraft: {} } } }),
        }
        const scene = {
            regions: new Map([[draft.id, draft]]),
            createEmbeddedDocuments: jest.fn(async () => [
                { tokens: new Set(), update: jest.fn() },
            ]),
        }
        global.canvas = { scene }
        global.game.users = [{ id: 'gm', active: true, isGM: true }]
        global.game.user = game.users[0]
        global.game.settings.get.mockReturnValue(true)
        Object.assign(dialog, {
            actor: { uuid: 'Actor.caster' },
            item: { uuid: 'Actor.caster.Item.wall', system: {} },
            dialogId: 'cast',
            zonePlacement: { draftId: draft.id, regionData: { shapes: [{ x: 100, y: 100 }] } },
            getEffectiveSpellModificationContext: () => ({
                profile: {},
                zone: {
                    lifecycle: 'persistent',
                    duration: { source: 'fixed', remaining: 3 },
                    trigger: { triggerOnCreate: false },
                },
                preEffects: [],
            }),
            _getPreEffectsForExecution: () => [],
            getSelectedSpellModificationId: () => '',
            _discardZoneDraft: jest.fn(),
        })

        await dialog._resolveSuccessfulSpellEffects({ success: true })

        expect(scene.createEmbeddedDocuments).toHaveBeenCalledWith('Region', [
            expect.objectContaining({ shapes }),
        ])
        const source = scene.createEmbeddedDocuments.mock.calls[0][1][0]
        expect(source._id).toBeUndefined()
        expect(source.flags.Ilaris.zoneDraft).toBeUndefined()
    })

    test('cleans up a player-owned draft through the authenticated caster update', async () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.actor = { update: jest.fn() }
        dialog.item = { uuid: 'Actor.caster.Item.spell' }
        dialog.zonePlacement = { draftId: 'zone-draft' }
        dialog.dialogId = 'zone-dialog'
        dialog.zoneCasterTokenId = 'caster-token'
        global.canvas = { scene: { id: 'scene-id' } }
        global.game.user = { id: 'player-id', isGM: false }

        await expect(dialog._discardZoneDraft()).resolves.toBe(true)

        expect(dialog.actor.update).toHaveBeenCalledWith({
            'flags.Ilaris.gmSpellRequest': {
                requestId: expect.any(String),
                type: 'deleteZoneDraft',
                data: {
                    sceneId: 'scene-id',
                    draftId: 'zone-draft',
                    ownerUserId: 'player-id',
                    dialogId: 'zone-dialog',
                    spellUuid: dialog.item.uuid,
                },
            },
        })
        expect(dialog.zonePlacement).toBeNull()
        expect(dialog.zoneCasterTokenId).toBe('')
    })

    test('deletes a GM zone draft only once when casting and closing overlap', async () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.zonePlacement = { draftId: 'zone-draft' }
        dialog.dialogId = 'zone-dialog'
        dialog.zoneCasterTokenId = 'caster-token'
        global.game.user = { id: 'gm-id', isGM: true }
        global.game.users = [{ id: 'gm-id', active: true, isGM: true }]
        let finishDeletion
        const deletion = new Promise((resolve) => {
            finishDeletion = resolve
        })
        const draft = {
            id: 'zone-draft',
            flags: {
                Ilaris: {
                    zoneDraft: {
                        ownerUserId: 'gm-id',
                        dialogId: 'zone-dialog',
                        draftId: 'zone-draft',
                    },
                },
            },
            delete: jest.fn(() => deletion),
        }
        const regions = [draft]
        regions.get = (id) => regions.find((region) => region.id === id)
        global.canvas = { scene: { id: 'scene-id', regions } }

        const castCleanup = dialog._discardZoneDraft()
        const closeCleanup = dialog._discardZoneDraft()
        expect(draft.delete).toHaveBeenCalledTimes(1)
        finishDeletion()
        await expect(Promise.all([castCleanup, closeCleanup])).resolves.toEqual([true, true])
        expect(draft.delete).toHaveBeenCalledTimes(1)
        expect(dialog.zonePlacement).toBeNull()
    })

    test('discards a prior draft and reports when a zone caster token is unavailable', async () => {
        const dialog = Object.create(UebernatuerlichDialog.prototype)
        dialog.manoeverAuswaehlen = jest.fn().mockResolvedValue(true)
        dialog.updateManoeverMods = jest.fn().mockResolvedValue()
        dialog._discardZoneDraft = jest.fn().mockResolvedValue(true)
        dialog.getEffectiveSpellModificationContext = () => ({ zone: { shape: 'cone' } })
        global.game.settings.get.mockReturnValue(true)
        global.canvas = { scene: { id: 'scene-id' }, tokens: { placeables: [] } }

        await dialog._placeZone()

        expect(dialog._discardZoneDraft).toHaveBeenCalledTimes(1)
        expect(ui.notifications.error).toHaveBeenCalledWith(
            'Zonenplatzierung benötigt eine aktive Szene und einen Zauberer-Token.',
        )
    })
})
