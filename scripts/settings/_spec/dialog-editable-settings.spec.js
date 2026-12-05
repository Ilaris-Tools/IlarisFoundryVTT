import {
    DIALOG_EDITABLE_SETTINGS,
    editableSettingsForUser,
    createSettingsDraft,
    resetSettingsDraft,
} from '../dialog-editable-settings.js'

describe('settings dialog reset boundary', () => {
    const settings = {
        settings: new Map(
            DIALOG_EDITABLE_SETTINGS.map(({ name, gmOnly }) => [
                `Ilaris.${name}`,
                {
                    scope: gmOnly ? 'world' : 'client',
                    default: name.endsWith('Packs') ? '[]' : false,
                },
            ]),
        ),
        get: jest.fn((_namespace, name) => (name.endsWith('Packs') ? '["custom.pack"]' : true)),
    }

    it('limits a player to the three visible local preferences', () => {
        expect(editableSettingsForUser(false, settings).map(({ name }) => name)).toEqual([
            'hideSyncKampfstileButton',
            'enableTabbingCharacterSheet',
            'showDiceRollInChat',
        ])
    })

    it('uses registered defaults for every editable GM setting and excludes hidden state', () => {
        const draft = createSettingsDraft(settings, true)
        const reset = resetSettingsDraft(draft, settings, true)
        expect(reset.fertigkeitenPacks).toBe('[]')
        expect(reset.weaponSpaceRequirement).toBe(false)
        expect(reset.lastSeenBreakingChangesVersion).toBeUndefined()
        expect(reset.worldSchemaVersion).toBeUndefined()
        expect(Object.keys(reset)).toEqual(Object.keys(draft))
    })

    it('does not touch GM or world draft values for a player', () => {
        const draft = {
            ...createSettingsDraft(settings, false),
            damageTypes: '["custom"]',
            llmApiKey: 'secret',
        }
        const reset = resetSettingsDraft(draft, settings, false)
        expect(reset.damageTypes).toBe('["custom"]')
        expect(reset.llmApiKey).toBe('secret')
        expect(reset.showDiceRollInChat).toBe(false)
        reset.showDiceRollInChat = true
        expect(reset.showDiceRollInChat).toBe(true)
    })
})
