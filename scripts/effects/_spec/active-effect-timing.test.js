/**
 * Tests for IlarisActiveEffect owner-scoped turn timing.
 *
 * Covers:
 * - isExpiryEvent guard (returns false for ownerTurns effects, delegates for others)
 * - updateDuration delegation keeps the Foundry v14 registry valid
 * - IlarisActiveEffectConfig._getIlarisTimingData defaults
 * - Regression: DoT effects are unaffected by the timing guards
 */

let IlarisActiveEffect
let IlarisActiveEffectConfig

beforeAll(async () => {
    // Minimal ActiveEffect base mock — tracks super calls
    global.ActiveEffect = class ActiveEffect {
        constructor() {
            this.system = {}
            this._isExpiryCalled = false
            this._updateDurationCalled = false
        }

        isExpiryEvent(_event, _context) {
            this._isExpiryCalled = true
            return true
        }

        updateDuration(_context) {
            this._updateDurationCalled = true
        }

        shouldApplyChange(_change, _options) {
            return true
        }
    }

    const mockBaseConfig = class ActiveEffectConfig {
        static PARTS = {
            header: {},
            tabs: {},
            details: {},
            duration: {},
            changes: {},
            footer: {},
        }

        static TABS = {
            sheet: {
                initial: 'details',
                labelPrefix: 'EFFECT.Tab',
                tabs: [
                    { id: 'details', icon: 'fa-solid fa-circle-info' },
                    { id: 'duration', icon: 'fa-solid fa-hourglass-half' },
                    { id: 'changes', icon: 'fa-solid fa-pen-to-square' },
                ],
            },
        }

        async _prepareContext() {
            return {}
        }

        async _preparePartContext(_partId, context) {
            return context
        }

        _prepareTabs() {
            return {}
        }
    }

    global.foundry = {
        ...global.foundry,
        applications: {
            ...global.foundry?.applications,
            sheets: {
                ...global.foundry?.applications?.sheets,
                ActiveEffectConfig: mockBaseConfig,
            },
        },
    }
    ;({ IlarisActiveEffect } = await import('../active-effect.js'))
    ;({ IlarisActiveEffectConfig } = await import('../ilaris-effect-config.js'))
})

// ── isExpiryEvent ────────────────────────────────────────────────────────────

describe('IlarisActiveEffect.isExpiryEvent', () => {
    test('returns false for ownerTurns effects — core must not expire them', () => {
        const effect = new IlarisActiveEffect()
        effect.system = { ilarisTiming: { durationType: 'ownerTurns' } }
        expect(effect.isExpiryEvent({}, {})).toBe(false)
        expect(effect._isExpiryCalled).toBe(false)
    })

    test('returns false for condition-ledger effects with durationless shared records', () => {
        const effect = new IlarisActiveEffect()
        effect.system = { ilarisCondition: { statusId: 'Nachbrennen', sources: [] } }
        expect(effect.isExpiryEvent('combatTurn')).toBe(false)
        expect(effect._isExpiryCalled).toBe(false)
    })

    test('delegates to super for effects without ilarisTiming', () => {
        const effect = new IlarisActiveEffect()
        effect.system = {}
        expect(effect.isExpiryEvent({}, {})).toBe(true)
        expect(effect._isExpiryCalled).toBe(true)
    })

    test('delegates to super for durationType="" (disabled / default)', () => {
        const effect = new IlarisActiveEffect()
        effect.system = { ilarisTiming: { durationType: '' } }
        expect(effect.isExpiryEvent({}, {})).toBe(true)
        expect(effect._isExpiryCalled).toBe(true)
    })
})

// ── updateDuration ───────────────────────────────────────────────────────────

