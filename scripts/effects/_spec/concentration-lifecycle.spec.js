import * as skillsApi from '../../skills/skills-api.js'
import {
    createConcentrationProvenance,
    interruptConcentration,
    registerConcentrationLifecycle,
    requestConcentrationDisturbance,
} from '../concentration-lifecycle.js'

function collection(entries) {
    return new Map(entries.map((entry) => [entry.id, entry]))
}

function actor({ id, uuid, effects = [], items = [], ...overrides } = {}) {
    return {
        id,
        uuid,
        name: id,
        effects: collection(effects),
        items: collection(items),
        deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        profan: { fertigkeiten: [{ name: 'Willenskraft', system: { pw: 13 } }] },
        system: { attribute: { MU: { pw: 12 }, KL: { pw: 11 }, IN: { pw: 10 } } },
        ...overrides,
    }
}

function concentratedArtifact(id, casterUuid, applicationId) {
    return { id, flags: { ilaris: { concentration: { casterUuid, applicationId } } } }
}

beforeEach(() => {
    global.foundry = { utils: { randomID: jest.fn(() => 'concentration-id') } }
    global.Hooks = { on: jest.fn() }
    global.window = {}
    global.game = { actors: collection([]), scenes: collection([]) }
    global.ui = { notifications: { warn: jest.fn() } }
    jest.restoreAllMocks()
    jest.spyOn(skillsApi, 'openSkillDialog').mockResolvedValue(null)
})

describe('concentration lifecycle', () => {
    it('creates immutable caster/application provenance once for a cast', () => {
        expect(createConcentrationProvenance({ uuid: 'Actor.caster' })).toEqual({
            casterUuid: 'Actor.caster',
            applicationId: 'concentration-id',
        })
    })

    it('cleans only matching effects, items, tokens, and regions', async () => {
        const casterUuid = 'Actor.caster'
        const first = 'first'
        const second = 'second'
        const caster = actor({
            id: 'caster',
            uuid: casterUuid,
            effects: [
                concentratedArtifact('effect-first', casterUuid, first),
                concentratedArtifact('effect-second', casterUuid, second),
            ],
            items: [
                concentratedArtifact('item-first', casterUuid, first),
                concentratedArtifact('item-second', casterUuid, second),
            ],
        })
        const tokenFirst = concentratedArtifact('token-first', casterUuid, first)
        const tokenSecond = concentratedArtifact('token-second', casterUuid, second)
        const regionFirst = {
            id: 'region-first',
            flags: { Ilaris: { zone: { concentration: { casterUuid, applicationId: first } } } },
            delete: jest.fn(),
        }
        const regionSecond = {
            id: 'region-second',
            flags: { Ilaris: { zone: { concentration: { casterUuid, applicationId: second } } } },
            delete: jest.fn(),
        }
        const scene = {
            tokens: collection([tokenFirst, tokenSecond]),
            regions: collection([regionFirst, regionSecond]),
            deleteEmbeddedDocuments: jest.fn().mockResolvedValue([]),
        }
        global.game = { actors: collection([caster]), scenes: collection([scene]) }

        await interruptConcentration({ casterUuid, applicationId: first })

        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', [
            'effect-first',
        ])
        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('Item', ['item-first'])
        expect(scene.deleteEmbeddedDocuments).toHaveBeenCalledWith('Token', ['token-first'])
        expect(regionFirst.delete).toHaveBeenCalledTimes(1)
        expect(regionSecond.delete).not.toHaveBeenCalled()
    })

    it('is idempotent and keeps another simultaneous application intact', async () => {
        const casterUuid = 'Actor.caster'
        const caster = actor({
            id: 'caster',
            uuid: casterUuid,
            effects: [concentratedArtifact('effect-first', casterUuid, 'first')],
        })
        caster.deleteEmbeddedDocuments.mockImplementation(async (_type, ids) => {
            for (const id of ids) caster.effects.delete(id)
            return []
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }

        await interruptConcentration({ casterUuid, applicationId: 'first' })
        await interruptConcentration({ casterUuid, applicationId: 'first' })

        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledTimes(1)
    })

    it('ends concentration after an ordinary skill roll but exempts its disturbance roll', async () => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }
        registerConcentrationLifecycle()
        const callback = Hooks.on.mock.calls.find(([event]) => event === 'Ilaris.postSkillRoll')[1]

        await callback({ actor: caster }, { rollResult: { success: true } })
        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['effect'])

        caster.deleteEmbeddedDocuments.mockClear()
        await callback(
            { actor: caster, _concentrationDisturbanceContext: { casterUuid: caster.uuid } },
            { rollResult: { success: true } },
        )
        expect(caster.deleteEmbeddedDocuments).not.toHaveBeenCalled()
    })

    it.each([
        [0, null],
        [1, 20],
        [2, 24],
    ])('uses Willenskraft 16 + 4 per new wound (%s)', async (wounds, difficulty) => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }
        const dialog = {}
        skillsApi.openSkillDialog.mockResolvedValue(dialog)

        await requestConcentrationDisturbance(caster, wounds)

        if (difficulty === null) {
            expect(skillsApi.openSkillDialog).not.toHaveBeenCalled()
            return
        }
        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({
                probeType: 'fertigkeit',
                fertigkeitName: 'Willenskraft',
                success_val: difficulty,
                resistAgainst: 'Konzentration',
            }),
        )
        expect(dialog._concentrationDisturbanceContext).toEqual(
            expect.objectContaining({ casterUuid: caster.uuid, difficulty }),
        )
    })

    it('uses the Willenskraft talent on its parent skill for the disturbance check', async () => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
            profan: {
                fertigkeiten: [
                    {
                        name: 'Selbstbeherrschung',
                        system: {
                            pw: 14,
                            attribut_0: 'MU',
                            attribut_1: 'KL',
                            attribut_2: 'IN',
                            talente: [{ name: 'Willenskraft' }],
                        },
                    },
                ],
            },
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }
        skillsApi.openSkillDialog.mockResolvedValue({})

        await requestConcentrationDisturbance(caster, 1)

        expect(skillsApi.openSkillDialog).toHaveBeenCalledWith(
            caster,
            expect.objectContaining({
                fertigkeitKey: 0,
                fertigkeitName: 'Selbstbeherrschung',
                initialTalent: 'Willenskraft',
                success_val: 20,
            }),
        )
    })

    it('preserves concentration on a successful disturbance and removes it on failure', async () => {
        const caster = actor({
            id: 'caster',
            uuid: 'Actor.caster',
            effects: [concentratedArtifact('effect', 'Actor.caster', 'application')],
        })
        global.game = { actors: collection([caster]), scenes: collection([]) }
        registerConcentrationLifecycle()
        const callback = Hooks.on.mock.calls.find(([event]) => event === 'Ilaris.postSkillRoll')[1]

        await callback(
            {
                actor: caster,
                _concentrationDisturbanceContext: {
                    casterUuid: caster.uuid,
                    applicationIds: ['application'],
                },
            },
            { rollResult: { success: true } },
        )
        expect(caster.deleteEmbeddedDocuments).not.toHaveBeenCalled()

        await callback(
            {
                actor: caster,
                _concentrationDisturbanceContext: {
                    casterUuid: caster.uuid,
                    applicationIds: ['application'],
                },
            },
            { rollResult: { success: false } },
        )
        expect(caster.deleteEmbeddedDocuments).toHaveBeenCalledWith('ActiveEffect', ['effect'])
    })
})
