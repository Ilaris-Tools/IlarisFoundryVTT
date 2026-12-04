import { IlarisItemSheet } from '../../items/sheets/item.js'
import { migrateWeapon, isOldEigenschaftenFormat } from '../migrations/waffen-migration.js'
import {
    getWeaponDamageType,
    getWeaponEnchantmentRows,
    releaseWeaponEnchantment,
} from '../../effects/pre-effects/weapon-enchantments.js'

/**
 * Base class for weapon sheets (Nahkampfwaffe and Fernkampfwaffe)
 * Provides shared functionality for weapon items
 */
export class WaffeBaseSheet extends IlarisItemSheet {
    /** @override */
    static DEFAULT_OPTIONS = {
        ...IlarisItemSheet.DEFAULT_OPTIONS,
        classes: ['ilaris', 'sheet', 'item', 'waffe'],
        actions: {
            ...IlarisItemSheet.DEFAULT_OPTIONS.actions,
            migrateEigenschaften: WaffeBaseSheet.#onMigrateEigenschaften,
            addEigenschaft: WaffeBaseSheet.#onAddEigenschaft,
            removeEigenschaft: WaffeBaseSheet.#onRemoveEigenschaft,
            releaseWeaponEnchantment: WaffeBaseSheet.onReleaseWeaponEnchantment,
        },
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options)

        // Add migration status flag
        context.needsMigration = isOldEigenschaftenFormat(this.document.system.eigenschaften)
        context.canMigrateEigenschaften =
            context.needsMigration &&
            this.isEditable &&
            (game.user?.isGM || this.document.isOwner === true)
        context.weaponEnchantments = getWeaponEnchantmentRows(this.document)
        const baseType = this.document._source?.system?.schadenstyp || 'PROFAN'
        const effectiveType = getWeaponDamageType(this.document)
        let damageTypes = []
        try {
            damageTypes = JSON.parse(game.settings.get('Ilaris', 'damageTypes') || '[]')
        } catch (_error) {
            damageTypes = []
        }
        const labels = Object.fromEntries(damageTypes.map((type) => [type.value, type.label]))
        context.weaponDamageType = labels[effectiveType] || effectiveType
        context.weaponBaseDamageType = labels[baseType] || baseType
        context.weaponDamageTypeChanged = effectiveType !== baseType

        // Get available eigenschaften for the select
        context.availableEigenschaften = await this._getAvailableEigenschaften()

        // Enrich eigenschaften with metadata from eigenschaft items
        await this._enrichEigenschaftenData(context)

