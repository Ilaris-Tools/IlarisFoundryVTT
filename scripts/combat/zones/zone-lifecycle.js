import { applyPreEffects } from '../../effects/pre-effects/pre-effects-processor.js'
import { sendResistPrompt } from '../../effects/pre-effects/resist-handler.js'
import {
    removePassiveZoneEffects,
    removeZoneTraversalMarkers,
    removeZoneTraversalMarkersForRegion,
    removeZoneMovementResistanceMarkers,
    removeZoneMovementResistanceMarkersForRegion,
    upsertZoneTraversalMarker,
    upsertZoneMovementResistanceMarker,
} from '../../effects/zone-effect-ownership.js'
import { materializeZoneGeometry, resolvePersistentZoneDuration } from './zone-profile.js'
import {
    createZoneRegionData,
    getCasterBoundaryPoint,
    validateZonePlacement,
} from './zone-region-adapter.js'
import { resolveSpellModificationContext } from '../../items/data/spell-modifications.js'
import { isZoneTargetEligible, resolveZoneTargets } from './zone-targets.js'
import { createBallisticDefenseRoll, postBallisticOutcome } from '../ballistic-spell-resolution.js'
import { dispatchAttackDefensePrompts } from '../hooks/combat_dialog_handlers.js'
import {
    createConcentrationProvenance,
    requiresConcentration,
} from '../../effects/concentration-lifecycle.js'

const FLAG_SCOPE = 'Ilaris'
const FLAG_KEY = 'zone'
const DRAFT_FLAG_KEY = 'zoneDraft'
const pendingTurnStartDispatches = new Map()
const pendingRoundStartDispatches = new Map()
const pendingTraversalDispatches = new Map()
const completedTraversalDispatches = new WeakMap()
const completedFlatExhaustionMovements = new WeakMap()
const pendingMovementResistanceDispatches = new Map()
const completedMovementResistanceDispatches = new WeakMap()
const MAX_COMPLETED_MOVEMENT_RESISTANCE_DISPATCHES = 256

function activeGM() {
    const gm = game.users.find((user) => user.active && user.isGM)
    return Boolean(gm?.id && gm.id === game.user.id)
}

function clone(value) {
    return globalThis.foundry?.utils?.deepClone
        ? foundry.utils.deepClone(value)
        : JSON.parse(JSON.stringify(value))
}

function zoneState(region) {
    return region?.flags?.[FLAG_SCOPE]?.[FLAG_KEY] || null
}

function draftState(region) {
    return region?.flags?.[FLAG_SCOPE]?.[DRAFT_FLAG_KEY] || null
}

function applicationId() {
    return globalThis.foundry?.utils?.randomID?.(16) || crypto.randomUUID()
}

function resolveZoneTargetsForSource(region, profile, casterTokenId, updatedToken = null) {
    const excludeTokenId = profile?.targeting?.includeCaster ? '' : casterTokenId || ''
    const targets = resolveZoneTargets(region, {
        excludeTokenId,
        targetFilter: profile?.targetFilter,
    })
    if (!updatedToken?.id || typeof updatedToken.testInsideRegion !== 'function') return targets

    // RegionDocument#tokens can still represent the preceding position during
    // updateToken. TokenDocument#testInsideRegion uses the token source and is
    // the authoritative v14 containment check for that one changed token.
    const withoutUpdatedToken = targets.filter((target) => target.tokenId !== updatedToken.id)
    if (
        updatedToken.id === excludeTokenId ||
        !updatedToken.testInsideRegion(region) ||
        !isZoneTargetEligible(updatedToken, profile?.targetFilter)
    )
        return withoutUpdatedToken
    const target = selectedTargetForToken(updatedToken)
    return target ? [...withoutUpdatedToken, target] : withoutUpdatedToken
}

function isPassiveZone(zone) {
    return zone?.profile?.effectMode === 'passive'
}

function hasTurnStartTrigger(zone) {
    return !isPassiveZone(zone) && zone?.profile?.trigger?.onTurnStart === true
}

function hasRoundStartTrigger(zone) {
    return !isPassiveZone(zone) && zone?.profile?.trigger?.onRoundStart === true
}

function hasTraversalTrigger(zone) {
    return (
        !isPassiveZone(zone) &&
        zone?.profile?.shape === 'rectangle' &&
        zone?.profile?.lifecycle === 'persistent' &&
        zone?.profile?.trigger?.onTraverse === true
    )
}

function hasMovementResistance(zone) {
    return zone?.profile?.movementResistance?.enabled === true
}

function isAdministrablePersistentZone(zone) {
    const durationType = zone?.durationType || zone?.profile?.duration?.type
    return Boolean(
        zone?.applicationId &&
        zone?.spellUuid &&
        zone?.profile?.lifecycle === 'persistent' &&
        (durationType === 'sceneRounds' || durationType === 'infinite'),
    )
}

function isTeleportAction(action) {
    const actions =
        globalThis.CONFIG?.Token?.movement?.actions ||
        globalThis.CONST?.TOKEN_MOVEMENT_ACTIONS ||
        {}
    return actions?.[action]?.teleport === true
}

function serializeTraversalMovement(movement) {
    return {
        id: movement?.id || '',
        origin: movement?.origin || null,
        passed: {
            waypoints: (movement?.passed?.waypoints || []).map(({ x, y, action }) => ({
                x,
                y,
                action,
            })),
        },
    }
}

/** Classify one documented Foundry v14 movement path as a wall traversal attempt. */
export function classifyZoneTraversalMovement(region, token, movement) {
    const waypoints = movement?.passed?.waypoints || []
    if (!region?.id || !token?.id || !movement?.id || !movement?.origin || !waypoints.length)
        return null
    if (waypoints.some((waypoint) => isTeleportAction(waypoint?.action))) return null
    const segments =
        token.segmentizeRegionMovementPath?.(region, [movement.origin, ...waypoints]) || []
    const enter = globalThis.CONST?.REGION_MOVEMENT_SEGMENTS?.ENTER
    const exit = globalThis.CONST?.REGION_MOVEMENT_SEGMENTS?.EXIT
    if (
        !segments.some(
            (segment) =>
                (segment?.type === enter || segment?.type === exit) &&
                !isTeleportAction(segment?.action),
        )
    )
        return null
    return {
        window: [region.id, token.id, movement.id].join(':'),
        entered: segments.some(
            (segment) => segment?.type === enter && !isTeleportAction(segment?.action),
        ),
    }
}

