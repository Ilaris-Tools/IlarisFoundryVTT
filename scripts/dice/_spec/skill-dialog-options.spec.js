import {
    buildAssociatedTalentOptions,
    buildAttributeProbeDialogOptions,
    buildFertigkeitProbeDialogOptions,
    getOwnedSkillTalents,
} from '../skill-dialog-options.js'

describe('skill dialog option builders', () => {
    beforeEach(() => {
        global.CONFIG = { ILARIS: { label: { GE: 'Gewandtheit' } } }
    })

    it('keeps a semantic main-attribute target local to the tested GE probe', () => {
        const options = buildAttributeProbeDialogOptions(
            'GE',
            { attribute: { GE: { pw: 12, wert: 15 } } },
            'sozialesDuell',
        )

        expect(options).toEqual({
            probeType: 'attribut',
            fertigkeitKey: 'GE',
            fertigkeitName: 'Gewandtheit',
            pw: 12,
            attributeTargets: ['GE'],
            situation: 'sozialesDuell',
        })
    })

    it('passes all tested skill attributes, talents, and a supplied social-duel situation', () => {
        const options = buildFertigkeitProbeDialogOptions(
            'ueberreden',
            {
                name: 'Überreden',
                system: {
                    pw: 14,
                    kategorie: 'koerperlich',
                    attribut_0: 'CH',
                    attribut_1: 'IN',
                    attribut_2: 'KL',
                    talente: [{ name: 'Diplomatie' }],
                },
            },
            'sozialesDuell',
        )

        expect(options).toEqual(
            expect.objectContaining({
                fertigkeitKey: 'ueberreden',
                skillCategory: 'koerperlich',
                talentList: { 0: 'Diplomatie' },
                attributeTargets: ['CH', 'IN', 'KL'],
                situation: 'sozialesDuell',
            }),
        )
    })

    it('retains Athletik classification for existing embedded skill documents', () => {
        const options = buildFertigkeitProbeDialogOptions('athletik', {
            name: 'Athletik',
            system: { pw: 12, attribut_0: 'GE', attribut_1: 'KK', attribut_2: 'KO' },
        })

        expect(options.skillCategory).toBe('koerperlich')
    })
})

describe('associated profane talent options', () => {
    beforeEach(() => {
        global.game = {
            settings: { get: jest.fn(() => '["Ilaris.talents"]') },
            packs: new Map(),
        }
    })

    it('offers associated purchased and unpurchased talents once', async () => {
        game.packs.set('Ilaris.talents', {
            getIndex: jest.fn(async () => [
                { name: 'Zähigkeit', type: 'talent', system: { fertigkeit: 'Selbstbeherrschung' } },
                { name: 'Zähigkeit', type: 'talent', system: { fertigkeit: 'Selbstbeherrschung' } },
                {
                    name: 'Wachsamkeit',
                    type: 'talent',
                    system: { fertigkeit: 'Selbstbeherrschung' },
                },
                { name: 'Fährtenlesen', type: 'talent', system: { fertigkeit: 'Wildnisleben' } },
            ]),
        })

        const result = await buildAssociatedTalentOptions('Selbstbeherrschung', [
            { name: 'Wachsamkeit' },
        ])

        expect(result).toEqual({
            options: [
                { name: 'Wachsamkeit', owned: true },
                { name: 'Zähigkeit', owned: false },
            ],
            missingPacks: [],
        })
    })

    it('offers the talents of house rules only to the characters imported with them', async () => {
        const talents = (...names) => ({
            getIndex: jest.fn(async () =>
                names.map((name) => ({
                    name,
                    type: 'talent',
                    system: { fertigkeit: 'Selbstbeherrschung' },
                })),
            ),
        })
        game.packs.set('Ilaris.talents', talents('Zähigkeit'))
        game.packs.set('world.haus-talente', talents('Krokodilruhe'))
        const settings = {
            talentePacks: '["world.haus-talente","Ilaris.talents"]',
            sephrastoRegelwerke: { 'ref-haus': { packIds: { talente: 'world.haus-talente' } } },
        }
        game.settings.get = jest.fn((scope, name) => settings[name])
        const names = async (actor) =>
            (await buildAssociatedTalentOptions('Selbstbeherrschung', [], actor)).options.map(
                (option) => option.name,
            )
        const member = {
            type: 'held',
            flags: { ilaris: { sephrasto: { quelle: 'gruppe', regelwerk: { ref: 'ref-haus' } } } },
        }

        expect(await names({ type: 'held', flags: {} })).toEqual(['Zähigkeit'])
        expect(await names(member)).toEqual(['Krokodilruhe', 'Zähigkeit'])
        // Without an actor nothing is known about the rule set: the base rules.
        expect(await names(undefined)).toEqual(['Zähigkeit'])
    })

    it('keeps owned talents and reports unavailable packs', async () => {
        const result = await buildAssociatedTalentOptions('Selbstbeherrschung', [
            { name: 'Wachsamkeit' },
        ])
        expect(result.options).toEqual([{ name: 'Wachsamkeit', owned: true }])
        expect(result.missingPacks).toEqual(['Ilaris.talents'])
    })

    it('handles empty pack settings and an empty owned list', async () => {
        game.settings.get.mockReturnValue('[]')
        expect(await buildAssociatedTalentOptions('Selbstbeherrschung', [])).toEqual({
            options: [],
            missingPacks: [],
        })
    })

    it('recognizes an embedded talent omitted from a prepared skill', () => {
        const actor = {
            items: [
                { name: 'Zähigkeit', type: 'talent', system: { fertigkeit: 'Selbstbeherrschung' } },
            ],
        }
        const skill = { name: 'Selbstbeherrschung', system: { talente: [] } }
        expect(getOwnedSkillTalents(actor, skill)).toEqual(actor.items)
    })
})
