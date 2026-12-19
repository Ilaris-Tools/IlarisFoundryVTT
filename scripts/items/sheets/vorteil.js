import { IlarisItemSheet } from './item.js'
import { EffectsManager } from '../../effects/effects-manager.js'
import { loadIlarisModifierSelectorOptions } from '../../effects/utils/ilaris-modifier-selector-options.js'
import { IlarisModifierTargetLabels } from '../../effects/utils/ilaris-modifier-constants.js'
import { requestPreEffectProposal } from '../../effects/utils/llm-pre-effect-request.js'
import {
    buildVorteilEffectPrompt,
    parseVorteilEffectProposal,
    createVorteilEffectReview,
    selectedVorteilEffects,
} from '../../effects/utils/llm-vorteil-effect.js'

export class VorteilSheet extends IlarisItemSheet {
    /** @override */
    static DEFAULT_OPTIONS = {
        classes: ['ilaris', 'sheet', 'item', 'vorteil'],
        actions: {
            create: VorteilSheet.#onEffectControl,
            edit: VorteilSheet.#onEffectControl,
            delete: VorteilSheet.#onEffectControl,
            toggle: VorteilSheet.#onEffectControl,
            generateVorteilEffects: VorteilSheet.onGenerateVorteilEffects,
            acceptVorteilEffects: VorteilSheet.onAcceptVorteilEffects,
            cancelVorteilEffects: VorteilSheet.onCancelVorteilEffects,
        },
    }

    /** @override */
    static PARTS = {
        form: {
            template: 'systems/Ilaris/scripts/items/templates/vorteil.hbs',
        },
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options)

        // Prepare configuration arrays for selectOptions helper
        context.vorteilsgruppen = CONFIG.ILARIS.vorteilsgruppen
        context.hasVorteilAI =
            game.user.isGM &&
            this.isEditable &&
            !!game.settings.get('Ilaris', 'llmApiUrl') &&
            !!game.settings.get('Ilaris', 'llmApiKey')
        if (this._vorteilAIReview) {
            const labels = {
                automated: 'Automatisiert',
                manual: 'Manuell',
                narrative: 'Erzählerisch',
            }
            context.vorteilAIReview = {
                ...this._vorteilAIReview,
                proposal: {
                    ...this._vorteilAIReview.proposal,
                    rules: this._vorteilAIReview.proposal.rules.map((rule) => ({
                        ...rule,
                        statusLabel: labels[rule.status],
                    })),
                    effects: this._vorteilAIReview.proposal.effects.map((effect) => ({
                        ...effect,
                        displayModifiers: effect.system.ilarisModifiers.map((modifier) => ({
                            ...modifier,
                            targetLabel:
                                IlarisModifierTargetLabels[modifier.target] || modifier.target,
                            situationLabels: modifier.selector.situation
                                .map(
                                    (id) =>
                                        this._vorteilAICatalog?.situation.find(
                                            (entry) => entry.value === id,
                                        )?.label || id,
                                )
                                .join(', '),
                        })),
                    })),
                },
            }
        }

        // Add effects data using the mixin
        return EffectsManager.prepareEffectsData.call(this, context)
    }

    _onRender(context, options) {
        super._onRender(context, options)
        this.element.querySelectorAll('.vorteil-ai-selection').forEach((input) => {
            input.addEventListener('change', (event) => event.stopPropagation())
            input.addEventListener('input', (event) => event.stopPropagation())
        })
    }

    static async onGenerateVorteilEffects() {
        if (!game.user.isGM || !this.isEditable || this._vorteilAIRequestPending) return
        this._vorteilAIRequestPending = true
        this._vorteilAIReview = null
        const button = this.element.querySelector('[data-action="generateVorteilEffects"]')
        if (button) button.disabled = true
        try {
            const apiUrl = game.settings.get('Ilaris', 'llmApiUrl')
            const apiKey = game.settings.get('Ilaris', 'llmApiKey')
            const model = game.settings.get('Ilaris', 'llmModel')
            const catalog = await loadIlarisModifierSelectorOptions()
            this._vorteilAICatalog = catalog
            const before = createVorteilEffectReview({ effects: [], rules: [] }, this.document)
            const { review } = await requestPreEffectProposal({
                item: this.document,
                apiUrl,
                apiKey,
                requestBody: buildVorteilEffectPrompt(this.document, catalog, model),
                parseProposal: (content) => parseVorteilEffectProposal(content, catalog),
                createReview: createVorteilEffectReview,
            })
            if (before.snapshot !== review.snapshot)
                throw new Error(
                    'Der Vorteil oder seine Effekte wurden geändert; bitte erneut generieren.',
                )
            this._vorteilAIReview = review
        } catch (error) {
            ui.notifications.error(
                `KI-Vorschlag fehlgeschlagen: ${foundry.utils.escapeHTML(String(error.message || 'Unbekannter Fehler.').slice(0, 250))}`,
            )
        } finally {
            this._vorteilAIRequestPending = false
            await this.render()
        }
    }

    static async onAcceptVorteilEffects() {
        if (
            !game.user.isGM ||
            !this.isEditable ||
            this._vorteilAIRequestPending ||
            this._vorteilAIAcceptPending ||
            !this._vorteilAIReview
        )
            return
        this._vorteilAIAcceptPending = true
        try {
            const selected = [
                ...this.element.querySelectorAll('.vorteil-ai-selection:checked'),
            ].map((input) => input.dataset.index)
            const effects = selectedVorteilEffects(this._vorteilAIReview, this.document, selected)
            if (!effects.length) {
                ui.notifications.warn('Bitte mindestens einen Effekt auswählen.')
                return
            }
            await this.document.createEmbeddedDocuments('ActiveEffect', effects)
            this._vorteilAIReview = null
            await this.render()
            ui.notifications.info('KI-Vorschlag übernommen.')
        } catch (error) {
            ui.notifications.error(error.message)
        } finally {
            this._vorteilAIAcceptPending = false
        }
    }

    static async onCancelVorteilEffects() {
        this._vorteilAIReview = null
        await this.render()
    }

    /**
     * Handle effect control buttons (create, edit, delete, toggle)
     * @param {PointerEvent} event - The originating click event
     * @param {HTMLElement} target - The clicked element
     * @private
     */
    static async #onEffectControl(event, target) {
        const action = target.dataset.action
        const effectId = target.dataset.effectId

        switch (action) {
            case 'create':
                return this._createEffect()
            case 'edit':
                return this._editEffect(effectId)
            case 'delete':
                return this._deleteEffect(effectId)
            case 'toggle':
                return this._toggleEffect(effectId)
        }
    }
}

// Apply the EffectsManager mixin to the VorteilSheet
Object.assign(VorteilSheet.prototype, EffectsManager)
