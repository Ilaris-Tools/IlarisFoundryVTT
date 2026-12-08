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