describe('IlarisActiveEffect.updateDuration', () => {
    test('delegates for ownerTurns effects so Foundry can derive registry data', () => {
        const effect = new IlarisActiveEffect()
        effect.system = { ilarisTiming: { durationType: 'ownerTurns' } }
        effect.updateDuration({})
        expect(effect._updateDurationCalled).toBe(true)
    })

    test('supplies an empty context when Foundry refreshes duration without one', () => {
        const effect = new IlarisActiveEffect()
        effect.system = { ilarisCondition: { statusId: 'Nachbrennen', sources: [] } }
        effect.updateDuration()
        expect(effect._updateDurationCalled).toBe(true)
    })

    test('delegates to super for effects without ilarisTiming', () => {
        const effect = new IlarisActiveEffect()
        effect.system = {}
        effect.updateDuration({})
        expect(effect._updateDurationCalled).toBe(true)
    })

    test('delegates to super for durationType="" (disabled / default)', () => {
        const effect = new IlarisActiveEffect()
        effect.system = { ilarisTiming: { durationType: '' } }
        effect.updateDuration({})
        expect(effect._updateDurationCalled).toBe(true)
    })
})

describe('IlarisActiveEffect native main-attribute guard', () => {
    test('rejects legacy main-attribute changes while preserving non-attribute native changes', () => {
        const effect = new IlarisActiveEffect()

        expect(effect.shouldApplyChange({ key: 'system.attribute.GE.wert' })).toBe(false)
        expect(effect.shouldApplyChange({ key: 'system.modifikatoren.manuellermod' })).toBe(true)
    })
})

// ── IlarisActiveEffectConfig._getIlarisTimingData ────────────────────────────

describe('IlarisActiveEffectConfig._getIlarisTimingData', () => {
    function makeConfig(systemData) {
        const cfg = new IlarisActiveEffectConfig()
        cfg.document = { system: systemData || {} }
        return cfg
    }

    test('returns defaults when system.ilarisTiming is absent', () => {
        const cfg = makeConfig({})
        expect(cfg._getIlarisTimingData()).toEqual({
            durationType: 'ownerTurns',
            remaining: 0,
            originalValue: 0,
            expiresOn: 'turnEnd',
            humanReadableOriginal: '',
            humanReadableRemaining: '',
        })
    })

    test('returns stored values when ilarisTiming is present', () => {
        const cfg = makeConfig({
            ilarisTiming: {
                durationType: 'ownerTurns',
                remaining: 3,
                originalValue: 5,
                expiresOn: 'turnEnd',
            },
        })
        expect(cfg._getIlarisTimingData()).toEqual({
            durationType: 'ownerTurns',
            remaining: 3,
            originalValue: 5,
            expiresOn: 'turnEnd',
            humanReadableOriginal: '',
            humanReadableRemaining: '',
        })
    })

    test.each(['', 'ownerTurns', 'infinite'])(
        'reopens a saved Ilaris duration type without changing it (%s)',
        (durationType) => {
            const cfg = makeConfig({ ilarisTiming: { durationType } })
            expect(cfg._getIlarisTimingData().durationType).toBe(durationType)
        },
    )

    test('adds German hour and day labels only for values above 100 Initiativephasen', () => {
        const cfg = makeConfig({
            ilarisTiming: {
                durationType: 'ownerTurns',
                remaining: 23040,
                originalValue: 960,
                expiresOn: 'turnEnd',
            },
        })

        expect(cfg._getIlarisTimingData()).toEqual(
            expect.objectContaining({
                humanReadableOriginal: '1 Stunde',
                humanReadableRemaining: '1 Tag',
            }),
        )
        expect(
            makeConfig({
                ilarisTiming: { remaining: 100, originalValue: 101 },
            })._getIlarisTimingData(),
        ).toEqual(
            expect.objectContaining({
                humanReadableOriginal: '0,11 Stunden',
                humanReadableRemaining: '',
            }),
        )
    })

    test('prepares Vorteil modifiers as ordinary additive entries without dropping native changes', async () => {
        const cfg = new IlarisActiveEffectConfig()
        cfg.document = {
            parent: { type: 'vorteil' },
            system: {
                ilarisSource: 'uebernatuerlich',
                ilarisModifiers: [
                    {
                        phase: 'roll',
                        target: 'at',
                        value: '2',
                    },
                ],
            },
            changes: [{ key: 'system.modifikatoren.manuellermod', value: '1' }],
        }

        const context = await cfg._prepareContext({})

        expect(context.ilarisSource).toBe('ordinary')
        expect(context.ilarisModifiers).toEqual([expect.objectContaining({ target: 'at' })])
        expect(context.ilarisModifiers[0]).not.toHaveProperty('stacking')
        expect(cfg.document.changes).toEqual([
            { key: 'system.modifikatoren.manuellermod', value: '1' },
        ])
    })
})