/** Classify normal in/through/out movement for an opt-in Zone resistance. */
export function classifyZoneMovementResistance(region, token, movement) {
    const waypoints = movement?.passed?.waypoints || []
    if (!region?.id || !token?.id || !movement?.id || !movement?.origin || !waypoints.length)
        return null
    if (waypoints.some((waypoint) => isTeleportAction(waypoint?.action))) return null
    const segments =
        token.segmentizeRegionMovementPath?.(region, [movement.origin, ...waypoints]) || []
    const types = globalThis.CONST?.REGION_MOVEMENT_SEGMENTS || {}
    if (
        !segments.some(
            (segment) =>
                [types.MOVE, types.ENTER, types.EXIT].includes(segment?.type) &&
                !isTeleportAction(segment?.action),
        )
    )
        return null
    return {
        window: [region.id, token.id, movement.id].join(':'),
        origin: { x: movement.origin.x, y: movement.origin.y },
    }
}

function invalidPassivePreEffects(preEffects = []) {
    const effects = Array.isArray(preEffects)
        ? preEffects
        : preEffects && typeof preEffects === 'object'
          ? Object.values(preEffects)
          : []
    return effects.some((preEffect) => preEffect?.instant || preEffect?.avoidTest?.enabled)
}

function passiveOwnership(zone, region, target, preEffectIndex) {
    const applicationId = `${zone.applicationId}:${target.tokenId}`
    return {
        regionId: region.id,
        applicationId,
        tokenId: target.tokenId,
        spellUuid: zone.spellUuid,
        preEffectIndex,
    }
}

function selectedTargetForToken(token) {
    if (!token?.actor) return null
    return {
        tokenId: token.id,
        actorId: token.actor.id,
        actorLink: token.actorLink ?? token.document?.actorLink ?? true,
        name: token.actor.name || token.name,
    }
}

function traversalOwnership(traversal) {
    return {
        regionId: traversal.regionId,
        applicationId: traversal.applicationId,
        tokenId: traversal.tokenId,
        spellUuid: traversal.spellUuid,
    }
}

function movementResistanceOwnership(resistance) {
    return traversalOwnership(resistance)
}

function traversalRecipients(actor, token = null) {
    const ownerLevel = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3
    return (game.users || [])
        .filter(
            (user) =>
                user.active &&
                (user.isGM ||
                    actor?.testUserPermission?.(user, ownerLevel) === true ||
                    token?.testUserPermission?.(user, ownerLevel) === true),
        )
        .map((user) => user.id)
}

async function sendTraversalFailureNotice(actor, traversal, token = null) {
    if (!globalThis.ChatMessage?.create) return
    const recipients = traversalRecipients(actor, token)
    await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        ...(recipients.length ? { whisper: recipients } : {}),
        content: await foundry.applications.handlebars.renderTemplate(
            'systems/Ilaris/scripts/combat/zones/templates/traversal-failure-notice.hbs',
            {},
        ),
        flags: {
            ilaris: {
                zoneTraversalFailure: {
                    regionId: traversal.regionId,
                    tokenId: traversal.tokenId,
                },
            },
        },
    })
}

async function sendMovementResistanceFailureNotice(actor, resistance, token = null) {
    if (!globalThis.ChatMessage?.create) return
    const recipients = traversalRecipients(actor, token)
    const { x, y } = resistance.origin || {}
    await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        ...(recipients.length ? { whisper: recipients } : {}),
        content: `<div class="ilaris-zone-movement-failure"><p><strong>Die Bewegung ist misslungen.</strong> Bitte den Token manuell zum Bewegungsursprung (${x}, ${y}) zurücksetzen.</p></div>`,
        flags: {
            ilaris: {
                zoneMovementResistanceFailure: {
                    regionId: resistance.regionId,
                    tokenId: resistance.tokenId,
                    origin: resistance.origin,
                },
            },
        },
    })
}

/** Resolve the table-managed success/failure result of one wall traversal prompt. */
export async function resolveZoneTraversalResistance(targetActor, traversal, success) {
    if (!targetActor || !traversal?.sceneId || !traversal?.regionId) return
    const region = game.scenes?.get?.(traversal.sceneId)?.regions?.get?.(traversal.regionId)
    if (!region) return
    const ownership = traversalOwnership(traversal)
    if (success) {
        await removeZoneTraversalMarkers(targetActor, ownership)
        return
    }
    await upsertZoneTraversalMarker(targetActor, ownership, {
        name: `${traversal.spellName || 'Zone'} – ${traversal.failureMarkerName || 'Durchquerung fehlgeschlagen'}`,
        origin: traversal.casterUuid || '',
    })
    const targetToken = region.parent?.tokens?.get?.(traversal.tokenId) || null
    await sendTraversalFailureNotice(targetActor, traversal, targetToken)
}

/** Resolve one table-managed Zone movement-resistance result without moving a Token. */
export async function resolveZoneMovementResistance(targetActor, resistance, success) {
    if (!targetActor || !resistance?.sceneId || !resistance?.regionId) return
    const region = game.scenes?.get?.(resistance.sceneId)?.regions?.get?.(resistance.regionId)
    if (!region) return
    const ownership = movementResistanceOwnership(resistance)
    if (success) {
        await removeZoneMovementResistanceMarkers(targetActor, ownership)
        return
    }
    await upsertZoneMovementResistanceMarker(targetActor, ownership, {
        name: `${resistance.spellName || 'Zone'} – ${resistance.failureMarkerName || 'Bewegung fehlgeschlagen'}`,
        origin: resistance.casterUuid || '',
        movementOrigin: resistance.origin || {},
    })
    const token = region.parent?.tokens?.get?.(resistance.tokenId) || null
    await sendMovementResistanceFailureNotice(targetActor, resistance, token)
}

function zoneActors() {
    if (Array.isArray(game?.actors)) return game.actors
    return Array.from(game?.actors?.values?.() || [])
}

/** Classify a containment refresh without duplicating entry triggers. */
export function classifyZoneMembership(previousMembership = [], currentTargets = []) {
    const previous = new Set(previousMembership)
    const membership = currentTargets.map((target) => target.tokenId)
    return {
        entered: currentTargets.filter((target) => !previous.has(target.tokenId)),
        membership,
        changed:
            membership.length !== previous.size ||
            membership.some((tokenId) => !previous.has(tokenId)),
    }
}

