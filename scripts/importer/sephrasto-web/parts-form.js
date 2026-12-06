/**
 * The boxes under "Was wird übernommen?" in the sync dialogs. Works on the
 * few members of a checkbox it needs, so it runs without a DOM.
 */
import { DEFAULT_PARTS } from './texts.js'

/**
 * Keep the boxes of a parts form consistent:
 * - an option that belongs to a part (`data-requires`) can be ticked only
 *   together with that part,
 * - in a form with an `own` box, the parts can be changed only while it is
 *   ticked,
 * - a box the user may not choose (`data-locked`) stays disabled.
 * @param {Element} root - The dialog's element
 */
export function wireParts(root) {
    const own = root.querySelector('input[name="own"]')
    const boxes = [...root.querySelectorAll('input[name^="part-"]')]
    const show = () => {
        const closed = !!own && !own.checked
        for (const box of boxes) {
            if (box.dataset?.requires) continue
            box.disabled = closed || box.dataset?.locked !== undefined
        }
        for (const box of boxes) {
            if (!box.dataset?.requires) continue
            const main = root.querySelector(`input[name="${box.dataset.requires}"]`)
            box.disabled = !main || main.disabled || !main.checked
            if (main && !main.checked) box.checked = false
        }
    }
    own?.addEventListener('change', show)
    for (const box of boxes) box.addEventListener('change', show)
    show()
}

/**
 * The parts a form shows as chosen. A disabled box counts as not chosen.
 * @param {Element} root - The dialog's element
 * @returns {Object} One boolean per part the form offers
 */
export function readParts(root) {
    const parts = {}
    for (const key of Object.keys(DEFAULT_PARTS)) {
        const input = root.querySelector(`input[name="part-${key}"]`)
        if (input) parts[key] = input.checked && !input.disabled
    }
    return parts
}
