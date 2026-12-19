describe('release setting registration', () => {
    it('does not select Advanced compendiums in new skill and talent defaults', async () => {
        foundry.data = { fields: { BooleanField: class BooleanField {} } }
        game.settings.registerMenu = jest.fn()
        game.settings.register.mockClear()
        const { registerIlarisGameSettings } = await import('../configure-game-settings.js')
        registerIlarisGameSettings()
        const defaultFor = (name) => {
            const registration = game.settings.register.mock.calls.find(([, key]) => key === name)
            expect(registration[2].scope).toBe('world')
            return JSON.parse(registration[2].default)
        }
        expect(defaultFor('fertigkeitenPacks')).toEqual([
            'Ilaris.fertigkeiten-und-talente',
            'Ilaris.ubernaturliche-fertigkeiten',
        ])
        expect(defaultFor('talentePacks')).toEqual([
            'Ilaris.fertigkeiten-und-talente',
            'Ilaris.liturgien-und-mirakel',
            'Ilaris.zauberspruche-und-rituale',
        ])
    })

    it('defines and registers the major release announcement setting', async () => {
        foundry.data = { fields: { BooleanField: class BooleanField {} } }
        game.settings.registerMenu = jest.fn()
        game.settings.register.mockClear()

        const { IlarisGameSettingNames } = await import('../configure-game-settings.model.js')
        const { registerIlarisGameSettings } = await import('../configure-game-settings.js')

        expect(IlarisGameSettingNames.lastAnnouncedMajorRelease).toBe('lastAnnouncedMajorRelease')
        registerIlarisGameSettings()

        const registration = game.settings.register.mock.calls.find(
            ([, name]) => name === IlarisGameSettingNames.lastAnnouncedMajorRelease,
        )
        expect(registration?.[2]).toMatchObject({
            config: false,
            scope: 'world',
            type: String,
            default: '',
        })
    })

    it('defines and registers the hidden world-scoped beta announcement marker', async () => {
        foundry.data = { fields: { BooleanField: class BooleanField {} } }
        game.settings.registerMenu = jest.fn()
        game.settings.register.mockClear()

        const { IlarisGameSettingNames } = await import('../configure-game-settings.model.js')
        const { registerIlarisGameSettings } = await import('../configure-game-settings.js')

        expect(IlarisGameSettingNames.lastAnnouncedPreEffectBeta).toBe('lastAnnouncedPreEffectBeta')
        registerIlarisGameSettings()

        const registration = game.settings.register.mock.calls.find(
            ([, name]) => name === IlarisGameSettingNames.lastAnnouncedPreEffectBeta,
        )
        expect(registration?.[2]).toMatchObject({
            config: false,
            scope: 'world',
            type: String,
            default: '',
        })
    })
})