/** Create an inert, visible Region draft owned by one casting dialog. */
export async function createZoneDraftRegion({ scene, regionData, draftId, ownerUserId, dialogId }) {
    if (
        !activeGM() ||
        !scene ||
        !regionData ||
        !draftId ||
        scene.regions?.has?.(draftId) ||
        !ownerUserId ||
        !dialogId
    )
        return null
    const [draft] = await scene.createEmbeddedDocuments(
        'Region',
        [
            {
                ...regionData,
                _id: draftId,
                name: regionData.name || 'Ilaris Zonenplatzierung',
                flags: {
                    ...(regionData.flags || {}),
                    [FLAG_SCOPE]: {
                        ...(regionData.flags?.[FLAG_SCOPE] || {}),
                        [DRAFT_FLAG_KEY]: { ownerUserId, dialogId, draftId },
                    },
                },
            },
        ],
        { keepId: true },
    )
    return draft || null
}

/** Wait until the GM-created draft is visible to the requesting client. */
export function waitForZoneDraft(scene, draftId, timeoutMs = 10000) {
    if (scene?.regions?.has?.(draftId)) return Promise.resolve(true)
    if (!scene || !draftId) return Promise.resolve(false)
    return new Promise((resolve) => {
        let timer
        const finish = (ready) => {
            clearTimeout(timer)
            Hooks.off('createRegion', onCreate)
            resolve(ready)
        }
        const onCreate = (region) => {
            if (region.id === draftId && region.parent?.id === scene.id) finish(true)
        }
        Hooks.on('createRegion', onCreate)
        timer = setTimeout(() => finish(false), timeoutMs)
        if (scene.regions?.has?.(draftId)) finish(true)
    })
}

/** Use the confirmed Scene geometry for both local and delegated casts. */
export function getZoneDraftRegionData(scene, draftId, ownerUserId, dialogId) {
    const draft = scene?.regions?.get?.(draftId)
    const state = draftState(draft)
    if (
        !state ||
        state.ownerUserId !== ownerUserId ||
        state.dialogId !== dialogId ||
        state.draftId !== draftId
    )
        return null
    const regionData = draft.toObject()
    delete regionData._id
    if (regionData.flags?.[FLAG_SCOPE]) delete regionData.flags[FLAG_SCOPE][DRAFT_FLAG_KEY]
    return regionData
}

/** Delete only the inert draft that belongs to the requesting dialog owner. */
export async function deleteZoneDraftRegion({ scene, draftId, ownerUserId, dialogId = '' }) {
    if (!activeGM() || !scene || !draftId || !ownerUserId) return false
    const matchesRequest = (region) => {
        const state = draftState(region)
        return (
            state?.ownerUserId === ownerUserId &&
            (!dialogId || state.dialogId === dialogId) &&
            (region.id === draftId || state.draftId === draftId)
        )
    }
    const regions = [scene.regions?.get?.(draftId), ...Array.from(scene.regions || [])]
    const draft = regions.find(matchesRequest)
    if (!draft) return false
    await draft.delete()
    return true
}

/** Execute a player-issued inert draft creation request on the active GM client. */
export async function createZoneDraftRegionFromRequest(request, { caster, spell } = {}) {
    if (!activeGM() || !request?.sceneId || !caster || !spell) return null
    const scene = game.scenes.get(request.sceneId)
    if (scene?.id !== canvas.scene?.id) return null
    const token = scene?.tokens?.get?.(request.casterTokenId)
    const renderedToken = canvas.tokens?.get?.(request.casterTokenId)
    if (token?.actor?.uuid !== caster.uuid || !renderedToken) return null
    const context = resolveSpellModificationContext(
        spell,
        request.selectedSpellModificationIds || [],
    )
    if (!context.valid || !context.zone) return null
    const zone = materializeZoneGeometry(context.zone, request.maechtigeMagieQs)
    const shape = request.regionData?.shapes?.[0]
    if (!shape || !Number.isFinite(shape.x) || !Number.isFinite(shape.y)) return null
    const direction = Number(shape.rotation || 0)
    if (!Number.isFinite(direction)) return null
    let placement = { x: shape.x, y: shape.y, direction }
    if (zone.placement?.anchor === 'caster') {
        placement =
            zone.shape === 'circle'
                ? { x: renderedToken.center.x, y: renderedToken.center.y, direction }
                : { ...getCasterBoundaryPoint(renderedToken, direction), direction }
    }
    const rangeBonus = Number(request.rangeBonus || 0)
    if (!Number.isFinite(rangeBonus)) return null
    if (!validateZonePlacement(zone, renderedToken, placement, rangeBonus)) return null
    const regionData = createZoneRegionData(zone, placement)
    return createZoneDraftRegion({ scene, ...request, regionData })
}

/** Execute a player-issued inert draft deletion request on the active GM client. */
export async function deleteZoneDraftRegionFromRequest(request) {
    if (!activeGM() || !request?.sceneId) return false
    const scene = game.scenes.get(request.sceneId)
    return deleteZoneDraftRegion({ scene, ...request })
}

function zoneDialog(state, targets) {
    return {
        actor: state.casterActor,
        item: state.spellItem,
        speaker: ChatMessage.getSpeaker({ actor: state.casterActor }),
        selectedActors: targets,
        maneuverDurationBonus: state.maneuverDurationBonus || 0,
        maechtigeMagieQs: state.maechtigeMagieQs || 0,
    }
}

async function hydrateZoneState(zone) {
    const spellItem = await foundry.utils.fromUuid(zone.spellUuid)
    const casterActor = await foundry.utils.fromUuid(zone.casterUuid)
    if (!spellItem || !casterActor) return null
    return { ...zone, spellItem, casterActor }
}

async function dispatchZoneTrigger(region, trigger, targets) {
    const zone = await hydrateZoneState(zoneState(region))
    if (!zone || !targets.length) return
    await applyPreEffects(
        { success: true },
        zoneDialog(zone, targets),
        zone.armedInputValues || {},
        {
            preEffects: zone.preEffects,
            applicationId: `${zone.applicationId}:${trigger}`,
            concentration: zone.concentration || null,
            spellModificationId: zone.spellModificationId || '',
            zoneRegionId: region.id,
        },
    )
}

