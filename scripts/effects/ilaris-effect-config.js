import { collectActorSystemPaths } from './utils/field-path-collector.js'
import { createIlarisSituation } from './utils/ilaris-roll-situations.js'
import {
    decorateSelectorValues,
    loadIlarisModifierSelectorOptions,
    resolveSelectorOption,
} from './utils/ilaris-modifier-selector-options.js'
import {
    IlarisModifierPhase,
    IlarisModifierPhaseLabels,
    IlarisModifierSource,
    IlarisModifierSourceLabels,
    IlarisModifierTarget,
    IlarisModifierTargetLabels,
    isMainAttributeTarget,
    targetFromMainAttributePath,
} from './utils/ilaris-modifier-constants.js'
import { hasMeaningfulArmedCombat } from './armed-combat-summary.js'

function toArray(value) {
    if (Array.isArray(value)) return value
    if (value && typeof value === 'object') return Object.values(value)
    return []
}

function inheritedTab(id, label) {
    const coreTab = foundry.applications.sheets.ActiveEffectConfig.TABS.sheet.tabs.find(
        (tab) => tab.id === id,
    )
    return { ...coreTab, id, label }
}

function formatIlarisDuration(phases) {
    if (!Number.isFinite(phases) || phases <= 100) return ''

    const isDay = phases >= 23040
    const divisor = isDay ? 23040 : 960
    const roundedValue = Math.round((phases / divisor) * 100) / 100
    const renderedValue = String(roundedValue).replace('.', ',')
    const unit = isDay
        ? roundedValue === 1
            ? 'Tag'
            : 'Tage'
        : roundedValue === 1
          ? 'Stunde'
          : 'Stunden'

    return `${renderedValue} ${unit}`
}

export class IlarisActiveEffectConfig extends foundry.applications.sheets.ActiveEffectConfig {
    static DEFAULT_OPTIONS = {
        ...foundry.applications.sheets.ActiveEffectConfig.DEFAULT_OPTIONS,
        classes: [
            ...(foundry.applications.sheets.ActiveEffectConfig.DEFAULT_OPTIONS?.classes || []),
            'ilaris-effect-config',
        ],
        form: {
            ...(foundry.applications.sheets.ActiveEffectConfig.DEFAULT_OPTIONS?.form ?? {}),
            handler: IlarisActiveEffectConfig.#onSubmitForm,
            submitOnChange: false,
            closeOnSubmit: false,
        },
    }

    /** Keep Core parts in their visual order, with the submit footer last. @override */
    static PARTS = {
        header: foundry.applications.sheets.ActiveEffectConfig.PARTS.header,
        tabs: foundry.applications.sheets.ActiveEffectConfig.PARTS.tabs,
        details: foundry.applications.sheets.ActiveEffectConfig.PARTS.details,
        duration: {
            ...foundry.applications.sheets.ActiveEffectConfig.PARTS.duration,
            template: 'systems/Ilaris/scripts/effects/templates/ilaris-duration-tab.hbs',
            scrollable: [''],
        },
        ilarisModifiers: {
            template: 'systems/Ilaris/scripts/effects/templates/ilaris-modifiers-tab.hbs',
            scrollable: [''],
        },
        changes: foundry.applications.sheets.ActiveEffectConfig.PARTS.changes,
        footer: foundry.applications.sheets.ActiveEffectConfig.PARTS.footer,
    }

