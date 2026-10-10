/** Display German labels without translating the stored Foundry message mode. */
export function getGermanRollModes(modes) {
    const labels = {
        public: 'Öffentlich',
        ic: 'Öffentlich als Charakter',
        gm: 'Spielleitung',
        blind: 'Blindwurf (Spielleitung)',
        self: 'Selbst',
    }
    return Object.fromEntries(
        Object.entries(modes).map(([value, label]) => [
            value,
            labels[value] || game.i18n.localize(label.label || label),
        ]),
    )
}
