import { getSummonItemChoices, resolveSummonItemSelection } from '../summon-item-source.js'

const groups = [
    { packName: 'Waffen', items: [{ uuid: 'first', name: 'Armalion', type: 'nahkampfwaffe' }] },
    {
        packName: 'Hausregeln',
        items: [
            { uuid: 'second', name: 'Armalion', type: 'nahkampfwaffe' },
            { uuid: 'third', name: 'Speer', type: 'nahkampfwaffe' },
        ],
    },
]

describe('summon source autocomplete', () => {
    const choices = getSummonItemChoices(groups)

    it('can select a duplicate by its distinct suggestion and saves the real name', () => {
        const duplicateChoices = choices.filter((choice) => choice.name === 'Armalion')
        expect(new Set(duplicateChoices.map((choice) => choice.value)).size).toBe(2)
        const choice = duplicateChoices.find(({ uuid }) => uuid === 'second')
        expect(choice.value).toContain('Hausregeln')
        expect(resolveSummonItemSelection(choice.value, {}, 'waffe', choices)).toEqual({
            sourceUuid: 'second',
            sourceName: 'Armalion',
        })
    })

    it('keeps the existing UUID if the displayed name is submitted on another edit', () => {
        expect(
            resolveSummonItemSelection('Armalion', { sourceUuid: 'second' }, 'waffe', choices),
        ).toEqual({ sourceUuid: 'second', sourceName: 'Armalion' })
    })

    it('rejects unknown text without erasing a saved unavailable source', () => {
        const previous = { sourceUuid: 'missing', sourceName: 'Alte Waffe' }
        expect(resolveSummonItemSelection('Alte Waffe', previous, 'waffe', choices)).toEqual(
            previous,
        )
        expect(resolveSummonItemSelection('Tippfehler', previous, 'waffe', choices)).toBeNull()
        expect(resolveSummonItemSelection('', { sourceUuid: 'missing' }, 'waffe', choices)).toEqual(
            { sourceUuid: 'missing', sourceName: '' },
        )
    })

    it('clears a named selection on clear or source kind switch', () => {
        const previous = { sourceKind: 'waffe', sourceUuid: 'third', sourceName: 'Speer' }
        const empty = { sourceUuid: '', sourceName: '' }
        expect(resolveSummonItemSelection('', previous, 'waffe', choices)).toEqual(empty)
        expect(resolveSummonItemSelection('Speer', previous, 'gegenstand', [])).toEqual(empty)
    })
})
