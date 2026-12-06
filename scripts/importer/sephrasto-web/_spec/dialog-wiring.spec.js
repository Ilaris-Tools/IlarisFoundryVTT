import { keepEnterOffCheckboxes, keepsTick, notify } from '../dialog-wiring.js'

describe('notify', () => {
    afterEach(() => {
        delete global.ui
        delete global.foundry
    })

    // Foundry's own cleaning keeps images, links and styles.
    it('shows a name from sephrasto.de as text, not as markup', () => {
        global.ui = { notifications: { info: jest.fn() } }
        global.foundry = {
            utils: {
                escapeHTML: (value) =>
                    String(value).replace(
                        /[&<>"']/g,
                        (char) =>
                            ({
                                '&': '&amp;',
                                '<': '&lt;',
                                '>': '&gt;',
                                '"': '&quot;',
                                "'": '&#x27;',
                            })[char],
                    ),
            },
        }

        notify('info', 'Die Verknüpfung von „Alrik <img src="https://x/p.png">“ wurde gelöst.')

        const [message] = ui.notifications.info.mock.calls[0]
        expect(message).not.toContain('<')
        expect(message).toContain('Alrik &lt;img src=&quot;https://x/p.png&quot;&gt;')
    })
})

describe('keepEnterOffCheckboxes', () => {
    function press(key, target) {
        let handler
        const root = { addEventListener: jest.fn((type, listener) => (handler = listener)) }
        keepEnterOffCheckboxes(root)
        const event = { key, target, preventDefault: jest.fn() }
        handler(event)
        return { root, event }
    }

    // Enter in a form control submits the form; on a tick box of a long list
    // that would start the run by accident.
    it('stops Enter on a tick box from submitting the dialog', () => {
        const { root, event } = press('Enter', { type: 'checkbox' })

        expect(root.addEventListener).toHaveBeenCalledWith('keydown', expect.any(Function))
        expect(event.preventDefault).toHaveBeenCalled()
    })

    it.each([
        ['Enter in a text field', 'Enter', { type: 'text' }],
        ['Space on a tick box', ' ', { type: 'checkbox' }],
        ['Enter on a button', 'Enter', { type: 'submit' }],
    ])('leaves %s alone', (label, key, target) => {
        expect(press(key, target).event.preventDefault).not.toHaveBeenCalled()
    })
})

describe('keepsTick', () => {
    const row = (status, gruende = []) => ({ status, gruende })

    it('keeps the tick of a row whose status stayed, whatever its reasons', () => {
        expect(
            keepsTick(row('aktualisiert', ['werte', 'portrait']), row('aktualisiert', ['werte'])),
        ).toBe(true)
    })

    it('takes the new preselection when the status changed', () => {
        expect(keepsTick(row('unveraendert'), row('aktualisiert', ['auswahl']))).toBe(false)
        expect(keepsTick(undefined, row('neu'))).toBe(false)
    })
})