/** Resolve the initial hit independently for each occupant captured at cast time. */
export async function dispatchInitialBallisticZone(rollResult, dialog, targets, context) {
    const source = {
        actor: dialog.actor,
        item: dialog.item,
        speaker: dialog.speaker || ChatMessage.getSpeaker({ actor: dialog.actor }),
        maneuverDurationBonus: dialog.maneuverDurationBonus || 0,
        maechtigeMagieQs: dialog.maechtigeMagieQs || 0,
    }
    const castSkill = dialog.getResolvedCastSkill?.() || ''
    const inputs = clone(dialog.armedInputValues || {})
    await dispatchAttackDefensePrompts(rollResult, {
        ...source,
        attackType: 'ranged',
        selectedActors: targets,
        createBallisticTargetRoll: (roll, target) =>
            createBallisticDefenseRoll(roll, target, async ({ defended, resolutionId }) => {
                if (!defended) {
                    await applyPreEffects(roll, source, inputs, {
                        ...context,
                        castSkill,
                        targets: [target],
                        applicationId: resolutionId,
                    })
                }
                await postBallisticOutcome(
                    source,
                    target,
                    defended ? 'wird erfolgreich abgewehrt von' : 'trifft',
                )
            }),
    })
}

async function dispatchZoneTraversal(region, token, attempt) {
    const zone = await hydrateZoneState(zoneState(region))
    const target = selectedTargetForToken(token)
    if (!zone || !target || !isZoneTargetEligible(token, zone.profile?.targetFilter)) return
    if (zone.profile.traversal?.event === 'enter' && !attempt.entered) return
    const applicationId = `${zone.applicationId}:traverse:${attempt.window}`
    const flatExhaustion = zone.profile.traversal?.flatExhaustion
    if (flatExhaustion) {
        const completed = completedFlatExhaustionMovements.get(region) || new Set()
        if (!completed.has(attempt.window)) {
            const points =
                flatExhaustion.points ??
                flatExhaustion.base + flatExhaustion.perMaechtigeQs * (zone.maechtigeMagieQs || 0)
            if (points > 0) {
                const current = Number(token.actor.system?.gesundheit?.erschoepfung) || 0
                await token.actor.update({ 'system.gesundheit.erschoepfung': current + points })
                completed.add(attempt.window)
                completedFlatExhaustionMovements.set(region, completed)
                await ChatMessage.create({
                    speaker: ChatMessage.getSpeaker({ actor: token.actor }),
                    content: await foundry.applications.handlebars.renderTemplate(
                        'systems/Ilaris/scripts/combat/zones/templates/traversal-exhaustion-notice.hbs',
                        { spellName: zone.spellItem.name, targetName: token.actor.name, points },
                    ),
                })
            }
        }
    }
    const unconditionalPreEffects = (zone.preEffects || []).filter(
        (preEffect) => preEffect?.instant === true && !preEffect?.avoidTest?.enabled,
    )
    if (unconditionalPreEffects.length) {
        await applyPreEffects(
            { success: true },
            zoneDialog(zone, [target]),
            zone.armedInputValues || {},
            {
                preEffects: unconditionalPreEffects,
                applicationId,
                concentration: zone.concentration || null,
                spellModificationId: zone.spellModificationId || '',
                zoneRegionId: region.id,
            },
        )
    }
    if (attempt.entered && zone.profile.proximity?.enabled) {
        await applyPreEffects(
            { success: true },
            zoneDialog(zone, [target]),
            zone.armedInputValues || {},
            {
                preEffects: [
                    {
                        baseDuration: 0,
                        instant: true,
                        changes: [],
                        avoidTest: zone.profile.proximity.avoidTest,
                        elementalSideEffectIds: zone.profile.proximity.elementalSideEffectIds,
                    },
                ],
                applicationId: `${zone.applicationId}:proximity:${attempt.window}`,
                zoneRegionId: region.id,
            },
        )
    }
    if (!zone.profile.traversal?.avoidTest || zone.profile.traversal.avoidTest.enabled === false)
        return
    await sendResistPrompt(
        token.actor,
        {
            avoidTest: zone.profile.traversal.avoidTest,
            targetActorId: token.actor.id,
            target,
            traversal: {
                sceneId: region.parent?.id || token.parent?.id || '',
                regionId: region.id,
                tokenId: token.id,
                applicationId: zone.applicationId,
                spellUuid: zone.spellUuid,
                spellName: zone.spellItem.name,
                casterUuid: zone.casterUuid,
                failureMarkerName: zone.profile.traversal.failureMarker?.name || '',
            },
        },
        zone.spellItem.name,
        ChatMessage.getSpeaker({ actor: zone.casterActor }),
    )
}

async function dispatchZoneMovementResistance(region, token, attempt) {
    const zone = await hydrateZoneState(zoneState(region))
    const target = selectedTargetForToken(token)
    if (!zone || !target || !isZoneTargetEligible(token, zone.profile?.targetFilter)) return
    const resistance = zone.profile.movementResistance
    await sendResistPrompt(
        token.actor,
        {
            avoidTest: {
                enabled: true,
                attribut: resistance.attribut,
                fertigkeit: '',
                talent: '',
                resistDifficulty: resistance.resistDifficulty,
            },
            targetActorId: token.actor.id,
            target,
            zoneMovementResistance: {
                sceneId: region.parent?.id || token.parent?.id || '',
                regionId: region.id,
                tokenId: token.id,
                applicationId: zone.applicationId,
                spellUuid: zone.spellUuid,
                spellName: zone.spellItem.name,
                casterUuid: zone.casterUuid,
                failureMarkerName: resistance.failureMarker?.name || '',
                origin: attempt.origin,
            },
        },
        zone.spellItem.name,
        ChatMessage.getSpeaker({ actor: zone.casterActor }),
    )
}

