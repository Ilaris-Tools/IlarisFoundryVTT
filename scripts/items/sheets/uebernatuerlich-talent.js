import { PreEffectItemSheet, prepareZoneEditor, toPreEffectArray } from './pre-effect-item.js'
import { getPreEffectCapabilities } from '../capabilities/pre-effect-capabilities.js'
import { summarizeZone } from './summaries.js'

export class UebernatuerlichTalentSheet extends PreEffectItemSheet {
    /** @override */
    static DEFAULT_OPTIONS = {
        ...PreEffectItemSheet.DEFAULT_OPTIONS,
        classes: [...PreEffectItemSheet.DEFAULT_OPTIONS.classes, 'uebernatuerlich-talent'],
        actions: {
            ...PreEffectItemSheet.DEFAULT_OPTIONS.actions,
            spellModificationAction: UebernatuerlichTalentSheet.onSpellModificationAction,
            generatePreEffect: UebernatuerlichTalentSheet.onGeneratePreEffect,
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
        context.hasLLMPreEffectGeneration =
            game.user.isGM &&
            !!game.settings.get('Ilaris', 'llmApiUrl') &&
            !!game.settings.get('Ilaris', 'llmApiKey')
        return context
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
        const button = this.element.querySelector('.generate-pre-effect')
        if (!button) return
        const originalText = button.textContent
        button.textContent = '⏳ Wird generiert...'
        button.disabled = true

        try {
            const apiUrl = game.settings.get('Ilaris', 'llmApiUrl')
            const apiKey = game.settings.get('Ilaris', 'llmApiKey')
            const model = game.settings.get('Ilaris', 'llmModel')
            if (!apiUrl || !apiKey) {
                ui.notifications.warn('LLM API URL oder Key ist nicht konfiguriert.')
                return
            }

            const { collectActorSystemPaths } =
                await import('../../effects/utils/field-path-collector.js')
            const { buildPreEffectPrompt } =
                await import('../../effects/utils/llm-prompt-builder.js')
            const requestBody = buildPreEffectPrompt(
                this.document.system,
                this.document.name,
                this._getDamageTypeOptions(),
                collectActorSystemPaths(),
                model,
            )
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
                body: JSON.stringify({ model: requestBody.model, messages: requestBody.messages }),
            })
            if (!response.ok) {
                throw new Error(`API Fehler ${response.status}: ${await response.text()}`)
            }
            const content = (await response.json()).choices?.[0]?.message?.content
            if (!content) throw new Error('Keine Antwort vom LLM erhalten.')
            const parsed = JSON.parse(
                content
                    .replace(/```json\n?/g, '')
                    .replace(/```\n?/g, '')
                    .trim(),
            )
            if (!Array.isArray(parsed.preEffects)) {
                throw new Error('LLM-Antwort enthält kein preEffects-Array.')
            }
            await this.document.update({ 'system.preEffects': parsed.preEffects })
            ui.notifications.info('Pre-Effects erfolgreich generiert!')
        } catch (error) {
            console.error('Ilaris | LLM generate failed:', error)
            ui.notifications.error(`LLM-Generierung fehlgeschlagen: ${error.message}`)
        } finally {
            button.textContent = originalText
            button.disabled = false
        }
    }
}
