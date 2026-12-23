import { jest } from '@jest/globals'

describe('target selection state', () => {
    let TargetSelectionDialog
    let current, first, second, hidden

    beforeAll(async () => {
        global.foundry.applications.api = {
            ApplicationV2: class {},
            HandlebarsApplicationMixin: (Base) => class extends Base {},
        }
        ;({ TargetSelectionDialog } = await import('../dialogs/target-selection.js'))
    })

    beforeEach(() => {
        const makeToken = (id, name, actorId, isHidden = false) => ({
            id,
            name,
            actor: { id: actorId, img: 'test.png' },
            document: { hidden: isHidden, actorLink: false, disposition: 0 },
            center: { x: 0, y: 0 },
            setTarget: jest.fn(),
        })
        current = makeToken('self', 'Held', 'hero')
        first = makeToken('first', 'Gegner', 'same-actor')
        second = makeToken('second', 'Gegner', 'same-actor')
        hidden = makeToken('hidden', 'Geheim', 'secret', true)
        const placeables = [current, first, second, hidden]
        global.canvas = {
            scene: { id: 'scene' },
            tokens: { placeables, get: (id) => placeables.find((token) => token.id === id) },
            grid: { measurePath: () => ({ distance: 4 }) },
        }
        global.game.user = { targets: new Set() }
        global.ui = { combat: { viewed: null }, notifications: { warn: jest.fn() } }
    })

    test('confirms selected token identities even when rows are filtered out', () => {
        const callback = jest.fn()
        const dialog = new TargetSelectionDialog({ getActiveTokens: () => [current] }, callback)
        dialog.selectedActors.add(first.id)
        dialog.selectedActors.add(second.id)
        // A filtered or rerendered list may have no selected DOM rows at all.
        dialog.element = { querySelectorAll: () => [] }

        dialog._handleSelection(callback)

        const selected = callback.mock.calls[0][0]
        expect(selected.map((target) => target.tokenId)).toEqual(
            expect.arrayContaining(['first', 'second']),
        )
        expect(selected).toHaveLength(2)
        expect(selected.every((target) => target.actorId === 'same-actor')).toBe(true)
        expect(selected.every((target) => target.sceneId === 'scene')).toBe(true)
        expect(first.setTarget).toHaveBeenCalledWith(true, { releaseOthers: false })
        expect(second.setTarget).toHaveBeenCalledWith(true, { releaseOthers: false })
    })

    test('does not confirm a token that became hidden or was removed', () => {
        const callback = jest.fn()
        const dialog = new TargetSelectionDialog({ getActiveTokens: () => [current] }, callback)
        dialog.selectedActors = new Set(['first', 'hidden', 'deleted'])
        dialog.element = { querySelectorAll: () => [] }

        dialog._handleSelection(callback)

        expect(callback.mock.calls[0][0].map((target) => target.tokenId)).toEqual(['first'])
        expect(hidden.setTarget).not.toHaveBeenCalled()
    })

    test('matches encounter tokens in the current scene without exposing hidden combatants', async () => {
        global.game.user.isGM = false
        global.ui.combat.viewed = {
            scene: { id: 'scene' },
            combatants: [
                { token: { id: 'first', parent: { id: 'scene' } }, hidden: false, visible: true },
                { token: { id: 'second', parent: { id: 'scene' } }, hidden: true, visible: false },
                { token: { id: 'second', parent: { id: 'other' } }, hidden: false, visible: true },
            ],
        }
        const dialog = new TargetSelectionDialog({ getActiveTokens: () => [current] })
        const context = await dialog._prepareContext({})
        expect(context.encounterAvailable).toBe(true)
        expect(context.tokens.find((token) => token.id === 'first').inEncounter).toBe(true)
        expect(context.tokens.find((token) => token.id === 'second').inEncounter).toBe(false)
        expect(context.tokens.some((token) => token.id === 'hidden')).toBe(false)
    })

    test('keeps eligible tokens available when no encounter applies to the scene', async () => {
        const dialog = new TargetSelectionDialog({ getActiveTokens: () => [current] })
        let context = await dialog._prepareContext({})
        expect(context.encounterAvailable).toBe(false)
        expect(context.tokens.map((token) => token.id)).toEqual(['first', 'second'])
        ui.combat.viewed = { scene: { id: 'another-scene' }, combatants: [] }
        context = await dialog._prepareContext({})
        expect(context.encounterAvailable).toBe(false)
        expect(context.tokens.map((token) => token.id)).toEqual(['first', 'second'])
    })

    test('does not target a different scene after the dialog was opened', () => {
        const callback = jest.fn()
        const dialog = new TargetSelectionDialog({ getActiveTokens: () => [current] }, callback)
        dialog.selectedActors.add(first.id)
        canvas.scene.id = 'other'
        expect(dialog._handleSelection(callback)).toBe(false)
        expect(first.setTarget).not.toHaveBeenCalled()
        expect(callback).not.toHaveBeenCalled()
        expect(ui.notifications.warn).toHaveBeenCalled()
    })
})