/** Dispatch a traversal attempt only for a processed normal map movement through an eligible wall. */
export async function dispatchPersistentZoneTraversal(token, movement) {
    if (!token?.parent) return
    if (!activeGM()) {
        const hasTraversalZone = Array.from(token.parent.regions || []).some((region) => {
            const zone = zoneState(region)
            return (
                !zone?.initializing &&
                hasTraversalTrigger(zone) &&
                isZoneTargetEligible(token, zone.profile?.targetFilter)
            )
        })
        if (
            hasTraversalZone &&
            movement?.id &&
            movement?.origin &&
            movement?.passed?.waypoints?.length
        )
            game.socket?.emit?.('system.Ilaris', {
                type: 'dispatchZoneTraversal',
                data: {
                    sceneId: token.parent.id,
                    tokenId: token.id,
                    userId: game.user.id,
                    movement: serializeTraversalMovement(movement),
                },
            })
        return
    }
    for (const region of token.parent.regions || []) {
        const zone = zoneState(region)
        if (zone?.initializing || !hasTraversalTrigger(zone)) continue
        const attempt = classifyZoneTraversalMovement(region, token, movement)
        if (!attempt) continue
        if (zone.profile.traversal?.event === 'enter' && !attempt.entered) continue
        if (completedTraversalDispatches.get(region)?.has(attempt.window)) continue
        const pending = pendingTraversalDispatches.get(attempt.window)
        if (pending) {
            await pending
            continue
        }
        const dispatch = dispatchZoneTraversal(region, token, attempt)
        pendingTraversalDispatches.set(attempt.window, dispatch)
        try {
            await dispatch
            const completed = completedTraversalDispatches.get(region) || new Set()
            completed.add(attempt.window)
            completedTraversalDispatches.set(region, completed)
        } finally {
            if (pendingTraversalDispatches.get(attempt.window) === dispatch)
                pendingTraversalDispatches.delete(attempt.window)
        }
    }
}

/** Dispatch one opt-in movement resistance for MOVE, ENTER, or EXIT segments. */
export async function dispatchPersistentZoneMovementResistance(token, movement) {
    if (!token?.parent) return
    if (!activeGM()) {
        const eligible = Array.from(token.parent.regions || []).some((region) => {
            const zone = zoneState(region)
            return (
                hasMovementResistance(zone) &&
                isZoneTargetEligible(token, zone.profile?.targetFilter)
            )
        })
        if (eligible && movement?.id && movement?.origin && movement?.passed?.waypoints?.length)
            game.socket?.emit?.('system.Ilaris', {
                type: 'dispatchZoneMovementResistance',
                data: {
                    sceneId: token.parent.id,
                    tokenId: token.id,
                    userId: game.user.id,
                    movement: serializeTraversalMovement(movement),
                },
            })
        return
    }
    for (const region of token.parent.regions || []) {
        const zone = zoneState(region)
        if (zone?.initializing || !hasMovementResistance(zone)) continue
        const attempt = classifyZoneMovementResistance(region, token, movement)
        if (!attempt) continue
        if (completedMovementResistanceDispatches.get(region)?.has(attempt.window)) continue
        const pending = pendingMovementResistanceDispatches.get(attempt.window)
        if (pending) {
            await pending
            continue
        }
        const dispatch = dispatchZoneMovementResistance(region, token, attempt)
        pendingMovementResistanceDispatches.set(attempt.window, dispatch)
        try {
            await dispatch
            const completed = completedMovementResistanceDispatches.get(region) || new Set()
            completed.add(attempt.window)
            if (completed.size > MAX_COMPLETED_MOVEMENT_RESISTANCE_DISPATCHES)
                completed.delete(completed.values().next().value)
            completedMovementResistanceDispatches.set(region, completed)
        } finally {
            if (pendingMovementResistanceDispatches.get(attempt.window) === dispatch)
                pendingMovementResistanceDispatches.delete(attempt.window)
        }
    }
}

/** Execute a player-issued normal movement traversal request on the active GM client. */
export async function dispatchPersistentZoneTraversalFromRequest(request) {
    if (!activeGM() || !request?.sceneId || !request?.tokenId || !request?.userId) return
    const scene = game.scenes?.get?.(request.sceneId)
    const token = scene?.tokens?.get?.(request.tokenId)
    const user = game.users?.get?.(request.userId)
    const ownerLevel = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3
    if (!token || !user || token.testUserPermission?.(user, ownerLevel) !== true) return
    await dispatchPersistentZoneTraversal(token, request.movement)
}

/** Execute a player-issued normal movement resistance request on the active GM client. */
export async function dispatchPersistentZoneMovementResistanceFromRequest(request) {
    if (!activeGM() || !request?.sceneId || !request?.tokenId || !request?.userId) return
    const scene = game.scenes?.get?.(request.sceneId)
    const token = scene?.tokens?.get?.(request.tokenId)
    const user = game.users?.get?.(request.userId)
    const ownerLevel = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3
    if (!token || !user || token.testUserPermission?.(user, ownerLevel) !== true) return
    await dispatchPersistentZoneMovementResistance(token, request.movement)
}

function resolveDestinationToken(combat, updateData = {}) {
    const turn = Number(updateData.turn)
    if (!Number.isInteger(turn) || turn < 0) return null
    const combatant = combat?.turns?.[turn]
    const tokenId = combatant?.tokenId || combatant?.token?.id || ''
    if (!tokenId) return null
    return combat?.scene?.tokens?.get?.(tokenId) || null
}

function turnStartWindow(combat, updateData, region, token) {
    return [combat?.id || '', updateData?.round, updateData?.turn, region.id, token.id].join(':')
}

function roundStartWindow(combat, updateData, region) {
    return [combat?.id || '', updateData?.round, region.id].join(':')
}

/** Dispatch one eligible persistent Zone for all current targets at a forward combat round. */
export async function dispatchPersistentZoneRoundStart(
    combat,
    updateData = {},
    updateOptions = {},
) {
    if (!activeGM() || !(Number(updateOptions?.direction) > 0)) return
    const scene = combat?.scene
    if (!scene) return

    for (const region of scene.regions || []) {
        const zone = zoneState(region)
        if (zone?.initializing || !hasRoundStartTrigger(zone)) continue

        const window = roundStartWindow(combat, updateData, region)
        if (zone.lastRoundStartWindow === window) continue
        const key = `${region.id}:${window}`
        const pending = pendingRoundStartDispatches.get(key)
        if (pending) {
            await pending
            continue
        }

        const dispatch = (async () => {
            // Claim even an empty Region window. A Token entering afterwards
            // waits for the next round instead of receiving a retroactive tick.
            await region.update({
                [`flags.${FLAG_SCOPE}.${FLAG_KEY}.lastRoundStartWindow`]: window,
            })
            const targets = resolveZoneTargetsForSource(region, zone.profile, zone.casterTokenId)
            if (targets.length) await dispatchZoneTrigger(region, `roundStart:${window}`, targets)
        })()
        pendingRoundStartDispatches.set(key, dispatch)
        try {
            await dispatch
        } finally {
            if (pendingRoundStartDispatches.get(key) === dispatch)
                pendingRoundStartDispatches.delete(key)
        }
    }
}

