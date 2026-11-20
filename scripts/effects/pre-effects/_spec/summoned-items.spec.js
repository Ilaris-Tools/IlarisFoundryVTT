import { summonItemFromPreEffect } from '../summoned-items.js'
import { expireEffect } from '../../combat-turn-hooks.js'

function recipient(items = []) {
    let nextId = 0
    const actor = {
        items,
        effects: [],
        createEmbeddedDocuments: jest.fn(async (_type, [data]) => {
            const clone = {
                ...structuredClone(data),
                id: `clone-${++nextId}`,
            }
            actor.items.push(clone)
            return [clone]
        }),
        updateEmbeddedDocuments: jest.fn(async (_type, updates) => {
            // Foundry writes after dispatch. Other requests can start before this one finishes.
            await Promise.resolve()
            return updates.map(({ _id, ...changes }) => {
                const item = actor.items.find((entry) => entry.id === _id)
                for (const [path, value] of Object.entries(changes)) {
                    item.system[path.slice('system.'.length)] = value
                }
                return item
            })
        }),
        deleteEmbeddedDocuments: jest.fn(async (type, ids) => {
            const collection = type === 'Item' ? 'items' : 'effects'
            actor[collection] = actor[collection].filter((doc) => !ids.includes(doc.id))
        }),
    }
    return actor
}

function summon(actor, type, applicationId, system = {}) {
    global.fromUuid.mockResolvedValueOnce({
        pack: 'Ilaris.waffen',
        type,
        uuid: `Compendium.Ilaris.waffen.Item.${type}`,
        toObject: () => ({ type, system }),
    })
    return summonItemFromPreEffect({
        targetActor: actor,
        preEffect: { summonItem: { sourceKind: 'waffe', sourceUuid: type } },
        caster: { uuid: 'Actor.caster' },
        spellItem: { name: 'Beschwörung', uuid: 'Item.spell' },
        effectiveDuration: 3,
        preEffectIndex: 0,
        applicationId,
    })
}

