import {
    materializePreEffectValue,
    toArray,
} from '../../effects/pre-effects/pre-effects-processor.js'
import { indexSideEffectDefinitions } from '../../settings/side-effect-definitions.js'
import { isValidPersistentIlarisZone } from './zone-administration.js'

const DEFAULT_ZONE_NAME = 'Ilaris Zone'
const TEMPLATE = 'systems/Ilaris/scripts/combat/zones/templates/zone-inspection.hbs'

export function getInspectableZones(view, point) {
    if (!view.ready || !view.level || view.activeLayer !== view.tokens) return []
    const isGM = game.user?.isGM === true
    if (
        !isGM &&
        view.visibility.tokenVision &&
        !view.visibility.testVisibility(point, { tolerance: 0 })
    )
        return []

    return view.regions.placeables
        .filter((region) => !region.isPreview && region.isVisible)
        .map((region) => region.document)
        .filter((region) => {
            if ((!isGM && region.hidden) || !isValidPersistentIlarisZone(region)) return false
            if (!region.includedInLevel(view.level)) return false
            const { bottom, top } = region.elevation
            const levelBottom = view.level.elevation.bottom
            const elevation = Math.min(
                top,
                Math.max(bottom, Number.isFinite(levelBottom) ? levelBottom : 0),
            )
            return region.testPoint({ ...point, elevation })
        })
}

function zoneEffectSummary(zone) {
    const { profile, preEffects, maechtigeMagieQs } = zone
    const trigger = profile.trigger || {}
    const moments = [
        [trigger.onTraverse, 'Beim Durchqueren'],
        [trigger.onEnter, 'Beim Betreten'],
        [trigger.onTurnStart, 'Zum Zugbeginn'],
        [trigger.onRoundStart, 'Zum Rundenbeginn'],
        [trigger.triggerOnCreate, 'Bei Erzeugung'],
    ]
        .filter(([active]) => active)
        .map(([, label]) => label)

    const effects = toArray(preEffects).flatMap((effect) => {
        if (effect.instant)
            return toArray(effect.changes).map(
                (change) => `${materializePreEffectValue(change, maechtigeMagieQs)} Schaden`,
            )

        const status = CONFIG.statusEffects?.find(
            (entry) => entry.id === effect.condition?.statusId,
        )
        return [
            ...toArray(effect.changes)
                .filter((change) => change.type === 'dot')
                .map(
                    (change) =>
                        `${materializePreEffectValue(change, maechtigeMagieQs)} Schaden pro Initiativephase`,
                ),
            effect.marker?.enabled && effect.marker.label,
            effect.condition?.enabled !== false && status?.name && game.i18n.localize(status.name),
        ].filter(Boolean)
    })
    const timing = profile.effectMode === 'passive' ? 'Im Bereich' : moments.join(' / ')
    const summary = []
    if (effects.length) {
        const label = [...new Set(effects)].join(', ')
        summary.push(timing ? `${timing}: ${label}` : label)
    }

    const traversalCheck = profile.traversal?.avoidTest
    if (traversalCheck?.enabled)
        summary.push(
            `Beim Durchqueren: Probe ${traversalCheck.attribut || traversalCheck.fertigkeit} ${traversalCheck.resistDifficulty}`,
        )

    const exhaustion = profile.traversal?.flatExhaustion
    if (exhaustion?.points > 0) summary.push(`Beim Durchqueren: ${exhaustion.points} Erschöpfung`)

    if (profile.proximity?.enabled) {
        const proximityCheck = profile.proximity.avoidTest
        const definitions = indexSideEffectDefinitions()
        const labels = profile.proximity.elementalSideEffectIds
            .map((id) => definitions[id]?.label)
            .filter(Boolean)
        if (labels.length)
            summary.push(
                `Beim Betreten: ${proximityCheck.attribut || proximityCheck.fertigkeit} ${proximityCheck.resistDifficulty} gegen ${labels.join(', ')}`,
            )
    }

    if (profile.movementResistance?.enabled)
        summary.push(
            `Bei Bewegung im Bereich: Probe ${profile.movementResistance.attribut} ${profile.movementResistance.resistDifficulty}`,
        )

    if (!summary.length)
        summary.push(timing ? `${timing}: Zonenwirkung` : 'Anhaltende Zonenwirkung')
    return summary
}

export async function getZoneInspectionEntry(region) {
    const zone = region.flags.Ilaris.zone
    let name = region.name?.trim() || DEFAULT_ZONE_NAME
    if (name === DEFAULT_ZONE_NAME) {
        try {
            const source = await foundry.utils.fromUuid(zone.spellUuid)
            if (source?.visible && source.name) name = source.name
        } catch {
            // The original item can be deleted or absent from the user's compendium.
        }
    }
    const color = region.color?.css
    return {
        name,
        summary: zoneEffectSummary(zone),
        color: /^#[\da-f]{6}$/i.test(color) ? color : '',
    }
}

export function registerZoneInspectionHooks() {
    let listeners
    let tooltip
    let inspection

    function dismiss() {
        inspection = null
        tooltip?.remove()
        tooltip = null
    }

    function positionTooltip({ x, y }) {
        if (!tooltip) return
        const margin = 8
        const gap = 16
        const maxLeft = window.innerWidth - tooltip.offsetWidth - margin
        const maxTop = window.innerHeight - tooltip.offsetHeight - margin
        tooltip.style.left = `${Math.max(margin, Math.min(x + gap, maxLeft))}px`
        tooltip.style.top = `${Math.max(margin, y + gap <= maxTop ? y + gap : y - tooltip.offsetHeight - margin)}px`
    }

    async function inspect(view, event) {
        if (event.buttons || event.pointerType === 'touch') {
            dismiss()
            return
        }
        const cursor = { x: event.clientX, y: event.clientY }
        const regions = getInspectableZones(view, view.canvasCoordinatesFromClient(cursor))
        const key = regions.map((region) => region.id).join(',')
        if (!key) {
            dismiss()
            return
        }
        if (inspection?.key === key) {
            inspection.cursor = cursor
            positionTooltip(cursor)
            return
        }

        dismiss()
        const current = { key, cursor }
        inspection = current
        const zones = await Promise.all(regions.map(getZoneInspectionEntry))
        if (inspection !== current) return

        const html = await foundry.applications.handlebars.renderTemplate(TEMPLATE, { zones })
        if (inspection !== current) return
        tooltip = document.createElement('div')
        tooltip.className = 'ilaris-zone-inspection'
        tooltip.setAttribute('role', 'tooltip')
        tooltip.innerHTML = html
        document.body.append(tooltip)
        positionTooltip(current.cursor)
    }

    function teardown() {
        listeners?.abort()
        dismiss()
    }

    Hooks.on('canvasReady', (view) => {
        teardown()
        listeners = new AbortController()
        const options = { passive: true, signal: listeners.signal }
        const board = view.app.view
        board.addEventListener(
            'pointermove',
            (event) => {
                void inspect(view, event).catch((error) => {
                    dismiss()
                    console.error(
                        'Ilaris | Zoneninformationen konnten nicht angezeigt werden.',
                        error,
                    )
                })
            },
            options,
        )
        board.addEventListener('pointerleave', dismiss, options)
        board.addEventListener('pointerdown', dismiss, options)
        window.addEventListener('blur', dismiss, options)
    })
    Hooks.on('canvasTearDown', teardown)
    for (const event of [
        'activateCanvasLayer',
        'canvasPan',
        'sightRefresh',
        'updateRegion',
        'deleteRegion',
    ])
        Hooks.on(event, dismiss)
}
