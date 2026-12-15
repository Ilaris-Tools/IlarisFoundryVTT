import { IlarisSettingsDialog } from '../ilaris-settings.dialog.js'

describe('IlarisSettingsDialog staged player reset', () => {
    beforeEach(() => {
        const values = new Map([
            ['hideSyncKampfstileButton', false],
            ['enableTabbingCharacterSheet', true],
            ['showDiceRollInChat', true],
        ])
        global.game = {
            user: { isGM: false },
            settings: {
                settings: new Map([
                    ['Ilaris.hideSyncKampfstileButton', { scope: 'client', default: true }],
                    ['Ilaris.enableTabbingCharacterSheet', { scope: 'client', default: false }],
                    ['Ilaris.showDiceRollInChat', { scope: 'client', default: false }],
                ]),
                get: jest.fn((_namespace, key) => values.get(key)),
                set: jest.fn(async (_namespace, key, value) => values.set(key, value)),
            },
        }
        foundry.applications.api.DialogV2.confirm = jest.fn()
        foundry.applications.handlebars.renderTemplate = jest
            .fn()
            .mockResolvedValue('<p>Bestätigung</p>')
        foundry.applications.settings = { SettingsConfig: { reloadConfirm: jest.fn() } }
        global.document = { createElement: jest.fn(() => ({ innerHTML: '' })) }
        global.ui = { notifications: { warn: jest.fn(), error: jest.fn() } }
    })

    it('does not write on cancellation or on a confirmed but unsaved reset', async () => {
        const dialog = new IlarisSettingsDialog()
        dialog.render = jest.fn()
        foundry.applications.api.DialogV2.confirm
            .mockResolvedValueOnce(false)
            .mockResolvedValueOnce(true)
        await IlarisSettingsDialog.DEFAULT_OPTIONS.actions.resetSettings.call(dialog)
        expect(dialog.settingsDraft.showDiceRollInChat).toBe(true)
        await IlarisSettingsDialog.DEFAULT_OPTIONS.actions.resetSettings.call(dialog)
        expect(dialog.settingsDraft.showDiceRollInChat).toBe(false)
        expect(game.settings.set).not.toHaveBeenCalled()
    })

    it('lets a later edit win and saves only the three permitted local preferences', async () => {
        const dialog = new IlarisSettingsDialog()
        dialog.render = jest.fn()
        dialog.close = jest.fn()
        foundry.applications.api.DialogV2.confirm.mockResolvedValue(true)
        await IlarisSettingsDialog.DEFAULT_OPTIONS.actions.resetSettings.call(dialog)
        dialog.settingsDraft.showDiceRollInChat = true
        await IlarisSettingsDialog.DEFAULT_OPTIONS.actions.saveSettings.call(dialog)
        expect(game.settings.set).toHaveBeenCalledWith('Ilaris', 'hideSyncKampfstileButton', true)
        expect(game.settings.set).toHaveBeenCalledWith(
            'Ilaris',
            'enableTabbingCharacterSheet',
            false,
        )
        expect(game.settings.set).not.toHaveBeenCalledWith(
            'Ilaris',
            'damageTypes',
            expect.anything(),
        )
        expect(game.settings.set).not.toHaveBeenCalledWith('Ilaris', 'llmModel', expect.anything())
        expect(dialog.close).toHaveBeenCalledTimes(1)
    })

    it('keeps the dialog open and reports an incomplete write', async () => {
        const dialog = new IlarisSettingsDialog()
        dialog.render = jest.fn()
        dialog.close = jest.fn()
        foundry.applications.api.DialogV2.confirm.mockResolvedValue(true)
        await IlarisSettingsDialog.DEFAULT_OPTIONS.actions.resetSettings.call(dialog)
        game.settings.set.mockRejectedValueOnce(new Error('Speicherfehler'))
        await IlarisSettingsDialog.DEFAULT_OPTIONS.actions.saveSettings.call(dialog)
        expect(dialog.close).not.toHaveBeenCalled()
        expect(ui.notifications.error).toHaveBeenCalledWith(
            expect.stringContaining('Speicherfehler'),
        )
        expect(foundry.applications.settings.SettingsConfig.reloadConfirm).not.toHaveBeenCalled()
    })

    it('does not overwrite a situation added by another editor while the dialog is open', async () => {
        game.user.isGM = true
        game.settings.get.mockImplementation((_namespace, key) =>
            key === 'rollSituations'
                ? JSON.stringify([{ id: 'outside', label: 'Unter Wasser' }])
                : undefined,
        )
        const dialog = new IlarisSettingsDialog()
        dialog._captureControls = jest.fn()
        dialog.initialRollSituations = JSON.stringify([])
        dialog.settingsDraft = {}
        dialog.close = jest.fn()

        await IlarisSettingsDialog.DEFAULT_OPTIONS.actions.saveSettings.call(dialog)

        expect(game.settings.set).not.toHaveBeenCalled()
        expect(dialog.close).not.toHaveBeenCalled()
        expect(ui.notifications.warn).toHaveBeenCalledWith(
            expect.stringContaining('zwischenzeitlich geändert'),
        )
    })
})
