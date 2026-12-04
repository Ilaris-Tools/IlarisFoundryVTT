import { loadConfiguredSkillCatalog } from '../llm-pre-effect-catalog.js'

describe('configured LLM resistance catalog', () => {
    it('joins talent index relationships only to configured skills', async () => {
        const indexes = {
            skills: [
                { name: 'Wahrnehmung', type: 'fertigkeit' },
                { name: 'Ignored item', type: 'talent' },
            ],
            talents: [
                { name: 'Wachsamkeit', type: 'talent', system: { fertigkeit: 'Wahrnehmung' } },
                { name: 'Unconfigured', type: 'talent', system: { fertigkeit: 'Andere' } },
            ],
        }
        const packs = new Map([
            [
                'skills',
                {
                    index: [],
                    getIndex: jest.fn(async () => (packs.get('skills').index = indexes.skills)),
                },
            ],
            [
                'talents',
                {
                    index: [],
                    getIndex: jest.fn(async () => (packs.get('talents').index = indexes.talents)),
                },
            ],
        ])
        const gameRef = {
            settings: {
                get: (_namespace, key) =>
                    JSON.stringify(key === 'fertigkeitenPacks' ? ['skills'] : ['talents']),
            },
            packs: { get: (id) => packs.get(id) },
        }

        await expect(loadConfiguredSkillCatalog(gameRef)).resolves.toEqual([
            { fertigkeit: 'Wahrnehmung', talente: ['Wachsamkeit'] },
        ])
        expect(packs.get('skills').getIndex).toHaveBeenCalledWith({ fields: ['type'] })
        expect(packs.get('talents').getIndex).toHaveBeenCalledWith({
            fields: ['type', 'system.fertigkeit'],
        })
    })

    it('returns an empty catalog when settings are invalid and skips missing or unreadable packs', async () => {
        const gameRef = {
            settings: { get: () => '{invalid' },
            packs: { get: () => null },
        }
        await expect(loadConfiguredSkillCatalog(gameRef)).resolves.toEqual([])
    })
})
