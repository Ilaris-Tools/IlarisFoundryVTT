import { XmlCharacterImporter } from '../xml_character_importer.js'
import { createCharacterData, createPack, installFoundryGlobals } from './importer-test-helpers.js'

const SYSTEM_AUTOMATION = {
    magicResistance: { enabled: true },
    ballistic: { enabled: true },
    requiresConcentration: true,
    zone: { radius: 4 },
    spellModifications: [{ id: 'weiter' }],
    spellModificationGroups: [{ id: 'gruppe' }],
}
// What a compendium entry holds that nobody set: the data model's defaults.
const EMPTY_AUTOMATION = {
    magicResistance: { enabled: false },
    ballistic: { enabled: false },
    requiresConcentration: false,
    preEffects: [],
    zone: null,
    spellModifications: [],
    spellModificationGroups: [],
}

const PRE_EFFECTS = [
    { instant: true, changes: [{ key: 'system.gesundheit.wunden', value: '4W6' }] },
]

function setup({ houseSpell = {}, extraPacks = [], settings = {} } = {}) {
    const system = createPack('Ilaris.zauberspruche-und-rituale', [
        {
            name: 'Ignifaxius',
            type: 'zauber',
            system: {
                text: 'Standard',
                fertigkeiten: 'Feuer',
                preEffects: PRE_EFFECTS,
                ...SYSTEM_AUTOMATION,
            },
        },
        { name: 'Flim Flam', type: 'zauber', system: { text: 'Standard', preEffects: [] } },
    ])
    const house = createPack('world.krokodil-uebernatuerlichetalente', [
        {
            name: 'Ignifaxius',
            type: 'zauber',
            system: { text: 'Hausregel', fertigkeiten: 'Feuer', ...houseSpell },
        },
        { name: 'Krokodilsbiss', type: 'zauber', system: { text: 'Nur Hausregel' } },
        { name: 'Flim Flam', type: 'zauber', system: { text: 'Hausregel' } },
    ])
    const talents = createPack('Ilaris.talente', [
        { name: 'Schwerter', type: 'talent', system: { text: 'Standard' } },
        { name: 'schwerter', type: 'talent', system: { text: 'klein' } },
    ])
    const houseTalents = createPack('world.krokodil-talente', [
        { name: 'Schwerter', type: 'talent', system: { text: 'Hausregel' } },
    ])
    const packs = [system, house, talents, houseTalents, ...extraPacks]
    installFoundryGlobals({
        packs,
        settings: {
            talentePacks: JSON.stringify([
                'Ilaris.zauberspruche-und-rituale',
                'Ilaris.talente',
                'world.krokodil-uebernatuerlichetalente',
                'world.krokodil-talente',
            ]),
            ...settings,
        },
    })
    return { importer: new XmlCharacterImporter(), system, house, talents }
}

const HOUSE_ORDER = ['world.krokodil-uebernatuerlichetalente', 'world.krokodil-talente']

describe('rule-set ordered compendium resolution', () => {
    it('resolves against the configured packs in order when no pack list is given', async () => {
        const { importer } = setup()

        const item = await importer.findItemInCompendium('Schwerter', 'talent')

        expect(item.system.text).toBe('Standard')
        expect(item.pack).toBe('Ilaris.talente')
    })

    it("lets the character's rule set win over an earlier configured pack", async () => {
        const { importer } = setup()

        const item = await importer.findItemInCompendium('Schwerter', 'talent', HOUSE_ORDER)

        expect(item.system.text).toBe('Hausregel')
    })

    describe('with house rules of a group import in the world', () => {
        // The settings dialog saves the lists in Foundry's pack order: world packs first.
        const settings = {
            talentePacks: JSON.stringify([
                'world.krokodil-uebernatuerlichetalente',
                'world.krokodil-talente',
                'Ilaris.zauberspruche-und-rituale',
                'Ilaris.talente',
            ]),
            sephrastoRegelwerke: {
                'ref-krokodil': {
                    packIds: {
                        talente: 'world.krokodil-talente',
                        uebernatuerlicheTalente: 'world.krokodil-uebernatuerlichetalente',
                    },
                },
            },
        }

        it('resolves a character outside the group against the other packs first', async () => {
            const { importer } = setup({ settings })

            const talent = await importer.findItemInCompendium('Schwerter', 'talent')
            const spell = await importer.findItemInCompendium('Ignifaxius', 'zauber')

            expect(talent.pack).toBe('Ilaris.talente')
            expect(spell.pack).toBe('Ilaris.zauberspruche-und-rituale')
        })

        it('still finds an entry only the house rules hold', async () => {
            const { importer } = setup({ settings })

            const spell = await importer.findItemInCompendium('Krokodilsbiss', 'zauber')

            expect(spell.system.text).toBe('Nur Hausregel')
        })

        it("keeps the character's own rule set first", async () => {
            const { importer } = setup({ settings })

            const item = await importer.findItemInCompendium('Schwerter', 'talent', HOUSE_ORDER)

            expect(item.system.text).toBe('Hausregel')
        })
    })

    it('falls back to the configured packs when the pack list lacks the item', async () => {
        const { importer } = setup()

        const item = await importer.findItemInCompendium('Schwerter', 'talent', [
            'world.krokodil-uebernatuerlichetalente',
        ])

        expect(item.system.text).toBe('Standard')
    })

    it('prefers an exact name over a case-insensitive match and respects the type', async () => {
        const { importer } = setup()

        expect((await importer.findItemInCompendium('schwerter', 'talent')).system.text).toBe(
            'klein',
        )
        expect((await importer.findItemInCompendium('SCHWERTER', 'talent')).system.text).toBe(
            'Standard',
        )
        expect(await importer.findItemInCompendium('Schwerter', 'vorteil')).toBeNull()
    })

    it('skips a configured pack that does not exist', async () => {
        const { importer } = setup()

        const item = await importer.findItemInCompendium('Schwerter', 'talent', ['world.gone'])

        expect(item.system.text).toBe('Standard')
    })

    it('finds nothing for a missing name instead of failing', async () => {
        // Weapons in very old character files carry no `id` attribute.
        const { importer } = setup()

        await expect(importer.findItemInCompendium(null, ['talent'])).resolves.toBeNull()
        await expect(importer.findItemInCompendium('', ['talent'])).resolves.toBeNull()
    })

    it('loads each pack index once per importer', async () => {
        const { importer, talents } = setup()

        await importer.findItemInCompendium('Schwerter', 'talent')
        await importer.findItemInCompendium('Schwerter', 'talent')
        await importer.findItemInCompendium('Unbekannt', 'talent')

        expect(talents.getIndex).toHaveBeenCalledTimes(1)
    })
})