/** Dispatch one eligible persistent Zone for the combatant entering a forward turn. */
export async function dispatchPersistentZoneTurnStart(combat, updateData = {}, updateOptions = {}) {
    if (!activeGM() || !(Number(updateOptions?.direction) > 0)) return
    const scene = combat?.scene
    const token = resolveDestinationToken(combat, updateData)
    if (!scene || !token) return

    for (const region of scene.regions || []) {
        const zone = zoneState(region)
        if (zone?.initializing || !hasTurnStartTrigger(zone)) continue
        const targets = resolveZoneTargetsForSource(region, zone.profile, zone.casterTokenId)
        const target = targets.find((entry) => entry.tokenId === token.id)
        if (!target) continue

        const window = turnStartWindow(combat, updateData, region, token)
        if (zone.lastTurnStartWindow === window) continue
        const key = `${region.id}:${window}`
        const pending = pendingTurnStartDispatches.get(key)
        if (pending) {
            await pending
            continue
        }

        const dispatch = (async () => {
            // Persist before dispatch. The in-flight map above coalesces an
            // immediate duplicate hook while Foundry applies this update.
            await region.update({ [`flags.${FLAG_SCOPE}.${FLAG_KEY}.lastTurnStartWindow`]: window })
            await dispatchZoneTrigger(region, `turnStart:${window}`, [target])
        })()
        pendingTurnStartDispatches.set(key, dispatch)
        try {
            await dispatch
        } finally {
            if (pendingTurnStartDispatches.get(key) === dispatch)
                pendingTurnStartDispatches.delete(key)
        }
    }
}

/** Apply a Region-owned, non-expiring effect to each contained Token exactly once. */
async function applyPassiveZoneEffects(region, targets) {
    const zone = await hydrateZoneState(zoneState(region))
    if (!zone || !targets.length || invalidPassivePreEffects(zone.preEffects)) return
    await applyPreEffects(
        { success: true },
        zoneDialog(zone, targets),
        zone.armedInputValues || {},
        {
            preEffects: zone.preEffects,
            spellModificationId: zone.spellModificationId || '',
            zoneRegionId: region.id,
            passiveZone: { regionId: region.id, applicationId: zone.applicationId },
            concentration: zone.concentration || null,
        },
    )
}

async function removePassiveEffectsForTarget(region, zone, target, actor = null) {
    const targetActor = actor || target?.actor
    if (!targetActor || !target?.tokenId) return
    for (const [preEffectIndex] of (zone.preEffects || []).entries())
        await removePassiveZoneEffects(
            targetActor,
            passiveOwnership(zone, region, target, preEffectIndex),
        )
}

/** Remove every passive application owned by this Region without touching another cast or manual effect. */
export async function cleanupPassiveZoneEffects(region, token = null) {
    const zone = zoneState(region)
    if (!isPassiveZone(zone)) return
    const targets = new Map()
    for (const contained of region.tokens || []) {
        const target = selectedTargetForToken(contained)
        if (target) targets.set(target.tokenId, { target, actor: contained.actor })
    }
    if (token) {
        const target = selectedTargetForToken(token)
        if (target) targets.set(target.tokenId, { target, actor: token.actor })
    }
    for (const tokenId of zone.membership || []) {
        const tokenDocument = region.parent?.tokens?.get?.(tokenId)
        const target = selectedTargetForToken(tokenDocument)
        if (target) targets.set(target.tokenId, { target, actor: tokenDocument.actor })
    }
    for (const { target, actor } of targets.values())
        await removePassiveEffectsForTarget(region, zone, target, actor)

    // Linked Actors may no longer have a Scene Token when a Region is deleted.
    // The matcher remains narrow enough to make this safe for all world Actors.
    for (const actor of zoneActors()) {
        for (const [preEffectIndex] of (zone.preEffects || []).entries()) {
            const effects = Array.isArray(actor.effects)
                ? actor.effects
                : Array.from(actor.effects?.values?.() || [])
            const tokenIds = new Set(
                effects
                    .filter((effect) => effect?.flags?.ilaris?.zoneRegionId === region.id)
                    .map((effect) => effect?.flags?.ilaris?.targetTokenId)
                    .filter(Boolean),
            )
            for (const tokenId of tokenIds)
                await removePassiveZoneEffects(
                    actor,
                    passiveOwnership(zone, region, { tokenId }, preEffectIndex),
                )
        }
    }
}

/** Remove all neutral traversal markers owned by an expiring or deleted wall Region. */
export async function cleanupZoneTraversalMarkers(region) {
    const zone = zoneState(region)
    if (!hasTraversalTrigger(zone)) return
    for (const actor of zoneActors())
        await removeZoneTraversalMarkersForRegion(actor, {
            regionId: region.id,
            applicationId: zone.applicationId,
            spellUuid: zone.spellUuid,
        })
}

/** Remove all neutral movement markers owned by an expiring or deleted Zone. */
export async function cleanupZoneMovementResistanceMarkers(region) {
    const zone = zoneState(region)
    if (!hasMovementResistance(zone)) return
    for (const actor of zoneActors())
        await removeZoneMovementResistanceMarkersForRegion(actor, {
            regionId: region.id,
            applicationId: zone.applicationId,
            spellUuid: zone.spellUuid,
        })
}

