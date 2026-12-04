import {
    decorateSelectorValues,
    loadIlarisModifierSelectorOptions,
    resolveSelectorOption,
} from '../ilaris-modifier-selector-options.js'

describe('modifier selector authoring options', () => {
    test('loads configured skill and talent packs and registered situations without loading documents', async () => {
        const skillPack = {
            metadata: { type: 'Item' },
            index: [
                { type: 'fertigkeit', name: 'Selbstbeherrschung' },
                { type: 'zauber', name: 'Ignifaxius' },
            ],
            getIndex: jest.fn(async () => {}),
        }
        const talentPack = {
            metadata: { type: 'Item' },
            index: [
                { type: 'talent', name: 'Zähigkeit' },
                { type: 'fertigkeit', name: 'Wahrnehmung' },
            ],
            getIndex: jest.fn(async () => {}),
        }
        const settings = {
            get: jest.fn((_, name) =>
                name === 'fertigkeitenPacks' ? '["skill-pack"]' : '["talent-pack"]',
            ),
        }
        const packs = new Map([
            ['skill-pack', skillPack],
            ['talent-pack', talentPack],
        ])
        const options = await loadIlarisModifierSelectorOptions({ settings, packs })

        expect(options.fertigkeit).toEqual([
            { value: 'Selbstbeherrschung', label: 'Selbstbeherrschung' },
        ])
        expect(options.talent).toEqual([{ value: 'Zähigkeit', label: 'Zähigkeit' }])
        expect(options.situation).toContainEqual({
            value: 'sozialesDuell',
            label: 'Rededuell',
        })
        expect(skillPack.getIndex).toHaveBeenCalledWith({ fields: ['type', 'name'] })
        expect(talentPack.getIndex).toHaveBeenCalledWith({ fields: ['type', 'name'] })
    })

    test('canonicalizes known choices and rejects arbitrary new text', () => {
        const options = [
            { value: 'sozialesDuell', label: 'Rededuell' },
            { value: 'bewegung', label: 'Bewegung (z. B. Laufen)' },
        ]
        expect(resolveSelectorOption('Rededuell', options)?.value).toBe('sozialesDuell')
        expect(resolveSelectorOption('SOZIALESDUELL', options)?.value).toBe('sozialesDuell')
        expect(resolveSelectorOption('frei erfunden', options)).toBeNull()
    })

    test('shows legacy unknown values and preserves their canonical string for submission', () => {
        const result = decorateSelectorValues(
            ['Zähigkeit', 'Ehemaliges Talent'],
            [{ value: 'Zähigkeit', label: 'Zähigkeit' }],
        )
        expect(result).toEqual([
            { value: 'Zähigkeit', label: 'Zähigkeit', unknown: false },
            { value: 'Ehemaliges Talent', label: 'Ehemaliges Talent', unknown: true },
        ])
    })
})
