import { IlarisActorSheet } from './actor.js'
import {
    detonateSpellSphere,
    isSpellSphereAuthority,
} from '../../effects/pre-effects/spell-spheres.js'
import { buildSpellSpherePresentation } from './spell-sphere-presentation.js'
import { buildSpellSpherePreviewGeometry } from './spell-sphere-preview.js'

export class KreaturSheet extends IlarisActorSheet {
    /** @override */
    static DEFAULT_OPTIONS = {
        classes: ['kreaturen'],
        window: {
            icon: 'fa-solid fa-dragon',
        },
        actions: {
            addVorteilInfo: KreaturSheet.addVorteilInfo,
            detonateSphere: KreaturSheet.detonateSphere,
            toggleSpherePreview: KreaturSheet.toggleSpherePreview,
        },
        dragDrop: [{ dragSelector: '[data-drag]', dropSelector: null }],
    }

    static async detonateSphere() {
        const sphereActorId = this.actor?.id
        if (!sphereActorId || !this.actor?.flags?.ilaris?.spellSphere || !this.actor.isOwner) return
        const state = this.actor.flags.ilaris.spellSphere
        if (state.spent || !game.scenes?.get(state.sceneId)?.tokens?.get(state.tokenId)) return
        const request = { sphereActorId, userId: game.user.id }
        if (isSpellSphereAuthority()) await detonateSpellSphere(request)
        else
            await this.actor.update({
                'flags.ilaris.spellSphere.detonationRequestId': foundry.utils.randomID(),
            })
    }

    static toggleSpherePreview(event, target) {
        const state = this.actor?.flags?.ilaris?.spellSphere
        if (!state || !this.actor.isOwner || !this._spellSpherePreviewAvailable()) return
        if (this._spherePreviewGraphic) this._clearSpherePreview()
        else this._drawSpherePreview()
        const button =
            target?.closest?.('button') ??
            target ??
            this.element?.querySelector('[data-action="toggleSpherePreview"]')
        const pressed = Boolean(this._spherePreviewGraphic)
        button?.setAttribute('aria-pressed', String(pressed))
        const label = button?.querySelector('[data-preview-label]')
        if (label) label.textContent = pressed ? 'Vorschau ausblenden' : 'Vorschau anzeigen'
    }

    /** @override */
    get title() {
        return this.actor.flags?.ilaris?.spellSphere
            ? `Zauberkugel: ${this.actor.name}`
            : `Kreatur/NSC: ${this.actor.name}`
    }

    /** @override */
    static PARTS = {
        form: {
            template: 'systems/Ilaris/scripts/actors/templates/kreatur.hbs',
            scrollable: [''],
        },
    }

