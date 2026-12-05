import { readParts, wireParts } from '../parts-form.js'

/** A checkbox as far as the wiring uses one. */
function box(name, { checked = false, disabled = false, requires, locked = false } = {}) {
    const listeners = []
    return {
        name,
        checked,
        disabled,
        dataset: { ...(requires ? { requires } : {}), ...(locked ? { locked: '' } : {}) },
        addEventListener: (type, listener) => listeners.push([type, listener]),
        /** What a click of the user does: toggle, then tell the listeners. */
        click() {
            if (this.disabled) return
            this.checked = !this.checked
            for (const [type, listener] of listeners) if (type === 'change') listener()
        },
    }
}

function form(boxes) {
    return {
        boxes,
        querySelector: (selector) =>
            boxes.find((entry) => selector === `input[name="${entry.name}"]`) ?? null,
        querySelectorAll: (selector) =>
            selector === 'input[name^="part-"]'
                ? boxes.filter((entry) => entry.name.startsWith('part-'))
                : [],
    }
}

const partsForm = ({ own, bilder = true, erzwingen = false, locked = false } = {}) =>
    form([
        ...(own === undefined ? [] : [box('own', { checked: own })]),
        box('part-werte', { checked: true }),
        box('part-bilder', { checked: bilder && !locked, disabled: locked, locked }),
        box('part-bilderErzwingen', { checked: erzwingen, requires: 'part-bilder' }),
    ])

const named = (root, name) => root.boxes.find((entry) => entry.name === name)

describe('wireParts', () => {
    it('offers the forced image option only together with the image part', () => {
        const root = partsForm({ erzwingen: true })
        wireParts(root)
        const bilder = named(root, 'part-bilder')
        const erzwingen = named(root, 'part-bilderErzwingen')
        expect(erzwingen).toMatchObject({ disabled: false, checked: true })

        bilder.click()
        expect(erzwingen).toMatchObject({ disabled: true, checked: false })

        bilder.click()
        expect(erzwingen).toMatchObject({ disabled: false, checked: false })
    })

    it('keeps a part locked that the user may not choose', () => {
        const root = partsForm({ own: false, locked: true })
        wireParts(root)

        named(root, 'own').click()

        expect(named(root, 'part-werte').disabled).toBe(false)
        expect(named(root, 'part-bilder').disabled).toBe(true)
        expect(named(root, 'part-bilderErzwingen').disabled).toBe(true)
    })

    it('opens the parts only for a selection of the character', () => {
        const root = partsForm({ own: false })
        wireParts(root)
        const parts = root.boxes.filter((entry) => entry.name.startsWith('part-'))
        expect(parts.every((entry) => entry.disabled)).toBe(true)

        named(root, 'own').click()
        expect(parts.every((entry) => !entry.disabled)).toBe(true)

        named(root, 'own').click()
        expect(parts.every((entry) => entry.disabled)).toBe(true)
    })
})

describe('readParts', () => {
    it('reads every part of the form, a disabled box as not chosen', () => {
        const root = partsForm({ locked: true, erzwingen: true })
        wireParts(root)

        expect(readParts(root)).toEqual({ werte: true, bilder: false, bilderErzwingen: false })
    })

    it('reads the forced image option together with the image part', () => {
        const root = partsForm({ erzwingen: true })
        wireParts(root)

        expect(readParts(root)).toEqual({ werte: true, bilder: true, bilderErzwingen: true })
    })
})
