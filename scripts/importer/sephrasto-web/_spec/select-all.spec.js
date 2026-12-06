import { selectAllState, wireSelectAll } from '../select-all.js'

/** A checkbox as far as the wiring uses one. */
function box(checked = false, name = 'row', dataset = {}) {
    const listeners = []
    return {
        name,
        checked,
        dataset,
        indeterminate: false,
        addEventListener: (type, listener) => listeners.push([type, listener]),
        /** What a click of the user does: toggle, then tell the listeners. */
        click() {
            this.checked = !this.checked
            for (const [type, listener] of listeners) if (type === 'change') listener()
        },
    }
}

function dialog(rowStates) {
    const master = box(false, 'select-all')
    const rows = rowStates.map((checked) => box(checked))
    const counter = { textContent: '' }
    const listeners = []
    const root = {
        querySelector: (selector) =>
            selector === 'input[name="select-all"]'
                ? master
                : selector.includes('data-select-count')
                  ? counter
                  : null,
        querySelectorAll: (selector) => (selector === 'input[name="row"]' ? rows : []),
        addEventListener: (type, listener) => listeners.push([type, listener]),
    }
    // A change of a row bubbles to the dialog, as in the browser.
    const bubble = (row) =>
        row.addEventListener('change', () => {
            for (const [type, listener] of listeners) {
                if (type === 'change') listener({ target: row })
            }
        })
    rows.forEach(bubble)
    /** Put other rows into the list, as a re-rendered table does. */
    const replaceRows = (states) => {
        rows.splice(0, rows.length, ...states.map((checked) => box(checked, 'row')))
        rows.forEach(bubble)
    }
    return { root, master, rows, counter, replaceRows }
}

describe('selectAllState', () => {
    it.each([
        [[true, true], { checked: true, indeterminate: false, text: '2 von 2 ausgewählt' }],
        [[false, false], { checked: false, indeterminate: false, text: '0 von 2 ausgewählt' }],
        [[true, false, false], { checked: false, indeterminate: true, text: '1 von 3 ausgewählt' }],
        [[], { checked: false, indeterminate: false, text: '0 von 0 ausgewählt' }],
    ])('describes %j', (states, expected) => {
        expect(selectAllState(states)).toEqual(expected)
    })
})

describe('wireSelectAll', () => {
    it('shows the state of the rows when the dialog opens', () => {
        const { root, master, counter } = dialog([true, false, true])

        wireSelectAll(root)

        expect(master.checked).toBe(false)
        expect(master.indeterminate).toBe(true)
        expect(counter.textContent).toBe('2 von 3 ausgewählt')
    })

    it('deselects every row with one click, and selects them again with the next', () => {
        const { root, master, rows, counter } = dialog([true, true, true])
        wireSelectAll(root)

        master.click()
        expect(rows.map((row) => row.checked)).toEqual([false, false, false])
        expect(counter.textContent).toBe('0 von 3 ausgewählt')

        master.click()
        expect(rows.map((row) => row.checked)).toEqual([true, true, true])
        expect(counter.textContent).toBe('3 von 3 ausgewählt')
    })

    it('selects every row when only some were selected', () => {
        const { root, master, rows } = dialog([true, false])
        wireSelectAll(root)

        master.click()

        expect(rows.map((row) => row.checked)).toEqual([true, true])
        expect(master.indeterminate).toBe(false)
    })

    it('follows a row that is toggled by hand', () => {
        const { root, master, rows, counter } = dialog([true, true])
        wireSelectAll(root)

        rows[0].click()

        expect(master.checked).toBe(false)
        expect(master.indeterminate).toBe(true)
        expect(counter.textContent).toBe('1 von 2 ausgewählt')
    })

    describe('with a row that has to be confirmed on its own', () => {
        // "verknüpfen?": an existing actor matched by name only.
        const withGuess = (states, guess) => {
            const parts = dialog(states)
            parts.rows.push(box(guess, 'row', { einzeln: '' }))
            return parts
        }

        it('does not tick it with "select all"', () => {
            const { root, master, rows, counter } = withGuess([false, false], false)
            wireSelectAll(root)

            master.click()

            expect(rows.map((row) => row.checked)).toEqual([true, true, false])
            expect(master.checked).toBe(true)
            expect(master.indeterminate).toBe(false)
            expect(counter.textContent).toBe('2 von 3 ausgewählt')
        })

        it('keeps a tick the game master set by hand, and removes it with "none"', () => {
            const { root, master, rows, counter } = withGuess([true, false], false)
            wireSelectAll(root)

            rows[2].click()
            master.click()
            expect(rows.map((row) => row.checked)).toEqual([true, true, true])
            expect(counter.textContent).toBe('3 von 3 ausgewählt')

            master.click()
            expect(rows.map((row) => row.checked)).toEqual([false, false, false])
        })
    })

    it('does nothing in a dialog without the box', () => {
        expect(() =>
            wireSelectAll({ querySelector: () => null, querySelectorAll: () => [] }),
        ).not.toThrow()
    })

    it('follows rows that replaced the first ones while the dialog is open', () => {
        const { root, master, rows, counter, replaceRows } = dialog([true, true])
        const show = wireSelectAll(root)

        replaceRows([true, false, false])
        show()
        expect(counter.textContent).toBe('1 von 3 ausgewählt')

        rows[1].click()
        expect(counter.textContent).toBe('2 von 3 ausgewählt')

        master.click()
        expect(rows.map((row) => row.checked)).toEqual([true, true, true])
    })
})
