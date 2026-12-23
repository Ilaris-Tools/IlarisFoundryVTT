const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

/**
 * Dialog for selecting nearby actors/tokens as targets for combat actions.
 * Displays all visible tokens on the current scene with their distances and dispositions,
 * allowing the user to select one or more targets. The selection is synced with Foundry's
 * built-in targeting system.
 *
 * @extends {HandlebarsApplicationMixin(ApplicationV2)}
 *
 * @example
 * // Basic usage with callback
 * const dialog = new TargetSelectionDialog(actor, (selectedActors) => {
 *     console.log('Selected targets:', selectedActors);
 *     // selectedActors is an array of objects with: tokenId, actorId, name, distance
 * });
 * dialog.render(true);
 *
 * @example
 * // Usage in combat dialog
 * async _showNearbyActors() {
 *     const dialog = new TargetSelectionDialog(this.actor, (selectedActors) => {
 *         this.selectedActors = selectedActors;
 *         this.updateSelectedActorsDisplay();
 *     });
 *     dialog.render(true);
 * }
 */
export class TargetSelectionDialog extends HandlebarsApplicationMixin(ApplicationV2) {
    /** @override */
    static DEFAULT_OPTIONS = {
        classes: ['ilaris', 'combat-dialog', 'target-sel', 'target-selection-dialog'],
        position: {
            width: 500,
            height: 'auto',
        },
        window: {
            title: 'Nahe Akteure',
            resizable: true,
        },
    }

    /** @override */
    static PARTS = {
        form: {
            template: 'systems/Ilaris/scripts/combat/templates/dialogs/target_selection.hbs',
        },
    }

    /**
     * Creates a new target selection dialog.
     *
     * @param {Actor} actor - The actor who is selecting targets (used as reference point for distance calculation)
     * @param {Function} onSelectionComplete - Callback function invoked when selection is confirmed.
     *                                         Receives an array of selected target objects:
     *                                         [{tokenId: string, actorId: string, name: string, distance: number}, ...]
     */
    constructor(actor, onSelectionComplete) {
        const viewportHeight = globalThis.window?.innerHeight ?? 768
        const initialHeight = Math.max(
            240,
            Math.min(viewportHeight - 40, Math.round(viewportHeight * 0.9)),
        )
        super({ position: { height: initialHeight } })
        this.actor = actor
        this.selectedActors = new Set()
        this.sceneId = canvas.scene?.id ?? null
        this.onSelectionComplete = onSelectionComplete
    }

    _viewedEncounter() {
        const combat = ui.combat?.viewed
        if (!combat || (combat.scene && combat.scene.id !== canvas.scene?.id)) return null
        return combat
    }