describe('IlarisActiveEffectConfig._getArmedCombatSummary', () => {
    test('describes configured scope, source-item restriction, charges, and hit-only damage', () => {
        const cfg = new IlarisActiveEffectConfig()
        cfg.document = {
            system: {
                ilarisArmedCombat: {
                    trigger: 'nextSuccessfulAttack',
                    scope: 'ranged',
                    sourceItemOnly: true,
                    attackBonus: 3,
                    remainingCharges: 2,
                    damage: { units: 2, perInput: 'W6' },
                },
            },
        }

        expect(cfg._getArmedCombatSummary()).toEqual({
            trigger: 'Nächster passender Angriff',
            scope: 'Fernkampf',
            sourceItemRestriction: 'Nur mit dem Gegenstand, der den Effekt ausgelöst hat',
            attackBonus: '+3 AT',
            remainingCharges: 2,
            damage: '2W6 bei einem bestätigten Treffer',
        })
    })
})

describe('IlarisActiveEffectConfig tabs and duration submission', () => {
    test('presents distinct roll target labels and the Profan source without changing identifiers', async () => {
        const { IlarisModifierSourceLabels, IlarisModifierTargetLabels } =
            await import('../utils/ilaris-modifier-constants.js')
        expect(IlarisModifierSourceLabels.ordinary).toBe('Profan')
        expect(IlarisModifierTargetLabels.probe).toBe('Probe (allgemein)')
        expect(IlarisModifierTargetLabels.talent).toBe('Talentprobe (gewähltes Talent)')
    })

    test('has four unique tabs in the requested order and keeps the footer after tab content', () => {
        const tabs = IlarisActiveEffectConfig.TABS.sheet.tabs
        expect(tabs.map((tab) => [tab.id, tab.label])).toEqual([
            ['details', 'Details'],
            ['duration', 'Dauer'],
            ['ilarisModifiers', 'Modifikatoren'],
            ['changes', 'Änderungen'],
        ])
        expect(new Set(tabs.map((tab) => tab.id)).size).toBe(4)
        expect(tabs[0].icon).toBe('fa-solid fa-circle-info')
        expect(tabs[1].icon).toBe('fa-solid fa-hourglass-half')
        expect(tabs[3].icon).toBe('fa-solid fa-pen-to-square')
        expect(Object.keys(IlarisActiveEffectConfig.PARTS)).toEqual([
            'header',
            'tabs',
            'details',
            'duration',
            'ilarisModifiers',
            'changes',
            'footer',
        ])
    })

    test('submits Ilaris timing alongside editable Foundry duration fields', async () => {
        const cfg = new IlarisActiveEffectConfig()
        cfg.document = {
            parent: null,
            update: jest.fn(),
        }
        const expandObject = global.foundry.utils.expandObject
        global.foundry.utils.expandObject = (flat) => {
            const expanded = {}
            for (const [key, value] of Object.entries(flat)) {
                global.foundry.utils.setProperty(expanded, key, value)
            }
            return expanded
        }
        try {
            await IlarisActiveEffectConfig.DEFAULT_OPTIONS.form.handler.call(cfg, null, null, {
                object: {
                    'system.ilarisTiming.durationType': '',
                    'system.ilarisTiming.originalValue': 3,
                    'system.ilarisTiming.remaining': 3,
                    'duration.value': 2,
                    'duration.units': 'rounds',
                    'duration.expiry': 'turnEnd',
                },
            })
            expect(cfg.document.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    duration: { value: 2, units: 'rounds', expiry: 'turnEnd' },
                    system: expect.objectContaining({
                        ilarisTiming: { durationType: '', originalValue: 3, remaining: 3 },
                    }),
                }),
            )
        } finally {
            global.foundry.utils.expandObject = expandObject
        }
    })

    test('normalizes the blank Core expiry as the Core editor does', async () => {
        const cfg = new IlarisActiveEffectConfig()
        cfg.document = { parent: null, update: jest.fn() }
        const expandObject = global.foundry.utils.expandObject
        global.foundry.utils.expandObject = (flat) => {
            const expanded = {}
            for (const [key, value] of Object.entries(flat)) {
                global.foundry.utils.setProperty(expanded, key, value)
            }
            return expanded
        }
        try {
            await IlarisActiveEffectConfig.DEFAULT_OPTIONS.form.handler.call(cfg, null, null, {
                object: { 'duration.expiry': '' },
            })
            expect(cfg.document.update).toHaveBeenCalledWith(
                expect.objectContaining({ duration: { expiry: null } }),
            )
        } finally {
            global.foundry.utils.expandObject = expandObject
        }
    })

    test('retains canonical source, target and legacy selector values on form submission', async () => {
        const cfg = new IlarisActiveEffectConfig()
        cfg.document = { parent: null, update: jest.fn() }
        const expandObject = global.foundry.utils.expandObject
        global.foundry.utils.expandObject = (flat) => {
            const expanded = {}
            for (const [key, value] of Object.entries(flat)) {
                global.foundry.utils.setProperty(expanded, key, value)
            }
            return expanded
        }
        try {
            await IlarisActiveEffectConfig.DEFAULT_OPTIONS.form.handler.call(cfg, null, null, {
                object: {
                    'system.ilarisSource': 'ordinary',
                    'system.ilarisModifiers.0.phase': 'roll',
                    'system.ilarisModifiers.0.target': 'talent',
                    'system.ilarisModifiers.0.selector.talent': 'Zähigkeit, Ehemaliges Talent',
                    'system.ilarisModifiers.0.selector.situation': 'sozialesDuell',
                },
            })
            expect(cfg.document.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    system: expect.objectContaining({
                        ilarisSource: 'ordinary',
                        ilarisModifiers: [
                            expect.objectContaining({
                                target: 'talent',
                                selector: {
                                    fertigkeit: [],
                                    talent: ['Zähigkeit', 'Ehemaliges Talent'],
                                    situation: ['sozialesDuell'],
                                },
                            }),
                        ],
                    }),
                }),
            )
        } finally {
            global.foundry.utils.expandObject = expandObject
        }
    })
})

// ── DoT regression ───────────────────────────────────────────────────────────

describe('DoT regression — timing guards do not affect DOT effects', () => {
    test('isExpiryEvent delegates to super for a DOT effect (no ilarisTiming)', () => {
        const effect = new IlarisActiveEffect()
        effect.system = {
            changes: [{ type: 'custom', key: 'system.gesundheit.wunden', value: '3' }],
        }
        expect(effect.isExpiryEvent({}, {})).toBe(true)
        expect(effect._isExpiryCalled).toBe(true)
    })

    test('updateDuration delegates to super for a DOT effect (no ilarisTiming)', () => {
        const effect = new IlarisActiveEffect()
        effect.system = {
            changes: [{ type: 'custom', key: 'system.gesundheit.wunden', value: '3' }],
        }
        effect.updateDuration({})
        expect(effect._updateDurationCalled).toBe(true)
    })
})
