import { IlarisSettingsDialog } from '../ilaris-settings.dialog.js'
import { registerIlarisGameSettings } from '../configure-game-settings.js'
import { IlarisGameSettingNames } from '../configure-game-settings.model.js'

describe('concentration check setting', () => {
    beforeEach(() => {
        global.foundry.data = { fields: { BooleanField: class BooleanField {} } }
        const packs = new Map([
            [
                'Ilaris.skills',
                {
                    collection: 'Ilaris.skills',
                    metadata: { type: 'Item' },
                    index: {
                        size: 2,
                        *[Symbol.iterator]() {
                            yield { _id: 'skill1', type: 'fertigkeit', name: 'Athletik' }
                            yield {
                                _id: 'super1',
                                type: 'uebernatuerliche_fertigkeit',
                                name: 'Ignifaxius',
                            }
                        },
                    },
                },
            ],
            [
                'Ilaris.talents',
                {
                    collection: 'Ilaris.talents',
                    metadata: { type: 'Item' },
                    index: {
                        size: 1,
                        *[Symbol.iterator]() {
                            yield { _id: 'talent1', type: 'talent', name: 'Körperbeherrschung' }
                        },
                    },
                },
            ],
        ])
        global.game = {
            user: { isGM: true },
            packs: { get: (id) => packs.get(id) },
            settings: {
                register: jest.fn(),
                registerMenu: jest.fn(),
                settings: new Map(),
                get: jest.fn((_namespace, key) => {
                    if (key === IlarisGameSettingNames.fertigkeitenPacks) return '["Ilaris.skills"]'
                    if (key === IlarisGameSettingNames.talentePacks) return '["Ilaris.talents"]'
                    if (key === IlarisGameSettingNames.defaultConcentrationCheck) return ''
                    return '[]'
                }),
            },
        }
    })

    it('registers a world string setting with the standard-check default', () => {
        registerIlarisGameSettings()
        expect(game.settings.register).toHaveBeenCalledWith(
            'Ilaris',
            IlarisGameSettingNames.defaultConcentrationCheck,
            expect.objectContaining({ scope: 'world', type: String, default: '', config: false }),
        )
    })

    it('offers configured profane skills and talents by compendium UUID and retains a stale value', async () => {
        const dialog = new IlarisSettingsDialog()
        dialog.settingsDraft = { defaultConcentrationCheck: 'Compendium.Ilaris.old.missing' }
        expect(await dialog._getDefaultConcentrationCheckOptions()).toEqual([
            { value: '', label: 'Standard: Willenskraft' },
            { value: 'Compendium.Ilaris.skills.skill1', label: 'Fertigkeit: Athletik' },
            {
                value: 'Compendium.Ilaris.old.missing',
                label: 'Nicht verfügbar: Compendium.Ilaris.old.missing',
            },
            { value: 'Compendium.Ilaris.talents.talent1', label: 'Talent: Körperbeherrschung' },
        ])
    })

    it('adds the compendium label when same-kind entries share a name', async () => {
        const originalGet = game.packs.get
        game.packs.get = (id) =>
            id === 'Ilaris.skills-advanced'
                ? {
                      collection: id,
                      metadata: { type: 'Item', label: 'Erweiterte Fertigkeiten' },
                      index: {
                          size: 1,
                          *[Symbol.iterator]() {
                              yield { _id: 'skill2', type: 'fertigkeit', name: 'Athletik' }
                          },
                      },
                  }
                : originalGet(id)
        game.settings.get.mockImplementation((_namespace, key) => {
            if (key === IlarisGameSettingNames.fertigkeitenPacks)
                return '["Ilaris.skills","Ilaris.skills-advanced"]'
            if (key === IlarisGameSettingNames.talentePacks) return '[]'
            if (key === IlarisGameSettingNames.defaultConcentrationCheck) return ''
            return '[]'
        })

        const options = await new IlarisSettingsDialog()._getDefaultConcentrationCheckOptions()
        expect(options).toContainEqual({
            value: 'Compendium.Ilaris.skills.skill1',
            label: 'Fertigkeit: Athletik (Ilaris.skills)',
        })
        expect(options).toContainEqual({
            value: 'Compendium.Ilaris.skills-advanced.skill2',
            label: 'Fertigkeit: Athletik (Erweiterte Fertigkeiten)',
        })
    })

    it('falls back safely when configured pack selections are malformed or have the wrong type', async () => {
        game.settings.get.mockImplementation((_namespace, key) => {
            if (key === IlarisGameSettingNames.fertigkeitenPacks) return false
            if (key === IlarisGameSettingNames.talentePacks) return '{invalid json'
            if (key === IlarisGameSettingNames.defaultConcentrationCheck)
                return 'Compendium.Ilaris.removed.skill'
            return '[]'
        })
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
        const dialog = new IlarisSettingsDialog()

        expect(await dialog._getDefaultConcentrationCheckOptions()).toEqual([
            { value: '', label: 'Standard: Willenskraft' },
            {
                value: 'Compendium.Ilaris.removed.skill',
                label: 'Nicht verfügbar: Compendium.Ilaris.removed.skill',
            },
        ])
        expect(warn).toHaveBeenCalledWith(
            expect.stringContaining(IlarisGameSettingNames.talentePacks),
            expect.any(SyntaxError),
        )
        warn.mockRestore()
    })
})
