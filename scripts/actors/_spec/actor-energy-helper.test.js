describe('IlarisActor energy helper', () => {
    let IlarisActor
    let HeldActor
    let KreaturActor

    const createActorFixture = (data) => Object.assign(Object.create(IlarisActor.prototype), data)

    beforeAll(async () => {
        global.Actor = class Actor {
            async _preCreate() {}

            prepareData() {}

            prepareBaseData() {}

            getRollData() {
                return {}
            }
        }
        ;({ IlarisActor } = await import('../data/actor.js'))
        ;({ HeldActor } = await import('../data/held.js'))
        ;({ KreaturActor } = await import('../data/kreatur.js'))
    })

    test('returns held ASP state from legacy abgeleitete fields', () => {
        const actor = createActorFixture({
            type: 'held',
            system: {
                abgeleitete: {
                    asp: 18,
                    asp_stern: 11,
                    gasp: 2,
                    asp_zugekauft: 20,
                },
            },
        })

        const energyState = actor.getEnergyState('asp')

        expect(energyState).toEqual({
            key: 'asp',
            source: 'abgeleitete',
            current: 11,
            max: 18,
            threshold: 0,
            bound: 2,
            purchased: 20,
            currentPath: 'system.abgeleitete.asp_stern',
            maxPath: 'system.abgeleitete.asp',
            thresholdPath: null,
            boundPath: 'system.abgeleitete.gasp',
            purchasedPath: 'system.abgeleitete.asp_zugekauft',
        })
    })

    test('returns kreatur ASP state from structured energien fields', () => {
        const actor = createActorFixture({
            type: 'kreatur',
            system: {
                energien: {
                    asp: {
                        value: 7,
                        max: 10,
                        threshold: 1,
                    },
                },
            },
        })

        const energyState = actor.getEnergyState('asp')

        expect(energyState).toEqual({
            key: 'asp',
            source: 'energien',
            current: 7,
            max: 10,
            threshold: 1,
            bound: null,
            purchased: null,
            currentPath: 'system.energien.asp.value',
            maxPath: 'system.energien.asp.max',
            thresholdPath: 'system.energien.asp.threshold',
            boundPath: null,
            purchasedPath: null,
        })
    })

    test('returns null for unknown energy keys', () => {
        const actor = createActorFixture({
            type: 'held',
            system: {},
        })

        const energyState = actor.getEnergyState('lep')

        expect(energyState).toBeNull()
    })

    test('initializes WS* from the ActiveEffect-modified WS', async () => {
        global.game = {
            settings: {
                get: jest.fn().mockReturnValue(false),
            },
        }

        const actor = Object.assign(Object.create(HeldActor.prototype), {
            system: {
                attribute: {},
                modifikatoren: {},
                abgeleitete: { ws: 8 },
            },
            _sortItems: jest.fn(),
            _calculateAbgeleitete: jest.fn(),
            _calculateWounds: jest.fn(),
            _calculateFear: jest.fn(),
            _calculateModifikatoren: jest.fn(),
            _calculateProfanFertigkeiten: jest.fn(),
            _calculateUebernaturlichFertigkeiten: jest.fn(),
            _calculateUebernaturlichTalente: jest.fn(),
            _calculateKampf: jest.fn().mockResolvedValue(undefined),
            _calculateUebernatuerlichProbendiag: jest.fn(),
        })

        await actor._initializeActor()

        expect(actor.system.abgeleitete.ws_stern).toBe(8)
        expect(actor.system.abgeleitete.ws_beine).toBe(8)
        expect(actor.system.abgeleitete.ws_kopf).toBe(8)
    })

    test('adds semantic armor protection to the prepared armor thresholds without changing armor Items', () => {
        global.game = {
            settings: {
                get: jest.fn().mockReturnValue(false),
            },
        }

        const armor = {
            system: {
                aktiv: true,
                rs: 2,
                be: 1,
                rs_beine: 1,
                rs_larm: 2,
                rs_rarm: 2,
                rs_bauch: 2,
                rs_brust: 3,
                rs_kopf: 1,
            },
        }
        const actor = Object.assign(Object.create(HeldActor.prototype), {
            system: {
                attribute: { KK: { wert: 8 } },
                abgeleitete: {
                    be: 0,
                    dh: 8,
                    gs: 5,
                    ws_stern: 8,
                    ws_beine: 8,
                    ws_larm: 8,
                    ws_rarm: 8,
                    ws_bauch: 8,
                    ws_brust: 8,
                    ws_kopf: 8,
                },
            },
            ruestungen: [armor],
            inventar: { mitfuehrend: [] },
            _ilarisPrepareModifierLedger: { armorProtection: { value: 1 } },
        })

        actor._calculateAbgeleitete()

        expect(actor.system.abgeleitete.ws_stern).toBe(11)
        expect(actor.system.abgeleitete.ws_beine).toBe(10)
        expect(actor.system.abgeleitete.ws_brust).toBe(12)
        expect(armor.system.rs).toBe(2)

        actor.system.abgeleitete.ws_stern = 8
        actor.system.abgeleitete.ws_beine = 8
        actor.system.abgeleitete.ws_larm = 8
        actor.system.abgeleitete.ws_rarm = 8
        actor.system.abgeleitete.ws_bauch = 8
        actor.system.abgeleitete.ws_brust = 8
        actor.system.abgeleitete.ws_kopf = 8
        actor.ruestungen = []

        actor._calculateAbgeleitete()

        expect(actor.system.abgeleitete.ws_stern).toBe(9)
        expect(actor.system.abgeleitete.ws_brust).toBe(9)
        expect(armor.system.rs).toBe(2)

        actor.system.abgeleitete.ws_stern = 8
        actor.system.abgeleitete.ws_beine = 8
        actor.system.abgeleitete.ws_larm = 8
        actor.system.abgeleitete.ws_rarm = 8
        actor.system.abgeleitete.ws_bauch = 8
        actor.system.abgeleitete.ws_brust = 8
        actor.system.abgeleitete.ws_kopf = 8
        actor._ilarisPrepareModifierLedger.armorProtection = { value: 0 }

        actor._calculateAbgeleitete()

        expect(actor.system.abgeleitete.ws_stern).toBe(8)
        expect(actor.system.abgeleitete.ws_brust).toBe(8)
    })

    test('applies semantic GS modifiers after native preparation without persisting actor data', () => {
        global.game.settings.get = jest.fn().mockReturnValue('ilaris')
        const nativePrepare = Actor.prototype.prepareData
        Actor.prototype.prepareData = function () {
            this.system.abgeleitete.gs = 5
        }
        const actor = createActorFixture({
            system: { abgeleitete: { gs: 0 }, attribute: { GE: { wert: 12 } } },
            allApplicableEffects: () => [
                {
                    name: 'Axxeleratus',
                    system: {
                        ilarisSource: 'uebernatuerlich',
                        ilarisModifiers: [
                            {
                                phase: 'prepare',
                                target: 'gs',
                                value: '4',
                                stacking: 'strongest-supernatural',
                            },
                            {
                                phase: 'roll',
                                target: 'ge',
                                value: '8',
                                stacking: 'strongest-supernatural',
                            },
                        ],
                    },
                },
            ],
            update: jest.fn(),
        })

        actor.prepareData()

        expect(actor.system.abgeleitete.gs).toBe(9)
        expect(actor.system.attribute.GE.wert).toBe(12)
        expect(actor.update).not.toHaveBeenCalled()
        Actor.prototype.prepareData = nativePrepare
    })

    test('applies semantic MR modifiers after native preparation without persisting actor data', () => {
        global.game.settings.get = jest.fn().mockReturnValue('ilaris')
        const nativePrepare = Actor.prototype.prepareData
        Actor.prototype.prepareData = function () {
            this.system.abgeleitete.mr = 7
        }
        const actor = createActorFixture({
            system: { abgeleitete: { gs: 4, mr: 0 } },
            allApplicableEffects: () => [
                {
                    name: 'Psychostabilis',
                    system: {
                        ilarisSource: 'uebernatuerlich',
                        ilarisModifiers: [
                            {
                                phase: 'prepare',
                                target: 'mr',
                                value: '4',
                                stacking: 'strongest-supernatural',
                            },
                        ],
                    },
                },
            ],
            update: jest.fn(),
        })

        actor.prepareData()

        expect(actor.system.abgeleitete.mr).toBe(11)
        expect(actor._ilarisPrepareModifierLedger.mr.value).toBe(4)
        expect(actor.update).not.toHaveBeenCalled()
        Actor.prototype.prepareData = nativePrepare
    })

    test('applies a semantic GS fraction after normal GS preparation and clamps it to one', () => {
        const actor = createActorFixture({
            type: 'held',
            system: { abgeleitete: { gs: 5 } },
            _ilarisPrepareModifierLedger: { gsMultiplier: { factor: 0.5 } },
            update: jest.fn(),
        })

        actor._applyIlarisPreparedGsMultiplier()
        expect(actor.system.abgeleitete.gs).toBe(2.5)

        actor.system.abgeleitete.gs = 1
        actor._ilarisPrepareModifierLedger.gsMultiplier.factor = 0.125
        actor._applyIlarisPreparedGsMultiplier()
        expect(actor.system.abgeleitete.gs).toBe(1)
        expect(actor.update).not.toHaveBeenCalled()
    })

    test('multiplies a Held’s final DH after armor burden without changing KO or WS', async () => {
        global.game.settings.get = jest.fn().mockReturnValue(false)
        const actor = Object.assign(Object.create(HeldActor.prototype), {
            type: 'held',
            system: {
                attribute: { KK: { wert: 8 }, KO: { wert: 8 } },
                abgeleitete: { dh: 7, be: 0, ws: 6, ws_stern: 6, gs: 5 },
            },
            ruestungen: [{ system: { aktiv: true, be: 2, rs: 0 } }],
            inventar: { mitfuehrend: [] },
            _ilarisPrepareModifierLedger: {
                armorProtection: { value: 0 },
                dhMultiplier: { factor: 2 },
            },
            _sortItems: jest.fn(),
            _calculateWounds: jest.fn(),
            _calculateFear: jest.fn(),
            _calculateModifikatoren: jest.fn(),
            _calculateProfanFertigkeiten: jest.fn(),
            _calculateUebernaturlichFertigkeiten: jest.fn(),
            _calculateUebernaturlichTalente: jest.fn(),
            _calculateKampf: jest.fn(),
            _calculateUebernatuerlichProbendiag: jest.fn(),
            update: jest.fn(),
        })

        await actor._initializeActor()

        expect(actor.system.abgeleitete.dh).toBe(6)
        expect(actor.system.attribute.KO.wert).toBe(8)
        expect(actor.system.abgeleitete.ws).toBe(6)
        expect(actor.update).not.toHaveBeenCalled()
    })

    test('multiplies a creature’s prepared DH without changing its KO or WS', () => {
        global.game.settings.get = jest.fn().mockReturnValue(false)
        const actor = Object.assign(Object.create(KreaturActor.prototype), {
            type: 'kreatur',
            system: {
                attribute: { KO: { wert: 5 } },
                abgeleitete: { dh: 5 },
                kampfwerte: { ws: 7, ini: 3 },
            },
            _ilarisPrepareModifierLedger: { dhMultiplier: { factor: 3 } },
            _sortItems: jest.fn(),
            _calculateWounds: jest.fn(),
            _calculateFear: jest.fn(),
            _calculateModifikatoren: jest.fn(),
            _calculateUebernatuerlichProbendiag: jest.fn(),
            _calculateUebernaturlichTalente: jest.fn(),
            _setManoever: jest.fn(),
            update: jest.fn(),
        })

        actor._initializeActor()

        expect(actor.system.abgeleitete.dh).toBe(15)
        expect(actor.system.attribute.KO.wert).toBe(5)
        expect(actor.system.kampfwerte.ws).toBe(7)
        expect(actor.update).not.toHaveBeenCalled()
    })
})
