import { PreEffectItemSheet, prepareZoneEditor, toPreEffectArray } from './pre-effect-item.js'
import { getPreEffectCapabilities } from '../capabilities/pre-effect-capabilities.js'
import { summarizeZone } from './summaries.js'
import { getBetaCoverageForItem, loadBetaCoverageRegistry } from './beta-coverage.js'
import {
    parsePreEffectProposal,
    createPreEffectReview,
    buildAcceptedPreEffectUpdate,
} from '../../effects/utils/llm-pre-effect-proposal.js'
import { loadConfiguredSkillCatalog } from '../../effects/utils/llm-pre-effect-catalog.js'
import { requestPreEffectProposal } from '../../effects/utils/llm-pre-effect-request.js'

export class UebernatuerlichTalentSheet extends PreEffectItemSheet {
    /** @override */
    static DEFAULT_OPTIONS = {
        ...PreEffectItemSheet.DEFAULT_OPTIONS,
        classes: [...PreEffectItemSheet.DEFAULT_OPTIONS.classes, 'uebernatuerlich-talent'],
        actions: {
            ...PreEffectItemSheet.DEFAULT_OPTIONS.actions,
            spellModificationAction: UebernatuerlichTalentSheet.onSpellModificationAction,
            generatePreEffect: UebernatuerlichTalentSheet.onGeneratePreEffect,
            acceptLLMPreEffect: UebernatuerlichTalentSheet.onAcceptLLMPreEffect,
            cancelLLMPreEffect: UebernatuerlichTalentSheet.onCancelLLMPreEffect,
        },
    }