        return context
    }

    /** Release one persistent enchantment from the owner-authorized weapon sheet. */
    static async onReleaseWeaponEnchantment(event, target) {
        if (!this.isEditable || !this.document.actor?.isOwner) return
        const released = await releaseWeaponEnchantment(this.document, target.dataset.applicationId)
        if (released) {
            ui.notifications.info('Die magische Bindung wurde gelöst.')
            await this.render()
        }
    }

    /**
     * Enrich eigenschaften data with parameterSlots from eigenschaft items
     * @param {Object} context - The template context
     * @private
     */
    async _enrichEigenschaftenData(context) {
        const eigenschaften = context.document.system.eigenschaften
        context.displayEigenschaften = []
        if (!Array.isArray(eigenschaften)) return

        // Import parser utilities
        const { normalizeEigenschaften } = await import('../properties/utils/eigenschaft-parser.js')

        // Normalize eigenschaften to object format
        const normalized = normalizeEigenschaften(eigenschaften)

        // Load eigenschaft items and add metadata
        for (const eig of normalized) {
            if (!eig.key) continue

            const eigenschaftItem = await this._loadEigenschaftItem(eig.key)
            if (eigenschaftItem) {
                eig._meta = {
                    parameterSlots: eigenschaftItem.system.parameterSlots || [],
                    kategorie: eigenschaftItem.system.kategorie,
                }
            } else {
                eig._meta = {
                    parameterSlots: [],
                    kategorie: null,
                }
            }
        }

        // Update context with enriched eigenschaften
        context.displayEigenschaften = normalized
    }

    /**
     * Load a single eigenschaft item by name
     * @param {string} name - Name of the eigenschaft
     * @returns {Promise<Item|null>}
     * @private
     */
    async _loadEigenschaftItem(name) {
        // Search in world items first
        let item = game.items.find((i) => i.type === 'waffeneigenschaft' && i.name === name)
        if (item) return item

        // Search in configured compendiums
        const selectedPacks = JSON.parse(game.settings.get('Ilaris', 'waffeneigenschaftenPacks'))
        for (const packId of selectedPacks) {
            const pack = game.packs.get(packId)
            if (pack && pack.metadata.type === 'Item') {
                const items = await pack.getDocuments()
                item = items.find((i) => i.type === 'waffeneigenschaft' && i.name === name)
                if (item) return item
            }
        }

        return null
    }

    /** @override */
    _onRender(context, options) {
        super._onRender(context, options)

        // Handle change event for eigenschaft-select (not a click action)
        const eigenschaftSelects = this.element.querySelectorAll('.eigenschaft-select')
        eigenschaftSelects.forEach((select) => {
            select.addEventListener('change', (ev) => this._onEigenschaftChange(ev))
        })
    }

    /**
     * Handle adding a new eigenschaft
     * @param {PointerEvent} event - The click event
     * @param {HTMLElement} target - The clicked element
     * @private
     */
    static async #onAddEigenschaft(event, target) {
        // Get available eigenschaften (need to bind this context)
        const availableEigenschaften = await this._getAvailableEigenschaften()

        if (availableEigenschaften.length === 0) {
            ui.notifications.warn(
                'Keine Waffeneigenschaften verfügbar. Bitte konfiguriere die Compendium-Packs in den Einstellungen.',
            )
            return
        }

        // Create dialog to select eigenschaft and configure parameters
        const options = availableEigenschaften
            .map((e) => `<option value="${e.name}">${e.name}</option>`)
            .join('')

        const self = this // Save context for callbacks

        Hooks.once('renderDialogV2', (_app, dialogElement) => {
            const select = dialogElement.querySelector('#eigenschaft-select')
            if (!select) return

            select.addEventListener('change', async (e) => {
                const selectedName = e.target.value
                const container = dialogElement.querySelector('#parameter-container')
                if (!container) return

                const eigenschaftItem = await self._loadEigenschaftItem(selectedName)

                let parameterSlots = eigenschaftItem?.system?.parameterSlots || []
                if (
                    parameterSlots &&
                    typeof parameterSlots === 'object' &&
                    !Array.isArray(parameterSlots)
                ) {
                    parameterSlots = Object.values(parameterSlots)
                }

                if (eigenschaftItem && parameterSlots && parameterSlots.length > 0) {
                    let paramHtml =
                        '<h4 style="margin-top: 10px; margin-bottom: 5px;">Parameter:</h4>'

                    parameterSlots.forEach((slot, index) => {
                        const inputType = slot.type === 'number' ? 'number' : 'text'
                        const placeholder = slot.defaultValue
                            ? `Standard: ${slot.defaultValue}`
                            : 'Optional'
                        const required = slot.required ? 'required' : ''

                        paramHtml += `
                                <div class="form-group" style="margin-bottom: 8px;">
                                    <label>${slot.label || slot.name}:</label>
                                    <input 
                                        type="${inputType}" 
                                        class="parameter-input" 
                                        data-index="${index}"
                                        data-type="${slot.type}"
                                        data-default="${slot.defaultValue || ''}"
                                        placeholder="${placeholder}"
                                        ${required}
                                        style="width: 100%;"
                                    />
                                </div>
                            `
                    })

                    container.innerHTML = paramHtml
                } else {
                    container.innerHTML =
                        '<p style="color: #999; font-style: italic; margin-top: 10px;">Keine Parameter erforderlich</p>'
                }
            })

            setTimeout(() => select.dispatchEvent(new Event('change')), 100)
        })

        await foundry.applications.api.DialogV2.wait({
            window: { title: 'Waffeneigenschaft hinzufügen', resizable: true },
            position: { height: 500 },
            content: `
                <form>
                    <div class="form-group">
                        <label>Eigenschaft:</label>
                        <select id="eigenschaft-select" style="width: 100%;">
                            ${options}
                        </select>
                    </div>
                    <div id="parameter-container" style="margin-top: 10px; min-height: 100px;">
                        <!-- Parameters will be loaded here dynamically -->
                    </div>
                </form>
            `,
            buttons: [
                {
                    action: 'add',
                    icon: '<i class="fas fa-check"></i>',
                    label: 'Hinzufügen',
                    default: true,
                    callback: async (event, button, dialog) => {
                        const selected = dialog.element.querySelector('#eigenschaft-select')?.value
                        if (selected) {
                            const parameters = []
                            dialog.element.querySelectorAll('.parameter-input').forEach((input) => {
                                const type = input.dataset.type
                                let value = input.value

                                if (type === 'number' && value !== '') {
                                    value = Number(value)
                                } else if (value === '') {
                                    const defaultVal = input.dataset.default
                                    value = defaultVal !== '' ? defaultVal : null
                                }

                                parameters.push(value)
                            })

                            const eigenschaften = [...(self.document.system.eigenschaften || [])]
                            eigenschaften.push({ key: selected, parameters: parameters })
                            await self.document.update({ 'system.eigenschaften': eigenschaften })
                        }
                    },
                },
                {
                    action: 'cancel',
                    icon: '<i class="fas fa-times"></i>',
                    label: 'Abbrechen',
                },
            ],
            rejectClose: false,
        })
    }

    /**
     * Handle removing an eigenschaft
     * @param {PointerEvent} event - The click event
     * @param {HTMLElement} target - The clicked element
     * @private
     */
    static async #onRemoveEigenschaft(event, target) {
        const index = parseInt(target.dataset.index)
        const eigenschaften = [...(this.document.system.eigenschaften || [])]
        eigenschaften.splice(index, 1)
        await this.document.update({ 'system.eigenschaften': eigenschaften })
    }

    /**
     * Handle eigenschaft selection change
     * Re-render to show parameter fields for the new selection
     * @param {Event} event - The change event
     * @private
     */
    async _onEigenschaftChange(event) {
        // Get the form data and update
        const formElement = this.element.querySelector('form')
        if (!formElement) return

        const formData = new FormDataExtended(formElement)
        const updateData = foundry.utils.expandObject(formData.object)
        await this.document.update(updateData)
    }

    /**
     * Handle migration button click
     * @param {PointerEvent} event - The click event
     * @param {HTMLElement} target - The clicked element
     * @private
     */
    static async #onMigrateEigenschaften(event, target) {
        if (!this.isEditable || !(game.user?.isGM || this.document.isOwner === true)) return
        const confirmed = await foundry.applications.api.DialogV2.confirm({
            window: { title: 'Alte Waffeneigenschaften migrieren' },
            content:
                '<p>Die gespeicherten Waffeneigenschaften werden einmalig vom alten in das neue Format übertragen. Prüfe die Eigenschaften der Waffe danach.</p>',
        })
        if (!confirmed) return
        target.disabled = true

        try {
            const wasMigrated = await migrateWeapon(this.document)

            if (wasMigrated) {
                ui.notifications.info(`Eigenschaften von „${this.document.name}“ wurden migriert.`)
                this.render(false)
            } else {
                ui.notifications.warn(
                    `Eigenschaften von „${this.document.name}“ sind bereits aktuell.`,
                )
            }
        } catch (error) {
            ui.notifications.error(`Fehler beim Migrieren der Waffe: ${error.message}`)
            console.error('Migration error:', error)
        } finally {
            target.disabled = false
        }
    }

    /**
     * Get all available waffeneigenschaft items from compendiums
     * @returns {Promise<Array>} Array of eigenschaft objects with name and id
     * @protected
     */
    async _getAvailableEigenschaften() {
        const eigenschaften = []

        // Get configured waffeneigenschaften packs from settings
        const selectedPacks = JSON.parse(game.settings.get('Ilaris', 'waffeneigenschaftenPacks'))

        // Search through configured compendiums only
        for (const packId of selectedPacks) {
            const pack = game.packs.get(packId)
            if (pack && pack.metadata.type === 'Item') {
                const items = await pack.getDocuments()
                for (const item of items) {
                    if (item.type === 'waffeneigenschaft') {
                        eigenschaften.push({
                            name: item.name,
                            id: item.id,
                        })
                    }
                }
            }
        }

        // Sort by name for better UX
        eigenschaften.sort((a, b) => a.name.localeCompare(b.name))

        return eigenschaften
    }

    /**
     * Migrate legacy damage format (dice_anzahl and dice_plus) to tp format
     * @param {Object} context - The context data
     * @protected
     */
    _migrateLegacyDamageFormat(context) {
        // Render-only fallback for legacy data. Persistence cleanup belongs to migration code,
        // not to sheet rendering.
        if (context.document.system.tp) return
        if (!context.document.system.dice_plus && !context.document.system.dice_anzahl) return

        context.document.system.tp = `${context.document.system.dice_anzahl}W6${
            context.document.system.dice_plus < 0 ? '' : '+'
        }${context.document.system.dice_plus}`
    }
}