describe('Pre-Effekt inheritance for house-rule spells', () => {
    const spells = (...spellNames) =>
        createCharacterData({ supernaturalTalents: spellNames.map((name) => ({ name })) })

    it('copies the system Pre-Effekte onto a house-rule spell without any', async () => {
        const { importer } = setup()
        importer.packOrder = HOUSE_ORDER

        const [spell] = await importer.buildRuleItems(spells('Ignifaxius'))

        expect(spell.system.text).toBe('Hausregel')
        expect(spell.system.preEffects).toEqual(PRE_EFFECTS)
        expect(importer.report.inheritedPreEffects).toEqual(['Ignifaxius'])
    })

    it('copies the rest of the system automation onto a house-rule spell without any', async () => {
        const { importer } = setup({ houseSpell: EMPTY_AUTOMATION })
        importer.packOrder = HOUSE_ORDER

        const [spell] = await importer.buildRuleItems(spells('Ignifaxius'))

        expect(spell.system).toMatchObject({
            text: 'Hausregel',
            preEffects: PRE_EFFECTS,
            ...SYSTEM_AUTOMATION,
        })
        expect(importer.report.inheritedPreEffects).toEqual(['Ignifaxius'])
    })

    it('keeps each automation field the house-rule spell has itself', async () => {
        const { importer } = setup({
            houseSpell: {
                ...EMPTY_AUTOMATION,
                ballistic: { enabled: false, x: 1 },
                zone: { radius: 9 },
            },
        })
        importer.packOrder = HOUSE_ORDER

        const [spell] = await importer.buildRuleItems(spells('Ignifaxius'))

        expect(spell.system.zone).toEqual({ radius: 9 })
        expect(spell.system.ballistic).toEqual({ enabled: false, x: 1 })
        expect(spell.system.magicResistance).toEqual({ enabled: true })
    })

    it('keeps the Pre-Effekte a house-rule spell already has', async () => {
        const own = [{ instant: false, changes: [] }]
        const { importer } = setup({ houseSpell: { ...SYSTEM_AUTOMATION, preEffects: own } })
        importer.packOrder = HOUSE_ORDER

        const [spell] = await importer.buildRuleItems(spells('Ignifaxius'))

        expect(spell.system.preEffects).toEqual(own)
        expect(importer.report.inheritedPreEffects).toEqual([])
    })

    it('inherits nothing when the system has no such spell or no Pre-Effekte for it', async () => {
        const { importer } = setup()
        importer.packOrder = HOUSE_ORDER

        const items = await importer.buildRuleItems(spells('Krokodilsbiss', 'Flim Flam'))

        expect(items.map((item) => item.system.preEffects ?? [])).toEqual([[], []])
        expect(importer.report.inheritedPreEffects).toEqual([])
    })

    it('does not report a spell that resolved from the system pack itself', async () => {
        const { importer } = setup()

        const [spell] = await importer.buildRuleItems(spells('Ignifaxius'))

        expect(spell.system.text).toBe('Standard')
        expect(spell.system.preEffects).toEqual(PRE_EFFECTS)
        expect(importer.report.inheritedPreEffects).toEqual([])
    })

    it('does not change the system pack item it copies from', async () => {
        const { importer, system } = setup()
        importer.packOrder = HOUSE_ORDER

        const [spell] = await importer.buildRuleItems(spells('Ignifaxius'))
        spell.system.preEffects[0].instant = false

        const original = await system.getDocument('Ilaris.zauberspruche-und-rituale-0')
        expect(original.toObject().system.preEffects[0].instant).toBe(true)
    })
})
