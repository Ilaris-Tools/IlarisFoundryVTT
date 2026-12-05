/**
 * The "select all" box above a list of row boxes in the sync dialogs.
 * Works on the few members of a checkbox it needs, so it runs without a DOM.
 */

/**
 * What the box and the counter show for the given rows.
 * @param {boolean[]} states - Whether each row is selected
 * @returns {{checked: boolean, indeterminate: boolean, text: string}}
 */
export function selectAllState(states) {
    const total = states.length
    const selected = states.filter(Boolean).length
    return {
        checked: total > 0 && selected === total,
        indeterminate: selected > 0 && selected < total,
        text: `${selected} von ${total} ausgewählt`,
    }
}

/**
 * Connect the box `select-all` of a dialog with its `row` boxes: a click on it
 * selects every row, or none when all were selected, and it follows the rows.
 * The rows are looked up when they are needed, so the list may be rendered
 * again while the dialog is open.
 * @param {Element} root - The dialog's element
 * @returns {Function} Shows the state of the rows as they are now
 */
export function wireSelectAll(root) {
    const master = root.querySelector('input[name="select-all"]')
    if (!master) return () => {}
    const rows = () => [...root.querySelectorAll('input[name="row"]')]
    const counter = root.querySelector('[data-select-count]')

    const show = () => {
        const state = selectAllState(rows().map((row) => row.checked))
        master.checked = state.checked
        master.indeterminate = state.indeterminate
        if (counter) counter.textContent = state.text
    }
    master.addEventListener('change', () => {
        // The browser has toggled the box already: checked means "all".
        for (const row of rows()) row.checked = master.checked
        show()
    })
    // A change of a row bubbles up to the dialog.
    root.addEventListener('change', (event) => {
        if (event?.target?.name === 'row') show()
    })
    show()
    return show
}
