import { alignManoeverAutomation, planManoeverAutomation } from '../manoever-automation.js'
import { ManoeverConverter } from '../../xml_rule_importer/converters/manoever-converter.js'

const INPUT_DEFAULTS = { label: 'Checkbox', field: 'CHECKBOX', choices: [], min: 0, max: 0 }
const converted = (probe) => {
    const { input, modifications } = new ManoeverConverter().parseProbe(probe)
    return { input: { ...INPUT_DEFAULTS, ...input }, modifications, preEffects: [] }
}
// As the rule importer writes a manoeuvre of the house rules.
const house = (name, probe, gruppe = 0, extra = {}) => ({
    _id: `${name}-${gruppe}`,
    name,
    type: 'manoever',
    system: { probe, gruppe, text: 'Hausregel', ...converted(probe), ...extra },
    flags: { ilaris: { ruleImport: true } },
})
const SYSTEM = [
    {
        name: 'Wuchtschlag',
        type: 'manoever',
        system: {
            probe: 'AT -X',
            gruppe: 0,
            input: { label: '', field: 'NUMBER', min: 0, max: 8 },
            modifications: {
                0: { type: 'ATTACK', value: -1, operator: 'ADD', affectedByInput: true },
                1: { type: 'DAMAGE', value: 1, operator: 'ADD', affectedByInput: true },
            },
            preEffects: [],
        },
    },
    {
        name: 'Entwaffnen',
        type: 'manoever',
        system: {
            probe: 'AT -4; VT -4',
            gruppe: 0,
            input: { field: 'SELECTOR', choices: ['Hauptwaffe', 'Nebenwaffe'] },
            modifications: { 0: { type: 'ATTACK', value: -4 }, 1: { type: 'ZERO_DAMAGE' } },
            preEffects: [{ id: 'entwaffnen' }],
        },
    },
]
// As Foundry stores it: the input with its defaults, the lists as arrays.
const automationOf = (entry) => {
    const { input, modifications, preEffects } = entry.system
    return {
        input: { ...INPUT_DEFAULTS, ...input },
        modifications: Object.values(modifications),
        preEffects,
    }
}

describe('planManoeverAutomation', () => {
    it('gives a house-rule manoeuvre with the probe of the system the system automation', () => {
        const [update] = planManoeverAutomation([house('Wuchtschlag', 'AT -X')], SYSTEM)

        expect(update.system).toEqual(automationOf(SYSTEM[0]))
        expect(update.flags.ilaris.automatik.probe).toBe('AT -X')
    })

    it('takes the system automation for the entry of a split manoeuvre in the system group', () => {
        const updates = planManoeverAutomation(
            [house('Entwaffnen', 'AT -4', 0), house('Entwaffnen', 'VT -4', 13)],
            SYSTEM,
        )

        expect(updates.map((update) => update._id)).toEqual(['Entwaffnen-0', 'Entwaffnen-13'])
        expect(updates[0].system).toEqual(automationOf(SYSTEM[1]))
        // The defence entry has no counterpart: it keeps what the probe says.
        expect(updates[1].system).toEqual(converted('VT -4'))
    })

    it('keeps the converted automation of a manoeuvre whose probe the house rules changed', () => {
        const [update] = planManoeverAutomation([house('Wuchtschlag', 'AT -2X')], SYSTEM)

        expect(update.system).toEqual(converted('AT -2X'))
    })

    it('follows a changed probe of an entry nobody edited in Foundry', () => {
        const [first] = planManoeverAutomation([house('Todesstoß', 'AT -8')], SYSTEM)
        // The next version changes the probe; the updater keeps the old automation.
        const stored = house('Todesstoß', 'AT -4', 0, {
            ...first.system,
        })
        stored.flags.ilaris.automatik = first.flags.ilaris.automatik

        const [update] = planManoeverAutomation([stored], SYSTEM)

        expect(update.system.modifications).toEqual(converted('AT -4').modifications)
    })

    it('leaves an entry alone whose automation a game master edited', () => {
        const [first] = planManoeverAutomation([house('Wuchtschlag', 'AT -X')], SYSTEM)
        const edited = house('Wuchtschlag', 'AT -X', 0, {
            ...first.system,
            modifications: { 0: { type: 'ATTACK', value: -3 } },
        })
        edited.flags.ilaris.automatik = first.flags.ilaris.automatik

        expect(planManoeverAutomation([edited], SYSTEM)).toEqual([])
    })

    it('leaves an entry alone that a game master made by hand', () => {
        const own = house('Wuchtschlag', 'AT -X')
        delete own.flags.ilaris.ruleImport

        expect(planManoeverAutomation([own], SYSTEM)).toEqual([])
    })

    it('writes nothing for an entry that is already aligned', () => {
        const [first] = planManoeverAutomation([house('Wuchtschlag', 'AT -X')], SYSTEM)
        const aligned = house('Wuchtschlag', 'AT -X', 0, first.system)
        aligned.flags.ilaris.automatik = first.flags.ilaris.automatik

        expect(planManoeverAutomation([aligned], SYSTEM)).toEqual([])
    })
})

describe('alignManoeverAutomation', () => {
    afterEach(() => {
        delete global.game
    })

    it('updates the house-rule compendium and reads the system one', async () => {
        const entries = [house('Wuchtschlag', 'AT -X')]
        const updateDocuments = jest.fn(async () => [])
        const packs = {
            'world.haus-manoever': {
                collection: 'world.haus-manoever',
                getDocuments: async () => entries,
                documentClass: { updateDocuments },
            },
            'Ilaris.manover': { getDocuments: async () => SYSTEM },
        }
        global.game = { packs: { get: (id) => packs[id] } }

        expect(await alignManoeverAutomation('world.haus-manoever')).toBe(1)
        expect(updateDocuments).toHaveBeenCalledWith(
            [expect.objectContaining({ _id: 'Wuchtschlag-0' })],
            {
                pack: 'world.haus-manoever',
            },
        )
        expect(await alignManoeverAutomation(undefined)).toBe(0)
    })
})