    /**
     * Prepares data for the dialog template.
     * Retrieves all visible tokens on the current scene, calculates their distances
     * from the actor's token, and determines their dispositions.
     *
     * @override
     * @param {object} options - Render options
     * @returns {Promise<object>} Template data object containing:
     *   - currentToken: {id, actorId, name} - The actor's token information
     *   - tokens: Array of token objects with {id, actorId, name, distance, disposition, dispositionClass}
     */
    async _prepareContext(options) {
        // Get the token for the current actor
        const token = this.actor.getActiveTokens()[0]
        if (!token) {
            ui.notifications.warn('Kein Token für diesen Akteur auf der Szene gefunden.')
            this.close()
            return { currentToken: null, tokens: [] }
        }

        // Get all tokens on the current scene
        const tokens = canvas.tokens.placeables.filter(
            (t) =>
                t.actor && // Has an actor
                t.id !== token.id && // Not the current token
                !t.document.hidden, // Not hidden
        )

        // Prepare data for the template
        const combat = this._viewedEncounter()
        const encounterTokenIds = new Set(
            Array.from(combat?.combatants ?? [])
                .filter((combatant) => {
                    const sceneId = combatant.token?.parent?.id ?? combat.scene?.id
                    return (
                        sceneId === canvas.scene?.id &&
                        (game.user.isGM || (!combatant.hidden && combatant.visible !== false))
                    )
                })
                .map((combatant) => combatant.token?.id ?? combatant.tokenId)
                .filter(Boolean),
        )
        const templateData = {
            encounterAvailable: Boolean(combat),
            currentToken: {
                id: token.id,
                actorId: token.actor.id,
                name: token.name,
                img: token.actor.img || 'icons/svg/mystery-man.svg',
            },
            tokens: tokens.map((t) => {
                const waypoints = [
                    { x: token.center.x, y: token.center.y },
                    { x: t.center.x, y: t.center.y },
                ]
                const distance = Math.round(
                    canvas.grid.measurePath(waypoints, { gridSpaces: true }).distance,
                )

                let disposition = ''
                let dispositionClass = ''
                switch (t.document.disposition) {
                    case -1:
                        disposition = 'Feindlich'
                        dispositionClass = 'target-sel-hostile'
                        break
                    case 0:
                        disposition = 'Neutral'
                        dispositionClass = 'target-sel-neutral'
                        break
                    case 1:
                        disposition = 'Freundlich'
                        dispositionClass = 'target-sel-friendly'
                        break
                }

                return {
                    id: t.id,
                    actorId: t.actor.id,
                    name: t.name,
                    img: t.actor.img || 'icons/svg/mystery-man.svg',
                    distance: distance,
                    disposition: disposition,
                    dispositionClass: dispositionClass,
                    dispositionValue: t.document.disposition,
                    inEncounter: encounterTokenIds.has(t.id),
                    selected: this.selectedActors.has(t.id),
                }
            }),
        }

        templateData.currentToken.selected = this.selectedActors.has(token.id)

        return templateData
    }

    /**
     * Actions performed after any render of the Application.
     * Replaces the legacy activateListeners() method.
     * @override
     * @param {object} context - Prepared context data
     * @param {object} options - Render options
     */
    async _onRender(context, options) {
        await super._onRender(context, options)

        // Add button listeners
        this.element.querySelector('.submit')?.addEventListener('click', () => {
            if (this._handleSelection(this.onSelectionComplete)) this.close()
        })
        this.element.querySelector('.close')?.addEventListener('click', () => {
            this.close()
        })

        const updateSelection = () => {
            const selectionList = this.element.querySelector('#selection-list')
            const names = Array.from(this.element.querySelectorAll('.target-sel-row'))
                .filter((row) => this.selectedActors.has(row.dataset.tokenId))
                .map((row) => row.dataset.name)
            if (selectionList) {
                selectionList.textContent = names.length
                    ? `${this.selectedActors.size}: ${names.join(', ')}`
                    : '0 – Keine'
            }
        }

        const applyFilters = () => {
            const search = this.element
                .querySelector('[name="target-search"]')
                .value.trim()
                .toLocaleLowerCase()
            const encounter = this.element.querySelector('[name="encounter-filter"]').value
            const disposition = this.element.querySelector('[name="disposition-filter"]').value
            const sort = this.element.querySelector('[name="target-sort"]').value
            const rows = Array.from(this.element.querySelectorAll('.target-sel-row'))
            const body = this.element.querySelector('#target-selection-table tbody')
            const dispositionValues = { hostile: '-1', neutral: '0', friendly: '1' }
            const otherRows = rows.filter((row) => !row.classList.contains('target-sel-current'))
            otherRows.sort((a, b) => {
                const byName = a.dataset.name.localeCompare(b.dataset.name, 'de', {
                    sensitivity: 'base',
                })
                const byDistance = Number(a.dataset.distance) - Number(b.dataset.distance)
                return (
                    (sort === 'name' ? byName || byDistance : byDistance || byName) ||
                    a.dataset.tokenId.localeCompare(b.dataset.tokenId)
                )
            })
            for (const row of otherRows) body.append(row)
            let visible = 0
            for (const row of rows) {
                const self = row.classList.contains('target-sel-current')
                const matches =
                    row.dataset.name.toLocaleLowerCase().includes(search) &&
                    (self || encounter !== 'encounter' || row.dataset.encounter === 'true') &&
                    (self ||
                        disposition === 'all' ||
                        row.dataset.disposition === dispositionValues[disposition])
                row.hidden = !matches
                if (matches) visible++
            }
            this.element.querySelector('.target-sel-empty').hidden = visible > 0
        }

        this.element
            .querySelectorAll(
                '[name="target-search"], [name="encounter-filter"], [name="disposition-filter"], [name="target-sort"]',
            )
            .forEach((input) => {
                input.addEventListener(
                    input.name === 'target-search' ? 'input' : 'change',
                    applyFilters,
                )
            })
        this.element.querySelector('.target-sel-clear')?.addEventListener('click', () => {
            this.element.querySelector('[name="target-search"]').value = ''
            this.element.querySelector('[name="encounter-filter"]').value = 'all'
            this.element.querySelector('[name="disposition-filter"]').value = 'all'
            applyFilters()
        })

        // Keep the selected state independently of filtered rows.
        this.element.querySelectorAll('.target-sel-row').forEach((row) => {
            const toggle = () => {
                const tokenId = row.dataset.tokenId
                row.classList.toggle('selected')
                if (row.classList.contains('selected')) {
                    this.selectedActors.add(tokenId)
                } else {
                    this.selectedActors.delete(tokenId)
                }

                row.setAttribute('aria-selected', String(row.classList.contains('selected')))
                row.querySelector('input[type="checkbox"]').checked =
                    row.classList.contains('selected')
                updateSelection()
            }
            row.addEventListener('click', toggle)
            row.addEventListener('keydown', (event) => {
                if ((event.key === 'Enter' || event.key === ' ') && event.target === row) {
                    event.preventDefault()
                    toggle()
                }
            })
        })
        updateSelection()
        applyFilters()
    }

