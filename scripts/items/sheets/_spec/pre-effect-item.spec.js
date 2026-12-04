const { readFileSync } = require('node:fs')
const { join } = require('node:path')

global.foundry.applications.sheets = {
    ItemSheetV2: class ItemSheetV2 {
        _onRender() {}
    },
}

const {
    mergePreEffectFormData,
    normalizePreEffect,
    normalizePreEffectFormData,
    removeDamageDerivedSideEffectDuplicates,
    normalizeSpellModificationFormData,
    prepareZoneEditor,
    mergeAuthoringFormData,
    PreEffectItemSheet,
} = require('../pre-effect-item.js')
const {
    IlarisModifierTargetLabels,
} = require('../../../effects/utils/ilaris-modifier-constants.js')
const {
    getPreEffectCapabilities,
    PRE_EFFECT_FEATURES,
} = require('../../capabilities/pre-effect-capabilities.js')

describe('PreEffectItemSheet', () => {
    it('offers configured side effects and keeps unknown authored IDs visible', () => {
        global.game.settings.get.mockImplementation((_scope, key) => {
            if (key === 'sideEffectDefinitions')
                return JSON.stringify([
                    { id: 'glut', label: 'Glut', attribute: 'KO', behaviorKind: 'nachbrennen' },
                ])
            return '[]'
        })
        const sheet = Object.create(PreEffectItemSheet.prototype)
        expect(sheet._getSideEffectOptions({ elementalSideEffectIds: ['glut', 'legacy'] })).toEqual(
            [
                { id: 'glut', label: 'Glut', selected: true },
                { id: 'legacy', label: 'Unbekannter Nebeneffekt (legacy)', selected: true },
            ],
        )
        expect(
            normalizePreEffect({
                elementalSideEffectSelection: { __present: 'true', glut: 'true', legacy: 'true' },
            }).elementalSideEffectIds,
        ).toEqual(['glut', 'legacy'])
    })
    it('shows damage-derived provenance without offering a duplicate and preserves independent or unknown IDs', () => {
        global.game.settings.get.mockImplementation((_scope, key) => {
            if (key === 'damageTypes')
                return JSON.stringify([
                    {
                        value: 'FEUER',
                        label: 'Feuer',
                        behavior: { elementalSideEffect: 'nachbrennen' },
                    },
                ])
            if (key === 'sideEffectDefinitions')
                return JSON.stringify([
                    {
                        id: 'nachbrennen',
                        label: 'Nachbrennen',
                        attribute: 'KO',
                        behaviorKind: 'nachbrennen',
                    },
                    {
                        id: 'erfrieren',
                        label: 'Erfrieren',
                        attribute: 'KO',
                        behaviorKind: 'erfrieren',
                    },
                ])
            return '[]'
        })
        const sheet = Object.create(PreEffectItemSheet.prototype)
        const preEffect = {
            changes: [{ key: 'system.gesundheit.wunden', damageType: 'FEUER' }],
            elementalSideEffectIds: ['nachbrennen', 'erfrieren', 'legacy'],
        }

        const prepared = sheet._prepareEditorPreEffect(preEffect, 'system.preEffects.0')
        expect(prepared.derivedSideEffects).toEqual([
            { damageType: 'Feuer', id: 'nachbrennen', label: 'Nachbrennen' },
        ])
        expect(prepared.elementalSideEffectOptions.map(({ id }) => id)).toEqual([
            'erfrieren',
            'legacy',
        ])
        expect(prepared.hasRedundantSideEffects).toBe(true)
        expect(
            removeDamageDerivedSideEffectDuplicates([preEffect], sheet._getDamageTypeOptions(), [
                { id: 'nachbrennen' },
                { id: 'erfrieren' },
            ])[0].elementalSideEffectIds,
        ).toEqual(['erfrieren', 'legacy'])
    })
    it('shows configured damage labels in card chips and nested damage summaries', () => {
        global.game.settings.get.mockImplementation((_scope, key) =>
            key === 'damageTypes' ? '[{"value":"TRUE_DAMAGE","label":"SP-Schaden"}]' : '[]',
        )
        const sheet = Object.create(PreEffectItemSheet.prototype)
        const source = { changes: [{ damageType: 'TRUE_DAMAGE', value: '4W6' }] }
        const prepared = sheet._prepareEditorPreEffect(source, 'system.preEffects.0')
        expect(prepared.title).toBe('Schaden')
        expect(prepared.summaryChips).toContain('SP-Schaden')
        expect(prepared.changes[0].summary).toBe('4W6 · SP-Schaden')
        expect(source.changes[0]).toEqual({ damageType: 'TRUE_DAMAGE', value: '4W6' })
    })
    it('creates local Ilaris modifiers without a stacking field', () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)
        expect(sheet._defaultIlarisModifier()).not.toHaveProperty('stacking')
    })
    it('previews related skills from configured Fertigkeiten index metadata without changing source data', async () => {
        const pack = {
            getIndex: jest.fn().mockResolvedValue(undefined),
            index: [
                {
                    name: 'Selbstbeherrschung',
                    type: 'fertigkeit',
                    system: { attribut_0: 'MU', attribut_1: 'KO', attribut_2: 'IN' },
                },
                {
                    name: 'Klettern',
                    type: 'fertigkeit',
                    system: { attribut_0: 'GE', attribut_1: 'KK', attribut_2: 'KO' },
                },
                {
                    name: 'Nichtfertigkeit',
                    type: 'talent',
                    system: { attribut_0: 'MU' },
                },
            ],
        }
        global.game.settings.get.mockImplementation((_scope, key) =>
            key === 'fertigkeitenPacks' ? '["Ilaris.fertigkeiten"]' : '[]',
        )
        global.game.packs = new Map([['Ilaris.fertigkeiten', pack]])
        const sheet = Object.create(PreEffectItemSheet.prototype)
        const source = {
            ilarisModifiers: [
                {
                    target: 'probe',
                    selector: { probeKind: 'fertigkeit', attribute: ['MU'] },
                },
            ],
        }
        sheet._relatedSkillAttributeIndex = await sheet._buildRelatedSkillAttributeIndex()

        const [prepared] = sheet._getEditorPreEffects([source])

        expect(pack.getIndex).toHaveBeenCalledWith({
            fields: ['type', 'system.attribut_0', 'system.attribut_1', 'system.attribut_2'],
        })
        expect(prepared.ilarisModifiers[0].relatedSkillPreview).toEqual({
            available: true,
            skills: ['Selbstbeherrschung'],
            message: 'Gilt für: Selbstbeherrschung',
        })
        expect(source.ilarisModifiers[0]).not.toHaveProperty('relatedSkillPreview')
        expect(source.ilarisModifiers[0].selector.attribute).toEqual(['MU'])
    })
    it('shows an actionable fallback when configured Fertigkeiten metadata is unavailable', async () => {
        global.game.settings.get.mockImplementation((_scope, key) =>
            key === 'fertigkeitenPacks' ? '["Ilaris.missing"]' : '[]',
        )
        global.game.packs = new Map()
        const sheet = Object.create(PreEffectItemSheet.prototype)
        sheet._relatedSkillAttributeIndex = await sheet._buildRelatedSkillAttributeIndex()

        const [prepared] = sheet._getEditorPreEffects([
            {
                ilarisModifiers: [
                    {
                        target: 'probe',
                        selector: { probeKind: ['fertigkeit'], attribute: 'MU' },
                    },
                ],
            },
        ])

        expect(prepared.ilarisModifiers[0].relatedSkillPreview).toMatchObject({
            available: false,
            message: expect.stringContaining('konfigurierten Fertigkeiten-Pakete'),
        })
    })
    it('removes only configured damage-derived duplicates on the next actual Item save', async () => {
        const originalExpandObject = foundry.utils.expandObject
        foundry.utils.expandObject = (flat) => {
            const expanded = {}
            for (const [path, value] of Object.entries(flat))
                foundry.utils.setProperty(expanded, path, value)
            return expanded
        }
        global.game.settings.get.mockImplementation((_scope, key) => {
            if (key === 'damageTypes')
                return JSON.stringify([
                    {
                        value: 'FEUER',
                        label: 'Feuer',
                        behavior: { elementalSideEffect: 'nachbrennen' },
                    },
                ])
            if (key === 'sideEffectDefinitions')
                return JSON.stringify([
                    {
                        id: 'nachbrennen',
                        label: 'Nachbrennen',
                        attribute: 'KO',
                        behaviorKind: 'nachbrennen',
                    },
                ])
            return '[]'
        })
        const sheet = Object.create(PreEffectItemSheet.prototype)
        sheet.document = {
            system: {
                preEffects: [
                    {
                        baseDuration: 4,
                        changes: [
                            { key: 'system.gesundheit.wunden', damageType: 'FEUER', value: '1W6' },
                        ],
                        elementalSideEffectIds: ['nachbrennen', 'erfrieren', 'legacy'],
                    },
                ],
            },
            update: jest.fn(),
        }

        try {
            await PreEffectItemSheet.DEFAULT_OPTIONS.form.handler.call(
                sheet,
                {},
                {},
                { object: { 'system.preEffects.0.baseDuration': 5 } },
            )
        } finally {
            foundry.utils.expandObject = originalExpandObject
        }

        expect(sheet.document.update).toHaveBeenCalledWith({
            system: {
                preEffects: [
                    expect.objectContaining({
                        baseDuration: 5,
                        elementalSideEffectIds: ['erfrieren', 'legacy'],
                    }),
                ],
            },
        })
    })

    it('routes nested deletion by explicit payload path without removing base modifiers', async () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)
        sheet.document = {
            system: {
                preEffects: [
                    {
                        ilarisModifiers: [{ value: '+2' }],
                        resistanceOutcomes: {
                            success: { ilarisModifiers: [{ value: '+1' }, { value: '+3' }] },
                        },
                    },
                ],
            },
            update: jest.fn(),
        }
        const target = {
            dataset: {
                action: 'deleteAuthoringEntry',
                path: 'system.preEffects.0.resistanceOutcomes.success.ilarisModifiers',
                entryIndex: '0',
            },
        }
        await PreEffectItemSheet.DEFAULT_OPTIONS.actions.deleteAuthoringEntry.call(
            sheet,
            {},
            target,
        )
        expect(sheet.document.update).toHaveBeenCalledWith({
            'system.preEffects': [
                expect.objectContaining({
                    ilarisModifiers: [{ value: '+2' }],
                    resistanceOutcomes: { success: { ilarisModifiers: [{ value: '+3' }] } },
                }),
            ],
        })
    })

    it('deletes only the selected structured form effect and preserves base effects', async () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)
        const base = [{ changes: [{ value: '4W6' }] }]
        sheet.document = {
            system: {
                preEffects: base,
                spellModifications: [
                    {
                        id: 'first',
                        preEffects: [
                            { marker: { label: 'Entfernen' } },
                            { marker: { label: 'Behalten' } },
                        ],
                    },
                    { id: 'second', preEffects: [{ changes: [{ value: '2W6' }] }] },
                ],
            },
            update: jest.fn(),
        }
        await PreEffectItemSheet.DEFAULT_OPTIONS.actions.deleteAuthoringEntry.call(
            sheet,
            {},
            {
                dataset: {
                    action: 'deleteAuthoringEntry',
                    path: 'system.spellModifications.0.preEffects',
                    entryIndex: '0',
                },
            },
        )
        expect(sheet.document.update).toHaveBeenCalledWith({
            'system.spellModifications': [
                { id: 'first', preEffects: [{ marker: { label: 'Behalten' } }] },
                { id: 'second', preEffects: [{ changes: [{ value: '2W6' }] }] },
            ],
        })
        expect(sheet.document.system.preEffects).toEqual(base)
    })

    it('submits saved technical values and visible values through the actual form handler', async () => {
        const originalExpandObject = foundry.utils.expandObject
        foundry.utils.expandObject = (flat) => {
            const expanded = {}
            for (const [path, value] of Object.entries(flat))
                foundry.utils.setProperty(expanded, path, value)
            return expanded
        }
        const sheet = Object.create(PreEffectItemSheet.prototype)
        sheet.document = {
            system: {
                preEffects: [
                    {
                        changes: [{ key: 'system.old', value: '2', type: 'add', priority: 5 }],
                        baseDuration: 4,
                    },
                ],
            },
            update: jest.fn(),
        }
        try {
            await PreEffectItemSheet.DEFAULT_OPTIONS.form.handler.call(
                sheet,
                {},
                {},
                {
                    object: {
                        'system.preEffects.0.changes.0.key': 'system.new',
                        'system.preEffects.0.baseDuration': 8,
                    },
                },
            )
            expect(sheet.document.update).toHaveBeenCalledWith({
                system: {
                    preEffects: [
                        expect.objectContaining({
                            baseDuration: 8,
                            changes: [{ key: 'system.new', value: '2', type: 'add', priority: 5 }],
                        }),
                    ],
                },
            })
        } finally {
            foundry.utils.expandObject = originalExpandObject
        }
    })

    it.each([
        ['base', {}],
        ['structured form', {}],
        ['base with unchecked creature', { 'summonCreature.enabled': false }],
        ['structured form with unchecked creature', { 'summonCreature.enabled': false }],
    ])(
        'retains omitted inactive payloads when the actual %s handler saves another field',
        async (scope, branchFields) => {
            const originalExpandObject = foundry.utils.expandObject
            foundry.utils.expandObject = (flat) => {
                const expanded = {}
                for (const [path, value] of Object.entries(flat))
                    foundry.utils.setProperty(expanded, path, value)
                return expanded
            }
            const inactive = {
                summonItem: {
                    enabled: false,
                    sourceUuid: 'Item.saved-item',
                    overrides: [{ path: 'system.tp', value: '2W6' }],
                },
                summonCreature: {
                    enabled: false,
                    sourceUuid: 'Actor.saved-creature',
                    overrides: [{ path: 'system.name', value: 'Gefährte' }],
                    dominationChecks: {
                        enabled: false,
                        entries: [{ probeType: 'attribut', attribut: 'MU', difficulty: 18 }],
                    },
                },
                resistanceOutcomes: {
                    failure: { enabled: false, changes: [{ key: 'system.saved', value: '5' }] },
                    success: { enabled: false, ilarisModifiers: [{ target: 'dh', value: '3' }] },
                },
            }
            const payload = { baseDuration: 4, ...inactive }
            const sheet = Object.create(PreEffectItemSheet.prototype)
            sheet.document = {
                system: scope.startsWith('base')
                    ? { preEffects: [payload] }
                    : { spellModifications: [{ id: 'saved-form', preEffects: [payload] }] },
                update: jest.fn(),
            }
            const path = scope.startsWith('base')
                ? 'system.preEffects.0'
                : 'system.spellModifications.0.preEffects.0'
            try {
                await PreEffectItemSheet.DEFAULT_OPTIONS.form.handler.call(
                    sheet,
                    {},
                    {},
                    {
                        object: {
                            [`${path}.baseDuration`]: 9,
                            ...Object.fromEntries(
                                Object.entries(branchFields).map(([key, value]) => [
                                    `${path}.${key}`,
                                    value,
                                ]),
                            ),
                        },
                    },
                )
                const submitted = sheet.document.update.mock.calls[0][0]
                const saved = foundry.utils.getProperty(submitted, path)
                expect(saved.baseDuration).toBe(9)
                expect(saved.summonItem).toEqual(inactive.summonItem)
                expect(saved.summonCreature).toEqual(inactive.summonCreature)
                expect(saved.resistanceOutcomes).toEqual(inactive.resistanceOutcomes)
                expect(payload.baseDuration).toBe(4)
            } finally {
                foundry.utils.expandObject = originalExpandObject
            }
        },
    )

    it('retains explicit null clears, unchecked flags, and empty strings during normalization and merge', () => {
        const saved = mergeAuthoringFormData(
            {
                preEffects: [
                    {
                        summonItem: { enabled: true },
                        summonCreature: { enabled: true },
                        resistanceOutcomes: { failure: { enabled: true } },
                        marker: { enabled: true, label: 'Saved' },
                    },
                ],
            },
            normalizePreEffectFormData({
                system: {
                    preEffects: [
                        {
                            summonItem: null,
                            summonCreature: null,
                            resistanceOutcomes: null,
                            marker: { enabled: false, label: '' },
                        },
                    ],
                },
            }),
        )
        expect(saved.system.preEffects[0]).toMatchObject({
            summonItem: null,
            summonCreature: null,
            resistanceOutcomes: null,
            marker: { enabled: false, label: '' },
        })
    })

    it('preserves hidden zone and nested form values while saving visible inputs', () => {
        const persisted = {
            zone: {
                shape: 'rectangle',
                width: 3,
                angle: 60,
                duration: { source: 'fixed', remaining: 8, attribute: 'MU' },
                movementResistance: { enabled: true, resistDifficulty: 17 },
            },
            spellModifications: [
                {
                    id: 'stable',
                    group: 'group-key',
                    profile: { cost: { mode: 'set', value: 2 } },
                    zone: { shape: 'cone', angle: 45, width: 2 },
                    preEffects: [{ changes: [{ key: 'system.test', value: '2', priority: 7 }] }],
                },
            ],
        }
        const saved = mergeAuthoringFormData(
            persisted,
            normalizeSpellModificationFormData({
                system: {
                    zone: { shape: 'circle', movementResistance: { enabled: false } },
                    spellModifications: {
                        0: {
                            profile: { cost: { value: 4 } },
                            zone: { shape: 'circle' },
                            preEffects: { 0: { changes: { 0: { value: '3' } } } },
                        },
                    },
                },
            }),
        )
        expect(saved.system.zone).toEqual({
            ...persisted.zone,
            shape: 'circle',
            movementResistance: { enabled: false, resistDifficulty: 17 },
        })
        expect(saved.system.spellModifications[0]).toMatchObject({
            id: 'stable',
            group: 'group-key',
            profile: { cost: { mode: 'set', value: 4 } },
            zone: { shape: 'circle', angle: 45, width: 2 },
            preEffects: [{ changes: [{ key: 'system.test', value: '3', priority: 7 }] }],
        })
        expect(persisted.zone.shape).toBe('rectangle')
    })

    it('retains source-authored wall traversal fields when another Zone control is saved', () => {
        const persisted = {
            zone: {
                shape: 'rectangle',
                distance: 4,
                width: 1,
                scaling: { distancePerQs: 2, heightPerQs: 1 },
                traversal: { event: 'enter', flatExhaustion: { base: 2, perMaechtigeQs: 1 } },
            },
        }
        const saved = mergeAuthoringFormData(persisted, {
            system: { zone: { distance: 6 } },
        })
        expect(saved.system.zone).toEqual({
            ...persisted.zone,
            distance: 6,
        })
        expect(persisted.zone.distance).toBe(4)
    })

    it('derives zone fields from shape, lifecycle, duration source and enabled resistance', () => {
        expect(prepareZoneEditor({ shape: 'cone', lifecycle: 'instant' })).toMatchObject({
            showAngle: true,
            showWidth: false,
            showDuration: false,
            showMovementResistance: false,
        })
        expect(
            prepareZoneEditor({
                shape: 'rectangle',
                lifecycle: 'persistent',
                duration: { source: 'fixed' },
                movementResistance: { enabled: true },
            }),
        ).toMatchObject({
            showAngle: false,
            showWidth: true,
            showDuration: true,
            showFixedDuration: true,
            showAttributeDuration: false,
            showMovementResistance: true,
            zone: { movementResistance: { resistDifficulty: 12 } },
        })
        expect(
            prepareZoneEditor({
                lifecycle: 'persistent',
                duration: { source: 'casterAttribute' },
                movementResistance: { enabled: true, resistDifficulty: 18 },
            }),
        ).toMatchObject({
            showFixedDuration: false,
            showAttributeDuration: true,
            zone: { movementResistance: { resistDifficulty: 18 } },
        })
        expect(
            prepareZoneEditor(
                { lifecycle: '', duration: {} },
                { lifecycle: 'persistent', duration: { source: 'fixed' } },
            ),
        ).toMatchObject({ showDuration: true, showFixedDuration: true })
    })

    it('preserves a DH* factor rule and live interval path across a partial editor submission', () => {
        const persisted = [
            {
                ilarisModifiers: [
                    {
                        operation: 'multiply',
                        phase: 'prepare',
                        target: 'dh',
                        value: '2',
                        amplifiedByMaechtigeMagie: true,
                        maechtigIncrement: 1,
                        maechtigEvery: 2,
                        maechtigMaxFactor: 4,
                    },
                ],
                physicalExertion: { enabled: true, intervalSource: 'system.abgeleitete.dh' },
            },
        ]
        const submitted = normalizePreEffectFormData({
            system: {
                preEffects: {
                    0: { ilarisModifiers: { 0: { value: '3' } }, baseDuration: 16 },
                },
            },
        }).system.preEffects
        const [saved] = mergePreEffectFormData(persisted, submitted)

        expect(saved.ilarisModifiers).toEqual([
            expect.objectContaining({
                operation: 'multiply',
                phase: 'prepare',
                target: 'dh',
                value: '3',
                maechtigIncrement: 1,
                maechtigEvery: 2,
                maechtigMaxFactor: 4,
            }),
        ])
        expect(saved.physicalExertion).toEqual({
            enabled: true,
            intervalSource: 'system.abgeleitete.dh',
        })
    })

    it('offers DH* after GS and exposes numeric factor, amplification, and interval authoring', () => {
        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )
        const labels = Object.keys(IlarisModifierTargetLabels)
        expect(labels.indexOf('dh')).toBe(labels.indexOf('gs') + 1)
        for (const field of [
            'operation',
            'maechtigIncrement',
            'maechtigEvery',
            'maechtigMaxFactor',
        ]) {
            expect(template).toContain(
                `name="{{../pathPrefix}}.ilarisModifiers.{{@index}}.${field}"`,
            )
        }
        expect(template).toContain('name="{{pathPrefix}}.physicalExertion.intervalSource"')
        expect(template.indexOf('physicalExertion.intervalSource')).toBeGreaterThan(
            template.indexOf('ilarisModifiers.{{@index}}.maechtigMaxFactor'),
        )
        expect(getPreEffectCapabilities('zauber').allowPhysicalExertion).toBe(true)
        expect(getPreEffectCapabilities('zauber', 'form').allowPhysicalExertion).toBe(false)
        expect(PRE_EFFECT_FEATURES).toEqual(
            expect.arrayContaining([expect.objectContaining({ id: 'physicalExertion' })]),
        )
        const sheet = Object.create(PreEffectItemSheet.prototype)
        expect(sheet._featurePreEffect('physicalExertion').physicalExertion).toEqual({
            enabled: true,
            intervalSource: '',
        })
    })
    it('normalizes selected elemental ids and removes the editor-only checkbox values', () => {
        expect(
            normalizePreEffect({
                elementalSideEffectSelection: {
                    erfrieren: 'true',
                    fesseln: 'false',
                    nachbrennen: 'true',
                },
            }),
        ).toMatchObject({ elementalSideEffectIds: ['nachbrennen', 'erfrieren'] })
        expect(
            normalizePreEffect({ elementalSideEffectSelection: { erfrieren: 'false' } })
                .elementalSideEffectIds,
        ).toEqual([])
        expect(
            normalizePreEffect({ elementalSideEffectIds: ['fesseln'] }).elementalSideEffectIds,
        ).toEqual(['fesseln'])
    })

    it('allows all selected elemental ids to be cleared by the editor', () => {
        expect(
            mergePreEffectFormData(
                [{ elementalSideEffectIds: ['erfrieren'] }],
                [normalizePreEffect({ elementalSideEffectSelection: { erfrieren: 'false' } })],
            )[0].elementalSideEffectIds,
        ).toEqual([])
    })

    it('preserves existing nested changes when a partial pre-effect form update omits them', () => {
        const persisted = [
            {
                baseDuration: 0,
                changes: [
                    {
                        key: 'system.gesundheit.wunden',
                        value: '4W6',
                        damageType: 'FEUER',
                    },
                ],
            },
        ]
        const submitted = [{ baseDuration: 9, changes: [] }]

        expect(mergePreEffectFormData(persisted, submitted)).toEqual([
            {
                baseDuration: 9,
                changes: [
                    {
                        key: 'system.gesundheit.wunden',
                        value: '4W6',
                        damageType: 'FEUER',
                    },
                ],
            },
        ])
    })

    it('normalizes indexed Pre-Effect form data before document updates', () => {
        const updateData = {
            system: {
                preEffects: {
                    0: {
                        summonItem: { sourceKind: 'gegenstand', overrides: {} },
                        ilarisModifiers: {
                            0: {
                                phase: 'roll',
                                target: 'at',
                                selector: { fertigkeit: 'Klingenwaffen' },
                            },
                        },
                        resistanceOutcomes: {
                            failure: { changes: {}, ilarisModifiers: {} },
                        },
                    },
                },
            },
        }

        expect(normalizePreEffectFormData(updateData)).toMatchObject({
            system: {
                preEffects: [
                    {
                        summonItem: { sourceKind: 'gegenstand', overrides: [] },
                        ilarisModifiers: [
                            {
                                phase: 'roll',
                                target: 'at',
                                selector: { fertigkeit: 'Klingenwaffen' },
                            },
                        ],
                        resistanceOutcomes: {
                            failure: { changes: [], ilarisModifiers: [] },
                        },
                    },
                ],
            },
        })
    })

    it('persists an inactive creature-summon branch without its hidden configuration', () => {
        const normalized = normalizePreEffectFormData({
            system: { preEffects: { 0: { summonCreature: { enabled: false } } } },
        })

        expect(normalized.system.preEffects).toMatchObject([
            { summonCreature: { enabled: false, overrides: [] } },
        ])
    })

    it('normalizes object-indexed spellModifications and nested arrays before updates', () => {
        const updateData = {
            system: {
                spellModificationGroups: {
                    0: { id: 'attribute', label: 'Attribut', required: true },
                },
                spellModifications: {
                    0: {
                        id: 'ff',
                        name: 'FF',
                        description: 'Beschreibung',
                        preEffects: {
                            0: {
                                baseDuration: 1,
                                changes: { 0: { key: 'system.test', value: '1' } },
                                ilarisModifiers: { 0: { target: 'at', value: '+1' } },
                                summonItem: {
                                    enabled: true,
                                    overrides: { 0: { path: 'system.tp' } },
                                },
                                summonCreature: {
                                    overrides: { 0: { path: 'items.0.system.at' } },
                                    dominationChecks: {
                                        entries: { 0: { kreaturentyp: 'daemon' } },
                                    },
                                },
                                resistanceOutcomes: {
                                    failure: {
                                        changes: { 0: { key: 'system.fail' } },
                                        ilarisModifiers: {},
                                    },
                                },
                            },
                        },
                    },
                },
                text: 'Regeltext',
            },
        }

        expect(normalizeSpellModificationFormData(updateData)).toMatchObject({
            system: {
                spellModificationGroups: [{ id: 'attribute', label: 'Attribut', required: true }],
                spellModifications: [
                    {
                        id: 'ff',
                        name: 'FF',
                        description: 'Beschreibung',
                        preEffects: [
                            {
                                baseDuration: 1,
                                changes: [{ key: 'system.test', value: '1' }],
                                ilarisModifiers: [{ target: 'at', value: '+1' }],
                                summonItem: {
                                    enabled: true,
                                    overrides: [{ path: 'system.tp' }],
                                },
                                summonCreature: {
                                    overrides: [{ path: 'items.0.system.at' }],
                                    dominationChecks: { entries: [{ kreaturentyp: 'daemon' }] },
                                },
                                resistanceOutcomes: {
                                    failure: {
                                        changes: [{ key: 'system.fail' }],
                                        ilarisModifiers: [],
                                    },
                                },
                            },
                        ],
                    },
                ],
                text: 'Regeltext',
            },
        })
    })

    it('renders outcome-payload controls with the correct pre-effect index', () => {
        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )

        expect(template).toContain('name="{{../pathPrefix}}.resistanceOutcomes.failure.enabled"')
        expect(template).toContain('name="{{../pathPrefix}}.resistanceOutcomes.success.enabled"')
        expect(template).toContain('name="{{pathPrefix}}.avoidTest.enabled" value="true"')
        expect(template).toContain('Nächster passender Angriff')
        expect(template).toContain(
            'name="{{pathPrefix}}.armedCombat.attackBonusAmplification.amplifiedByMaechtigeMagie"',
        )
        expect(template).toContain(
            'name="{{pathPrefix}}.armedCombat.attackBonusAmplification.maechtigBonus"',
        )
        for (const feature of [
            'condition.enabled',
            'marker.enabled',
            'summonItem.enabled',
            'summonCreature.enabled',
            'armedCombat.enabled',
        ]) {
            expect(template).toContain(`name="{{pathPrefix}}.${feature}" value="true"`)
        }
        expect(template).toContain(
            'name="{{../../pathPrefix}}.resistanceOutcomes.failure.changes.{{@index}}.key"',
        )
        expect(template).toContain(
            'name="{{../../pathPrefix}}.resistanceOutcomes.success.ilarisModifiers.{{@index}}.target"',
        )
        expect(template).not.toContain('resistanceOutcomes..')
        expect(template).not.toContain('{{@../../index}}.resistanceOutcomes')
    })

    it('keeps the pre-effect path prefix inside shared change entries', () => {
        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'effect-wirkung.hbs'),
            'utf8',
        )

        expect(template).toContain('name="{{../pathPrefix}}.changes.{{@index}}.damageType"')
        expect(template).not.toContain('name="{{pathPrefix}}.changes.{{@index}}.damageType"')
    })

    it('keeps the pre-effect path prefix inside every shared nested editor list', () => {
        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )

        for (const suffix of [
            'ilarisModifiers.{{@index}}.value',
            'summonItem.overrides.{{@index}}.path',
            'summonCreature.overrides.{{@index}}.path',
            'summonCreature.dominationChecks.entries.{{@index}}.kreaturentyp',
        ]) {
            expect(template).toContain(`name="{{../pathPrefix}}.${suffix}"`)
            expect(template).not.toContain(`name="{{pathPrefix}}.${suffix}"`)
        }
    })

    it('keeps creature, domination, and probe fields behind their active branches', () => {
        const template = readFileSync(
            join(process.cwd(), 'scripts', 'items', 'templates', 'partials', 'pre-effect-card.hbs'),
            'utf8',
        )

        expect(template).toContain('{{#if preEffect.summonCreature.enabled}}')
        expect(template).toContain('{{#if preEffect.summonCreature.dominationChecks.enabled}}')
        expect(template).toContain('{{#if (ifEq probeType "attribut")}}')
        expect(template).toContain('name="{{pathPrefix}}.summonCreature.sourceUuid"')
        expect(template).toContain(
            'name="{{../pathPrefix}}.summonCreature.dominationChecks.entries.{{@index}}.fertigkeit"',
        )
    })

    it('owns the shared pre-effects part and standard defaults', () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)

        expect(PreEffectItemSheet.PARTS).toMatchObject({
            preEffects: {
                template: 'systems/Ilaris/scripts/items/templates/pre-effects.hbs',
            },
        })
        expect(sheet._defaultPreEffect()).toMatchObject({
            baseDuration: 0,
            changes: [],
            ilarisModifiers: [],
            marker: { enabled: false },
            summonCreature: expect.objectContaining({
                enabled: false,
                kreaturentypen: [],
                sourceUuid: '',
                lifetime: 'permanent',
                overrides: [],
                boundResourceCost: expect.objectContaining({ enabled: false }),
                dominationChecks: { enabled: false, entries: [] },
            }),
            avoidTest: { enabled: false, resistDifficultySource: 'fixed' },
            resistanceOutcomes: {
                failure: {
                    enabled: false,
                    marker: { enabled: false, id: '', label: '' },
                    tableManagedDisplacement: { enabled: false },
                },
                success: {
                    enabled: false,
                    marker: { enabled: false, id: '', label: '' },
                    tableManagedDisplacement: { enabled: false },
                },
            },
        })
    })

    it('creates an isolated nested outcome payload when editing a legacy pre-effect', async () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)
        const preEffect = { changes: [{ key: 'system.test' }] }

        sheet.document = { system: { preEffects: [preEffect] }, update: jest.fn() }
        await PreEffectItemSheet.DEFAULT_OPTIONS.actions.addAuthoringEntry.call(
            sheet,
            {},
            {
                dataset: {
                    action: 'addAuthoringEntry',
                    path: 'system.preEffects.0.resistanceOutcomes.success.changes',
                    entryType: 'change',
                },
            },
        )

        expect(preEffect.changes).toEqual([{ key: 'system.test' }])
        expect(sheet.document.update).toHaveBeenCalledWith({
            'system.preEffects': [
                expect.objectContaining({
                    changes: [{ key: 'system.test' }],
                    resistanceOutcomes: {
                        success: expect.objectContaining({
                            enabled: false,
                            changes: [expect.objectContaining({ key: '', value: '' })],
                        }),
                    },
                }),
            ],
        })
    })

    it('supplies editor-only outcome defaults for legacy entries without mutating them', () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)
        const legacy = [{ changes: [] }]

        const [prepared] = sheet._getEditorPreEffects(legacy)

        expect(prepared.resistanceOutcomes).toMatchObject({
            failure: { enabled: false, changes: [], ilarisModifiers: [] },
            success: { enabled: false, changes: [], ilarisModifiers: [] },
        })
        expect(legacy[0]).not.toHaveProperty('resistanceOutcomes')
    })

    it('attaches editor-only pathPrefix and derived summary to prepared pre-effects', () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)

        const [prepared] = sheet._getEditorPreEffects([
            {
                changes: [{ value: '4W6', damageType: 'FEUER' }],
                avoidTest: { enabled: true, attribut: 'KO', resistDifficulty: 12 },
            },
        ])

        expect(prepared.pathPrefix).toBe('system.preEffects.0')
        expect(prepared.summary).toContain('4W6')
        expect(prepared.summary).toContain('KO · Schwierigkeit 12')
    })

    it('adds a change at the selected nested outcome path', async () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)
        sheet.document = {
            system: { preEffects: [{ changes: [], resistanceOutcomes: { success: {} } }] },
            update: jest.fn(),
        }

        await PreEffectItemSheet.DEFAULT_OPTIONS.actions.addAuthoringEntry.call(
            sheet,
            {},
            {
                dataset: {
                    action: 'addAuthoringEntry',
                    path: 'system.preEffects.0.resistanceOutcomes.success.changes',
                    entryType: 'change',
                },
            },
        )

        expect(sheet.document.update).toHaveBeenCalledWith({
            'system.preEffects': [
                expect.objectContaining({
                    resistanceOutcomes: expect.objectContaining({
                        success: expect.objectContaining({
                            changes: [expect.objectContaining({ key: '', value: '' })],
                        }),
                    }),
                }),
            ],
        })
    })

    it('lists only configured creature Actors as stable summon source UUIDs', async () => {
        global.game.settings.get.mockImplementation((_namespace, key) =>
            key === 'kreaturenPacks' ? '["Ilaris.kreaturen"]' : '[]',
        )
        global.game.packs = new Map([
            [
                'Ilaris.kreaturen',
                {
                    collection: 'Ilaris.kreaturen',
                    metadata: { type: 'Actor', label: 'Kreaturen' },
                    getIndex: jest.fn(),
                    index: [
                        { _id: 'raben', name: 'Krähenschwarm', type: 'kreatur' },
                        { _id: 'held', name: 'Heldin', type: 'character' },
                    ],
                },
            ],
            [
                'Ilaris.items',
                {
                    collection: 'Ilaris.items',
                    metadata: { type: 'Item', label: 'Gegenstände' },
                    getIndex: jest.fn(),
                    index: [{ _id: 'not-an-actor', name: 'Nicht verfügbar', type: 'kreatur' }],
                },
            ],
        ])
        const sheet = Object.create(PreEffectItemSheet.prototype)

        await expect(sheet._buildSummonCreatureOptions()).resolves.toEqual([
            {
                actors: [
                    {
                        name: 'Krähenschwarm',
                        uuid: 'Compendium.Ilaris.kreaturen.Actor.raben',
                    },
                ],
                packName: 'Kreaturen',
            },
        ])
    })

    it('defines independent structured creature-override defaults', () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)

        expect(sheet._defaultSummonCreatureOverride()).toEqual({
            path: '',
            value: '',
            amplifiedByMaechtigeMagie: false,
            maechtigBonus: '',
        })
    })

    it('persists a creature override without touching summon-item authoring', async () => {
        const sheet = new PreEffectItemSheet()
        sheet.document = {
            system: {
                preEffects: [
                    {
                        summonItem: { enabled: true, overrides: [{ path: 'system.tp' }] },
                        summonCreature: { enabled: true, overrides: [] },
                    },
                ],
            },
            update: jest.fn(),
        }

        await PreEffectItemSheet.DEFAULT_OPTIONS.actions.addAuthoringEntry.call(
            sheet,
            {},
            {
                dataset: {
                    action: 'addAuthoringEntry',
                    path: 'system.preEffects.0.summonCreature.overrides',
                    entryType: 'creatureOverride',
                },
            },
        )

        expect(sheet.document.update).toHaveBeenCalledWith({
            'system.preEffects': [
                expect.objectContaining({
                    summonItem: { enabled: true, overrides: [{ path: 'system.tp' }] },
                    summonCreature: expect.objectContaining({
                        overrides: [expect.objectContaining({ path: '', value: '' })],
                    }),
                }),
            ],
        })
    })

    it('persists a creature override without touching summon-item authoring', async () => {
        const sheet = new PreEffectItemSheet()
        sheet.document = {
            system: {
                preEffects: [
                    {
                        summonItem: { enabled: true, overrides: [{ path: 'system.tp' }] },
                        summonCreature: { enabled: true, overrides: [] },
                    },
                ],
            },
            update: jest.fn(),
        }

        await PreEffectItemSheet.DEFAULT_OPTIONS.actions.addAuthoringEntry.call(
            sheet,
            {},
            {
                dataset: {
                    action: 'addAuthoringEntry',
                    path: 'system.preEffects.0.summonCreature.overrides',
                    entryType: 'creatureOverride',
                },
            },
        )

        expect(sheet.document.update).toHaveBeenCalledWith({
            'system.preEffects': [
                expect.objectContaining({
                    summonItem: { enabled: true, overrides: [{ path: 'system.tp' }] },
                    summonCreature: expect.objectContaining({
                        overrides: [expect.objectContaining({ path: '', value: '' })],
                    }),
                }),
            ],
        })
    })

    it('creates an empty, type-specific domination-check entry', () => {
        const sheet = Object.create(PreEffectItemSheet.prototype)

        expect(sheet._defaultDominationCheck()).toEqual({
            kreaturentyp: '',
            difficulty: 12,
            probeType: 'attribut',
            attribut: '',
            fertigkeit: '',
            talent: '',
        })
    })

    it('normalizes indexed pre-effects before adding and removing entries', async () => {
        const sheet = new PreEffectItemSheet()
        sheet.document = {
            system: { preEffects: { 0: { changes: [] } } },
            update: jest.fn(),
        }

        await PreEffectItemSheet.DEFAULT_OPTIONS.actions.addPreEffect.call(sheet)
        await PreEffectItemSheet.DEFAULT_OPTIONS.actions.deleteAuthoringEntry.call(
            sheet,
            {},
            {
                dataset: {
                    action: 'deleteAuthoringEntry',
                    path: 'system.preEffects',
                    entryIndex: '0',
                },
            },
        )

        expect(sheet.document.update).toHaveBeenNthCalledWith(1, {
            'system.preEffects': [expect.objectContaining({ changes: [] }), expect.any(Object)],
        })
        expect(sheet.document.update).toHaveBeenNthCalledWith(2, { 'system.preEffects': [] })
    })
})
