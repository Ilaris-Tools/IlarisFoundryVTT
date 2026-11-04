import { buildSpellSpherePreviewGeometry } from './spell-sphere-preview.js'

const germanNumber = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })

/** Project a sphere's current Token position and persisted blast profile for its sheet. */
export function buildSpellSpherePresentation({
    state,
    scene,
    token,
    isOwner,
    position,
    activeSceneId,
    canvasReady = false,
}) {
    if (!state) return null
    const diceCount = Number(state.diceCount)
    const stepDistance = Number(state.profile?.stepDistance)
    const radius = diceCount * stepDistance
    const pixelsPerSchritt = Number(scene?.grid?.size) / Number(scene?.grid?.distance)
    const center = token?.getCenterPoint?.(position)
    const hasCoordinates =
        Number.isFinite(pixelsPerSchritt) &&
        pixelsPerSchritt > 0 &&
        Number.isFinite(center?.x) &&
        Number.isFinite(center?.y)
    const centerLabel = !token
        ? 'Kein verknüpfter Token vorhanden'
        : hasCoordinates
          ? `X ${germanNumber.format(center.x / pixelsPerSchritt)}, Y ${germanNumber.format(center.y / pixelsPerSchritt)} Schritt`
          : 'Aktuelle Token-Position'
    const sceneName = scene?.name || 'Szene nicht verfügbar'
    const radiusLabel = Number.isFinite(radius) ? germanNumber.format(radius) : '—'
    const stepLabel = Number.isFinite(stepDistance) ? germanNumber.format(stepDistance) : '—'
    const disabledReason = state.spent
        ? 'Diese Kugel ist bereits detoniert.'
        : !token
          ? 'Der verknüpfte Token fehlt; eine Detonation ist nicht möglich.'
          : !isOwner
            ? 'Nur die Besitzerin oder der Besitzer kann detonieren.'
            : ''
    const previewGeometry = buildSpellSpherePreviewGeometry({ state, scene, token, position })
    const canPreview =
        Boolean(canvasReady) &&
        activeSceneId === state.sceneId &&
        Boolean(token) &&
        Boolean(previewGeometry)
    const previewDisabledReason = !canvasReady
        ? 'Die Szene ist nicht auf der aktiven Leinwand verfügbar.'
        : activeSceneId !== state.sceneId
          ? 'Öffne die zugehörige Szene, um die Vorschau anzuzeigen.'
          : !token
            ? 'Der verknüpfte Token fehlt.'
            : !previewGeometry
              ? 'Die Szene oder der Explosionsradius ist ungültig.'
              : ''

    return {
        spent: Boolean(state.spent),
        diceCount: Number.isFinite(diceCount) ? diceCount : '—',
        damageType: state.profile?.damageType || 'Unbekannt',
        radius: radiusLabel,
        stepDistance: stepLabel,
        sceneName,
        centerLabel,
        canDetonate: !disabledReason,
        canPreview,
        previewDisabledReason,
        disabledReason,
        detonateTooltip:
            disabledReason ||
            `Detoniert auf ${sceneName} bei ${centerLabel}; Radius ${radiusLabel} Schritt, ${diceCount}W6 ${state.profile?.damageType || 'Schaden'}.`,
    }
}