    /**
     * Handles the selection confirmation when the submit button is clicked.
     * Collects all selected tokens, syncs them with Foundry's targeting system,
     * and invokes the onSelectionComplete callback with the selected data.
     *
     * @param {Function} onSelectionComplete - Callback to invoke with selected targets
     * @private
     */
    _handleSelection(onSelectionComplete) {
        if (canvas.scene?.id !== this.sceneId) {
            ui.notifications.warn(
                'Die Szene hat sich geändert. Bitte öffne die Zielauswahl erneut.',
            )
            return false
        }
        const currentToken = this.actor.getActiveTokens()[0]
        const selectedIds = Array.from(this.selectedActors).flatMap((tokenId) => {
            const token = canvas.tokens.get(tokenId)
            if (!currentToken || !token?.actor || token.document.hidden) return []
            const distance =
                token.id === currentToken?.id
                    ? 0
                    : Math.round(
                          canvas.grid.measurePath(
                              [
                                  { x: currentToken.center.x, y: currentToken.center.y },
                                  { x: token.center.x, y: token.center.y },
                              ],
                              { gridSpaces: true },
                          ).distance,
                      )
            return [
                {
                    tokenId,
                    actorId: token.actor.id,
                    actorLink: token.document.actorLink ?? true,
                    sceneId: canvas.scene?.id || null,
                    name: token.name,
                    distance,
                },
            ]
        })

        // Update Foundry's targeting system to sync with dialog selection
        try {
            game.user.targets.clear()
            for (const target of selectedIds) {
                const token = canvas.tokens.placeables.find((t) => t.id === target.tokenId)
                if (token) {
                    token.setTarget(true, { releaseOthers: false })
                }
            }
            console.log(
                `Updated Foundry targets to match dialog selection: ${game.user.targets.size} targets`,
            )
        } catch (error) {
            console.warn('Could not update Foundry token targets:', error)
        }

        if (onSelectionComplete) {
            onSelectionComplete(selectedIds)
        }
        return true
    }
}
