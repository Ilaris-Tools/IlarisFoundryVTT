import { PreEffectItemSheet } from './pre-effect-item.js'
import {
    buildAcceptedManeuverPreEffectUpdate,
    buildManeuverPreEffectPrompt,
    createManeuverPreEffectReview,
    parseManeuverPreEffectProposal,
} from '../../effects/utils/llm-maneuver-pre-effect.js'
import { requestPreEffectProposal } from '../../effects/utils/llm-pre-effect-request.js'

export class ManoeverSheet extends PreEffectItemSheet {
    /** @override */
    static DEFAULT_OPTIONS = {
        ...PreEffectItemSheet.DEFAULT_OPTIONS,
        classes: [...PreEffectItemSheet.DEFAULT_OPTIONS.classes, 'manoever'],
        actions: {
            ...PreEffectItemSheet.DEFAULT_OPTIONS.actions,
            addModification: ManoeverSheet.#onAddModification,
            deleteModification: ManoeverSheet.#onDeleteModification,
            addSelectorChoice: ManoeverSheet.#onAddSelectorChoice,
            deleteSelectorChoice: ManoeverSheet.#onDeleteSelectorChoice,
            generatePreEffect: ManoeverSheet.onGeneratePreEffect,
            acceptLLMPreEffect: ManoeverSheet.onAcceptLLMPreEffect,
            cancelLLMPreEffect: ManoeverSheet.onCancelLLMPreEffect,
        },
    }

    /** @override */
    static PARTS = {
        form: {
            template: 'systems/Ilaris/scripts/items/templates/manoever.hbs',
        },
        ...PreEffectItemSheet.PARTS,
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options)
        context.manoever = CONFIG.ILARIS.manoever
        context.hasLLMPreEffectGeneration =
            game.user.isGM &&
            !!game.settings.get('Ilaris', 'llmApiUrl') &&
            !!game.settings.get('Ilaris', 'llmApiKey')
        context.llmPreEffectReview = this._getLLMReviewContext()
        context.llmPreEffectButtonLabel = '🤖 Manöver-Automatisierung vorschlagen'
        context.llmPreEffectItemLabel = 'dem Manövertext'
        return context
    }

    _getLLMReviewContext() {
        const review = this._llmReview
        if (!review) return null
        const statusLabels = {
            automated: 'Automatisiert',
            manual: 'Manuell',
            narrative: 'Erzählerisch',
        }
        const classificationLabels = {
            complete: 'Vollständig automatisierbar',
            'bounded-partial': 'Teilweise automatisierbar',
            'marker-only': 'Nur Markierung',
            'manual-only': 'Nur manuell',
            'needs-runtime': 'Neue Systemlogik nötig',
        }
        return {
            applicable: review.proposal.applicable,
            classification: classificationLabels[review.proposal.classification],
            itemLabel: 'dem Manövertext',
            rules: review.proposal.ruleAssessment.map((rule) => ({
                ...rule,
                statusLabel: statusLabels[rule.status] || rule.status,
                updateLabels: rule.updateFields.map(() => 'Pre-Effects'),
            })),
            fields: review.fields.map((field) => ({
                ...field,
                label: 'Pre-Effects',
                oldJson: JSON.stringify(field.previous, null, 2),
                newJson: JSON.stringify(field.next, null, 2),
                selectedByDefault: !field.requiresOptIn,
                mergeMode: false,
                hasConflicts: false,
            })),
        }
    }

    /** Review controls are transient and must not submit the Item form. */
    _onRender(context, options) {
        super._onRender(context, options)
        this.element.querySelectorAll('input.llm-review-field').forEach((input) => {
            input.addEventListener('input', (event) => event.stopPropagation())
            input.addEventListener('change', (event) => event.stopPropagation())
        })
    }

    static async onGeneratePreEffect() {
        if (this._llmRequestPending || !game.user.isGM) return
        const button = this.element.querySelector('.generate-pre-effect')
        if (!button) return
        this._llmRequestPending = true
        this._llmReview = null
        button.disabled = true
        try {
            const apiUrl = game.settings.get('Ilaris', 'llmApiUrl')
            const apiKey = game.settings.get('Ilaris', 'llmApiKey')
            const model = game.settings.get('Ilaris', 'llmModel')
            if (!apiUrl || !apiKey) throw new Error('LLM API URL oder Key ist nicht konfiguriert.')
            const { collectActorSystemPaths } =
                await import('../../effects/utils/field-path-collector.js')
            const systemKeys = collectActorSystemPaths()
            const requestBody = buildManeuverPreEffectPrompt(
                this.document.system,
                this.document.name,
                systemKeys,
                model,
            )
            const { proposal, review } = await requestPreEffectProposal({
                item: this.document,
                apiUrl,
                apiKey,
                requestBody,
                parseProposal: (content) =>
                    parseManeuverPreEffectProposal(content, {
                        systemKeys,
                        damageTypes: this._getDamageTypeOptions(),
                    }),
                createReview: createManeuverPreEffectReview,
            })
            this._llmReview = review
            await this.render()
            if (!proposal.applicable)
                ui.notifications.warn(
                    'Keine sichere automatische Änderung vorgeschlagen. Hinweise im Bogen prüfen.',
                )
        } catch (error) {
            if (['INVALID_PRE_EFFECT_PROPOSAL', 'UNSAFE_RESISTANCE_CHOICE'].includes(error.code)) {
                this._llmReview = createManeuverPreEffectReview(
                    {
                        classification: 'manual-only',
                        applicable: false,
                        ruleAssessment: [
                            {
                                source: 'Manöverregel',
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
                ui.notifications.warn('Der Manövervorschlag muss im Bogen geprüft werden.')
                return
            }
            ui.notifications.error(
                `KI-Vorschlag fehlgeschlagen: ${foundry.utils.escapeHTML(String(error.message || 'Unbekannter Fehler.').slice(0, 250))}`,
            )
            await this.render()
        } finally {
            this._llmRequestPending = false
            button.disabled = false
        }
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
            const update = buildAcceptedManeuverPreEffectUpdate(
                this._llmReview,
                selected,
                this.document,
            )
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

    _defaultPreEffect() {
        return {
            ...super._defaultPreEffect(),
            activation: 'onConfirmedHit',
            operation: '',
            ilarisEnding: { type: '' },
        }
    }

    static async #onAddModification() {
        const modifications = Object.values(this.document.system.modifications)
        modifications.push({
            type: 'ATTACK',
            value: 0,
            operator: 'ADD',
            target: '',
            affectedByInput: true,
        })
        await this.document.update({ 'system.modifications': modifications })
    }

    static async #onDeleteModification(_event, target) {
        const modifications = Object.values(this.document.system.modifications)
        modifications.splice(parseInt(target.dataset.modificationid), 1)
        await this.document.update({ 'system.modifications': modifications })
    }

    static async #onAddSelectorChoice() {
        const choices = foundry.utils.deepClone(this.document.system.input?.choices || [])
        choices.push('')
        await this.document.update({ 'system.input.choices': choices })
    }

    static async #onDeleteSelectorChoice(_event, target) {
        const choices = foundry.utils.deepClone(this.document.system.input?.choices || [])
        choices.splice(Number(target.dataset.choiceIndex), 1)
        await this.document.update({ 'system.input.choices': choices })
    }
}
