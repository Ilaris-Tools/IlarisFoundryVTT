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
 * Rows marked `data-einzeln` are never selected by it, only deselected.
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

    // A row marked `data-einzeln` is a guess the user confirms row by row
    // (an existing actor matched by name): "all" leaves it as it is.
    const single = (row) => row.dataset?.einzeln !== undefined
    const common = () => rows().filter((row) => !single(row))

    const show = () => {
        const state = selectAllState(common().map((row) => row.checked))
        master.checked = state.checked
        master.indeterminate = state.indeterminate
        if (counter) counter.textContent = selectAllState(rows().map((row) => row.checked)).text
    }
    master.addEventListener('change', () => {
        // The browser has toggled the box already: checked means "all".
        for (const row of master.checked ? common() : rows()) row.checked = master.checked
        show()
    })
    // A change of a row bubbles up to the dialog.
    root.addEventListener('change', (event) => {
        if (event?.target?.name === 'row') show()
    })
    show()
    return show
}