/** Create the persistent Region only after its originating cast has succeeded. */
export async function createPersistentZone({
    scene,
    regionData,
    dialog,
    zone,
    preEffects,
    concentration = null,
    ballisticRoll = null,
}) {
    if (!activeGM() || !scene || !regionData || !zone?.duration) return null
    const resolvedZone = resolvePersistentZoneDuration(zone, dialog?.actor)
    if (!resolvedZone) {
        globalThis.ui?.notifications?.error(
            'Die Dauerquelle der Zone konnte nicht aufgelöst werden.',
        )
        return null
    }
    zone = resolvedZone
    concentration ??= requiresConcentration(dialog?.item)
        ? createConcentrationProvenance(dialog?.actor)
        : null
    if (zone.effectMode === 'passive' && invalidPassivePreEffects(preEffects)) {
        ui?.notifications?.error(
            'Passive Zonen dÃ¼rfen keine Sofort- oder Widerstands-Pre-Effects enthalten.',
        )
        return null
    }
    const state = {
        applicationId: applicationId(),
        spellUuid: dialog.item.uuid,
        casterUuid: dialog.actor.uuid,
        ...(concentration ? { concentration } : {}),
        casterTokenId: dialog.zoneCasterTokenId || '',
        spellModificationId: dialog.getSelectedSpellModificationId?.() || '',
        profile: clone(zone),
        preEffects: clone(preEffects || []),
        armedInputValues: clone(dialog.armedInputValues || {}),
        maneuverDurationBonus: dialog.maneuverDurationBonus || 0,
        maechtigeMagieQs: dialog.maechtigeMagieQs || 0,
        durationType: zone.lifecycle === 'persistent' ? 'sceneRounds' : '',
        remaining: zone.duration.remaining,
        originalValue: zone.duration.originalValue,
        membership: [],
        // Region creation may refresh token containment before initial
        // membership is persisted. Ignore that transient update so the
        // explicit creation trigger remains the sole initial application.
        initializing: true,
    }
    const [region] = await scene.createEmbeddedDocuments('Region', [
        {
            ...regionData,
            name: dialog.item.name || regionData.name,
            flags: {
                ...(regionData.flags || {}),
                [FLAG_SCOPE]: {
                    ...(regionData.flags?.[FLAG_SCOPE] || {}),
                    [FLAG_KEY]: state,
                },
            },
        },
    ])
    if (!region) return null

    const occupants = resolveZoneTargetsForSource(region, zone, state.casterTokenId)
    state.membership = occupants.map((target) => target.tokenId)
    await region.update({
        [`flags.${FLAG_SCOPE}.${FLAG_KEY}.membership`]: state.membership,
        [`flags.${FLAG_SCOPE}.${FLAG_KEY}.initializing`]: false,
    })
    if (zone.trigger?.triggerOnCreate !== false) {
        if (zone.effectMode === 'passive') await applyPassiveZoneEffects(region, occupants)
        else if (ballisticRoll) {
            await dispatchInitialBallisticZone(
                ballisticRoll,
                dialog,
                occupants.map((target) => ({
                    ...target,
                    sceneId: scene.id,
                })),
                {
                    preEffects: state.preEffects,
                    spellModificationId: state.spellModificationId,
                    castMessageId: dialog.castMessageId,
                    concentration,
                    zoneRegionId: region.id,
                },
            )
        } else await dispatchZoneTrigger(region, 'create', occupants)
    }
    return region
}

/** Execute a player-issued persistent zone request on the active GM client. */
export async function createPersistentZoneFromRequest(
    request,
    { caster, spell, owner, castMessage } = {},
) {
    if (!activeGM() || !request?.sceneId || !caster || !spell || !owner) return null
    const scene = game.scenes.get(request.sceneId)
    if (!scene) return null
    if (request.casterActorUuid !== caster.uuid || request.spellUuid !== spell.uuid) return null
    const regionData = getZoneDraftRegionData(
        scene,
        request.draftRegionId,
        owner.id,
        request.dialogId,
    )
    if (!regionData) return null
    const token = scene.tokens?.get?.(request.casterTokenId)
    if (token?.actor?.uuid !== caster.uuid) return null
    const context = resolveSpellModificationContext(
        spell,
        request.selectedSpellModificationIds || [],
    )
    if (!context.valid || context.zone?.lifecycle !== 'persistent') return null
    const zone = resolvePersistentZoneDuration(
        materializeZoneGeometry(context.zone, request.maechtigeMagieQs),
        caster,
    )
    if (
        !zone ||
        !foundry.utils.equals(zone, request.zone) ||
        !foundry.utils.equals(context.preEffects, request.preEffects)
    )
        return null
    const concentration =
        request.concentration?.casterUuid === caster.uuid ? request.concentration : null
    const cast = castMessage?.flags?.Ilaris?.spellCast
    const roll = castMessage?.rolls?.[0] || { total: cast?.attackTotal }
    if (context.profile.ballistic?.enabled && !Number.isFinite(roll.total)) return null
    const region = await createPersistentZone({
        scene,
        regionData,
        zone,
        preEffects: context.preEffects,
        concentration,
        ballisticRoll: context.profile.ballistic?.enabled
            ? { success: true, roll, crit: cast?.crit, fumble: cast?.fumble }
            : null,
        dialog: {
            item: spell,
            actor: caster,
            castMessageId: request.castMessageId,
            getResolvedCastSkill: () => cast?.castSkill || '',
            zoneCasterTokenId: request.casterTokenId,
            armedInputValues: request.armedInputValues,
            maneuverDurationBonus: request.maneuverDurationBonus,
            maechtigeMagieQs: request.maechtigeMagieQs,
            getSelectedSpellModificationId: () => context.selectedForms.at(-1)?.id || '',
        },
    })
    if (region && request.draftRegionId)
        await deleteZoneDraftRegion({
            scene,
            draftId: request.draftRegionId,
            ownerUserId: owner.id,
            dialogId: request.dialogId,
        })
    return region
}

/** Resolve an instant zone after a successful cast without persisting it. */
export async function resolveInstantZoneTargets(regionData, { zone, casterTokenId = '' } = {}) {
    const region = new CONFIG.Region.documentClass(regionData, { parent: canvas.scene })
    return resolveZoneTargetsForSource(region, zone, casterTokenId)
}