    /** @override */
    static PARTS = {
        form: {
            template: 'systems/Ilaris/scripts/items/templates/uebernatuerlich_talent.hbs',
        },
        ...PreEffectItemSheet.PARTS,
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options)
        if (context.hasOwner) {
            context.fertigkeit_list = this.document.actor.misc.uebernatuerlich_fertigkeit_list
        }
        context.canAuthorSpellModifications = true
        context.formPreEffectCapabilities = getPreEffectCapabilities(this.document.type, 'form')
        context.spellModificationForms = this._getSpellModificationForms()
        context.spellModificationGroups = this._getSpellModificationGroups()
        context.zoneSummary = summarizeZone(this.item.system?.zone)
        const hasCoverageSource =
            this.document.inCompendium ||
            this.document._stats?.compendiumSource ||
            this.document.flags?.core?.sourceId
        context.betaCoverage = hasCoverageSource
            ? getBetaCoverageForItem(this.document, await loadBetaCoverageRegistry())
            : null
        context.hasLLMPreEffectGeneration =
            game.user.isGM &&
            !!game.settings.get('Ilaris', 'llmApiUrl') &&
            !!game.settings.get('Ilaris', 'llmApiKey')
        context.llmPreEffectReview = this._getLLMReviewContext()
        return context
    }

    _getLLMReviewContext() {
        const review = this._llmReview
        if (!review) return null
        const labels = {
            complete: 'Vollständig automatisierbar',
            'bounded-partial': 'Teilweise automatisierbar',
            'marker-only': 'Nur Markierung',
            'manual-only': 'Nur manuell',
            'needs-runtime': 'Neue Systemlogik nötig',
        }
        const fieldLabels = {
            preEffects: 'Pre-Effects',
            zone: 'Zone',
            spellModifications: 'Strukturierte Zaubermodifikationen',
            ballistic: 'Ballistischer Zauber',
        }
        return {
            classification: labels[review.proposal.classification],
            applicable: review.proposal.applicable,
            rules: review.proposal.ruleAssessment.map((rule) => ({
                ...rule,
                statusLabel: {
                    automated: 'Regel erkannt · zur automatischen Übernahme vorgeschlagen',
                    manual: 'Regel erkannt · bleibt manuell',
                    narrative: 'Erzählerisch erkannt',
                }[rule.status],
                updateLabels: rule.updateFields.map((field) => fieldLabels[field] || field),
            })),
            fields: review.fields.map((field) => ({
                name: field.name,
                label: fieldLabels[field.name],
                oldJson: JSON.stringify(field.previous, null, 2),
                newJson: JSON.stringify(field.next, null, 2),
                requiresOptIn: field.requiresOptIn,
                mergeMode: field.name === 'spellModifications',
                conflicts: (field.conflicts || []).map((conflict) => ({
                    ...conflict,
                    label: conflict.reason === 'id' ? 'ID-Kollision' : 'Namenskonflikt',
                })),
                hasConflicts: Boolean(field.conflicts?.length),
                selectedByDefault: !field.requiresOptIn && !field.conflicts?.length,
            })),
        }
    }

    /** Review checkboxes are transient UI state, not Item form fields. */
    _onRender(context, options) {
        super._onRender(context, options)
        this.element.querySelectorAll('input.llm-review-field').forEach((input) => {
            input.addEventListener('input', (event) => event.stopPropagation())
            input.addEventListener('change', (event) => event.stopPropagation())
        })
    }

    /** Editor view model for structured forms: pathPrefix + summary per nested pre-effect. */
    _getSpellModificationForms() {
        const groupOptions = this._getSpellModificationGroups().map((group) => ({
            value: group.id,
            label: group.title,
        }))
        return toPreEffectArray(this.item.system?.spellModifications).map((form, formIndex) => ({
            ...form,
            title: form.name?.trim() || 'Neue Zaubermodifikation',
            groupOptions:
                form.group && !groupOptions.some((option) => option.value === form.group)
                    ? [...groupOptions, { value: form.group, label: 'Nicht verfügbare Gruppe' }]
                    : groupOptions,
            zoneEditor: prepareZoneEditor(form.zone || {}, this.item.system?.zone),
            preEffects: toPreEffectArray(form.preEffects).map((preEffect, preEffectIndex) =>
                this._prepareEditorPreEffect(
                    preEffect,
                    `system.spellModifications.${formIndex}.preEffects.${preEffectIndex}`,
                ),
            ),
        }))
    }

    _getSpellModificationGroups() {
        return toPreEffectArray(this.item.system?.spellModificationGroups).map((group) => ({
            ...group,
            title: group.label?.trim() || 'Neue Gruppe',
        }))
    }

    static async onSpellModificationAction(event, target) {
        await this.#handleSpellModificationEditorClick({ target })
    }

    static async onGeneratePreEffect() {
        await this.#handleLLMGenerate()
    }

    static async onAcceptLLMPreEffect() {
        if (
            !game.user.isGM ||
            this._llmRequestPending ||
            this._llmAcceptPending ||
            !this._llmReview?.proposal.applicable
        )
            return
        this._llmAcceptPending = true
        const selected = [...this.element.querySelectorAll('.llm-review-field:checked')].map(
            (input) => input.dataset.field,
        )
        try {
            const selectedResistanceEffects = [
                ...(selected.includes('preEffects')
                    ? (this._llmReview.proposal.updates.preEffects ?? [])
                    : []),
                ...(selected.includes('spellModifications')
                    ? (this._llmReview.proposal.updates.spellModifications ?? []).flatMap(
                          (form) => form.preEffects ?? [],
                      )
                    : []),
            ]
            if (
                this._llmReview.skillCatalog &&
                selectedResistanceEffects.some(
                    (effect) => effect.avoidTest?.fertigkeit || effect.avoidTest?.talent,
                )
            ) {
                const currentCatalog = await loadConfiguredSkillCatalog()
                if (
                    JSON.stringify(currentCatalog) !== JSON.stringify(this._llmReview.skillCatalog)
                ) {
                    throw new Error(
                        'Der Fertigkeitenkatalog hat sich geändert; bitte den KI-Vorschlag erneut erzeugen.',
                    )
                }
            }
            const update = buildAcceptedPreEffectUpdate(this._llmReview, selected, this.document)
            if (!Object.keys(update).length) {
                ui.notifications.warn('Bitte mindestens ein Feld zur Übernahme auswählen.')
                return
            }
            await this.document.update(update)
            this._llmReview = null
            await this.render()
            ui.notifications.info('KI-Vorschlag übernommen.')
        } catch (error) {
            ui.notifications.error(error.message)
        } finally {
            this._llmAcceptPending = false
        }
    }

    static async onCancelLLMPreEffect() {
        this._llmReview = null
        await this.render()
    }

    #cloneSpellModifications() {
        return toPreEffectArray(foundry.utils.deepClone(this.document.system.spellModifications))
    }

    #cloneSpellModificationGroups() {
        return toPreEffectArray(
            foundry.utils.deepClone(this.document.system.spellModificationGroups),
        )
    }

    #defaultSpellModification() {
        return {
            id: `form-${foundry.utils.randomID(8)}`,
            name: 'Neue Zaubermodifikation',
            description: '',
            group: '',
            effectMode: 'inherit',
            profile: {
                difficulty: 0,
                cost: { mode: 'add', value: 0 },
                permanentCost: '',
                target: '',
                range: '',
                duration: '',
                magicResistance: { enabled: false },
                ballistic: { enabled: false },
            },
            zone: null,
            preEffects: [],
        }
    }

    async #handleSpellModificationEditorClick(event) {
        const button = event.target.closest('button')
        if (!button) return
        const formIndex = Number(button.dataset.formIndex)
        const groupIndex = Number(button.dataset.groupIndex)
        const updateForms = async (forms) =>
            this.document.update({ 'system.spellModifications': forms })

        if (button.closest('.add-spell-modification-group')) {
            const groups = this.#cloneSpellModificationGroups()
            groups.push({
                id: `gruppe-${foundry.utils.randomID(8)}`,
                label: 'Neue Gruppe',
                required: false,
            })
            await this.document.update({ 'system.spellModificationGroups': groups })
            return
        }
        if (button.closest('.delete-spell-modification-group')) {
            const groups = this.#cloneSpellModificationGroups()
            const [removed] = groups.splice(groupIndex, 1)
            const forms = this.#cloneSpellModifications().map((form) =>
                form.group === removed?.id ? { ...form, group: '' } : form,
            )
            await this.document.update({
                'system.spellModificationGroups': groups,
                'system.spellModifications': forms,
            })
            return
        }
        if (button.closest('.add-spell-modification')) {
            const forms = this.#cloneSpellModifications()
            forms.push(this.#defaultSpellModification())
            await updateForms(forms)
            return
        }
        if (button.closest('.disable-spell-modification-zone')) {
            const forms = this.#cloneSpellModifications()
            if (!forms[formIndex]) return
            forms[formIndex].zone = false
            await updateForms(forms)
            return
        }
        if (button.closest('.clear-spell-modification-zone')) {
            const forms = this.#cloneSpellModifications()
            if (!forms[formIndex]) return
            delete forms[formIndex].zone
            await updateForms(forms)
            return
        }
        if (button.closest('.delete-spell-modification')) {
            const forms = this.#cloneSpellModifications()
            forms.splice(formIndex, 1)
            await updateForms(forms)
            return
        }
        if (button.closest('.move-spell-modification')) {
            const forms = this.#cloneSpellModifications()
            const targetIndex = formIndex + Number(button.dataset.direction)
            if (targetIndex < 0 || targetIndex >= forms.length) return
            ;[forms[formIndex], forms[targetIndex]] = [forms[targetIndex], forms[formIndex]]
            await updateForms(forms)
            return
        }
        if (button.closest('.add-spell-modification-pre-effect')) {
            const forms = this.#cloneSpellModifications()
            if (!forms[formIndex]) return
            forms[formIndex].preEffects = toPreEffectArray(forms[formIndex].preEffects)
            forms[formIndex].preEffects.push(this._defaultPreEffect())
            await updateForms(forms)
            return
        }
        if (button.closest('.add-spell-modification-zone')) {
            const forms = this.#cloneSpellModifications()
            if (!forms[formIndex]) return
            forms[formIndex].zone = this._defaultZone()
            await updateForms(forms)
            return
        }
    }

    /** Call the configured LLM API to generate Pre-Effects for this spell. */
    async #handleLLMGenerate() {
        if (this._llmRequestPending || !game.user.isGM) return
        const button = this.element.querySelector('.generate-pre-effect')
        if (!button) return
        this._llmRequestPending = true
        this._llmReview = null
        const originalText = button.textContent
        button.textContent = '⏳ Wird generiert...'
        button.disabled = true

        let apiKey = ''
        try {
            const apiUrl = game.settings.get('Ilaris', 'llmApiUrl')
            apiKey = game.settings.get('Ilaris', 'llmApiKey')
            const model = game.settings.get('Ilaris', 'llmModel')
            if (!apiUrl || !apiKey) {
                ui.notifications.warn('LLM API URL oder Key ist nicht konfiguriert.')
                return
            }

            const { collectActorSystemPaths } =
                await import('../../effects/utils/field-path-collector.js')
            const { buildPreEffectPrompt } =
                await import('../../effects/utils/llm-prompt-builder.js')
            const skillCatalog = await loadConfiguredSkillCatalog()
            const requestBody = buildPreEffectPrompt(
                this.document.system,
                this.document.name,
                this._getDamageTypeOptions(),
                collectActorSystemPaths(),
                model,
                skillCatalog,
            )
            const { proposal, review } = await requestPreEffectProposal({
                item: this.document,
                apiUrl,
                apiKey,
                requestBody,
                parseProposal: (content) =>
                    parsePreEffectProposal(content, {
                        systemKeys: collectActorSystemPaths(),
                        damageTypes: this._getDamageTypeOptions(),
                        itemType: this.document.type,
                        skillCatalog,
                    }),
                createReview: createPreEffectReview,
            })
            this._llmReview = review
            this._llmReview.skillCatalog = structuredClone(skillCatalog)
            await this.render()
            if (!proposal.applicable)
                ui.notifications.warn(
                    'Keine sichere automatische Änderung vorgeschlagen. Hinweise im Bogen prüfen.',
                )
        } catch (error) {
            if (error.code === 'UNSAFE_RESISTANCE_CHOICE') {
                this._llmReview = createPreEffectReview(
                    {
                        classification: 'manual-only',
                        applicable: false,
                        ruleAssessment: [
                            {
                                source: 'Widerstandsprobe',
                                status: 'manual',
                                explanation: error.message,
                                updateFields: [],
                            },
                        ],
                        updates: {},
                    },
                    this.document,
                )
                await this.render()
                ui.notifications.warn('Die Widerstandsprobe muss im Vorschlag geprüft werden.')
                return
            }
            const message =
                error.name === 'AbortError' ? 'Zeitüberschreitung nach 30 Sekunden.' : error.message
            const safe = String(message || 'Unbekannter Fehler.')
                .replaceAll(apiKey || '\u0000', '[geschützt]')
                .replace(/Bearer\s+\S+/gi, 'Bearer [geschützt]')
                .slice(0, 250)
            const excerpt = error.responseExcerpt
                ? ` Auszug: ${foundry.utils.escapeHTML(
                      String(error.responseExcerpt)
                          .replaceAll(apiKey || '\u0000', '[geschützt]')
                          .replace(/Bearer\s+\S+/gi, 'Bearer [geschützt]')
                          .slice(0, 120),
                  )}`
                : ''
            ui.notifications.error(
                `KI-Vorschlag fehlgeschlagen: ${foundry.utils.escapeHTML(safe)}${excerpt}`,
            )
            await this.render()
        } finally {
            this._llmRequestPending = false
            button.textContent = originalText
            button.disabled = false
        }
    }
}
