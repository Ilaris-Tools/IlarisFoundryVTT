import { evaluate_roll_with_crit, postRollToChat } from '../../dice/wuerfel_misc.js'
import { formatDiceFormula } from '../../core/utilities.js'
import { getGermanRollModes } from '../../dice/roll-mode-labels.js'
import {
    IlarisModifierPhase,
    IlarisModifierTarget,
} from '../../effects/utils/ilaris-modifier-constants.js'
import { resolveIlarisModifiers } from '../../effects/utils/ilaris-modifier-resolver.js'
import {
    getIlarisSituationTags,
    IlarisRollSituation,
    getConfiguredIlarisSituations,
    getRelevantIlarisSituationControls,
} from '../../effects/utils/ilaris-roll-situations.js'

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

/**
 * Dialog for skill (Fertigkeit) and attribute checks with live preview.
 * Supports: profane skills, free skills, and attribute checks.
 */
export class FertigkeitDialog extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
        tag: 'form',
        classes: ['ilaris', 'combat-dialog', 'fertigkeit-dialog'],
        position: { width: 900, height: 'auto' },
        window: {
            title: 'Fertigkeitsprobe',
            resizable: true,
        },
        actions: {
            previewClick: FertigkeitDialog.#onPreviewClick,
        },
        form: {
            handler: FertigkeitDialog.#onSubmitForm,
            closeOnSubmit: false,
        },
    }

    static PARTS = {
        settings: {
            template: 'systems/Ilaris/scripts/skills/templates/dialogs/fertigkeit.hbs',
        },
        summaries: {
            template: 'systems/Ilaris/scripts/combat/templates/dialogs/summaries.hbs',
        },
    }

    constructor(actor, options = {}) {
        super(options)

        const probeType = options.probeType || 'fertigkeit'
        const title = FertigkeitDialog._getDialogTitle(probeType, options)

        // Set dynamic title
        this.options.window.title = title

        this.actor = actor
        this.probeType = probeType
        this.fertigkeitKey = options.fertigkeitKey ?? null
        this.fertigkeitName = options.fertigkeitName || ''
        this.skillCategory = options.skillCategory || ''
        this.pw = options.pw || 0
        this.success_val = options.success_val || null
        this.talentOptions = (
            options.talentOptions ||
            Object.values(options.talentList || {}).map((name) => ({ name, owned: true }))
        ).map((option, index) => ({
            key: String(index),
            name: option.name,
            owned: option.owned,
            label: `${option.name} · ${option.owned ? 'erworben (PW(T))' : 'nicht erworben (PW)'}`,
        }))
        this.talentList = Object.fromEntries(this.talentOptions.map(({ key, name }) => [key, name]))
        this.hasOwnedTalents = this.talentOptions.some((option) => option.owned)
        this.initialTalent = options.initialTalent || ''
        this.initialTalentKey =
            options.initialTalentKey ??
            Object.entries(this.talentList).find(
                ([, talentName]) => talentName === this.initialTalent,
            )?.[0] ??
            '-3'
        this.speaker = ChatMessage.getSpeaker({ actor: this.actor })
        this.dialogId = `dialog-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`
        this.initialXd20 = options.initialXd20 ?? '1'
        this.attributeTargets = (options.attributeTargets || []).map((attribute) =>
            String(attribute).toLowerCase(),
        )
        this.situation = options.situation || (options.sozialesDuell ? 'sozialesDuell' : '')
        this.situations = this.situation ? [this.situation] : []
        this._hasEmittedRenderedHook = false
        this.summary = this.getDefaultSummaryContext()
        this._initialPreviewPromise = null
    }

    static #onPreviewClick(event, target) {
        event.preventDefault()
        this._executeRoll()
    }

    static async #onSubmitForm() {
        await this._executeRoll()
    }

    static _getDialogTitle(probeType, options) {
        const resistPrefix = options.resistAgainst ? 'Widerstandsprobe' : undefined

        switch (probeType) {
            case 'attribut':
                if (resistPrefix) {
                    return `${resistPrefix}: ${options.fertigkeitName || 'Attribut'} (gegen ${options.resistAgainst})`
                }
                return `Attributsprobe: ${options.fertigkeitName || 'Attribut'}`
            case 'freieFertigkeit':
                if (resistPrefix) {
                    return `${resistPrefix}: ${options.fertigkeitName || 'Freie Fertigkeit'} (gegen ${options.resistAgainst})`
                }
                return `Freie Fertigkeitsprobe: ${options.fertigkeitName || 'Freie Fertigkeit'}`
            case 'simple':
                if (resistPrefix) {
                    return `${resistPrefix}: ${options.fertigkeitName || 'Simple Fertigkeit'} (gegen ${options.resistAgainst})`
                }
                return `${options.fertigkeitName || 'Simple Fertigkeit'}`
            case 'fertigkeit':
            default:
                if (resistPrefix) {
                    return `${resistPrefix}: ${options.fertigkeitName || 'Fertigkeit'} (gegen ${options.resistAgainst})`
                }
                return `Fertigkeitsprobe: ${options.fertigkeitName || 'Fertigkeit'}`
        }
    }

    async _prepareContext(options) {
        const context = await super._prepareContext(options)
        const hasSchips = this.actor.system.schips.schips_stern > 0

        return {
            ...context,
            actor: this.actor,
            probeType: this.probeType,
            fertigkeitKey: this.fertigkeitKey,
            fertigkeitName: this.fertigkeitName,
            skillCategory: this.skillCategory,
            pw: this.pw,
            talentList: this.talentList,
            talentOptions: this.talentOptions,
            selectedTalentKey: this.initialTalentKey,
            noTalentSelected: this.initialTalentKey === '-3',
            hasTalents: Object.keys(this.talentList).length > 0,
            hasOwnedTalents: this.hasOwnedTalents,
            choices_xd20: CONFIG.ILARIS.xd20_choice,
            checked_xd20: this.initialXd20,
            choices_schips: CONFIG.ILARIS.schips_choice,
            checked_schips: '0',
            hasSchips,
            rollModes: getGermanRollModes(CONFIG.ChatMessage.modes),
            defaultRollMode: game.settings.get('core', 'messageMode'),
            dialogId: this.dialogId,
            situationOptions: getConfiguredIlarisSituations().map((entry) => ({
                ...entry,
                selected: this.situations.includes(entry.id),
            })),
            selectedSituation: this.situation,
            summary: this.summary,
        }
    }

    async _preparePartContext(partId, context, options) {
        let partContext = context
        if (typeof super._preparePartContext === 'function') {
            partContext = await super._preparePartContext(partId, context, options)
        }

        if (partId === 'summaries') {
            partContext.summary = this.summary || this.getDefaultSummaryContext()
        }

        return partContext
    }

    async _onRender(context, options) {
        await super._onRender(context, options)

        const html = this.element
        const renderedParts = options?.parts ?? []
        const isSummariesOnlyRender =
            Array.isArray(renderedParts) &&
            renderedParts.length > 0 &&
            renderedParts.every((part) => part === 'summaries')

        if (isSummariesOnlyRender) {
            return
        }

        // Add listeners for real-time preview updates
        const inputs = html.querySelectorAll('input, select')
        inputs.forEach((input) => {
            input.addEventListener('change', () => this._handleInputChange())
            input.addEventListener('input', () => this._handleInputChange())
        })
        html.querySelectorAll('[data-clear-situation-group]').forEach((button) => {
            button.addEventListener('click', () => {
                for (const input of html.querySelectorAll('[data-skill-situation]:checked')) {
                    if (input.name === `skill-situation-${button.dataset.clearSituationGroup}`) {
                        input.checked = false
                    }
                }
                this._handleInputChange()
            })
        })

        if (!this._initialPreviewPromise) {
            this._initialPreviewPromise = Promise.resolve()
                .then(() => this._updateModifierDisplay('render'))
                .then((statePayload) => {
                    if (!this._hasEmittedRenderedHook) {
                        Hooks.callAll('Ilaris.skillDialogRendered', this, statePayload)
                        this._hasEmittedRenderedHook = true
                    }
                    return statePayload
                })
        }
    }

    _handleInputChange() {
        if (this._updateTimeout) {
            clearTimeout(this._updateTimeout)
        }
        this._updateTimeout = setTimeout(() => {
            if (!this.element) return
            void this._updateModifierDisplay('change')
        }, 150)
    }

    /**
     * Calculate current modifiers and update the preview display
     */
    async _updateModifierDisplay(reason = 'change') {
        this._updateSituationVisibility()
        const modifierState = this._calculateModifiers()
        const { noTalentSelected } = modifierState

        // Update talent warning visibility in template
        const talentWarning = this.element.querySelector('.talent-warning')
        if (talentWarning) {
            talentWarning.hidden = !noTalentSelected
        }

        this.summary = this._buildSummaryContext(modifierState)
        await this.render({ parts: ['summaries'] })

        const statePayload = this._buildStatePayload(modifierState, reason)
        this._lastStatePayload = statePayload
        Hooks.callAll('Ilaris.skillDialogStateChanged', this, statePayload)

        return statePayload
    }

    getDefaultSummaryContext() {
        return {
            title: 'Würfelaktionen:',
            sections: [],
            isEmpty: true,
            isError: false,
            message: 'Wird berechnet...',
        }
    }

    _getIlarisProbeResult(talent = '') {
        const targets = new Set([IlarisModifierTarget.Probe])
        if (talent) targets.add(IlarisModifierTarget.Talent)
        for (const attribute of this.attributeTargets) targets.add(attribute)

        return resolveIlarisModifiers({
            actor: this.actor,
            phase: IlarisModifierPhase.Roll,
            target: Array.from(targets),
            probeKind: this.probeType === 'attribut' ? 'attribut' : 'fertigkeit',
            fertigkeit: this.fertigkeitName,
            talent,
            attributes: this.attributeTargets,
            situation: getIlarisSituationTags(this._getSelectedSituations()),
        })
    }

    _getSelectedSituation() {
        const field = this.element?.querySelector(`#situation-${this.dialogId}`)
        if (field) this.situation = field.value
        return this.situation
    }

    _getSelectedSituations() {
        const fields = this.element?.querySelectorAll('[data-skill-situation]:checked')
        const available = this.element?.querySelectorAll('[data-skill-situation]')
        if (available?.length) {
            this.situations = Array.from(fields)
                .filter((field) => !field.closest('[data-skill-situation-row]')?.hidden)
                .map((field) => field.value)
        } else if (this.element?.querySelector(`#situation-${this.dialogId}`)) {
            const value = this._getSelectedSituation()
            this.situations = value ? [value] : []
        } else if (!this.situations) this.situations = this.situation ? [this.situation] : []
        return this.situations
    }

    _updateSituationVisibility() {
        if (!this.element?.querySelectorAll) return
        const talent = this._getTalentSelection().selectedName || ''
        const targets = [IlarisModifierTarget.Probe, ...this.attributeTargets]
        if (talent) targets.push(IlarisModifierTarget.Talent)
        const controls = getRelevantIlarisSituationControls(this.actor, {
            target: targets,
            dialog: 'fertigkeit',
            probeKind: this.probeType === 'attribut' ? 'attribut' : 'fertigkeit',
            fertigkeit: this.fertigkeitName,
            talent,
            attributes: this.attributeTargets,
        })
        const relevant = new Set([
            ...controls.boolean.map((entry) => entry.id),
            ...controls.exclusive.flatMap((group) => group.optionIds),
            ...(this.skillCategory === 'koerperlich' ? [IlarisRollSituation.PhysicalExertion] : []),
        ])
        for (const row of this.element.querySelectorAll('[data-skill-situation-row]')) {
            row.hidden = !relevant.has(row.dataset.skillSituationRow)
            const detail = row.querySelector('[data-skill-situation-detail]')
            if (!detail || row.hidden) continue
            const id = row.dataset.skillSituationRow
            const tags = getIlarisSituationTags([id])
            const result = resolveIlarisModifiers({
                actor: this.actor,
                phase: IlarisModifierPhase.Roll,
                target: targets,
                probeKind: this.probeType === 'attribut' ? 'attribut' : 'fertigkeit',
                fertigkeit: this.fertigkeitName,
                talent,
                attributes: this.attributeTargets,
                situation: getIlarisSituationTags([...this._getSelectedSituations(), id]),
            })
            const matches = (entry) => {
                const situation = entry.modifier?.selector?.situation
                const values = Array.isArray(situation)
                    ? situation
                    : String(situation || '').split(',')
                return values.some((value) => tags.includes(String(value).trim()))
            }
            const applied = result.selected.filter(matches)
            const total = applied.reduce((sum, entry) => sum + entry.parsed.numericValue, 0)
            const sources = applied.map((entry) => `${entry.sourceName} ${entry.parsed.raw}`)
            const suppressed = result.suppressed
                .filter(matches)
                .map((entry) => `${entry.sourceName} ${entry.parsed.raw} (unterdrückt)`)
            detail.textContent = [
                ...(applied.length ? [`${total >= 0 ? '+' : ''}${total}`] : []),
                ...sources,
                ...suppressed,
            ].join(' · ')
        }
    }

    _getIlarisModifierLines(result) {
        return result.selected.map((entry) => ({
            label: `Ilaris: ${entry.sourceName}`,
            value: entry.parsed.expectedValue,
        }))
    }

    _getIlarisSuppressionContext(result) {
        if (!result.hasSuppression) return null
        return {
            label: 'Unterdrückte Ilaris-Modifikatoren anzeigen',
            entries: result.suppressed.map((entry) => ({
                sourceName: entry.sourceName,
                value: entry.parsed.raw,
                reason: entry.reason,
            })),
        }
    }

    _buildSummaryContext(modifierState) {
        const { diceFormula, totalMod, modLines, finalPW, effectivePW, label, usesPWT } =
            modifierState
        const formattedDice = formatDiceFormula(diceFormula)
        const finalFormula =
            finalPW >= 0 ? `${formattedDice}+${finalPW}` : `${formattedDice}${finalPW}`
        const globalermod = this.actor.system.abgeleitete.globalermod || 0

        // Build rows array
        const rows = [
            {
                label: usesPWT ? 'Basis PW(T)' : 'Basis PW',
                value: `${effectivePW}`,
                cssClass: 'modifier-item base-value',
            },
            globalermod === 0
                ? null
                : {
                      label: 'Status (Wunden/Furcht)',
                      value: `${globalermod > 0 ? '+' : ''}${globalermod}`,
                      cssClass: `modifier-item ${globalermod > 0 ? 'positive' : 'negative'}`,
                  },
            ...modLines
                .filter((line) => line.value !== 0)
                .map((line) => ({
                    label: line.label,
                    value: `${line.value > 0 ? '+' : ''}${line.value}`,
                    cssClass: `modifier-item ${line.value > 0 ? 'positive' : 'negative'}`,
                })),
        ].filter((row) => row)

        // Add difficulty row for resist tests
        if (this.success_val !== null && this.success_val !== undefined) {
            rows.push({
                label: 'Erschwernis',
                value: `${this.success_val}`,
                cssClass: 'modifier-item difficulty',
            })
        }

        return {
            title: 'Würfelaktionen:',
            isEmpty: false,
            isError: false,
            sections: [
                {
                    action: 'previewClick',
                    cssClass: 'modifier-summary probe-summary clickable-summary',
                    heading: `🎲 ${label}: ${finalFormula}`,
                    rows,
                    totalRow:
                        totalMod === 0
                            ? null
                            : {
                                  text: `Addierte Modifikatoren: ${
                                      totalMod > 0 ? '+' : ''
                                  }${totalMod}`,
                                  cssClass: `modifier-item total ${
                                      totalMod > 0 ? 'positive' : 'negative'
                                  }`,
                              },
                    suppression: this._getIlarisSuppressionContext(modifierState.ilaris),
                    showDivider: true,
                },
            ],
        }
    }

    _buildStatePayload(modifierState, reason = 'change') {
        const talentSelection = this._getTalentSelection()

        return {
            reason,
            actor: this.actor,
            dialogId: this.dialogId,
            probeType: this.probeType,
            fertigkeitKey: this.fertigkeitKey,
            fertigkeitName: this.fertigkeitName,
            skillCategory: this.skillCategory,
            physicalExertion:
                this.skillCategory === 'koerperlich' &&
                getIlarisSituationTags(this._getSelectedSituations()).includes(
                    IlarisRollSituation.PhysicalExertion,
                ),
            label: modifierState.label,
            basePW: this.pw,
            effectivePW: modifierState.effectivePW,
            finalPW: modifierState.finalPW,
            totalMod: modifierState.totalMod,
            diceFormula: modifierState.diceFormula,
            formattedDiceFormula: formatDiceFormula(modifierState.diceFormula),
            noTalentSelected: modifierState.noTalentSelected,
            usesTalent: modifierState.usesTalent,
            usesPWT: modifierState.usesPWT,
            talent: talentSelection,
            modifiers: {
                globalermod: modifierState.globalermod,
                hoheQualitaet: modifierState.hoheQualitaet,
                hoheQualitaetMod: modifierState.hoheQualitaetMod,
                modifikator: modifierState.modifikator,
                ilaris: {
                    value: modifierState.ilaris.value,
                    selected: modifierState.ilaris.selected.map((entry) => ({
                        sourceName: entry.sourceName,
                        value: entry.parsed.raw,
                    })),
                    suppressed: modifierState.ilaris.suppressed.map((entry) => ({
                        sourceName: entry.sourceName,
                        value: entry.parsed.raw,
                        reason: entry.reason,
                    })),
                },
                lines: modifierState.modLines.map((line) => ({ ...line })),
            },
            schips: {
                choice: modifierState.schipsChoice,
                applied: modifierState.schipsApplied,
                text: modifierState.schipsText,
                available: this.actor.system?.schips?.schips_stern || 0,
            },
        }
    }

    _getTalentSelection() {
        const talentField = this.element?.querySelector(`#talent-${this.dialogId}`)
        if (!talentField) {
            return {
                selectedValue: null,
                selectedName: null,
                choices: Object.values(this.talentList),
            }
        }

        const selectedValue = Number(talentField.value)
        let selectedName = null

        if (selectedValue >= 0 && this.talentList[selectedValue]) {
            selectedName = this.talentList[selectedValue]
        } else if (selectedValue === -1 && this.hasOwnedTalents) {
            selectedName = 'Talent'
        }

        return {
            selectedValue,
            selectedName,
            choices: this.talentOptions.map((option) => option.name),
        }
    }

    _buildRollText(modifierState) {
        let text = ''

        if (modifierState.schipsText) {
            text = text.concat(`${modifierState.schipsText}\n`)
        }
        if (modifierState.hoheQualitaet !== 0) {
            text = text.concat(`Hohe Qualität: ${modifierState.hoheQualitaet}\n`)
        }
        if (modifierState.modifikator !== 0) {
            text = text.concat(`Modifikator: ${modifierState.modifikator}\n`)
        }
        for (const entry of modifierState.ilaris.selected) {
            text = text.concat(`Ilaris – ${entry.sourceName}: ${entry.parsed.raw}\n`)
        }

        return text
    }

    _buildRollPayload({
        statePayload,
        formula,
        text,
        rollmode,
        rollResult = null,
        chatMessage = null,
        schipsConsumed = false,
        schipsConsumptionPrevented = false,
    }) {
        return {
            ...statePayload,
            formula,
            text,
            messageMode: rollmode,
            rollResult,
            roll: rollResult?.roll || null,
            success: rollResult?.success,
            crit: rollResult?.crit,
            fumble: rollResult?.fumble,
            is16OrHigher: rollResult?.is16OrHigher,
            total: rollResult?.roll?.total,
            chatMessage,
            schipsConsumed,
            schipsConsumptionPrevented,
        }
    }

    /**
     * Calculate all current modifiers from the form
     */
    _calculateModifiers() {
        const html = this.element
        const globalermod = this.actor.system.abgeleitete.globalermod || 0
        const modLines = []
        const hasTalents = Object.keys(this.talentList).length > 0

        // Get xd20 choice
        const xd20Choice =
            Number(html.querySelector(`input[name="xd20-${this.dialogId}"]:checked`)?.value) || 0
        const diceCount = xd20Choice === 0 ? 1 : 3

        // Calculate dice formula based on schips, respecting availability
        let selectedSchipsChoice =
            Number(html.querySelector(`input[name="schips-${this.dialogId}"]:checked`)?.value) || 0
        const availableSchips = this.actor.system?.schips?.schips_stern || 0
        let schipsText = ''
        let schipsApplied = false

        if (selectedSchipsChoice !== 0 && availableSchips === 0) {
            // No Schips available – inform the user but don't modify dice
            schipsText = 'Keine Schips'
            selectedSchipsChoice = 0
        } else if (selectedSchipsChoice === 1 && availableSchips > 0) {
            schipsText = 'Schips ohne Eigenheit'
            schipsApplied = true
        } else if (selectedSchipsChoice === 2 && availableSchips > 0) {
            schipsText = 'Schips mit Eigenheit'
            schipsApplied = true
        }

        let diceFormula = this._getDiceFormula(diceCount, selectedSchipsChoice)

        // Hohe Qualität
        const formData = new foundry.applications.ux.FormDataExtended(html).object
        let hoheQualitaet = Number(formData.hoheQualitaet) || 0
        if (hoheQualitaet !== 0) {
            modLines.push({ label: 'Hohe Qualität', value: hoheQualitaet * -4 })
        }

        // Custom modifier
        let modifikator = Number(html.querySelector(`#modifikator-${this.dialogId}`)?.value) || 0
        if (modifikator !== 0) {
            modLines.push({ label: 'Modifikator', value: modifikator })
        }

        // Talent selection affects PW for skills
        let effectivePW = this.pw
        let label = this.fertigkeitName
        let noTalentSelected = false
        let usesTalent = false
        let usesPWT = false

        if (this.probeType === 'fertigkeit' && this.fertigkeitKey !== null) {
            const skill = this.actor.items.get(this.fertigkeitKey)
            const talentChoice = Number(html.querySelector(`#talent-${this.dialogId}`)?.value)
            if (talentChoice === -3 || talentChoice === -2) {
                // ohne Talent - use pw
                effectivePW = skill?.system.pw ?? this.pw
                // Show warning if talents are available but none selected
                noTalentSelected = hasTalents && talentChoice === -3
            } else if (talentChoice === -1 && this.hasOwnedTalents) {
                // mit Talent - use pwt
                effectivePW = skill?.system.pwt ?? this.pw
                label = `${this.fertigkeitName} (Talent)`
                usesTalent = true
                usesPWT = true
            } else if (talentChoice >= 0 && this.talentOptions[talentChoice]) {
                const selected = this.talentOptions[talentChoice]
                effectivePW = selected.owned
                    ? (skill?.system.pwt ?? this.pw)
                    : (skill?.system.pw ?? this.pw)
                label = `${this.fertigkeitName} (${selected.name})`
                usesTalent = true
                usesPWT = selected.owned
            }
        }

        const selectedTalent =
            this.talentOptions[Number(html.querySelector(`#talent-${this.dialogId}`)?.value)]
                ?.name || (usesTalent ? 'Talent' : '')
        const ilaris = this._getIlarisProbeResult(selectedTalent)
        modLines.push(...this._getIlarisModifierLines(ilaris))

        // Calculate totals
        const hoheQualitaetMod = hoheQualitaet * -4
        const totalMod = globalermod + hoheQualitaetMod + modifikator + ilaris.value
        const finalPW = effectivePW + totalMod

        return {
            diceFormula,
            totalMod,
            modLines,
            finalPW,
            effectivePW,
            label,
            noTalentSelected,
            usesTalent,
            usesPWT,
            // Additional values for roll execution
            globalermod,
            hoheQualitaet,
            hoheQualitaetMod,
            modifikator,
            ilaris,
            schipsChoice: selectedSchipsChoice,
            schipsApplied,
            schipsText,
        }
    }

    /**
     * Get dice formula based on dice count and schips choice
     */
    _getDiceFormula(diceCount, schipsChoice) {
        let baseDice = diceCount
        let dropLow = diceCount === 1 ? 0 : 1
        let dropHigh = diceCount === 1 ? 0 : 1

        if (schipsChoice === 1) {
            // Schips ohne Eigenheit - add 1 die, drop 1 more low
            baseDice += 1
            dropLow += 1
        } else if (schipsChoice === 2) {
            // Schips mit Eigenheit - add 2 dice, drop 2 more low
            baseDice += 2
            dropLow += 2
        }

        if (dropLow === 0 && dropHigh === 0) {
            return `${baseDice}d20`
        }
        return `${baseDice}d20dl${dropLow}dh${dropHigh}`
    }

    /**
     * Execute the roll
     */
    async _executeRoll() {
        const html = this.element
        // Reuse the same calculation used for preview - single source of truth
        const modifierState = this._calculateModifiers()
        const statePayload = this._buildStatePayload(modifierState, 'roll')
        const text = this._buildRollText(modifierState)

        // Get roll mode
        const rollmode =
            html.querySelector(`#rollMode-${this.dialogId}`)?.value ||
            game.settings.get('core', 'messageMode')

        // Build formula
        const ilarisFormula = modifierState.ilaris.value ? ` + ${modifierState.ilaris.value}` : ''
        const formula = `${modifierState.diceFormula} + ${modifierState.effectivePW} + ${modifierState.globalermod} + ${modifierState.hoheQualitaetMod} + ${modifierState.modifikator}${ilarisFormula}`

        const preRollPayload = this._buildRollPayload({
            statePayload,
            formula,
            text,
            rollmode,
        })

        if (Hooks.call('Ilaris.preSkillRoll', this, preRollPayload) === false) {
            return
        }

        let schipsConsumed = false
        let schipsConsumptionPrevented = false

        // Update schips if used
        if (modifierState.schipsApplied && this.actor.system.schips.schips_stern > 0) {
            const remainingBefore = this.actor.system.schips.schips_stern
            const remainingAfter = Math.max(remainingBefore - 1, 0)
            const schipsPayload = {
                ...preRollPayload,
                amount: 1,
                remainingBefore,
                remainingAfter,
            }

            if (Hooks.call('Ilaris.preSkillSchipsConsumption', this, schipsPayload) !== false) {
                await this.actor.update({
                    'system.schips.schips_stern': remainingAfter,
                })
                schipsConsumed = true
                Hooks.callAll('Ilaris.postSkillSchipsConsumption', this, schipsPayload)
            } else {
                schipsConsumptionPrevented = true
            }
        }

        const rollResult = await evaluate_roll_with_crit(
            formula,
            modifierState.label,
            text,
            this.success_val,
        )
        const chatMessage = await postRollToChat(rollResult, this.speaker, rollmode)
        const postRollPayload = this._buildRollPayload({
            statePayload,
            formula,
            text,
            rollmode,
            rollResult,
            chatMessage,
            schipsConsumed,
            schipsConsumptionPrevented,
        })

        Hooks.callAll('Ilaris.postSkillRoll', this, postRollPayload)
    }
}
