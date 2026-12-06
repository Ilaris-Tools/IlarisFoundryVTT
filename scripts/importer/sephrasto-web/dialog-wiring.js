/**
 * Small pieces the sync dialogs are wired with. They live here, apart from
 * `dialogs.js`, so that they can be tested without Foundry's dialog classes.
 */

/**
 * Show a notification. Messages carry names from sephrasto.de and from other
 * users. Foundry's own cleaning keeps images, links and styles, so the text is
 * escaped: a name is shown as it is written and never as markup.
 * @param {'info'|'warn'|'error'} type
 * @param {string} message - Plain text
 */
export function notify(type, message) {
    ui.notifications[type](foundry.utils.escapeHTML(message))
}

/**
 * Enter in a form control submits a dialog. On a tick box, where it does
 * nothing else, that would start a run in the middle of choosing rows.
 * @param {HTMLElement} root - The dialog's element
 */
export function keepEnterOffCheckboxes(root) {
    root.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && event.target?.type === 'checkbox') event.preventDefault()
    })
}

/**
 * Whether a row of the group dialog keeps the tick the user gave it when the
 * rows are rendered again. Only a new status brings a new preselection: a row
 * that merely lists fewer or more reasons stays as the user left it.
 * @param {Object|undefined} before - The row before the change
 * @param {Object} after - The row now
 * @returns {boolean}
 */
export function keepsTick(before, after) {
    return !!before && before.status === after.status
}
