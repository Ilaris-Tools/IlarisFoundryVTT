import { CompendiumUpdater } from '../compendium-updater.js'

describe('XML rule compendium updater', () => {
    const existing = {
        _id: 'item-id',
        name: 'Adlerauge',
        type: 'zauber',
        system: {
            text: 'Alte Regel.\n\nAutomatisierung: +4 auf Sinnesschärfe.',
            fertigkeiten: 'Alt',
            preEffects: [{ type: 'skillBonus', value: 4 }],
            zone: { radius: 4 },
            magicResistance: { enabled: true },
            ballistic: { enabled: true },
            requiresConcentration: true,
            spellModifications: [{ id: 'one' }],
            spellModificationGroups: [{ id: 'group' }],
            fertigkeit_ausgewaehlt: 'Sinnesschärfe',
            pw: 12,
            gruppe: 3,
        },
        effects: [{ label: 'Bonus' }],
    }
    const xml = {
        name: 'Adlerauge',
        type: 'zauber',
        system: {
            text: 'Neue Regel.',
            fertigkeiten: 'Neu',
            fertigkeit_ausgewaehlt: 'auto',
            pw: 0,
            gruppe: 0,
        },
        effects: [],
    }

    it('refreshes only XML rule fields and retains authored automation', () => {
        const update = CompendiumUpdater.mergeItemData(existing, xml)
        expect(update._id).toBe('item-id')
        expect(update.system).toEqual({
            text: 'Neue Regel.\n\nAutomatisierung: +4 auf Sinnesschärfe.',
            fertigkeiten: 'Neu',
        })
        expect(update.effects).toBeUndefined()
        expect(update.system.preEffects).toBeUndefined()
        expect(update.system.zone).toBeUndefined()
        expect(update.system.pw).toBeUndefined()
    })

    it('does not duplicate an automation section supplied by XML', () => {
        const withNote = structuredClone(xml)
        withNote.system.text = 'Neue Regel.\n\nAutomatisierung: XML-Notiz.'
        const update = CompendiumUpdater.mergeItemData(existing, withNote)
        expect(update.system.text).toBe('Neue Regel.\n\nAutomatisierung: +4 auf Sinnesschärfe.')
    })

    it('keeps full converter data for newly created entries', () => {
        const created = CompendiumUpdater.mergeItemData(null, { ...xml, _id: 'temporary' })
        expect(created._id).toBeUndefined()
        expect(created.system.fertigkeit_ausgewaehlt).toBe('auto')
    })
})