    /** One entry per tab, retaining Core IDs and their rendering parts. @override */
    static TABS = {
        sheet: {
            ...foundry.applications.sheets.ActiveEffectConfig.TABS.sheet,
            tabs: [
                inheritedTab('details', 'Details'),
                inheritedTab('duration', 'Dauer'),
                {
                    id: 'ilarisModifiers',
                    icon: 'fa-solid fa-wand-magic-sparkles',
                    label: 'Modifikatoren',
                },
                inheritedTab('changes', 'Änderungen'),
            ],
        },
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options)
        this._selectorOptions = await loadIlarisModifierSelectorOptions()
        context.ilarisTiming = this._getIlarisTimingData()
        context.ilarisDurationTypes = {
            '': 'Keine (Standard)',
            ownerTurns: 'Eigener Zug',
            infinite: 'Unbegrenzt',
        }
        context.ilarisExpiresOnOptions = {
            turnEnd: 'Rundenende',
            turnStart: 'Rundenbeginn',
        }
        context.armedCombatSummary = this._getArmedCombatSummary()
        this.#prepareIlarisModifierContext(context)
        return context
    }

    /** @override */
    _onRender(context, options) {
        super._onRender(context, options)

        // Sync remaining when originalValue changes
        const origInput = this.element.querySelector(
            'input[name="system.ilarisTiming.originalValue"]',
        )
        const remInput = this.element.querySelector('input[name="system.ilarisTiming.remaining"]')
        if (origInput && remInput) {
            origInput.addEventListener('input', () => {
                remInput.value = origInput.value
            })
        }

        // Add datalist for attribute key autocomplete on the changes tab
        this.#injectKeySuggestions()
        this.#bindSelectorPickers()

        this.element.querySelector('.add-ilaris-modifier')?.addEventListener('click', async () => {
            const modifiers = foundry.utils.deepClone(
                toArray(this.document.system?.ilarisModifiers),
            )
            modifiers.push(this.#defaultIlarisModifier())
            await this.document.update({ 'system.ilarisModifiers': modifiers })
        })
        this.element.querySelectorAll('.delete-ilaris-modifier').forEach((button) => {
            button.addEventListener('click', async () => {
                const index = Number(button.dataset.index)
                const modifiers = foundry.utils.deepClone(
                    toArray(this.document.system?.ilarisModifiers),
                )
                modifiers.splice(index, 1)
                await this.document.update({ 'system.ilarisModifiers': modifiers })
            })
        })
    }

    /**
     * Injects a <datalist> with valid Actor attribute keys into the changes tab,
     * providing autocomplete suggestions for the key input fields.
     */
    #injectKeySuggestions() {
        const changesTab = this.element.querySelector("section[data-tab='changes']")
        if (!changesTab) return

        const datalist = document.createElement('datalist')
        datalist.id = 'ilaris-effect-keys'

        // Collect all leaf field paths from registered Actor data models
        const keys = collectActorSystemPaths()

        keys.forEach((key) => {
            const option = document.createElement('option')
            option.value = key
            datalist.appendChild(option)
        })

        changesTab.appendChild(datalist)

        // Attach datalist to all key input fields
        const keyInputs = changesTab.querySelectorAll('.key input')
        keyInputs.forEach((input) => input.setAttribute('list', datalist.id))
    }

    #bindSelectorPickers() {
        this.element.querySelectorAll('.ilaris-selector-picker').forEach((picker, index) => {
            const kind = picker.dataset.selectorKind
            const options = this._selectorOptions?.[kind] || []
            const input = picker.querySelector('.ilaris-selector-search')
            const hidden = picker.querySelector('input[type="hidden"]')
            const chips = picker.querySelector('.ilaris-selector-chips')
            const chipTemplate = picker.querySelector('template.ilaris-selector-chip-template')
            const list = document.createElement('datalist')
            list.id = `${this.id}-selector-${kind}-${index}`
            options.forEach(({ value, label }) => {
                const option = document.createElement('option')
                option.value = label
                if (label !== value) option.label = value
                list.appendChild(option)
            })
            picker.appendChild(list)
            input.setAttribute('list', list.id)

            const readValues = () =>
                hidden.value
                    .split(',')
                    .map((value) => value.trim())
                    .filter(Boolean)
            const writeValues = (values) => {
                hidden.value = values.join(', ')
                chips.replaceChildren()
                decorateSelectorValues(values, options).forEach((entry) => {
                    const chip = chipTemplate.content.firstElementChild.cloneNode(true)
                    chip.classList.toggle('unknown', entry.unknown)
                    const label = chip.querySelector('.ilaris-selector-chip-label')
                    label.textContent = entry.unknown ? `${entry.label} (unbekannt)` : entry.label
                    const remove = chip.querySelector('.ilaris-selector-remove')
                    remove.dataset.value = entry.value
                    remove.setAttribute('aria-label', `${entry.label} entfernen`)
                    chips.appendChild(chip)
                })
            }
            const addValue = () => {
                const option = resolveSelectorOption(input.value, options)
                if (!option) {
                    ui.notifications.warn(
                        'Bitte einen gültigen Eintrag aus der Vorschlagsliste wählen.',
                    )
                    return
                }
                const values = readValues()
                if (!values.includes(option.value)) writeValues([...values, option.value])
                input.value = ''
            }
            picker.querySelector('.ilaris-selector-create')?.addEventListener('click', async () => {
                try {
                    const created = await createIlarisSituation(input.value)
                    if (!created) return
                    const option = { value: created.id, label: created.label }
                    options.push(option)
                    const suggestion = document.createElement('option')
                    suggestion.value = option.label
                    list.appendChild(suggestion)
                    const values = readValues()
                    if (!values.includes(option.value)) writeValues([...values, option.value])
                    input.value = ''
                } catch (error) {
                    ui.notifications.warn(error.message)
                }
            })
            picker.querySelector('.ilaris-selector-add').addEventListener('click', addValue)
            input.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                addValue()
            })
            chips.addEventListener('click', (event) => {
                const button = event.target.closest('.ilaris-selector-remove')
                if (!button) return
                writeValues(readValues().filter((value) => value !== button.dataset.value))
            })
            writeValues(readValues())
        })
    }

    /**
     * Build timing data from the current effect document.
     * @returns {object}
     */
    _getIlarisTimingData() {
        const timing = this.document.system?.ilarisTiming || {}
        const remaining = timing.remaining ?? 0
        const originalValue = timing.originalValue ?? 0
        const durationType = timing.durationType ?? 'ownerTurns'
        return {
            durationType,
            remaining,
            originalValue,
            expiresOn: timing.expiresOn || 'turnEnd',
            humanReadableOriginal:
                durationType === 'ownerTurns' ? formatIlarisDuration(originalValue) : '',
            humanReadableRemaining:
                durationType === 'ownerTurns' ? formatIlarisDuration(remaining) : '',
        }
    }

    _getArmedCombatSummary() {
        const armed = this.document.system?.ilarisArmedCombat
        if (!hasMeaningfulArmedCombat(armed)) return null
        const bonus = Number(armed.attackBonus)
        const charges = Number(armed.remainingCharges)
        const units = Number(armed.damage?.units)
        return {
            trigger:
                armed.trigger === 'nextSuccessfulAttack'
                    ? 'Nächster passender Angriff'
                    : String(armed.trigger || 'Unbekannt'),
            scope:
                {
                    melee: 'Nahkampf',
                    ranged: 'Fernkampf',
                    any: 'Nah- und Fernkampf',
                }[armed.scope] || 'Unbekannt',
            sourceItemRestriction: armed.sourceItemOnly
                ? 'Nur mit dem Gegenstand, der den Effekt ausgelöst hat'
                : 'Mit jedem passenden Gegenstand',
            attackBonus: Number.isFinite(bonus)
                ? `${bonus >= 0 ? '+' : ''}${bonus} AT`
                : 'Unbekannt',
            remainingCharges: Number.isFinite(charges) ? Math.max(0, charges) : 0,
            damage:
                Number.isFinite(units) && units > 0 && armed.damage?.perInput
                    ? `${units}${armed.damage.perInput} bei einem bestätigten Treffer`
                    : '',
        }
    }

    #prepareIlarisModifierContext(context) {
        const isVorteilSource = this.document.parent?.type === 'vorteil'
        context.ilarisModifiers = toArray(this.document.system?.ilarisModifiers).map(
            (modifier) => ({
                phase: modifier.phase || IlarisModifierPhase.Roll,
                target: modifier.target || IlarisModifierTarget.AT,
                value: modifier.value ?? '',
                comparisonValue: modifier.comparisonValue ?? '',
                selector: {
                    fertigkeit: toArray(modifier.selector?.fertigkeit).join(', '),
                    talent: toArray(modifier.selector?.talent).join(', '),
                    situation: toArray(modifier.selector?.situation).join(', '),
                },
            }),
        )
        context.ilarisSource = isVorteilSource
            ? IlarisModifierSource.Ordinary
            : this.document.system?.ilarisSource || IlarisModifierSource.Ordinary
        context.isVorteilSource = isVorteilSource
        context.ilarisModifierPhases = IlarisModifierPhaseLabels
        context.ilarisModifierTargets = IlarisModifierTargetLabels
        context.ilarisModifierSources = IlarisModifierSourceLabels
    }

    #defaultIlarisModifier() {
        return {
            phase: IlarisModifierPhase.Roll,
            target: IlarisModifierTarget.AT,
            value: '',
            comparisonValue: '',
            selector: { fertigkeit: [], talent: [], situation: [] },
        }
    }

    static async #onSubmitForm(event, form, formData) {
        const updateData = foundry.utils.expandObject(formData.object)
        if (updateData.duration?.expiry === '') updateData.duration.expiry = null
        const sheet = this
        const isVorteilSource = sheet.document.parent?.type === 'vorteil'
        const modifiers = toArray(updateData.system?.ilarisModifiers).map((modifier) => ({
            ...modifier,
            selector: {
                fertigkeit: String(modifier.selector?.fertigkeit || '')
                    .split(',')
                    .map((value) => value.trim())
                    .filter(Boolean),
                talent: String(modifier.selector?.talent || '')
                    .split(',')
                    .map((value) => value.trim())
                    .filter(Boolean),
                situation: String(modifier.selector?.situation || '')
                    .split(',')
                    .map((value) => value.trim())
                    .filter(Boolean),
            },
        }))

        if (
            modifiers.some(
                (modifier) =>
                    isMainAttributeTarget(modifier.target) &&
                    modifier.phase !== IlarisModifierPhase.Roll,
            )
        ) {
            ui.notifications.error(
                'Ilaris-Hauptattribute wirken ausschließlich auf passende Proben, nicht bei der Vorbereitung.',
            )
            return
        }

        const nativeChanges = []
        for (const change of toArray(updateData.changes)) {
            const target = targetFromMainAttributePath(change.key)
            if (!target) {
                nativeChanges.push(change)
                continue
            }
            if (Number(change.mode) !== 2) {
                ui.notifications.error(
                    'Direkte Attributsänderungen müssen additiv sein und werden als Ilaris-Modifikator angelegt.',
                )
                return
            }
            modifiers.push({
                ...sheet.#defaultIlarisModifier(),
                target,
                value: change.value || '0',
            })
        }

        updateData.changes = nativeChanges
        updateData.system = updateData.system || {}
        updateData.system.ilarisModifiers = modifiers
        updateData.system.ilarisSource = isVorteilSource
            ? IlarisModifierSource.Ordinary
            : updateData.system.ilarisSource || IlarisModifierSource.Ordinary
        await sheet.document.update(updateData)
    }
}