    // Note: kreatur.hbs does not use tabs - single page layout

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options)
        context.kreaturItemOptions = foundry.utils.duplicate(CONFIG.ILARIS.kreatur_item_options)
        const sphere = this.actor.flags?.ilaris?.spellSphere
        if (sphere) {
            const scene = game.scenes?.get(sphere.sceneId)
            const token = scene?.tokens?.get(sphere.tokenId)
            context.spellSphere = buildSpellSpherePresentation({
                state: sphere,
                scene,
                token,
                isOwner: this.actor.isOwner,
                activeSceneId: canvas?.scene?.id,
                canvasReady: Boolean(canvas?.ready && canvas?.interface),
            })
        }
        return context
    }

    /** Keep the blast position current while a sphere sheet remains open. @override */
    _onRender(context, options) {
        super._onRender(context, options)
        if (!this.actor.flags?.ilaris?.spellSphere) return
        if (!this._sphereSized) {
            this.setPosition({ width: 650, height: 520 })
            this._sphereSized = true
        }
        this._updateSpherePreviewButton()
        if (this._sphereTokenHookId) return
        this._sphereTokenHookId = Hooks.on('updateToken', (token, changed) => {
            const state = this.actor.flags?.ilaris?.spellSphere
            if (
                token.id !== state?.tokenId ||
                token.parent?.id !== state?.sceneId ||
                !('x' in changed || 'y' in changed)
            )
                return
            // During updateToken, TokenDocument.x/y may still expose the old
            // position. Its changed data supplies the new center coordinates.
            const presentation = buildSpellSpherePresentation({
                state,
                scene: token.parent,
                token,
                isOwner: this.actor.isOwner,
                position: { x: changed.x ?? token.x, y: changed.y ?? token.y },
                activeSceneId: canvas?.scene?.id,
                canvasReady: Boolean(canvas?.ready && canvas?.interface),
            })
            const center = this.element?.querySelector('.spell-sphere-center')
            const button = this.element?.querySelector('[data-action="detonateSphere"]')
            if (center) center.textContent = presentation.centerLabel
            this._updateSpherePreviewButton(presentation)
            if (this._spherePreviewGraphic)
                this._drawSpherePreview({ x: changed.x ?? token.x, y: changed.y ?? token.y })
            if (button) {
                button.setAttribute('data-tooltip', presentation.detonateTooltip)
                button.title = presentation.detonateTooltip
            }
        })
        this._sphereDeleteTokenHookId = Hooks.on(
            'deleteToken',
            (tokenDocument, options, userId) => {
                const state = this.actor.flags?.ilaris?.spellSphere
                if (
                    tokenDocument?.id === state?.tokenId &&
                    tokenDocument.parent?.id === state?.sceneId
                ) {
                    this._clearSpherePreview()
                    this._updateSpherePreviewButton()
                }
            },
        )
        this._sphereCanvasTearDownHookId = Hooks.on('canvasTearDown', () => {
            this._clearSpherePreview()
            this._updateSpherePreviewButton()
        })
        this._sphereCanvasReadyHookId = Hooks.on('canvasReady', () => {
            this._updateSpherePreviewButton()
        })
    }

    /** @override */
    _onClose(options) {
        this._clearSpherePreview()
        if (this._sphereTokenHookId) {
            Hooks.off('updateToken', this._sphereTokenHookId)
            this._sphereTokenHookId = null
        }
        if (this._sphereDeleteTokenHookId) {
            Hooks.off('deleteToken', this._sphereDeleteTokenHookId)
            this._sphereDeleteTokenHookId = null
        }
        if (this._sphereCanvasTearDownHookId) {
            Hooks.off('canvasTearDown', this._sphereCanvasTearDownHookId)
            this._sphereCanvasTearDownHookId = null
        }
        if (this._sphereCanvasReadyHookId) {
            Hooks.off('canvasReady', this._sphereCanvasReadyHookId)
            this._sphereCanvasReadyHookId = null
        }
        super._onClose(options)
    }

    _spellSpherePreviewAvailable() {
        const state = this.actor?.flags?.ilaris?.spellSphere
        const scene = state && game.scenes?.get(state.sceneId)
        const token = scene?.tokens?.get(state.tokenId)
        return Boolean(
            state &&
            canvas?.ready &&
            canvas.scene?.id === state.sceneId &&
            canvas.interface &&
            buildSpellSpherePreviewGeometry({ state, scene, token }),
        )
    }

    _drawSpherePreview(position) {
        const state = this.actor?.flags?.ilaris?.spellSphere
        const scene = state && game.scenes?.get(state.sceneId)
        const token = scene?.tokens?.get(state?.tokenId)
        const geometry = buildSpellSpherePreviewGeometry({ state, scene, token, position })
        if (
            !geometry ||
            canvas?.scene?.id !== state?.sceneId ||
            !canvas?.ready ||
            !canvas?.interface
        ) {
            this._clearSpherePreview()
            return false
        }

        const graphics = this._spherePreviewGraphic ?? new PIXI.Graphics()
        graphics.name = 'ilaris-spell-sphere-blast-preview'
        graphics.clear()
        for (const child of graphics.removeChildren()) child.destroy()
        graphics.lineStyle(2, 0xff6b35, 0.95)
        if (geometry.cells) {
            for (const cell of geometry.cells) {
                graphics.beginFill(0xff6b35, 0.1 + (0.35 * cell.dice) / state.diceCount)
                graphics.drawPolygon(cell.vertices.flatMap(({ x, y }) => [x, y]))
                graphics.endFill()
                const label = new PIXI.Text(`${cell.dice}W6`, {
                    fill: 0xffffff,
                    fontSize: 16,
                    stroke: 0x000000,
                    strokeThickness: 3,
                })
                label.anchor.set(0.5)
                label.position.set(cell.point.x, cell.point.y)
                graphics.addChild(label)
            }
        } else {
            graphics.beginFill(0xff6b35, 0.14)
            graphics.drawCircle(geometry.x, geometry.y, geometry.radius)
            graphics.endFill()
        }
        graphics.eventMode = 'none'
        graphics.interactive = false
        if (!graphics.parent) canvas.interface.addChild(graphics)
        this._spherePreviewGraphic = graphics
        return true
    }

    _clearSpherePreview() {
        const graphics = this._spherePreviewGraphic
        if (!graphics) return
        graphics.parent?.removeChild(graphics)
        graphics.destroy({ children: true })
        this._spherePreviewGraphic = null
    }

    _updateSpherePreviewButton(presentation) {
        const state = this.actor?.flags?.ilaris?.spellSphere
        const scene = state && game.scenes?.get(state.sceneId)
        const token = scene?.tokens?.get(state?.tokenId)
        const data =
            presentation ??
            buildSpellSpherePresentation({
                state,
                scene,
                token,
                isOwner: this.actor.isOwner,
                activeSceneId: canvas?.scene?.id,
                canvasReady: Boolean(canvas?.ready && canvas?.interface),
            })
        const button = this.element?.querySelector('[data-action="toggleSpherePreview"]')
        if (!button || !data) return
        button.disabled = !data.canPreview
        button.title = data.previewDisabledReason || 'Zeigt oder verbirgt die Explosionsreichweite.'
        button.setAttribute('data-tooltip', button.title)
        button.setAttribute('aria-pressed', String(Boolean(this._spherePreviewGraphic)))
        const label = button.querySelector('[data-preview-label]')
        if (label)
            label.textContent = this._spherePreviewGraphic
                ? 'Vorschau ausblenden'
                : 'Vorschau anzeigen'
    }

    /**
     * Show info about adding advantages
     * @param {PointerEvent} event - The click event
     * @param {HTMLElement} target - The target element
     */
    static addVorteilInfo(event, target) {
        try {
            const pack = game.packs.get('Ilaris.vorteile')
            if (pack) {
                pack.render(true)
            }
            Dialog.prompt({
                content:
                    'Du kannst Vorteile direkt aus den Kompendium Packs auf den Statblock ziehen. Für eigene Vor/Nachteile zu erstellen, die nicht im Regelwerk enthalten sind, benutze die Eigenschaften.',
                callback: () => {},
            })
        } catch (err) {
            console.error('ILARIS | Error showing vorteil info:', err)
            ui.notifications.error('Fehler beim Öffnen der Vorteile-Kompendium.')
        }
    }

    /**
     * Handle dropped item creation with type conversion for creatures
     * @param {Item} item - The dropped item
     * @protected
     */
    async _onDropItemCreate(item) {
        try {
            let itemData = {}
            switch (item.type) {
                case 'talent':
                case 'fertigkeit':
                    // Convert skill/talent to free talent for creatures
                    itemData = {
                        name: item.name,
                        type: 'freiesTalent',
                        system: {
                            ...item.system,
                            profan: true,
                        },
                    }
                    super._onDropItemCreate(item)
                    return this.actor.createEmbeddedDocuments('Item', [itemData])
                case 'uebernatuerlicheFertigkeit':
                    // Convert supernatural skill to supernatural free talent
                    itemData = {
                        name: item.name,
                        type: 'freiesTalent',
                        system: {
                            ...item.system,
                            profan: false,
                        },
                    }
                    super._onDropItemCreate(item)
                    return this.actor.createEmbeddedDocuments('Item', [itemData])
                default:
                    // Create direct copy
                    itemData = {
                        name: item.name,
                        type: item.type,
                        system: item.system,
                    }
                    super._onDropItemCreate(item)
            }
        } catch (err) {
            console.error('ILARIS | Error creating dropped item:', err)
            ui.notifications.error('Fehler beim Erstellen des Elements.')
        }
    }
}