/** Recalculate membership following a token update and dispatch entry/re-entry once. */
export async function updatePersistentZoneMembership(scene, updatedToken = null) {
    if (!activeGM() || !scene) return
    for (const region of scene.regions) {
        const zone = zoneState(region)
        if (zone?.initializing) continue
        if (!isPassiveZone(zone) && !zone?.profile?.trigger?.onEnter) continue
        const current = resolveZoneTargetsForSource(
            region,
            zone.profile,
            zone.casterTokenId,
            updatedToken,
        )
        const membershipUpdate = classifyZoneMembership(zone.membership || [], current)
        const { entered, membership } = membershipUpdate
        if (isPassiveZone(zone)) {
            const currentIds = new Set(membership)
            const left = (zone.membership || []).filter((tokenId) => !currentIds.has(tokenId))
            for (const tokenId of left) {
                const token = scene.tokens?.get?.(tokenId)
                const target = selectedTargetForToken(token)
                if (target) {
                    await removePassiveEffectsForTarget(region, zone, target, token.actor)
                    await removeZoneMovementResistanceMarkers(token.actor, {
                        regionId: region.id,
                        applicationId: zone.applicationId,
                        tokenId,
                        spellUuid: zone.spellUuid,
                    })
                }
            }
            if (entered.length) await applyPassiveZoneEffects(region, entered)
        } else if (entered.length) await dispatchZoneTrigger(region, 'enter', entered)
        if (membershipUpdate.changed)
            await region.update({ [`flags.${FLAG_SCOPE}.${FLAG_KEY}.membership`]: membership })
    }
}

/** Decrement every persistent zone on the combat scene exactly once per forward round. */
export async function reducePersistentZoneDurations(combat, updateOptions = {}) {
    if (!activeGM() || updateOptions.direction === -1) return
    const scene = combat?.scene
    if (!scene) return
    for (const region of scene.regions) {
        const zone = zoneState(region)
        if ((zone?.durationType || zone?.profile?.duration?.type) !== 'sceneRounds') continue
        const remaining = Number(zone.remaining) - 1
        if (remaining <= 0) {
            await cleanupPassiveZoneEffects(region)
            await cleanupZoneTraversalMarkers(region)
            await cleanupZoneMovementResistanceMarkers(region)
            await region.delete()
        } else await region.update({ [`flags.${FLAG_SCOPE}.${FLAG_KEY}.remaining`]: remaining })
    }
}

/** Keep periodic ticks ahead of scene-round expiry without changing turn-start dispatch. */
export async function runPersistentZoneRoundLifecycle(combat, updateData = {}, updateOptions = {}) {
    await dispatchPersistentZoneRoundStart(combat, updateData, updateOptions)
    await reducePersistentZoneDurations(combat, updateOptions)
}

/** Recreate only missing passive effects for the active Scene after canvas setup. */
export async function reconcilePersistentPassiveZones(scene) {
    if (!activeGM() || !scene) return
    for (const region of scene.regions || []) {
        const zone = zoneState(region)
        if (!isPassiveZone(zone) || zone.initializing) continue
        const current = resolveZoneTargetsForSource(region, zone.profile, zone.casterTokenId)
        await applyPassiveZoneEffects(region, current)
        const membership = current.map((target) => target.tokenId)
        if (
            membership.length !== (zone.membership || []).length ||
            membership.some((tokenId) => !(zone.membership || []).includes(tokenId))
        )
            await region.update({ [`flags.${FLAG_SCOPE}.${FLAG_KEY}.membership`]: membership })
    }
}

/**
 * Repair persisted Zone membership without dispatching any gameplay trigger.
 * This is intentionally distinct from updatePersistentZoneMembership, whose
 * enter-path is correct for live movement but unsafe for GM maintenance.
 */
export async function reconcileZoneAdministration(scene) {
    if (!activeGM() || !scene) return
    for (const region of scene.regions || []) {
        const zone = zoneState(region)
        if (!isAdministrablePersistentZone(zone) || zone.initializing) continue
        const current = resolveZoneTargetsForSource(region, zone.profile, zone.casterTokenId)
        const membership = current.map((target) => target.tokenId)
        if (isPassiveZone(zone)) {
            const currentIds = new Set(membership)
            for (const tokenId of zone.membership || []) {
                if (currentIds.has(tokenId)) continue
                const token = scene.tokens?.get?.(tokenId)
                const target = selectedTargetForToken(token)
                if (target) await removePassiveEffectsForTarget(region, zone, target, token.actor)
            }
            await applyPassiveZoneEffects(region, current)
        }
        if (
            membership.length !== (zone.membership || []).length ||
            membership.some((tokenId) => !(zone.membership || []).includes(tokenId))
        )
            await region.update({ [`flags.${FLAG_SCOPE}.${FLAG_KEY}.membership`]: membership })
    }
}

/** Use Foundry's native cell coverage display for previously placed Ilaris Zones. */
export async function reconcileZoneCoverage(scene) {
    if (!activeGM() || !scene) return
    for (const region of scene.regions || []) {
        if (!zoneState(region) && !draftState(region)) continue
        if (region.highlightMode === 'coverage') continue
        await region.update({ highlightMode: 'coverage' })
    }
}

export function registerZoneLifecycleHooks() {
    if (globalThis.window?._ilarisZoneLifecycleRegistered) return
    window._ilarisZoneLifecycleRegistered = true
    Hooks.on('updateToken', (token) => updatePersistentZoneMembership(token.parent, token))
    Hooks.on('deleteToken', async (token) => {
        for (const region of token.parent?.regions || []) {
            await cleanupPassiveZoneEffects(region, token)
            const zone = zoneState(region)
            if (hasMovementResistance(zone))
                await removeZoneMovementResistanceMarkers(token.actor, {
                    regionId: region.id,
                    applicationId: zone.applicationId,
                    tokenId: token.id,
                    spellUuid: zone.spellUuid,
                })
        }
        await updatePersistentZoneMembership(token.parent)
    })
    Hooks.on('deleteRegion', async (region) => {
        await cleanupPassiveZoneEffects(region)
        await cleanupZoneTraversalMarkers(region)
        await cleanupZoneMovementResistanceMarkers(region)
    })
    Hooks.on('moveToken', async (token, movement) => {
        await dispatchPersistentZoneTraversal(token, movement)
        await dispatchPersistentZoneMovementResistance(token, movement)
    })
    Hooks.on('canvasReady', () => reconcilePersistentPassiveZones(canvas?.scene))
    Hooks.on('canvasReady', () => reconcileZoneCoverage(canvas?.scene))
    Hooks.on('combatRound', (combat, updateData, updateOptions) =>
        runPersistentZoneRoundLifecycle(combat, updateData, updateOptions),
    )
    Hooks.on('combatTurn', (combat, updateData, updateOptions) =>
        dispatchPersistentZoneTurnStart(combat, updateData, updateOptions),
    )
    Hooks.on('combatRound', (combat, updateData, updateOptions) =>
        dispatchPersistentZoneTurnStart(combat, updateData, updateOptions),
    )
}