describe('summoned items', () => {
    beforeEach(() => {
        foundry.documents = {
            modifyBatch: async ([op]) => [
                await op.parent.updateEmbeddedDocuments(op.documentName, op.updates),
            ],
        }
        global.foundry.utils.deepClone = jest.fn((value) => structuredClone(value))
        global.foundry.utils.setProperty = jest.fn((object, path, value) => {
            const [root, key] = path.split('.')
            object[root] ??= {}
            object[root][key] = value
        })
        global.game.settings.get = jest.fn(() => '["Ilaris.waffen"]')
        global.fromUuid = jest.fn().mockResolvedValue({
            pack: 'Ilaris.waffen',
            type: 'fernkampfwaffe',
            uuid: 'Compendium.Ilaris.waffen.Item.source',
            toObject: () => ({
                _id: 'source',
                name: 'Summon',
                type: 'fernkampfwaffe',
                system: {},
            }),
        })
        global.ActiveEffect.createDocuments = jest.fn(async ([data], { parent }) => {
            const id = `marker-${data.flags.ilaris.applicationId}`
            const marker = {
                ...data,
                id,
                parent,
                delete: () => parent.deleteEmbeddedDocuments('ActiveEffect', [id]),
            }
            parent.effects?.push(marker)
            return [marker]
        })
        global.ui = { notifications: { error: jest.fn() } }
    })

    it.each([
        ['nahkampfwaffe', 'fernkampfwaffe'],
        ['fernkampfwaffe', 'nahkampfwaffe'],
        ['nahkampfwaffe', 'nahkampfwaffe'],
    ])(
        'equips %s then %s and expires only the newer application',
        async (firstType, secondType) => {
            const offHand = { id: 'off', type: 'nahkampfwaffe', system: { nebenwaffe: true } }
            const actor = recipient([offHand])
            const first = await summon(actor, firstType, 'first')
            const second = await summon(actor, secondType, 'second')
            expect(actor.items.filter((item) => item.system.hauptwaffe)).toEqual([second])
            expect(actor.effects.map((marker) => marker.flags.ilaris.summonedItemId)).toEqual([
                first.id,
                second.id,
            ])
            await expireEffect(actor, actor.effects[1])
            expect(actor.items).toEqual([offHand, first])
            expect(actor.effects.map((marker) => marker.flags.ilaris.applicationId)).toEqual([
                'first',
            ])
            expect(first.system.hauptwaffe).toBe(false)
            expect(offHand.system.nebenwaffe).toBe(true)
        },
    )

    it('equips a two-handed weapon on a creature without hero combat statistics', async () => {
        const main = { id: 'main', type: 'nahkampfwaffe', system: { hauptwaffe: true } }
        const off = { id: 'off', type: 'nahkampfwaffe', system: { nebenwaffe: true } }
        const actor = recipient([main, off])
        actor.type = 'kreatur'
        game.items = [
            {
                type: 'waffeneigenschaft',
                name: 'Zweihändig',
                system: {
                    kategorie: 'wielding',
                    wieldingRequirements: { hands: 2 },
                },
            },
        ]
        const clone = await summon(actor, 'fernkampfwaffe', 'bow', {
            eigenschaften: [{ key: 'Zweihändig' }],
        })
        expect(clone.system).toMatchObject({ hauptwaffe: true, nebenwaffe: true })
        expect(main.system.hauptwaffe).toBe(false)
        expect(off.system.nebenwaffe).toBe(false)
    })

    it.each(['item', 'marker error', 'marker veto', 'equipment error', 'equipment veto'])(
        'preserves the previous selection on %s failure',
        async (failure) => {
            const old = {
                id: 'old',
                type: 'fernkampfwaffe',
                system: { hauptwaffe: true, nebenwaffe: true },
            }
            const actor = recipient([old])
            const error = new Error('Failed document operation')
            if (failure === 'item') actor.createEmbeddedDocuments.mockRejectedValueOnce(error)
            if (failure === 'marker error')
                global.ActiveEffect.createDocuments.mockRejectedValueOnce(error)
            if (failure === 'marker veto')
                global.ActiveEffect.createDocuments.mockResolvedValueOnce([])
            if (failure === 'equipment error')
                actor.updateEmbeddedDocuments.mockRejectedValueOnce(error)
            if (failure === 'equipment veto')
                actor.updateEmbeddedDocuments.mockResolvedValueOnce([])
            await expect(summon(actor, 'fernkampfwaffe', 'failed')).resolves.toBeNull()
            expect(actor.items).toEqual([old])
            expect(actor.effects).toEqual([])
            expect(old.system).toEqual({ hauptwaffe: true, nebenwaffe: true })
        },
    )

    it('leaves exactly one main hand after overlapping summons', async () => {
        const actor = recipient()
        const [first, second] = await Promise.all([
            summon(actor, 'nahkampfwaffe', 'first'),
            summon(actor, 'fernkampfwaffe', 'second'),
        ])
        expect(actor.items).toEqual([first, second])
        expect(actor.items.filter((item) => item.system.hauptwaffe)).toEqual([second])
        expect(actor.effects).toHaveLength(2)
    })

    it('creates a configured clone and a separately linked owner-turn marker', async () => {
        const actor = recipient()

        const clone = await summonItemFromPreEffect({
            targetActor: actor,
            preEffect: {
                summonItem: {
                    sourceKind: 'waffe',
                    sourceUuid: 'Compendium.Ilaris.waffen.Item.source',
                    overrides: [
                        {
                            path: 'system.tp',
                            value: '2W20',
                            maechtigBonus: '+1W20',
                            amplifiedByMaechtigeMagie: true,
                        },
                    ],
                },
            },
            caster: { uuid: 'Actor.caster' },
            spellItem: { name: 'Phexens Sternenwurf', uuid: 'Item.spell' },
            effectiveDuration: 64,
            maechtigeQs: 2,
            preEffectIndex: 0,
            applicationId: 'application',
            concentration: { casterUuid: 'Actor.caster', applicationId: 'concentrated-cast' },
        })
        expect(clone).toBe(actor.items[0])
        expect(clone.system.hauptwaffe).toBe(true)

        expect(actor.createEmbeddedDocuments).toHaveBeenCalledWith('Item', [
            expect.objectContaining({
                system: expect.objectContaining({
                    hauptwaffe: false,
                    tp: '2W20+1W20+1W20',
                }),
                flags: expect.objectContaining({
                    ilaris: expect.objectContaining({
                        applicationId: 'application',
                        concentration: {
                            casterUuid: 'Actor.caster',
                            applicationId: 'concentrated-cast',
                        },
                    }),
                }),
            }),
        ])
        expect(global.ActiveEffect.createDocuments).toHaveBeenCalledWith(
            [
                expect.objectContaining({
                    flags: expect.objectContaining({
                        ilaris: expect.objectContaining({
                            summonedItemId: clone.id,
                            applicationId: 'application',
                            concentration: {
                                casterUuid: 'Actor.caster',
                                applicationId: 'concentrated-cast',
                            },
                        }),
                    }),
                    system: expect.objectContaining({
                        ilarisTiming: expect.objectContaining({ remaining: 64 }),
                    }),
                }),
            ],
            { parent: actor },
        )
    })

    it('allows a source from the separately configured Gegenstände catalog', async () => {
        global.game.settings.get.mockImplementation((_namespace, key) => {
            if (key === 'waffenPacks') return '["Ilaris.waffen"]'
            if (key === 'gegenstandPacks') return '["Ilaris.gegenstande"]'
            return '[]'
        })
        global.fromUuid.mockResolvedValueOnce({
            pack: 'Ilaris.gegenstande',
            type: 'gegenstand',
            uuid: 'Compendium.Ilaris.gegenstande.Item.source',
            toObject: () => ({
                _id: 'source',
                name: 'Beschworener Gegenstand',
                type: 'gegenstand',
                system: {},
            }),
        })
        const clone = { id: 'clone', type: 'gegenstand', system: {} }
        const actor = {
            items: [],
            createEmbeddedDocuments: jest.fn().mockResolvedValue([clone]),
            updateEmbeddedDocuments: jest.fn(),
            deleteEmbeddedDocuments: jest.fn(),
        }

        await expect(
            summonItemFromPreEffect({
                targetActor: actor,
                preEffect: {
                    summonItem: {
                        sourceKind: 'gegenstand',
                        sourceUuid: 'Compendium.Ilaris.gegenstande.Item.source',
                    },
                },
                caster: { uuid: 'Actor.caster' },
                spellItem: { name: 'Firuns Einsicht', uuid: 'Item.spell' },
                effectiveDuration: 16,
                maechtigeQs: 0,
                preEffectIndex: 0,
                applicationId: 'application',
            }),
        ).resolves.toBe(clone)

        expect(actor.createEmbeddedDocuments).toHaveBeenCalledWith('Item', [
            expect.objectContaining({ type: 'gegenstand' }),
        ])
        expect(actor.updateEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it('rejects a source from the other configured catalog', async () => {
        global.game.settings.get.mockImplementation((_namespace, key) => {
            if (key === 'waffenPacks') return '["Ilaris.waffen"]'
            if (key === 'gegenstandPacks') return '[]'
            return '[]'
        })
        const actor = { createEmbeddedDocuments: jest.fn() }

        await expect(
            summonItemFromPreEffect({
                targetActor: actor,
                preEffect: {
                    summonItem: {
                        sourceKind: 'gegenstand',
                        sourceUuid: 'Compendium.Ilaris.waffen.Item.source',
                    },
                },
                caster: { uuid: 'Actor.caster' },
                spellItem: { name: 'Firuns Einsicht', uuid: 'Item.spell' },
                effectiveDuration: 16,
                maechtigeQs: 0,
                preEffectIndex: 0,
                applicationId: 'application',
            }),
        ).resolves.toBeNull()

        expect(actor.createEmbeddedDocuments).not.toHaveBeenCalled()
    })
})
