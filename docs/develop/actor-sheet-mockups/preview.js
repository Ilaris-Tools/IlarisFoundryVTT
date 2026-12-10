;(() => {
    'use strict'

    const preview = document.querySelector('.ilaris-preview')
    if (!preview) return

    const sheet = preview.querySelector('.ilaris-actor-sheet')
    const stage = preview.querySelector('.ilaris-preview__stage')
    if (!sheet || !stage) return

    const controls = {
        theme: preview.querySelector('#preview-theme'),
        width: preview.querySelector('#preview-width'),
        fixture: preview.querySelector('#preview-fixture'),
    }
    const healthByFixture = {
        magic: { wounds: 2, exhaustion: 1 },
        mundane: { wounds: 1, exhaustion: 0 },
    }
    const healthTrack = sheet.querySelectorAll('.ilaris-actor-sheet__health-track span')
    const healthTotal = sheet.querySelector('[data-preview-health-total]')
    const healthCondition = sheet.querySelector('[data-preview-health-condition]')
    const healthPenalty = sheet.querySelector('[data-preview-health-penalty]')
    const healthButtons = sheet.querySelectorAll('[data-preview-health]')
    const portraitHealth = preview.querySelector('#preview-portrait-health')
    const setPortraitHealth = () => {
        sheet.toggleAttribute('data-ilaris-portrait-health', portraitHealth.checked)
    }
    portraitHealth.addEventListener('change', setPortraitHealth)
    setPortraitHealth()

    const renderHealth = ({ wounds, exhaustion }) => {
        const total = wounds + exhaustion
        const penalty = Math.max(0, total - 2) * 2
        healthTotal.textContent = total === 1 ? '1 Einschränkung' : `${total} Einschränkungen`
        if (total === 0) healthCondition.textContent = 'Volle Gesundheit'
        else if (total <= 2) healthCondition.textContent = 'Kaum ein Kratzer'
        else if (total <= 4) healthCondition.textContent = 'Verwundet'
        else if (total <= 8) healthCondition.textContent = 'Kampfunfähig'
        else healthCondition.textContent = 'Tot'
        sheet.dataset.healthSeverity = total <= 2 ? 'good' : total <= 4 ? 'wounded' : 'critical'
        healthPenalty.textContent = penalty ? `−${penalty} auf Proben` : 'Kein Probenabzug'
        healthPenalty.toggleAttribute('data-health-neutral', penalty === 0)
        healthTrack.forEach((segment, index) => {
            segment.dataset.healthSegment =
                index < wounds ? 'wounds' : index < total ? 'exhaustion' : ''
        })
        for (const [kind, count] of Object.entries({ wounds, exhaustion })) {
            sheet.querySelector(`[data-preview-health-count="${kind}"]`).textContent = count
            sheet.querySelector(`[data-preview-health="${kind}"][data-delta="-1"]`).disabled =
                count === 0
        }
    }

    healthButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const health = healthByFixture[controls.fixture.value]
            const { previewHealth: kind, delta } = button.dataset
            health[kind] = Math.max(0, health[kind] + Number(delta))
            renderHealth(health)
        })
    })

    const energyPools = [
        { label: 'AsP', base: 28, current: 18, bound: 4, purchased: 2 },
        { label: 'KaP', base: 20, current: 11, bound: 2, purchased: 0 },
        { label: 'GuP', base: 12, current: 7, bound: 3, purchased: 1 },
    ]
    const energyTemplate = preview.ownerDocument.querySelector('#preview-energy-pool')
    const energyList = sheet.querySelector('[data-preview-energy-pools]')
    for (const pool of energyPools) {
        const row = energyTemplate.content.firstElementChild.cloneNode(true)
        const { label } = pool
        const fields = {
            current: row.querySelector('[data-preview-energy-input="current"]'),
            bound: row.querySelector('[data-preview-energy-input="bound"]'),
            purchased: row.querySelector('[data-preview-energy-input="purchased"]'),
        }
        const capacityOutput = row.querySelector('[data-preview-energy-max]')
        const boundOutput = row.querySelector('[data-preview-energy-bound]')
        const details = row.querySelector('.ilaris-actor-sheet__resource-details')
        const toggle = row.querySelector('.ilaris-actor-sheet__resource-toggle')
        details.id = `preview-${label.toLowerCase()}-details`
        row.setAttribute('aria-label', label)
        row.querySelector('[data-preview-energy-label]').textContent = label
        fields.current.setAttribute('aria-label', `Aktuelle ${label}`)
        fields.bound.setAttribute('aria-label', `Gebundene ${label}`)
        fields.purchased.setAttribute('aria-label', `Zugekaufte ${label}`)
        capacityOutput.setAttribute('aria-label', `Maximale ${label}`)
        boundOutput.setAttribute('aria-label', `Gebundene ${label}`)
        toggle.setAttribute('aria-label', `Details für ${label}`)
        toggle.setAttribute('aria-controls', details.id)
        toggle.addEventListener('click', () => {
            details.hidden = !details.hidden
            toggle.setAttribute('aria-expanded', String(!details.hidden))
        })

        const renderEnergy = () => {
            const capacity = Math.max(0, pool.base + pool.purchased - pool.bound)
            pool.current = Math.min(pool.current, capacity)
            fields.current.max = capacity
            capacityOutput.value = capacity
            boundOutput.value = pool.bound
            for (const [kind, field] of Object.entries(fields)) field.value = pool[kind]
        }
        for (const [kind, field] of Object.entries(fields)) {
            const update = () => {
                if (Number.isFinite(field.valueAsNumber)) {
                    pool[kind] = Math.max(0, Math.trunc(field.valueAsNumber))
                }
                renderEnergy()
            }
            field.addEventListener('change', update)
            field.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') update()
            })
        }
        renderEnergy()
        energyList.append(row)
    }

    const weapons = new Map([
        [
            'dagger',
            {
                name: 'Dolch',
                icon: 'plain-dagger',
                values: 'AT 13 · VT 10',
                damage: '1W6+1',
                range: '0',
            },
        ],
        [
            'sword',
            {
                name: 'Kurzschwert',
                icon: 'broadsword',
                values: 'AT 15 · VT 12',
                damage: '2W6',
                range: '0',
            },
        ],
        [
            'shield',
            {
                name: 'Holzschild',
                icon: 'shield',
                values: 'AT 10 · VT 14',
                damage: '1W6',
                range: '0',
            },
        ],
        [
            'club',
            {
                name: 'Knüppel',
                icon: 'wood-club',
                values: 'AT 12 · VT 9',
                damage: '1W6+2',
                range: '1',
            },
        ],
        [
            'bow',
            {
                name: 'Langbogen',
                icon: 'pocket-bow',
                values: 'FK 18',
                damage: '2W6+3',
                range: '64 Schritt',
                load: '1 Aktion',
                ammunition: '12 Pfeile',
                ranged: true,
                twoHanded: true,
            },
        ],
        [
            'knife',
            {
                name: 'Wurfmesser',
                icon: 'thrown-knife',
                values: 'FK 14',
                damage: '1W6',
                range: '4 Schritt',
                load: '0 Aktionen',
                ranged: true,
            },
        ],
        [
            'spear',
            {
                name: 'Wurfspeer',
                icon: 'thrown-spear',
                values: 'FK 13',
                damage: '2W6+3',
                range: '8 Schritt',
                load: '0 Aktionen',
                ranged: true,
            },
        ],
    ])
    const handsByFixture = {
        magic: { main: 'sword', off: 'shield' },
        mundane: { main: 'bow', off: 'bow' },
    }
    const handNames = { main: 'Haupthand', off: 'Nebenhand' }
    const handSlots = sheet.querySelectorAll('[data-preview-hand-slot]')
    const weaponTemplate = document.querySelector('#preview-weapon-row')
    const equippedList = sheet.querySelector('[data-preview-equipped-weapons]')
    const emptyHands = sheet.querySelector('[data-preview-empty-hands]')
    const weaponRows = new Map()

    for (const [id, weapon] of weapons) {
        const row = weaponTemplate.content.firstElementChild.cloneNode(true)
        row.querySelector('img').src = `icons/${weapon.icon}.png`
        row.querySelector('.ilaris-actor-sheet__entry-name').textContent = weapon.name
        row.querySelector('[data-preview-weapon-values]').textContent = weapon.values
        const roll = row.querySelector('.ilaris-actor-sheet__action-row button')
        roll.setAttribute('aria-label', `${weapon.name} würfeln`)
        roll.dataset.previewAction = weapon.ranged
            ? `Fernkampfdialog für ${weapon.name}`
            : `Kampf: ${weapon.name} · Angriff, Verteidigung und Schaden`

        const details = row.querySelector('[data-preview-weapon-details]')
        details.querySelector('summary').textContent = `${weapon.name} · Details`
        details.querySelector('[data-preview-weapon-range]').textContent = weapon.range
        for (const field of ['load', 'ammunition']) {
            const fact = details.querySelector(`[data-preview-weapon-${field}]`)
            fact.hidden = !weapon[field]
            fact.querySelector('dd').textContent = weapon[field] ?? ''
        }
        details.querySelector('[data-preview-action]').dataset.previewAction =
            `Waffenbogen für ${weapon.name}`
        for (const button of details.querySelectorAll('[data-preview-weapon-hand]')) {
            const hand = button.dataset.previewWeaponHand
            button.setAttribute('aria-label', `${handNames[hand]} für ${weapon.name}`)
            button.addEventListener('click', () => {
                const hands = handsByFixture[controls.fixture.value]
                const other = hand === 'main' ? 'off' : 'main'
                const unequip = hands[hand] === id
                if (weapon.twoHanded) {
                    hands[other] = unequip ? '' : id
                } else if (hands[other] === id || weapons.get(hands[other])?.twoHanded) {
                    hands[other] = ''
                }
                hands[hand] = unequip ? '' : id
                renderHands(hands)
            })
        }
        const kind = weapon.ranged ? 'ranged' : 'melee'
        sheet.querySelector(`[data-preview-weapons="${kind}"]`).append(row)
        weaponRows.set(id, row)
    }

    const renderHands = (hands) => {
        for (const slot of handSlots) {
            const id = hands[slot.dataset.previewHandSlot]
            slot.textContent = weapons.get(id)?.name ?? 'Frei'
        }
        const equipped = new Map()
        if (hands.main) equipped.set(hands.main, 'Haupthand')
        if (hands.off)
            equipped.set(hands.off, hands.off === hands.main ? 'Beide Hände' : 'Nebenhand')
        for (const [id, row] of weaponRows) {
            const weapon = weapons.get(id)
            const handLabel = equipped.get(id)
            const indicator = row.querySelector('[data-preview-weapon-slot]')
            indicator.textContent = handLabel ?? ''
            indicator.hidden = !handLabel
            row.querySelector('[data-preview-weapon-meta]').textContent =
                weapon.twoHanded && !handLabel
                    ? `Zweihändig · ${weapon.damage} TP`
                    : `${weapon.damage} TP`
            for (const button of row.querySelectorAll('[data-preview-weapon-hand]')) {
                const selected = hands[button.dataset.previewWeaponHand] === id
                button.setAttribute('aria-pressed', String(selected))
            }
        }
        equippedList.replaceChildren(
            ...Array.from(equipped.keys(), (id) => {
                const row = weaponRows.get(id).cloneNode(true)
                row.querySelector('[data-preview-weapon-details]').remove()
                return row
            }),
        )
        emptyHands.hidden = equipped.size > 0
    }

    const setTheme = () => {
        const theme = controls.theme?.value === 'dark' ? 'dark' : 'light'
        sheet.dataset.ilarisTheme = theme
        preview.dataset.previewTheme = theme
    }

    const setWidth = () => {
        const width = controls.width?.value === 'compact' ? 'compact' : 'standard'
        stage.dataset.previewWidth = width
    }

    const filters = [...preview.querySelectorAll('[data-preview-filter]')]
    const filterResults = (filter) => {
        const query = filter
            .querySelector('[data-preview-query]')
            .value.trim()
            .toLocaleLowerCase('de')
        const kind = filter.querySelector('[data-preview-kind]').value
        const fixture = controls.fixture.value
        let hasResults = false
        for (const row of filter.querySelectorAll('[data-preview-result]')) {
            const matchesFixture = fixture === 'magic' || !row.hasAttribute('data-preview-magic')
            const matchesKind = kind === 'all' || row.dataset.previewResult === kind
            const name =
                row.dataset.previewName ??
                row.querySelector('.ilaris-actor-sheet__entry').textContent
            const matchesQuery = name.toLocaleLowerCase('de').includes(query)
            row.hidden = !(matchesFixture && matchesKind && matchesQuery)
            hasResults ||= !row.hidden
        }
        filter.querySelector('[data-preview-empty]').hidden = hasResults
    }

    const setFixture = () => {
        const fixture = controls.fixture?.value === 'mundane' ? 'mundane' : 'magic'
        preview.querySelectorAll('[data-preview-magic]').forEach((element) => {
            element.hidden = fixture !== 'magic'
        })
        preview.querySelectorAll('[data-preview-mundane]').forEach((element) => {
            element.hidden = fixture !== 'mundane'
        })
        filters.forEach(filterResults)
        renderHealth(healthByFixture[fixture])
        renderHands(handsByFixture[fixture])
    }

    Object.entries(controls).forEach(([name, control]) => {
        if (!control) return
        const update = { theme: setTheme, width: setWidth, fixture: setFixture }[name]
        control.addEventListener('change', update)
        update()
    })

    const tabs = [...preview.querySelectorAll('[data-preview-tab]')]
    const panels = [...preview.querySelectorAll('[data-preview-panel]')]
    const feedback = sheet.querySelector('[data-preview-feedback]')
    const activateTab = () => {
        const requested = window.location.hash.slice(1)
        const activeId = panels.some((panel) => panel.id === requested) ? requested : 'overview'
        feedback.textContent = ''
        panels.forEach((panel) => {
            panel.hidden = panel.id !== activeId
        })
        tabs.forEach((tab) => {
            const active = tab.getAttribute('href') === `#${activeId}`
            if (active) tab.setAttribute('aria-current', 'page')
            else tab.removeAttribute('aria-current')
        })
        if (requested !== activeId) {
            const url = new URL(window.location.href)
            url.hash = activeId
            window.history.replaceState(null, '', url)
        }
    }
    window.addEventListener('hashchange', activateTab)
    activateTab()

    for (const filter of filters) {
        filter
            .querySelector('[data-preview-query]')
            .addEventListener('input', () => filterResults(filter))
        filter
            .querySelector('[data-preview-kind]')
            .addEventListener('change', () => filterResults(filter))
    }

    preview.addEventListener('click', (event) => {
        const button = event.target.closest('[data-preview-action]')
        if (!button || !preview.contains(button)) return
        const label = button.dataset.previewAction || button.textContent.trim()
        feedback.textContent = `Vorschau · ${label}`
    })
})()
