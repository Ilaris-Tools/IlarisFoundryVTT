describe('changelog release announcements', () => {
    let announceMajorRelease
    let buildMajorReleaseAnnouncement
    let announcePreEffectBeta

    beforeAll(async () => {
        foundry.applications.ux = {
            TextEditor: {
                implementation: {
                    enrichHTML: jest.fn(async (content) => content),
                },
            },
        }
        game.system = { id: 'Ilaris', version: '14.0.0' }
        game.user = { isGM: true }
        game.world = { id: 'test-world' }
        ChatMessage.create = jest.fn().mockResolvedValue({ id: 'message-1' })
        global.fetch = jest.fn().mockResolvedValue({ ok: false })
        ;({ announceMajorRelease, buildMajorReleaseAnnouncement } =
            await import('../changelog-notification.js'))
        ;({ announcePreEffectBeta } = await import('../changelog-notification.js'))
    })

    beforeEach(() => {
        game.settings.get.mockReset()
        game.settings.set.mockReset().mockResolvedValue(undefined)
        ChatMessage.create.mockReset().mockResolvedValue({ id: 'message-1' })
        foundry.applications.ux.TextEditor.implementation.enrichHTML.mockClear()
    })

    it('builds an announcement with the existing tutorials and changelog link', () => {
        const content = buildMajorReleaseAnnouncement('14', { importRequired: true })

        expect(content).toContain('kurzimport000001')
        expect(content).toContain('hausregel0000001')
        expect(content).toContain('CHANGELOG.md')
        expect(content).toContain('neu importiert werden')
    })

    it('posts once for an unannounced major release and persists after creation', async () => {
        game.settings.get.mockReturnValue('')

        await expect(announceMajorRelease()).resolves.toBe(true)

        expect(ChatMessage.create).toHaveBeenCalledTimes(1)
        expect(game.settings.set).toHaveBeenCalledWith('Ilaris', 'lastAnnouncedMajorRelease', '14')
    })

    it('does not duplicate an already announced major release', async () => {
        game.settings.get.mockReturnValue('14')

        await expect(announceMajorRelease()).resolves.toBe(false)

        expect(ChatMessage.create).not.toHaveBeenCalled()
        expect(game.settings.set).not.toHaveBeenCalled()
    })

    it('does not mark the release when chat creation fails', async () => {
        game.settings.get.mockReturnValue('')
        ChatMessage.create.mockRejectedValue(new Error('chat unavailable'))

        await expect(announceMajorRelease()).resolves.toBe(false)

        expect(game.settings.set).not.toHaveBeenCalled()
    })

    it('only allows a GM in a world to publish', async () => {
        game.settings.get.mockReturnValue('')
        game.user.isGM = false

        await expect(announceMajorRelease()).resolves.toBe(false)

        expect(ChatMessage.create).not.toHaveBeenCalled()
    })

    describe('pre-effect beta announcement', () => {
        const descriptor = {
            introducedIn: '14.2.0',
            tutorial:
                '@UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzpreffect0001]{Übersicht: Zauber, Liturgien & Pre-Effects}',
        }

        beforeEach(() => {
            game.system.version = '14.2.0'
            game.user.isGM = true
            game.users = { activeGM: game.user }
            game.messages = { contents: [] }
            game.settings.get.mockReturnValue('')
            global.foundry.utils = {
                isNewerVersion: (a, b) => {
                    const left = a.split('.').map(Number)
                    const right = b.split('.').map(Number)
                    for (let i = 0; i < Math.max(left.length, right.length); i++) {
                        if ((left[i] || 0) !== (right[i] || 0))
                            return (left[i] || 0) > (right[i] || 0)
                    }
                    return false
                },
            }
            global.fetch.mockResolvedValue({ ok: true, json: async () => descriptor })
        })

        it('announces on the threshold version and records a world marker after creation', async () => {
            await expect(announcePreEffectBeta()).resolves.toBe(true)

            expect(ChatMessage.create).toHaveBeenCalledTimes(1)
            expect(ChatMessage.create.mock.calls[0][0].content).toContain(descriptor.tutorial)
            expect(
                foundry.applications.ux.TextEditor.implementation.enrichHTML,
            ).not.toHaveBeenCalled()
            expect(ChatMessage.create.mock.calls[0][0].flags.Ilaris.preEffectBetaAnnouncement).toBe(
                true,
            )
            expect(game.settings.set).toHaveBeenCalledWith(
                'Ilaris',
                'lastAnnouncedPreEffectBeta',
                '14.2.0',
            )
        })

        it('announces after a skipped release without requiring a previous minor version', async () => {
            game.system.version = '14.3.0'

            await expect(announcePreEffectBeta()).resolves.toBe(true)

            expect(ChatMessage.create).toHaveBeenCalledTimes(1)
        })

        it('waits below the introduction version and on non-active clients', async () => {
            game.system.version = '14.1.0'
            await expect(announcePreEffectBeta()).resolves.toBe(false)
            game.system.version = '14.2.0'
            game.users.activeGM = { id: 'other' }
            await expect(announcePreEffectBeta()).resolves.toBe(false)

            expect(ChatMessage.create).not.toHaveBeenCalled()
        })

        it('skips an already announced world and retries a failed creation later', async () => {
            game.system.version = '14.3.0'
            game.settings.get.mockReturnValue('14.2.0')
            await expect(announcePreEffectBeta()).resolves.toBe(false)
            game.settings.get.mockReturnValue('')
            ChatMessage.create.mockRejectedValueOnce(new Error('chat unavailable'))
            await expect(announcePreEffectBeta()).resolves.toBe(false)

            expect(game.settings.set).not.toHaveBeenCalled()
        })

        it('records an existing announcement after a previous settings write failure', async () => {
            game.messages.contents = [{ flags: { Ilaris: { preEffectBetaAnnouncement: true } } }]
            await expect(announcePreEffectBeta()).resolves.toBe(true)

            expect(ChatMessage.create).not.toHaveBeenCalled()
            expect(game.settings.set).toHaveBeenCalledWith(
                'Ilaris',
                'lastAnnouncedPreEffectBeta',
                '14.2.0',
            )
        })

        it('recovers from a settings write failure without posting a duplicate', async () => {
            game.settings.set.mockRejectedValueOnce(new Error('settings unavailable'))
            ChatMessage.create.mockImplementationOnce(async (data) => {
                game.messages.contents.push({ flags: data.flags })
                return { id: 'beta-message' }
            })

            await expect(announcePreEffectBeta()).resolves.toBe(false)
            await expect(announcePreEffectBeta()).resolves.toBe(true)

            expect(ChatMessage.create).toHaveBeenCalledTimes(1)
            expect(game.settings.set).toHaveBeenLastCalledWith(
                'Ilaris',
                'lastAnnouncedPreEffectBeta',
                '14.2.0',
            )
        })
    })
})
