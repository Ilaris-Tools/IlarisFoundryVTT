import { registerIlarisGameSettings } from '../configure-game-settings.js'
import {
    ConfigureGameSettingsCategories,
    IlarisGameSettingNames,
} from '../configure-game-settings.model.js'
import { IlarisSettingsDialog } from '../ilaris-settings.dialog.js'
import { DIALOG_EDITABLE_SETTINGS } from '../dialog-editable-settings.js'
import { serializeDefaultDamageTypes } from '../damage-types.js'
import { serializeDefaultSideEffectDefinitions } from '../side-effect-definitions.js'

describe('creature packs setting', () => {
    beforeEach(() => {
        global.foundry.data = { fields: { BooleanField: class BooleanField {} } }
        global.game = {
            user: { isGM: true },
            packs: [
                {
                    collection: 'Ilaris.kreaturen',
                    metadata: { type: 'Actor', id: 'Ilaris.kreaturen', label: 'Kreaturen' },
                    index: { size: 1, contents: [{ type: 'kreatur' }] },
                },
                {
                    collection: 'Ilaris.beispiel-helden',
                    metadata: { type: 'Actor', id: 'Ilaris.beispiel-helden', label: 'Helden' },
                    index: { size: 1, contents: [{ type: 'held' }] },
                },
            ],
            settings: {
                register: jest.fn(),
                registerMenu: jest.fn(),
                get: jest
                    .fn()
                    .mockImplementation((_namespace, key) =>
                        key === IlarisGameSettingNames.kreaturenPacks
                            ? '["Ilaris.kreaturen"]'
                            : '[]',
                    ),
                set: jest.fn(),
            },
        }
    })

    it('registers a GM-managed creature-pack setting with the system pack default', () => {
        registerIlarisGameSettings()

        expect(game.settings.register).toHaveBeenCalledWith(
            ConfigureGameSettingsCategories.Ilaris,
            IlarisGameSettingNames.kreaturenPacks,
            expect.objectContaining({
                config: false,
                default: '["Ilaris.kreaturen"]',
                scope: 'world',
                type: String,
            }),
        )
    })

    it('lists only Actor packs containing creature entries', () => {
        const dialog = new IlarisSettingsDialog()

        expect(dialog._generateAllPacksContext().kreaturen).toEqual([
            expect.objectContaining({ id: 'Ilaris.kreaturen', selected: true }),
        ])
    })

    it('saves and resets the creature-pack selection with the other compendium settings', async () => {
        global.foundry.applications.settings = { SettingsConfig: { reloadConfirm: jest.fn() } }
        game.settings.get.mockImplementation(() => '[]')
        const checkbox = {
            checked: true,
            name: 'compendien.kreaturen.Ilaris.kreaturen',
        }
        const form = {
            querySelectorAll: jest.fn((selector) =>
                selector === 'input[name^="compendien.kreaturen."]' ? [checkbox] : [],
            ),
            querySelector: jest.fn(() => null),
        }
        const dialog = new IlarisSettingsDialog()
        dialog.element = form
        dialog.close = jest.fn()
        dialog.render = jest.fn()

        await IlarisSettingsDialog.DEFAULT_OPTIONS.actions.saveSettings.call(dialog)
        expect(game.settings.set).toHaveBeenCalledWith(
            ConfigureGameSettingsCategories.Ilaris,
            IlarisGameSettingNames.kreaturenPacks,
            '["Ilaris.kreaturen"]',
        )
        expect(foundry.applications.settings.SettingsConfig.reloadConfirm).toHaveBeenCalledTimes(1)

        game.settings.set.mockClear()
        game.settings.settings = new Map(
            DIALOG_EDITABLE_SETTINGS.map(({ name }) => [
                `Ilaris.${name}`,
                {
                    scope: 'world',
                    default:
                        name === IlarisGameSettingNames.damageTypes
                            ? serializeDefaultDamageTypes()
                            : name === IlarisGameSettingNames.sideEffectDefinitions
                              ? serializeDefaultSideEffectDefinitions()
                              : name === IlarisGameSettingNames.kreaturenPacks
                                ? '["Ilaris.kreaturen"]'
                                : name.endsWith('Packs')
                                  ? '[]'
                                  : false,
                },
            ]),
        )
        foundry.applications.handlebars = { renderTemplate: jest.fn().mockResolvedValue('') }
        foundry.applications.api.DialogV2.confirm = jest.fn().mockResolvedValue(true)
        global.document = { createElement: jest.fn(() => ({ innerHTML: '' })) }
        global.ui = { notifications: { warn: jest.fn() } }
        await IlarisSettingsDialog.DEFAULT_OPTIONS.actions.resetSettings.call(dialog)
        expect(game.settings.set).not.toHaveBeenCalled()
        expect(dialog.settingsDraft.kreaturenPacks).toBe('["Ilaris.kreaturen"]')
    })
})
