/**
 * Tests for toArray() — Foundry V14 ObjectField normalization
 *
 * @spec openspec/changes/add-pre-effect-unit-tests/specs/pre-effect-unit-tests/spec.md
 */
import {
    applyPreEffectOperation,
    applyInstantPreEffect,
    applyPreEffects,
    createActiveEffectFromPreEffect,
    materializePreEffectValue,
    getIndependentSideEffectIds,
    toArray,
} from '../pre-effects-processor.js'
import * as damageHelpers from '../../../combat/dialogs/shared-dialog-helpers.js'

function createTargetActor(overrides = {}) {
    return {
        id: 'target-id',
        name: 'Target',
        effects: [],
        type: 'held',
        system: {
            abgeleitete: { ws: 5, ws_stern: 5 },
            gesundheit: { wunden: 0, erschoepfung: 0 },
        },
        update: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    }
}

beforeEach(() => {
    global.ActiveEffect.createDocuments = jest.fn().mockResolvedValue([])
    global.ChatMessage.create = jest.fn().mockResolvedValue(undefined)
    global.game.settings.get = jest.fn((_namespace, key) => {
        if (key === 'damageTypes') {
            return JSON.stringify([
                { value: 'PROFAN', label: 'Profan', behavior: {} },
                { value: 'FEUER', label: 'Feuer', behavior: { bypassesArmor: true } },
                { value: 'STUMPF', label: 'Stumpf', behavior: { targetsErschoepfung: true } },
                { value: 'HEILUNG', label: 'Heilung', behavior: { healing: true } },
            ])
        }
        if (key === 'lepSystem') return false
        return undefined
    })
    global.CONFIG = { ILARIS: { schadenstypen: { PROFAN: 'Profan', FEUER: 'Feuer' } } }
    global.CONST = { CHAT_MESSAGE_STYLES: { OTHER: 0 } }
})

describe('toArray', () => {
    it('returns array unchanged when input is already an array', () => {
        const input = [{ a: 1 }, { b: 2 }]
        const result = toArray(input)

        // Same reference returned (pass-through)
        expect(result).toBe(input)
        expect(result).toEqual([{ a: 1 }, { b: 2 }])
    })

    it('normalizes ObjectField {0:{a}, 1:{b}} to array [{a}, {b}]', () => {
        const input = { 0: { a: 1 }, 1: { b: 2 } }
        const result = toArray(input)

        expect(Array.isArray(result)).toBe(true)
        expect(result).toEqual([{ a: 1 }, { b: 2 }])
    })

    it('returns empty array for null', () => {
        expect(toArray(null)).toEqual([])
    })

    it('returns empty array for undefined', () => {
        expect(toArray(undefined)).toEqual([])
    })

    it('returns empty array for empty object', () => {
        expect(toArray({})).toEqual([])
    })
})

describe('elemental side effect deduplication', () => {
    it('does not request a separate Nachbrennen test for Feuer damage on the same cast', () => {
        global.game.settings.get = jest.fn((_namespace, key) =>
            key === 'damageTypes'
                ? JSON.stringify([
                      {
                          value: 'FEUER',
                          label: 'Feuer',
                          behavior: { elementalSideEffect: 'nachbrennen' },
                      },
                  ])
                : undefined,
        )
        const preEffect = {
            changes: [{ key: 'system.gesundheit.wunden', damageType: 'FEUER', value: '4W6' }],
            elementalSideEffectIds: ['nachbrennen'],
        }
        expect(getIndependentSideEffectIds(preEffect)).toEqual([])
    })

    it('keeps a standalone effect when only another Pre-Effect contains Feuer damage', () => {
        global.game.settings.get = jest.fn((_namespace, key) =>
            key === 'damageTypes'
                ? JSON.stringify([
                      {
                          value: 'FEUER',
                          label: 'Feuer',
                          behavior: { elementalSideEffect: 'nachbrennen' },
                      },
                  ])
                : undefined,
        )
        const independent = { elementalSideEffectIds: ['nachbrennen'], changes: [] }
        expect(getIndependentSideEffectIds(independent)).toEqual(['nachbrennen'])
    })

    it('applies a configured Feuer effect without opening a second standalone resistance prompt', async () => {
        const target = createTargetActor()
        global.game.actors = { get: jest.fn(() => target) }
        global.game.settings.get = jest.fn((_namespace, key) =>
            key === 'damageTypes'
                ? JSON.stringify([
                      {
                          value: 'FEUER',
                          label: 'Feuer',
                          behavior: { elementalSideEffect: 'nachbrennen' },
                      },
                  ])
                : undefined,
        )
        const preEffect = {
            baseDuration: 1,
            changes: [
                { key: 'system.gesundheit.wunden', type: 'add', value: '1', damageType: 'FEUER' },
            ],
            elementalSideEffectIds: ['nachbrennen'],
        }
        await applyPreEffects(
            { success: true },
            {
                item: {
                    uuid: 'Item.fire',
                    name: 'Feuerprobe',
                    system: { preEffects: [preEffect] },
                },
                actor: { id: 'caster', uuid: 'Actor.caster' },
                selectedActors: [{ actorId: target.id }],
                speaker: {},
            },
        )
        expect(global.ChatMessage.create).not.toHaveBeenCalled()
        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledTimes(1)
    })
})

describe('materializePreEffectValue', () => {
    it('applies a Mächtige-Magie bonus only after each configured QS interval', () => {
        const modifier = {
            value: '1',
            amplifiedByMaechtigeMagie: true,
            maechtigBonus: '+1',
            maechtigEvery: 2,
        }

        expect(materializePreEffectValue(modifier, 0)).toBe('1')
        expect(materializePreEffectValue(modifier, 1)).toBe('1')
        expect(materializePreEffectValue(modifier, 2)).toBe('1+1')
        expect(materializePreEffectValue(modifier, 3)).toBe('1+1')
        expect(materializePreEffectValue(modifier, 4)).toBe('1+1+1')
    })
})

describe('pre-effect processor', () => {
    it('materializes a wound DOT without an explicit type as registered PROFAN', async () => {
        const key = 'system.gesundheit.wunden'
        await createActiveEffectFromPreEffect(
            createTargetActor(),
            { changes: [{ key, type: 'dot', value: '2W6' }] },
            { uuid: 'Actor.caster' },
            { name: 'Wundquelle', uuid: 'Item.wundquelle', system: {} },
            2,
            0,
        )

        expect(
            ActiveEffect.createDocuments.mock.calls[0][0][0].flags.ilaris.dotDamageTypes,
        ).toEqual([{ key, damageType: 'PROFAN' }])
    })

    it.each(['system.gesundheit.erschoepfung', 'system.gesundheit.erschoepfungen'])(
        'materializes a valid %s DOT and preserves its source key',
        async (key) => {
            const source = {
                changes: [{ key, type: 'dot', value: '2W6', damageType: 'STUMPF' }],
            }
            const snapshot = structuredClone(source)

            await createActiveEffectFromPreEffect(
                createTargetActor(),
                source,
                { uuid: 'Actor.caster' },
                { name: 'Glühende Glut', uuid: 'Item.glut', system: {} },
                2,
                0,
            )

            expect(ActiveEffect.createDocuments).toHaveBeenCalledTimes(1)
            const created = ActiveEffect.createDocuments.mock.calls[0][0][0]
            expect(created.changes).toContainEqual(expect.objectContaining({ key, type: 'dot' }))
            expect(created.flags.ilaris.dotDamageTypes).toEqual([{ key, damageType: 'STUMPF' }])
            expect(source).toEqual(snapshot)
        },
    )

    it.each([
        ['system.gesundheit.erschoepfung', undefined],
        ['system.gesundheit.erschoepfung', 'PROFAN'],
        ['system.gesundheit.wunden', 'STUMPF'],
        ['system.gesundheit.wunden', 'MISSING'],
        ['system.gesundheit.wunden', 'HEILUNG'],
        ['system.gesundheit.wunden.extra', 'PROFAN'],
    ])(
        'rejects an invalid authored DOT pair %s / %s before creating an effect',
        async (key, type) => {
            global.ui = { notifications: { error: jest.fn() } }
            const target = createTargetActor()

            await createActiveEffectFromPreEffect(
                target,
                {
                    changes: [
                        { key, type: 'dot', value: '11', ...(type ? { damageType: type } : {}) },
                    ],
                },
                { uuid: 'Actor.caster' },
                { name: 'Glühende Glut', uuid: 'Item.glut', system: {} },
                2,
                0,
            )

            expect(ActiveEffect.createDocuments).not.toHaveBeenCalled()
            expect(target.update).not.toHaveBeenCalled()
            expect(ui.notifications.error).toHaveBeenCalled()
        },
    )

    it('requests one target-owned countercheck for explicit no-damage ids with source skill precedence', async () => {
        const target = createTargetActor({ testUserPermission: jest.fn().mockReturnValue(true) })
        global.CONST.DOCUMENT_OWNERSHIP_LEVELS = { OWNER: 3 }
        global.game.actors = { get: jest.fn(() => target) }
        global.game.users = [{ id: 'owner-id', active: true, isGM: false }]
        const dialog = {
            item: {
                name: 'Elementarwirkung',
                uuid: 'Item.elemental',
                system: {
                    preEffects: [
                        {
                            baseDuration: 0,
                            instant: false,
                            changes: [],
                            elementalSideEffectIds: ['niederschmettern', 'zurueckstossen'],
                            elementalDamageType: 'FEUER',
                            avoidTest: {
                                enabled: true,
                                fertigkeit: 'Athletik',
                                talent: 'Klettern',
                                resistDifficulty: 16,
                            },
                        },
                    ],
                },
            },
            selectedActors: [{ actorId: 'target-id' }],
            actor: { id: 'caster-id', uuid: 'Actor.caster' },
            speaker: {},
            maneuverDurationBonus: 0,
            maechtigeMagieQs: 2,
        }

        await applyPreEffects({ success: true }, dialog)

        expect(ChatMessage.create).toHaveBeenCalledTimes(1)
        const content = ChatMessage.create.mock.calls[0][0].content
        const encoded = content.match(/data-pre-effect-data="([^"]+)"/)[1]
        expect(JSON.parse(decodeURIComponent(encoded))).toMatchObject({
            elementalSideEffectIds: ['niederschmettern', 'zurueckstossen'],
            avoidTest: { fertigkeit: 'Athletik', talent: 'Klettern', resistDifficulty: 16 },
            maechtigeQs: 2,
        })
        expect(ActiveEffect.createDocuments).not.toHaveBeenCalled()
    })

    it('binds a selected weapon once without creating an Actor effect for every target', async () => {
        const weapon = {
            id: 'sword',
            type: 'nahkampfwaffe',
            flags: { ilaris: { weaponEnchantments: [] } },
            update: jest.fn().mockImplementation(async (data) => {
                weapon.flags.ilaris.weaponEnchantments = data['flags.ilaris.weaponEnchantments']
            }),
        }
        const caster = createTargetActor({
            id: 'caster-id',
            uuid: 'Actor.caster',
            items: new Map([[weapon.id, weapon]]),
        })

        await applyPreEffects(
            { success: true },
            {
                item: { name: 'Bannschwert', uuid: 'Item.bannschwert', system: {} },
                actor: caster,
                selectedActors: [{ actorId: 'unrelated-target' }],
                speaker: {},
                maneuverDurationBonus: 0,
            },
            {},
            {
                applicationId: 'bannschwert-cast',
                preEffects: [
                    {
                        weaponEnchantment: {
                            enabled: true,
                            selectedWeaponId: weapon.id,
                            magisch: true,
                            banishmentBonus: 2,
                            lifecycle: { type: 'persistent' },
                        },
                    },
                ],
            },
        )

        expect(weapon.update).toHaveBeenCalledWith({
            'flags.ilaris.weaponEnchantments': [
                expect.objectContaining({
                    applicationId: 'bannschwert-cast:caster-id',
                    magisch: true,
                    banishmentBonus: 2,
                }),
            ],
        })
        expect(global.ActiveEffect.createDocuments).not.toHaveBeenCalled()
    })

    it('routes a selected Item Pre-Effect to only that owned Item with separate transfer data', async () => {
        const selected = {
            id: 'selected-armor',
            type: 'ruestung',
            system: { rs: 1, gewicht: 2 },
            effects: [],
            createEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }
        const other = {
            id: 'other-armor',
            type: 'ruestung',
            system: { rs: 1, gewicht: 2 },
            effects: [],
            createEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }
        const caster = createTargetActor({
            id: 'caster-id',
            uuid: 'Actor.caster',
            items: new Map([
                [selected.id, selected],
                [other.id, other],
            ]),
        })
        global.game.actors = { get: jest.fn((id) => (id === caster.id ? caster : undefined)) }

        await applyPreEffects(
            { success: true },
            {
                item: { name: 'Rüstungszauber', uuid: 'Item.spell', system: {} },
                actor: caster,
                selectedActors: [{ actorId: caster.id }],
                speaker: {},
            },
            {},
            {
                applicationId: 'cast-one',
                preEffects: [
                    {
                        baseDuration: 2,
                        itemTarget: {
                            enabled: true,
                            types: ['ruestung'],
                            selectedItemId: selected.id,
                            changes: [{ key: 'system.rs', type: 'add', value: '2' }],
                            ilarisModifiers: [{ target: 'probe', value: '1' }],
                        },
                    },
                ],
            },
        )

        expect(selected.createEmbeddedDocuments).toHaveBeenCalledWith(
            'ActiveEffect',
            expect.arrayContaining([
                expect.objectContaining({
                    transfer: false,
                    changes: [
                        expect.objectContaining({ key: 'system.rs', type: 'add', value: '2' }),
                    ],
                    flags: {
                        ilaris: expect.objectContaining({
                            applicationId: 'cast-one:caster-id',
                            targetItemId: selected.id,
                        }),
                    },
                }),
                expect.objectContaining({
                    transfer: true,
                    changes: [],
                    system: expect.objectContaining({
                        ilarisModifiers: [
                            expect.objectContaining({
                                selector: expect.objectContaining({ itemId: selected.id }),
                            }),
                        ],
                    }),
                }),
            ]),
        )
        expect(other.createEmbeddedDocuments).not.toHaveBeenCalled()
        expect(global.ActiveEffect.createDocuments).not.toHaveBeenCalled()
    })

    it('rejects a stale Item selection without creating an effect', async () => {
        const caster = createTargetActor({
            id: 'caster-id',
            uuid: 'Actor.caster',
            items: new Map(),
        })
        global.game.actors = { get: jest.fn((id) => (id === caster.id ? caster : undefined)) }
        global.ui = { notifications: { error: jest.fn() } }

        await applyPreEffects(
            { success: true },
            {
                item: { name: 'Rüstungszauber', uuid: 'Item.spell', system: {} },
                actor: caster,
                selectedActors: [{ actorId: caster.id }],
                speaker: {},
            },
            {},
            {
                preEffects: [
                    {
                        itemTarget: {
                            enabled: true,
                            types: ['ruestung'],
                            selectedItemId: 'removed-armor',
                            changes: [{ key: 'system.rs', type: 'add', value: '2' }],
                        },
                    },
                ],
            },
        )

        expect(global.ui.notifications.error).toHaveBeenCalledWith(
            expect.stringMatching(/eigenen Gegenstand/),
        )
        expect(global.ActiveEffect.createDocuments).not.toHaveBeenCalled()
    })

    it('does not materialize Corpofrigo after the target Magieresistenz defeats the cast', async () => {
        const target = createTargetActor()
        global.game.actors = { get: jest.fn(() => target) }

        await applyPreEffects(
            { success: false },
            {
                item: {
                    name: 'Corpofrigo Kälteschock',
                    system: {
                        preEffects: [
                            {
                                baseDuration: 8,
                                changes: [],
                                ilarisModifiers: [
                                    {
                                        operation: 'multiply',
                                        phase: 'prepare',
                                        target: 'gs',
                                        value: '0.5',
                                    },
                                ],
                            },
                        ],
                    },
                },
                actor: { uuid: 'Actor.caster' },
                selectedActors: [{ actorId: target.id }],
                speaker: {},
            },
        )

        expect(global.ActiveEffect.createDocuments).not.toHaveBeenCalled()
    })

    it('does not process creature summons after a failed cast', async () => {
        const caster = createTargetActor({ id: 'caster-id', uuid: 'Actor.caster' })
        global.fromUuid = jest.fn()

        await applyPreEffects(
            { success: false },
            { item: { name: 'Beschwörung', system: {} }, actor: caster, speaker: {} },
            {},
            {
                preEffects: [
                    {
                        summonCreature: {
                            enabled: true,
                            selectedCreatureUuid: 'Compendium.Ilaris.kreaturen.Actor.daemon',
                        },
                    },
                ],
            },
        )

        expect(global.fromUuid).not.toHaveBeenCalled()
    })

    it('dispatches a successful summonCreature pre-effect without changing summonItem handling', async () => {
        const caster = createTargetActor({ id: 'caster-id', uuid: 'Actor.caster' })
        const applyDamage = jest.spyOn(damageHelpers, '_applyDamageDirectly')
        const created = { actor: { sheet: { render: jest.fn() } } }
        global.game.settings.get = jest.fn((_namespace, key) =>
            key === 'kreaturenPacks' ? '["Ilaris.kreaturen"]' : undefined,
        )
        global.game.actors = new Map([[caster.id, caster]])
        global.Actor = {
            implementation: {
                create: jest.fn(async (data) => ({
                    id: 'summon-base',
                    flags: data.flags,
                    toObject: () => data,
                    getTokenDocument: jest.fn().mockResolvedValue({
                        width: 1,
                        height: 1,
                        toObject: () => ({ width: 1, height: 1 }),
                    }),
                })),
            },
        }
        global.foundry = {
            ...global.foundry,
            utils: { ...global.foundry?.utils, diffObject: jest.fn().mockReturnValue({}) },
        }
        global.canvas = {
            scene: {
                dimensions: { width: 500, height: 500 },
                tokens: [],
                createEmbeddedDocuments: jest.fn().mockResolvedValue([created]),
            },
            grid: { size: 100 },
            tokens: {
                controlled: [{ actor: { id: caster.id }, document: { x: 100, y: 100 } }],
            },
        }
        global.fromUuid = jest.fn().mockResolvedValue({
            documentName: 'Actor',
            type: 'kreatur',
            pack: 'Ilaris.kreaturen',
            uuid: 'Compendium.Ilaris.kreaturen.Actor.daemon',
            system: { kreaturentyp: 'daemon' },
            getTokenDocument: jest.fn().mockResolvedValue({
                width: 1,
                height: 1,
                toObject: () => ({ width: 1, height: 1 }),
            }),
        })

        await applyPreEffects(
            { success: true },
            {
                item: { name: 'Beschwörung', system: {} },
                actor: caster,
                selectedActors: [{ actorId: 'unrelated-target' }],
                speaker: {},
            },
            {},
            {
                targetingMode: 'manual',
                targets: [{ actorId: caster.id, isCasterTarget: true }],
                preEffects: [
                    {
                        instant: true,
                        changes: [
                            { key: 'system.gesundheit.wunden', value: '3', damageType: 'PROFAN' },
                        ],
                    },
                    {
                        summonCreature: {
                            enabled: true,
                            kreaturentypen: ['daemon'],
                            selectedCreatureUuid: 'Compendium.Ilaris.kreaturen.Actor.daemon',
                        },
                    },
                ],
            },
        )

        expect(canvas.scene.createEmbeddedDocuments).toHaveBeenCalledWith('Token', [
            expect.objectContaining({ actorLink: false }),
        ])
        expect(canvas.scene.createEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(created.actor.sheet.render).toHaveBeenCalledWith(true)
        expect(applyDamage).not.toHaveBeenCalled()
        applyDamage.mockRestore()
    })

    it('uses an explicit form list instead of source pre-effects and records form provenance', async () => {
        const caster = createTargetActor({ id: 'caster-id', uuid: 'Actor.caster' })
        global.game.actors = { get: jest.fn((id) => (id === caster.id ? caster : undefined)) }
        const spell = {
            name: 'Fortifex',
            uuid: 'Item.fortifex',
            system: {
                preEffects: [
                    { baseDuration: 2, changes: [{ key: 'system.base', type: 'add', value: '1' }] },
                ],
            },
        }
        const replacement = {
            baseDuration: 4,
            changes: [{ key: 'system.replacement', type: 'add', value: '2' }],
        }

        await applyPreEffects(
            { success: true },
            { item: spell, actor: caster, selectedActors: [{ actorId: caster.id }], speaker: {} },
            {},
            {
                preEffects: [replacement],
                spellModificationId: 'schimmernder-schild',
                zoneRegionId: 'zone-region-1',
            },
        )

        const created = global.ActiveEffect.createDocuments.mock.calls[0][0][0]
        expect(created.changes).toEqual([
            expect.objectContaining({ key: 'system.replacement', value: '2' }),
        ])
        expect(created.flags.ilaris.spellModificationId).toBe('schimmernder-schild')
        expect(created.flags.ilaris.zoneRegionId).toBe('zone-region-1')
    })

    it('routes a canonical condition pre-effect to one status-bearing condition effect', async () => {
        global.CONFIG.statusEffects = {
            Position4: {
                id: 'Position4',
                name: 'Sehr schlechte Position (Liegend)',
                img: 'falling.svg',
                changes: [{ key: 'system.modifikatoren.nahkampfmod', mode: 2, value: -4 }],
            },
        }
        const target = createTargetActor()

        await createActiveEffectFromPreEffect(
            target,
            { condition: { enabled: true, statusId: 'Position4' } },
            { uuid: 'Actor.attacker' },
            {
                name: 'Niederwerfen',
                uuid: 'Compendium.Ilaris.manover.Item.niederwerfen',
                system: {},
            },
            0,
            0,
            0,
            'knockdown',
            {},
            'maneuver',
        )

        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    name: 'Sehr schlechte Position (Liegend)',
                    statuses: ['Position4'],
                    system: expect.objectContaining({
                        ilarisCondition: expect.objectContaining({
                            statusId: 'Position4',
                            sources: [
                                expect.objectContaining({
                                    id: 'knockdown:0',
                                    type: 'preEffect',
                                    origin: 'Compendium.Ilaris.manover.Item.niederwerfen',
                                }),
                            ],
                        }),
                    }),
                }),
            ],
            { parent: target },
        )
    })

    it('materializes a combined Sturm condition and marker with shared spell-form provenance', async () => {
        global.CONFIG.statusEffects = {
            Position4: {
                id: 'Position4',
                name: 'Sehr schlechte Position (Liegend)',
                changes: [{ key: 'system.modifikatoren.nahkampfmod', mode: 2, value: -4 }],
            },
        }
        const target = createTargetActor()
        const spell = { name: 'Aeolitus Windgebraus', uuid: 'Item.aeolitus', system: {} }

        await createActiveEffectFromPreEffect(
            target,
            {
                condition: { enabled: true, statusId: 'Position4' },
                marker: { enabled: true, id: 'zurueckgestossen', label: 'Zurückgestoßen' },
                castSkill: 'Luft',
            },
            { uuid: 'Actor.caster' },
            spell,
            0,
            0,
            0,
            'aeolitus-cast',
            {},
            'uebernatuerlich',
            'sturm',
            'zone-aeolitus',
            null,
            'target-token',
        )

        const [conditionData] = global.ActiveEffect.createDocuments.mock.calls[0][0]
        const [markerData] = global.ActiveEffect.createDocuments.mock.calls[1][0]
        expect(conditionData.system.ilarisCondition.sources[0]).toMatchObject({
            origin: 'Item.aeolitus',
            castSkill: 'Luft',
            applicationId: 'aeolitus-cast',
        })
        expect(markerData).toMatchObject({ name: 'Zurückgestoßen — Aeolitus Windgebraus' })
        expect(markerData.flags.ilaris).toMatchObject({
            spellUuid: 'Item.aeolitus',
            casterUuid: 'Actor.caster',
            spellModificationId: 'sturm',
            zoneRegionId: 'zone-aeolitus',
            targetTokenId: 'target-token',
        })
    })

    it('materializes maneuver provenance and its opposed-escape ending without spell replacement', async () => {
        const target = createTargetActor()
        await createActiveEffectFromPreEffect(
            target,
            {
                changes: [{ key: 'system.modifikatoren.nahkampfmod', type: 'add', value: '-1' }],
                ilarisModifiers: [{ phase: 'roll', target: 'vt', value: '-1' }],
                ilarisEnding: { type: 'opposedEscape' },
            },
            { uuid: 'Actor.grappler' },
            { name: 'Umklammern', uuid: 'Compendium.Ilaris.manover.Item.umklammern', system: {} },
            0,
            0,
            2,
            'maneuver-application',
            {},
            'maneuver',
        )

        const created = global.ActiveEffect.createDocuments.mock.calls[0][0][0]
        expect(created.system.ilarisSource).toBe('ordinary')
        expect(created.system.ilarisModifiers[0]).not.toHaveProperty('stacking')
        expect(created.flags.ilaris).toMatchObject({
            sourceType: 'maneuver',
            maneuverUuid: 'Compendium.Ilaris.manover.Item.umklammern',
            sourceActorUuid: 'Actor.grappler',
            preEffectIndex: 2,
            applicationId: 'maneuver-application',
        })
        expect(created.system.ilarisEnding).toEqual({
            type: 'opposedEscape',
            sourceActorUuid: 'Actor.grappler',
        })
    })

    it('deselects only the selector-selected equipped weapon', async () => {
        const mainWeapon = {
            type: 'nahkampfwaffe',
            system: { hauptwaffe: true, nebenwaffe: false },
            update: jest.fn().mockResolvedValue(undefined),
        }
        const secondaryWeapon = {
            type: 'nahkampfwaffe',
            system: { hauptwaffe: false, nebenwaffe: true },
            update: jest.fn().mockResolvedValue(undefined),
        }
        const target = createTargetActor({ items: [mainWeapon, secondaryWeapon] })

        await applyPreEffectOperation(
            target,
            { operation: 'deselectEquippedWeapon' },
            { selector: 'Nebenwaffe' },
        )

        expect(mainWeapon.update).not.toHaveBeenCalled()
        expect(secondaryWeapon.update).toHaveBeenCalledWith({ 'system.nebenwaffe': false })
    })

    it('normalizes W formulas, applies MÃ¤chtige Magie bonuses, and forwards the damage type', async () => {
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
        const target = createTargetActor()

        await applyInstantPreEffect(
            target,
            {
                changes: [
                    {
                        value: '2W6',
                        maechtigBonus: '2',
                        amplifiedByMaechtigeMagie: true,
                        damageType: 'FEUER',
                    },
                ],
            },
            2,
            { alias: 'Caster' },
        )

        expect(formulas).toEqual(['2d6+2+2'])
        expect(target.update).toHaveBeenCalledWith({ 'system.gesundheit.wunden': 2 })
        expect(global.ChatMessage.create).toHaveBeenCalledWith(
            expect.objectContaining({ content: expect.stringContaining('Feuer') }),
        )
    })

    it('identifies the escaped zone source on a damage message even when no wound is inflicted', async () => {
        global.Roll = class {
            constructor() {
                this.total = 2
            }
            async evaluate() {
                return this
            }
        }
        global.foundry.utils.escapeHTML = (value) =>
            String(value).replaceAll('<', '&lt;').replaceAll('>', '&gt;')
        await applyInstantPreEffect(
            createTargetActor(),
            { changes: [{ value: '2', damageType: 'PROFAN' }] },
            0,
            { alias: 'Caster' },
            null,
            { sourceName: 'Wand <Dornen>' },
        )
        expect(global.ChatMessage.create).toHaveBeenCalledWith(
            expect.objectContaining({
                flavor: expect.stringContaining('Wand &lt;Dornen&gt;'),
                content: expect.stringContaining('keine Einschränkungen'),
            }),
        )
    })

    it('falls back to the numeric prefix when a formula cannot be evaluated', async () => {
        global.Roll = class {
            constructor() {
                throw new Error('invalid formula')
            }
        }
        const target = createTargetActor()

        await applyInstantPreEffect(
            target,
            { changes: [{ value: '6invalid', damageType: 'PROFAN' }] },
            0,
            {},
        )

        expect(target.update).toHaveBeenCalledWith({ 'system.gesundheit.wunden': 1 })
    })

    it('routes each instant hit on an unowned synthetic token to its owner, preserving side-effect suppression', async () => {
        global.Roll = class {
            constructor() {
                this.total = 3
            }
            async evaluate() {
                return this
            }
        }
        const targetActor = createTargetActor({
            isToken: true,
            token: { id: 'token-id' },
            canUserModify: () => false,
        })
        const target = { actorId: 'target-id', tokenId: 'token-id', actorLink: false }
        const route = jest.spyOn(damageHelpers, 'routeDamageToOwner').mockResolvedValue()
        try {
            await applyInstantPreEffect(
                targetActor,
                {
                    changes: [
                        { value: '3', damageType: 'FEUER', suppressElementalSideEffect: true },
                        { value: '3', damageType: 'PROFAN' },
                    ],
                },
                0,
                { alias: 'Caster' },
                target,
            )
            expect(route).toHaveBeenCalledTimes(2)
            expect(route).toHaveBeenNthCalledWith(
                1,
                target,
                3,
                'FEUER',
                false,
                { alias: 'Caster' },
                { suppressElementalSideEffect: true },
            )
            expect(route).toHaveBeenNthCalledWith(
                2,
                target,
                3,
                'PROFAN',
                false,
                { alias: 'Caster' },
                { suppressElementalSideEffect: false },
            )
            expect(targetActor.update).not.toHaveBeenCalled()
        } finally {
            route.mockRestore()
        }
    })

    it('creates one ActiveEffect with mapped changes, origin metadata, and effective duration', async () => {
        const target = createTargetActor()
        const caster = { uuid: 'Actor.caster' }
        const spell = {
            name: 'Axxeleratus',
            uuid: 'Actor.caster.Item.spell',
            system: { fertigkeiten: 'Bewegung' },
        }

        await createActiveEffectFromPreEffect(
            target,
            {
                changes: [
                    { key: 'system.abgeleitete.gs', type: 'add', value: '4', priority: 20 },
                    {
                        key: 'system.modifikatoren.verteidigungmod',
                        type: 'multiply',
                        value: '2',
                        amplifiedByMaechtigeMagie: true,
                        maechtigBonus: '+1',
                        priority: 0,
                    },
                    { key: 'system.test', type: 'override', value: '7' },
                    { key: 'system.custom', type: 'custom', value: 'x' },
                ],
            },
            caster,
            spell,
            7,
            2,
        )

        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    name: 'Axxeleratus',
                    origin: 'Actor.caster',
                    changes: [
                        { key: 'system.abgeleitete.gs', mode: 2, value: '4', priority: 20 },
                        {
                            key: 'system.modifikatoren.verteidigungmod',
                            mode: 4,
                            value: '2+1+1',
                            priority: null,
                        },
                        { key: 'system.test', mode: 1, value: '7', priority: null },
                        { key: 'system.custom', mode: 10, value: 'x', priority: null },
                    ],
                    duration: { turns: 7 },
                    system: expect.objectContaining({
                        ilarisSource: 'uebernatuerlich',
                        ilarisModifiers: [],
                        ilarisTiming: {
                            durationType: 'ownerTurns',
                            expiresOn: 'turnEnd',
                            remaining: 7,
                            originalValue: 7,
                        },
                    }),
                    flags: {
                        ilaris: expect.objectContaining({
                            sourceType: 'uebernatuerlich',
                            spellName: 'Axxeleratus',
                            spellUuid: 'Actor.caster.Item.spell',
                            casterUuid: 'Actor.caster',
                            fertigkeiten: 'Bewegung',
                        }),
                    },
                }),
            ],
            { parent: target },
        )
    })

    it('does not create an effect for an empty change list', async () => {
        await createActiveEffectFromPreEffect(
            createTargetActor(),
            { changes: [] },
            { uuid: 'Actor.caster' },
            { name: 'Empty', uuid: 'Item.empty', system: {} },
            1,
            0,
        )

        expect(global.ActiveEffect.createDocuments).not.toHaveBeenCalled()
    })

    it('materializes an effect-owned Corpofesso interval from the target DH*', async () => {
        const target = createTargetActor({
            system: {
                abgeleitete: { ws: 5, ws_stern: 5, dh: 3 },
                gesundheit: { wunden: 0, erschoepfung: 0 },
            },
        })

        await createActiveEffectFromPreEffect(
            target,
            { changes: [], physicalExertion: { enabled: true } },
            { uuid: 'Actor.caster' },
            { name: 'Corpofesso Gliederschmerz', uuid: 'Item.corpofesso', system: {} },
            16,
            0,
        )

        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    name: 'Corpofesso Gliederschmerz',
                    changes: [],
                    duration: { turns: 16 },
                    system: expect.objectContaining({
                        ilarisPhysicalExertion: { interval: 3, progress: 0 },
                    }),
                }),
            ],
            { parent: target },
        )
    })

    it.each([
        [0, '2'],
        [1, '2'],
        [2, '3'],
        [3, '3'],
        [4, '4'],
        [8, '4'],
    ])('creates the capped DH* factor for %i Mächtige-Magie QS', async (qs, factor) => {
        await createActiveEffectFromPreEffect(
            createTargetActor(),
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
            },
            { uuid: 'Actor.caster' },
            { name: 'Movimento Dauerlauf', uuid: 'Item.movimento', system: {} },
            16,
            qs,
        )

        const [effectData] = global.ActiveEffect.createDocuments.mock.calls[0][0]
        expect(effectData.system.ilarisModifiers).toEqual([
            expect.objectContaining({ operation: 'multiply', target: 'dh', value: factor }),
        ])
    })

    it('keeps exponential Mächtige-Magie multiplication separate from stepped factors', async () => {
        await createActiveEffectFromPreEffect(
            createTargetActor(),
            {
                ilarisModifiers: [
                    {
                        operation: 'multiply',
                        phase: 'prepare',
                        target: 'gs',
                        value: '0.5',
                        amplifiedByMaechtigeMagie: true,
                        maechtigFactor: '0.5',
                        maechtigEvery: 2,
                    },
                ],
            },
            { uuid: 'Actor.caster' },
            { name: 'Corpofrigo', uuid: 'Item.corpofrigo', system: {} },
            16,
            4,
        )
        expect(
            global.ActiveEffect.createDocuments.mock.calls[0][0][0].system.ilarisModifiers[0].value,
        ).toBe('0.125')
    })

    it('does not create a nonfinite or nonpositive stepped DH* effect', async () => {
        await createActiveEffectFromPreEffect(
            createTargetActor(),
            {
                ilarisModifiers: [
                    {
                        operation: 'multiply',
                        phase: 'prepare',
                        target: 'dh',
                        value: '2',
                        amplifiedByMaechtigeMagie: true,
                        maechtigIncrement: -1,
                        maechtigEvery: 2,
                        maechtigMaxFactor: 4,
                    },
                ],
            },
            { uuid: 'Actor.caster' },
            { name: 'Fehlerhafter Bonus', uuid: 'Item.invalid', system: {} },
            16,
            2,
        )
        expect(global.ActiveEffect.createDocuments).not.toHaveBeenCalled()
    })

    it('copies a fixed valid Actor-system interval source and its current snapshot', async () => {
        const target = createTargetActor({
            system: {
                abgeleitete: { dh: 3, ws: 5 },
                attribute: { MU: { wert: 11 } },
            },
        })
        await createActiveEffectFromPreEffect(
            target,
            { physicalExertion: { enabled: true, intervalSource: 'system.attribute.MU.wert' } },
            { uuid: 'Actor.caster' },
            { name: 'Testzauber', uuid: 'Item.test', system: {} },
            16,
            0,
        )
        expect(
            global.ActiveEffect.createDocuments.mock.calls[0][0][0].system.ilarisPhysicalExertion,
        ).toEqual({
            interval: 11,
            intervalSource: 'system.attribute.MU.wert',
            progress: 0,
        })
    })

    it('rejects an interval-source path outside Actor.system', async () => {
        await createActiveEffectFromPreEffect(
            createTargetActor(),
            { physicalExertion: { enabled: true, intervalSource: 'flags.secret' } },
            { uuid: 'Actor.caster' },
            { name: 'Testzauber', uuid: 'Item.test', system: {} },
            16,
            0,
        )
        expect(global.ActiveEffect.createDocuments).not.toHaveBeenCalled()
    })

    it('retains a configured path with an invalid current value without substituting DH*', async () => {
        const target = createTargetActor({
            system: { abgeleitete: { dh: 3 }, attribute: { MU: { wert: '11' } } },
        })
        await createActiveEffectFromPreEffect(
            target,
            { physicalExertion: { enabled: true, intervalSource: 'system.attribute.MU.wert' } },
            { uuid: 'Actor.caster' },
            { name: 'Testzauber', uuid: 'Item.test', system: {} },
            16,
            0,
        )
        expect(
            global.ActiveEffect.createDocuments.mock.calls[0][0][0].system.ilarisPhysicalExertion,
        ).toEqual({ interval: 0, intervalSource: 'system.attribute.MU.wert', progress: 0 })
    })

    it('materializes semantic modifiers and redirects native main attributes to roll-only data', async () => {
        const target = createTargetActor()
        await createActiveEffectFromPreEffect(
            target,
            {
                changes: [
                    {
                        key: 'system.attribute.GE.wert',
                        type: 'add',
                        value: '2',
                    },
                ],
                ilarisModifiers: [
                    {
                        phase: 'roll',
                        target: 'at',
                        value: '2',
                        amplifiedByMaechtigeMagie: true,
                        maechtigBonus: '+1',
                        diminishedValue: '1',
                    },
                    {
                        operation: 'multiply',
                        phase: 'prepare',
                        target: 'gs',
                        value: '0.5',
                        amplifiedByMaechtigeMagie: true,
                        maechtigFactor: '0.5',
                    },
                ],
            },
            { uuid: 'Actor.caster' },
            { name: 'Attributo', uuid: 'Item.attributo', system: {} },
            3,
            2,
        )

        const created = global.ActiveEffect.createDocuments.mock.calls[0][0][0]
        expect(created.changes).toEqual([])
        expect(created.system).toMatchObject({
            ilarisSource: 'uebernatuerlich',
            ilarisModifiers: expect.arrayContaining([
                expect.objectContaining({ target: 'ge', value: '2' }),
                expect.objectContaining({ target: 'at', value: '2+1+1' }),
                expect.objectContaining({
                    operation: 'multiply',
                    target: 'gs',
                    value: '0.125',
                }),
            ]),
        })
    })

    it('creates a timed spell-named zero-modifier marker without updating the actor', async () => {
        const target = createTargetActor()

        await createActiveEffectFromPreEffect(
            target,
            {
                changes: [
                    {
                        key: 'system.modifikatoren.manuellermod',
                        type: 'add',
                        value: '0',
                    },
                ],
            },
            { uuid: 'Actor.caster' },
            { name: 'Hexengalle', uuid: 'Item.hexengalle', system: {} },
            2,
            0,
        )

        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    name: 'Hexengalle',
                    changes: [
                        expect.objectContaining({
                            key: 'system.modifikatoren.manuellermod',
                            value: '0',
                        }),
                    ],
                    duration: { turns: 2 },
                }),
            ],
            { parent: target },
        )
        expect(target.update).not.toHaveBeenCalled()
    })

    it('creates independent effects for a self target and another target', async () => {
        const caster = { id: 'caster-id', uuid: 'Actor.caster' }
        const self = createTargetActor({ id: 'caster-id', name: 'Caster' })
        const other = createTargetActor({ id: 'other-id', name: 'Other' })
        global.game.actors = {
            get: jest.fn((id) => ({ 'caster-id': self, 'other-id': other })[id] ?? null),
        }
        const dialog = {
            item: {
                name: 'Buff',
                uuid: 'Item.buff',
                system: {
                    preEffects: {
                        0: {
                            baseDuration: 3,
                            instant: false,
                            changes: [{ key: 'system.test', type: 'add', value: '1' }],
                        },
                    },
                },
            },
            selectedActors: [{ actorId: 'caster-id' }, { actorId: 'other-id' }],
            actor: caster,
            speaker: {},
            maneuverDurationBonus: 2,
            maechtigeMagieQs: 0,
        }

        await applyPreEffects({ success: true }, dialog)

        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledTimes(2)
        expect(global.ActiveEffect.createDocuments.mock.calls[0][0][0].duration.turns).toBe(6)
        expect(global.ActiveEffect.createDocuments.mock.calls[1][0][0].duration.turns).toBe(5)
    })

    it('persists one concentration provenance on every created effect of a cast', async () => {
        const caster = { id: 'caster-id', uuid: 'Actor.caster' }
        const target = createTargetActor({ id: 'target-id' })
        global.game.actors = { get: jest.fn(() => target) }
        const dialog = {
            item: {
                name: 'Konzentrierter Effekt',
                uuid: 'Item.concentration',
                system: {
                    requiresConcentration: true,
                    preEffects: [
                        {
                            baseDuration: 3,
                            changes: [{ key: 'system.test', type: 'add', value: '1' }],
                        },
                    ],
                },
            },
            actor: caster,
            selectedActors: [{ actorId: target.id }],
            speaker: {},
        }

        await applyPreEffects({ success: true }, dialog)

        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    flags: {
                        ilaris: expect.objectContaining({
                            concentration: expect.objectContaining({ casterUuid: caster.uuid }),
                        }),
                    },
                }),
            ],
            { parent: target },
        )
    })

    it.each(['ilaris', 'foundry'])(
        'creates independent summoned clones for every target in %s stacking mode',
        async (stackingMode) => {
            let nextItemId = 1
            foundry.documents = {
                modifyBatch: async ([op]) => [
                    await op.parent.updateEmbeddedDocuments(op.documentName, op.updates),
                ],
            }
            const createSummonTarget = (id) => {
                const target = createTargetActor({
                    id,
                    uuid: `Actor.${id}`,
                    items: [],
                    createEmbeddedDocuments: jest.fn(async (_type, [data]) => {
                        const clone = {
                            id: `summon-${nextItemId++}`,
                            ...data,
                        }
                        target.items.push(clone)
                        return [clone]
                    }),
                    updateEmbeddedDocuments: jest.fn(async (_type, updates) => {
                        return updates.map(({ _id, ...changes }) => {
                            const item = target.items.find((entry) => entry.id === _id)
                            for (const [path, value] of Object.entries(changes)) {
                                item.system[path.slice('system.'.length)] = value
                            }
                            return item
                        })
                    }),
                    deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
                })
                return target
            }
            const firstTarget = createSummonTarget('first-target')
            const secondTarget = createSummonTarget('second-target')
            global.game.settings.get = jest.fn((_namespace, key) => {
                if (key === 'waffenPacks') return '["Ilaris.waffen"]'
                if (key === 'supernaturalEffectStacking') return stackingMode
                return undefined
            })
            global.game.actors = {
                get: jest.fn(
                    (id) => ({ 'first-target': firstTarget, 'second-target': secondTarget })[id],
                ),
            }
            global.fromUuid = jest.fn().mockResolvedValue({
                pack: 'Ilaris.waffen',
                type: 'nahkampfwaffe',
                uuid: 'Compendium.Ilaris.waffen.Item.source',
                toObject: () => ({
                    _id: 'source',
                    name: 'Beschworene Waffe',
                    type: 'nahkampfwaffe',
                    effects: [{ _id: 'transferred', transfer: true }],
                    system: { hauptwaffe: false },
                }),
            })
            global.ActiveEffect.createDocuments = jest.fn(async ([data]) => [
                { id: data.flags.ilaris.applicationId, ...data },
            ])
            const dialog = {
                item: {
                    name: 'Beschwörung',
                    uuid: 'Item.beschwoerung',
                    system: {
                        preEffects: [
                            {
                                baseDuration: 3,
                                instant: false,
                                summonItem: {
                                    sourceUuid: 'Compendium.Ilaris.waffen.Item.source',
                                    overrides: [{ path: 'system.tp', value: '2W20' }],
                                },
                            },
                        ],
                    },
                },
                selectedActors: [{ actorId: 'first-target' }, { actorId: 'second-target' }],
                actor: { id: 'caster-id', uuid: 'Actor.caster' },
                speaker: {},
                maneuverDurationBonus: 0,
                maechtigeMagieQs: 0,
            }

            await applyPreEffects(
                { success: true },
                dialog,
                {},
                { spellModificationId: 'shield-form' },
            )
            await applyPreEffects({ success: true }, dialog)

            for (const target of [firstTarget, secondTarget]) {
                expect(target.items).toHaveLength(2)
                expect(target.items).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            type: 'nahkampfwaffe',
                            effects: [{ _id: 'transferred', transfer: true }],
                            system: expect.objectContaining({ hauptwaffe: true, tp: '2W20' }),
                            flags: expect.objectContaining({
                                ilaris: expect.objectContaining({
                                    summon: true,
                                    sourceItemUuid: 'Compendium.Ilaris.waffen.Item.source',
                                    spellUuid: 'Item.beschwoerung',
                                }),
                            }),
                        }),
                    ]),
                )
                expect(
                    new Set(target.items.map((item) => item.flags.ilaris.applicationId)).size,
                ).toBe(2)
            }
            expect(global.ActiveEffect.createDocuments).toHaveBeenCalledTimes(4)
            expect(
                global.ActiveEffect.createDocuments.mock.calls[0][0][0].flags.ilaris,
            ).toMatchObject({
                spellModificationId: 'shield-form',
            })
        },
    )

    it('materializes bounded armed input and charges without changing the source definition', async () => {
        const target = createTargetActor()
        global.game.actors = { get: jest.fn(() => target) }
        const armedCombat = {
            trigger: 'nextSuccessfulAttack',
            scope: 'any',
            inputs: [{ key: 'previousHits', default: 0, min: 0, max: 8 }],
            damage: { input: 'previousHits', perInput: 'W6' },
            charges: { base: 1, amplifiedByMaechtigeMagie: true, maechtigBonus: 1 },
        }
        const dialog = {
            item: {
                name: 'Neun Streiche in einem',
                uuid: 'Item.neun-streiche',
                system: { preEffects: [{ baseDuration: 1, instant: false, armedCombat }] },
            },
            selectedActors: [{ actorId: 'target-id' }],
            actor: { id: 'caster-id', uuid: 'Actor.caster' },
            speaker: {},
            maneuverDurationBonus: 0,
            maechtigeMagieQs: 2,
        }

        await applyPreEffects({ success: true }, dialog, { previousHits: 99 })

        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    system: expect.objectContaining({
                        ilarisArmedCombat: expect.objectContaining({
                            inputs: { previousHits: 8 },
                            remainingCharges: 3,
                            damage: { input: 'previousHits', perInput: 'W6', units: 8 },
                        }),
                    }),
                }),
            ],
            { parent: target },
        )
        expect(armedCombat.inputs[0]).toEqual({ key: 'previousHits', default: 0, min: 0, max: 8 })
    })

    it('records the source Pre-Effect index for each direct application', async () => {
        const target = createTargetActor()
        const caster = { id: 'caster-id', uuid: 'Actor.caster' }
        global.game.actors = { get: jest.fn(() => target) }
        const dialog = {
            item: {
                name: 'Component spell',
                uuid: 'Item.component-spell',
                system: {
                    preEffects: [
                        {
                            baseDuration: 2,
                            instant: false,
                            changes: [{ key: 'system.first', type: 'add', value: '1' }],
                        },
                        {
                            baseDuration: 2,
                            instant: false,
                            changes: [{ key: 'system.second', type: 'add', value: '1' }],
                        },
                    ],
                },
            },
            selectedActors: [{ actorId: 'target-id' }],
            actor: caster,
            speaker: {},
            maneuverDurationBonus: 0,
            maechtigeMagieQs: 0,
        }

        await applyPreEffects({ success: true }, dialog)

        expect(
            global.ActiveEffect.createDocuments.mock.calls[0][0][0].flags.ilaris.preEffectIndex,
        ).toBe(0)
        expect(
            global.ActiveEffect.createDocuments.mock.calls[1][0][0].flags.ilaris.preEffectIndex,
        ).toBe(1)
        expect(
            global.ActiveEffect.createDocuments.mock.calls[0][0][0].flags.ilaris.applicationId,
        ).toEqual(
            global.ActiveEffect.createDocuments.mock.calls[1][0][0].flags.ilaris.applicationId,
        )
    })

    it('serializes the source Pre-Effect index for delayed resistance resolution', async () => {
        const target = createTargetActor({
            testUserPermission: jest.fn().mockReturnValue(false),
        })
        global.game.actors = { get: jest.fn(() => target) }
        global.game.users = [{ id: 'gm-id', active: true, isGM: true }]
        const dialog = {
            item: {
                name: 'Resisted spell',
                uuid: 'Item.resisted-spell',
                system: {
                    preEffects: [
                        {
                            baseDuration: 2,
                            instant: false,
                            changes: [{ key: 'system.test', type: 'add', value: '1' }],
                            avoidTest: { enabled: true, fertigkeit: 'Athletik' },
                        },
                    ],
                },
            },
            selectedActors: [{ actorId: 'target-id' }],
            actor: { id: 'caster-id', uuid: 'Actor.caster' },
            speaker: {},
            maneuverDurationBonus: 0,
            maechtigeMagieQs: 0,
        }

        await applyPreEffects({ success: true, roll: { total: 18 } }, dialog)

        const content = global.ChatMessage.create.mock.calls[0][0].content
        const serialized = content.match(/data-pre-effect-data="([^"]+)"/)[1]
        expect(JSON.parse(decodeURIComponent(serialized))).toMatchObject({
            preEffectIndex: 0,
            applicationId: expect.any(String),
            triggeringRollTotal: 18,
            target: { actorId: 'target-id', tokenId: '', actorLink: true },
        })
    })

    it('does not serialize a triggering total when the caller has no usable Roll', async () => {
        const target = createTargetActor({
            testUserPermission: jest.fn().mockReturnValue(false),
        })
        global.game.actors = { get: jest.fn(() => target) }
        global.game.users = [{ id: 'gm-id', active: true, isGM: true }]
        const dialog = {
            item: {
                name: 'Resisted spell',
                uuid: 'Item.resisted-spell',
                system: {
                    preEffects: [
                        {
                            baseDuration: 2,
                            instant: false,
                            changes: [],
                            avoidTest: { enabled: true, attribut: 'KK' },
                        },
                    ],
                },
            },
            selectedActors: [{ actorId: 'target-id' }],
            actor: { id: 'caster-id', uuid: 'Actor.caster' },
            speaker: {},
            maneuverDurationBonus: 0,
            maechtigeMagieQs: 0,
        }

        await applyPreEffects({ success: true, roll: { total: Number.NaN } }, dialog)

        const content = global.ChatMessage.create.mock.calls[0][0].content
        const serialized = content.match(/data-pre-effect-data="([^"]+)"/)[1]
        expect(JSON.parse(decodeURIComponent(serialized))).not.toHaveProperty('triggeringRollTotal')
    })

    it('retains same-spell effects in Ilaris mode', async () => {
        const existingEffect = {
            id: 'existing-component',
            flags: {
                ilaris: {
                    sourceType: 'uebernatuerlich',
                    spellUuid: 'Item.component-spell',
                    preEffectIndex: 0,
                },
            },
        }
        const target = createTargetActor({
            effects: [existingEffect],
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        })
        global.game.settings.get = jest.fn((_namespace, key) =>
            key === 'supernaturalEffectStacking' ? 'ilaris' : undefined,
        )

        await createActiveEffectFromPreEffect(
            target,
            { changes: [{ key: 'system.test', type: 'add', value: '1' }] },
            { uuid: 'Actor.caster' },
            { name: 'Component spell', uuid: 'Item.component-spell', system: {} },
            2,
            0,
            0,
        )

        expect(target.deleteEmbeddedDocuments).not.toHaveBeenCalled()
        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledTimes(1)
    })

    it('replaces the whole prior spell application in Foundry mode', async () => {
        const target = createTargetActor({
            effects: [
                {
                    id: 'old-first-component',
                    flags: {
                        ilaris: {
                            sourceType: 'uebernatuerlich',
                            spellUuid: 'Item.component-spell',
                            preEffectIndex: 0,
                            applicationId: 'old-cast',
                        },
                    },
                },
                {
                    id: 'old-second-component',
                    flags: {
                        ilaris: {
                            sourceType: 'uebernatuerlich',
                            spellUuid: 'Item.component-spell',
                            preEffectIndex: 1,
                            applicationId: 'old-cast',
                        },
                    },
                },
                {
                    id: 'legacy',
                    flags: {
                        ilaris: {
                            sourceType: 'uebernatuerlich',
                            spellUuid: 'Item.component-spell',
                        },
                    },
                },
                {
                    id: 'other-spell',
                    flags: {
                        ilaris: {
                            sourceType: 'uebernatuerlich',
                            spellUuid: 'Item.other-spell',
                            applicationId: 'other-cast',
                        },
                    },
                },
            ],
            deleteEmbeddedDocuments: jest.fn().mockImplementation(async (_type, ids) => {
                target.effects = target.effects.filter((effect) => !ids.includes(effect.id))
            }),
        })
        global.game.settings.get = jest.fn((_namespace, key) =>
            key === 'supernaturalEffectStacking' ? 'foundry' : undefined,
        )
        global.ActiveEffect.createDocuments = jest.fn().mockImplementation(async ([effectData]) => {
            target.effects.push({ id: `new-${target.effects.length}`, ...effectData })
        })

        await createActiveEffectFromPreEffect(
            target,
            { changes: [{ key: 'system.test', type: 'add', value: '1' }] },
            { uuid: 'Actor.caster' },
            { name: 'Component spell', uuid: 'Item.component-spell', system: {} },
            7,
            0,
            0,
            'new-cast',
        )
        await createActiveEffectFromPreEffect(
            target,
            { changes: [{ key: 'system.other', type: 'add', value: '2' }] },
            { uuid: 'Actor.caster' },
            { name: 'Component spell', uuid: 'Item.component-spell', system: {} },
            7,
            0,
            1,
            'new-cast',
        )

        expect(target.deleteEmbeddedDocuments).toHaveBeenCalledTimes(1)
        expect(target.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            'old-first-component',
            'old-second-component',
            'legacy',
        ])
        expect(target.effects.map((effect) => effect.id)).toEqual(['other-spell', 'new-1', 'new-2'])
        expect(
            target.effects
                .filter((effect) => effect.flags?.ilaris?.spellUuid === 'Item.component-spell')
                .map((effect) => effect.flags.ilaris),
        ).toEqual([
            expect.objectContaining({ preEffectIndex: 0, applicationId: 'new-cast' }),
            expect.objectContaining({ preEffectIndex: 1, applicationId: 'new-cast' }),
        ])
        expect(target.deleteEmbeddedDocuments.mock.invocationCallOrder[0]).toBeLessThan(
            global.ActiveEffect.createDocuments.mock.invocationCallOrder[0],
        )
    })

    it('keeps a passive Zone application infinite and distinct from another Region in Foundry mode', async () => {
        const target = createTargetActor({
            effects: [
                {
                    id: 'other-region',
                    flags: {
                        ilaris: {
                            passiveZone: true,
                            zoneRegionId: 'region-other',
                            zoneApplicationId: 'cast-other:token-a',
                            targetTokenId: 'token-a',
                            spellUuid: 'Item.component-spell',
                            preEffectIndex: 0,
                        },
                    },
                },
            ],
            deleteEmbeddedDocuments: jest.fn(),
        })
        global.game.settings.get = jest.fn((_namespace, key) =>
            key === 'supernaturalEffectStacking' ? 'foundry' : undefined,
        )
        global.game.actors = { get: jest.fn(() => target) }
        global.canvas = {
            tokens: {
                get: jest.fn((id) =>
                    id === 'token-a' ? { actor: target, document: { actorLink: true } } : null,
                ),
            },
        }
        await applyPreEffects(
            { success: true },
            {
                item: {
                    name: 'Passive spell',
                    uuid: 'Item.component-spell',
                    system: {
                        preEffects: [
                            {
                                baseDuration: 3,
                                instant: false,
                                changes: [{ key: 'system.test', type: 'add', value: '1' }],
                            },
                        ],
                    },
                },
                selectedActors: [{ actorId: 'target-id', tokenId: 'token-a', actorLink: true }],
                actor: { id: 'caster-id', uuid: 'Actor.caster' },
                speaker: {},
                maneuverDurationBonus: 0,
                maechtigeMagieQs: 0,
            },
            {},
            { passiveZone: { regionId: 'region-a', applicationId: 'cast-a' } },
        )

        const effect = global.ActiveEffect.createDocuments.mock.calls.at(-1)[0][0]
        expect(effect.system.ilarisTiming).toMatchObject({ durationType: 'infinite', remaining: 0 })
        expect(effect.flags.ilaris).toMatchObject({
            passiveZone: true,
            zoneRegionId: 'region-a',
            zoneApplicationId: 'cast-a:token-a',
            targetTokenId: 'token-a',
        })
        expect(target.deleteEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it('coalesces concurrent creation for the same passive Zone application', async () => {
        let resolveCreation
        const target = createTargetActor()
        global.ActiveEffect.createDocuments = jest.fn(
            () =>
                new Promise((resolve) => {
                    resolveCreation = resolve
                }),
        )
        const args = [
            target,
            { changes: [{ key: 'system.test', type: 'add', value: '1' }] },
            { id: 'caster-id', uuid: 'Actor.caster' },
            { name: 'Passive spell', uuid: 'Item.passive', system: {} },
            3,
            0,
            0,
            'cast-a:token-a',
            {},
            'uebernatuerlich',
            '',
            '',
            { regionId: 'region-a', applicationId: 'cast-a' },
            'token-a',
        ]

        const first = createActiveEffectFromPreEffect(...args)
        const second = createActiveEffectFromPreEffect(...args)

        await Promise.resolve()
        await Promise.resolve()
        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledTimes(1)
        resolveCreation([])
        await Promise.all([first, second])
    })

    it('creates an explicit marker-only Pre-Effect but keeps an ordinary empty one inert', async () => {
        const target = createTargetActor()
        global.game.actors = { get: jest.fn(() => target) }
        global.canvas = { tokens: { get: jest.fn(() => null) } }
        const caster = { id: 'caster-id', uuid: 'Actor.caster' }
        const item = { name: 'Dunkelheit', uuid: 'Item.dunkelheit', system: {} }

        await createActiveEffectFromPreEffect(target, { changes: [] }, caster, item, 1, 0)
        expect(global.ActiveEffect.createDocuments).not.toHaveBeenCalled()

        await createActiveEffectFromPreEffect(
            target,
            {
                changes: [],
                marker: { enabled: true, id: 'handlungsunfaehig', label: 'Handlungsunfähig' },
                castSkill: 'Dämonisch',
                resistanceOutcome: 'failure',
            },
            caster,
            item,
            1,
            0,
            2,
            'cast-a',
        )
        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    name: 'Handlungsunfähig — Dunkelheit',
                    system: expect.objectContaining({ ilarisMarker: true }),
                    flags: expect.objectContaining({
                        ilaris: expect.objectContaining({
                            sourceItemUuid: 'Item.dunkelheit',
                            spellUuid: 'Item.dunkelheit',
                            casterUuid: 'Actor.caster',
                            castSkill: 'Dämonisch',
                            preEffectIndex: 2,
                            applicationId: 'cast-a',
                            resistanceOutcome: 'failure',
                            markerId: 'handlungsunfaehig',
                        }),
                    }),
                }),
            ],
            { parent: target },
        )
    })
})
