import { createZoneRegionData } from '../../combat/zones/zone-region-adapter.js'
import { findSummonPlacement, findSummonerToken } from './summoned-creatures.js'
import { submitGMSpellRequest } from '../../combat/gm-spell-requests.js'
import { sphereGridDistance } from '../../combat/zones/sphere-grid.js'

const detonationsInFlight = new Map()
const cleanupsInFlight = new Set()

function entries(collection) {
    return Array.from(collection?.values?.() || collection || [])
}

function activeGM() {
    const firstActiveGM = entries(game.users).find((user) => user.isGM && user.active)
    return Boolean(firstActiveGM?.id === game.user.id)
}

export function isSpellSphereAuthority() {
    return activeGM()
}

/** Foundry supplies the authenticated updater's userId to updateActor. */
export function registerSpellSphereDetonation() {
    Hooks.on('updateActor', (actor, changed, _options, userId) => {
        const requested =
            foundry.utils.getProperty(changed, 'flags.ilaris.spellSphere.detonationRequestId') ||
            changed['flags.ilaris.spellSphere.detonationRequestId']
        if (!requested || !actor?.flags?.ilaris?.spellSphere) return
        return detonateSpellSphere({ sphereActorId: actor.id, userId })
    })
}

/** The rule removes the lowest die for each complete Schritt from the centre. */
export function damageAtDistance(dice, distance, profile) {
    return retainedDiceAtDistance(dice, distance, profile).reduce((sum, die) => sum + die, 0)
}

/** Return the dice retained by the distance rule, in ascending blast-roll order. */
export function retainedDiceAtDistance(dice, distance, profile) {
    const step = Number(profile?.stepDistance)
    if (!Array.isArray(dice) || !Number.isFinite(step) || step <= 0 || distance < 0) return []
    const removed = Math.floor(distance / step)
    return dice
        .map(Number)
        .filter(Number.isFinite)
        .sort((left, right) => left - right)
        .slice(removed)
}

export function sphereTargets(tokens, center, pixelsPerSchritt, radius) {
    if (!Number.isFinite(pixelsPerSchritt) || pixelsPerSchritt <= 0) return []
    return entries(tokens)
        .filter((token) => token.actor && typeof token.getCenterPoint === 'function')
        .map((token) => {
            const point = token.getCenterPoint()
            return {
                token,
                point,
                distance: Math.hypot(point.x - center.x, point.y - center.y) / pixelsPerSchritt,
            }
        })
        .filter(({ distance }) => distance < radius)
}

/** Resolve gridded targets using native containment and occupied-space distances. */
export function sphereGridTargets(tokens, sphereToken, region, grid, radius) {
    const origins = sphereToken.getOccupiedGridSpaceOffsets()
    return entries(tokens)
        .filter(
            (target) =>
                target.id !== sphereToken.id && target.actor && target.testInsideRegion(region),
        )
        .map((target) => ({
            token: target,
            distance: sphereGridDistance(grid, origins, target.getOccupiedGridSpaceOffsets()),
        }))
        .filter(({ distance }) => distance < radius)
}

function hasDetonationPermission(sphere, caster, user) {
    const state = sphere?.flags?.ilaris?.spellSphere
    return Boolean(
        state?.casterUuid &&
        state.casterUuid === caster?.uuid &&
        user &&
        (user.isGM ||
            caster.testUserPermission?.(
                user,
                globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3,
            )),
    )
}

export function mayDetonateSphere(sphere, caster, user) {
    return (
        !sphere?.flags?.ilaris?.spellSphere?.spent && hasDetonationPermission(sphere, caster, user)
    )
}

function sphereForApplication(casterUuid, applicationId) {
    return entries(game.actors).find((actor) => {
        const state = actor.flags?.ilaris?.spellSphere
        return state?.casterUuid === casterUuid && state?.applicationId === applicationId
    })
}

export function resolveRequestedCasterToken(scene, caster, tokenId) {
    const token = scene?.tokens?.get?.(tokenId)
    return token?.actor?.uuid === caster?.uuid ? token : null
}

/** Called only after a successful cast; the GM owns world-Actor/Scene creation. */
export async function createSpellSphereFromPreEffect({
    caster,
    spellItem,
    preEffect,
    preEffectIndex = 0,
    maechtigeQs = 0,
    applicationId = foundry.utils.randomID(),
    concentration = null,
    castMessageId = '',
    casterTokenId = '',
}) {
    if (!caster?.uuid || !spellItem?.uuid || preEffect?.spellSphere?.enabled !== true) return null
    if (!activeGM()) {
        await submitGMSpellRequest(caster, 'createSpellSphere', {
            casterUuid: caster.uuid,
            spellUuid: spellItem.uuid,
            sceneId: canvas.scene?.id,
            preEffectIndex,
            maechtigeQs,
            applicationId,
            castMessageId,
            casterTokenId: casterTokenId || findSummonerToken(canvas.scene, caster)?.id || '',
        })
        return null
    }
    if (sphereForApplication(caster.uuid, applicationId)) return null
    const scene = canvas.scene
    const casterToken = casterTokenId
        ? resolveRequestedCasterToken(scene, caster, casterTokenId)
        : findSummonerToken(scene, caster)
    if (!scene || !casterToken) {
        ui.notifications?.warn(
            'Für die Kugel wird ein eindeutig zugeordneter Zauber-Token benötigt.',
        )
        return null
    }

    const profile = foundry.utils.deepClone(preEffect.spellSphere)
    if (
        !Number.isInteger(Number(profile.baseDice)) ||
        Number(profile.baseDice) < 1 ||
        !Number.isFinite(Number(profile.stepDistance)) ||
        Number(profile.stepDistance) <= 0 ||
        !profile.damageType
    ) {
        ui.notifications?.error('Das Kugelprofil des Zaubers ist unvollständig.')
        return null
    }
    const diceCount = Math.max(
        1,
        Math.floor(Number(profile.baseDice) + Number(profile.dicePerQs || 0) * maechtigeQs),
    )
    const provenance = concentration || null
    const state = {
        casterUuid: caster.uuid,
        spellUuid: spellItem.uuid,
        spellName: spellItem.name,
        applicationId,
        preEffectIndex,
        profile,
        diceCount,
        spent: false,
    }
    const owners = Object.fromEntries(
        Object.entries(caster.ownership || {}).filter(
            ([id, level]) => id !== 'default' && level >= 3,
        ),
    )
    const sphere = await Actor.implementation.create({
        name: `${spellItem.name} – Kugel`,
        type: 'kreatur',
        img: spellItem.img,
        ownership: { default: 0, ...owners },
        items: [
            {
                name: 'Detonieren',
                type: 'info',
                system: { text: 'Die Kugel explodiert an ihrer aktuellen Position.' },
            },
        ],
        flags: {
            ilaris: { spellSphere: state, ...(provenance ? { concentration: provenance } : {}) },
        },
    })
    try {
        const sourceToken = await sphere.getTokenDocument({ actorLink: true })
        const placement = findSummonPlacement({
            scene,
            casterToken,
            summonedToken: sourceToken,
            gridSize: canvas.grid.size,
        })
        if (!placement) throw new Error('Kein freier Platz für die Kugel.')
        const tokenData = sourceToken.toObject()
        delete tokenData._id
        Object.assign(tokenData, placement, { actorId: sphere.id, actorLink: true })
        tokenData.flags ??= {}
        tokenData.flags.ilaris = {
            ...(tokenData.flags.ilaris || {}),
            spellSphere: { actorId: sphere.id, applicationId },
            ...(provenance ? { concentration: provenance } : {}),
        }
        const [token] = await scene.createEmbeddedDocuments('Token', [tokenData])
        if (!token) throw new Error('Kugel-Token konnte nicht erstellt werden.')
        await sphere.update({
            'flags.ilaris.spellSphere.tokenId': token.id,
            'flags.ilaris.spellSphere.sceneId': scene.id,
        })
        if (Number(profile.durationTurns) > 0) {
            await caster.createEmbeddedDocuments('ActiveEffect', [
                {
                    name: spellItem.name,
                    origin: caster.uuid,
                    duration: {},
                    changes: [],
                    system: {
                        ilarisTiming: {
                            durationType: 'ownerTurns',
                            expiresOn: 'turnEnd',
                            remaining: Number(profile.durationTurns),
                            originalValue: Number(profile.durationTurns),
                        },
                    },
                    flags: {
                        ilaris: {
                            sourceType: 'spellSphereMarker',
                            summonedSceneUuid: scene.uuid,
                            summonedTokenId: token.id,
                            ...(provenance ? { concentration: provenance } : {}),
                        },
                    },
                },
            ])
        }
        sphere.sheet?.render(true)
        return token
    } catch (error) {
        const tokenId = sphere.flags?.ilaris?.spellSphere?.tokenId
        if (tokenId) await scene.deleteEmbeddedDocuments('Token', [tokenId])
        await sphere.delete()
        ui.notifications?.error('Die Ignisphaero-Kugel konnte nicht platziert werden.')
        console.error('Ilaris | Failed to create spell sphere:', error)
        return null
    }
}

export async function createSpellSphereFromRequest(request, { caster, spell } = {}) {
    if (!activeGM() || !request?.applicationId || canvas.scene?.id !== request.sceneId) return null
    if (request.casterUuid !== caster?.uuid || request.spellUuid !== spell?.uuid) return null
    if (!resolveRequestedCasterToken(canvas.scene, caster, request.casterTokenId)) return null
    const preEffect = spell.system?.preEffects?.[request.preEffectIndex]
    if (preEffect?.spellSphere?.enabled !== true) return null
    return createSpellSphereFromPreEffect({
        caster,
        spellItem: spell,
        preEffect,
        preEffectIndex: request.preEffectIndex,
        maechtigeQs: Number(request.maechtigeQs) || 0,
        applicationId: request.applicationId,
        casterTokenId: request.casterTokenId,
        concentration: spell.system?.requiresConcentration
            ? { casterUuid: caster.uuid, applicationId: request.applicationId }
            : null,
    })
}

/** Resolve one explosion on the GM client and consume the sphere even on damage failure. */
export async function detonateSpellSphere({ sphereActorId, userId }) {
    return requestSpellSphereDetonation(sphereActorId, userId, true)
}

async function requestSpellSphereDetonation(sphereActorId, userId, allowRetry) {
    if (!activeGM() || !sphereActorId || !userId) return false
    const pending = detonationsInFlight.get(sphereActorId)
    if (pending) {
        const sphere = game.actors.get(sphereActorId)
        const casterUuid = sphere?.flags?.ilaris?.spellSphere?.casterUuid
        const caster = casterUuid ? await fromUuid(casterUuid) : null
        if (!hasDetonationPermission(sphere, caster, game.users.get(userId))) return false
        const result = await pending
        // An unauthorized request can enter the lock before its caster
        // permission check. An authorized joiner gets one fresh try after
        // that rejected operation releases the lock.
        if (!result && allowRetry) return requestSpellSphereDetonation(sphereActorId, userId, false)
        return result
    }
    if (cleanupsInFlight.has(sphereActorId)) return false
    // Register the operation before resolving the caster so manual and timer
    // requests cannot both pass validation and start separate explosions.
    const operation = Promise.resolve()
        .then(() => resolveSpellSphereDetonation(sphereActorId, userId))
        .finally(() => detonationsInFlight.delete(sphereActorId))
    detonationsInFlight.set(sphereActorId, operation)
    return operation
}

async function resolveSpellSphereDetonation(sphereActorId, userId) {
    const sphere = game.actors.get(sphereActorId)
    const state = sphere?.flags?.ilaris?.spellSphere
    const caster = state?.casterUuid ? await fromUuid(state.casterUuid) : null
    const user = game.users.get(userId)
    if (!mayDetonateSphere(sphere, caster, user)) return false
    const scene = game.scenes.get(state.sceneId)
    const token = scene?.tokens?.get(state.tokenId)
    if (!token || token.actorId !== sphere.id) return false
    try {
        await sphere.update({ 'flags.ilaris.spellSphere.spent': true })
        const profile = state.profile
        const step = Number(profile.stepDistance)
        const radius = state.diceCount * step
        const center = token.getCenterPoint()
        // An instant blast only needs v14 Region geometry. Persisting it would
        // schedule membership updates for a Token that is deleted immediately.
        const region = new CONFIG.Region.documentClass(
            createZoneRegionData({ shape: 'circle', distance: radius }, center, {
                grid: scene.grid,
            }),
            { parent: scene },
        )
        const pixelsPerSchritt = scene.grid
            ? scene.grid.size / scene.grid.distance
            : canvas.dimensions.distancePixels
        let targets
        if (scene.grid?.isGridless === false) {
            targets = sphereGridTargets(scene.tokens, token, region, scene.grid, radius)
        } else {
            targets = sphereTargets(scene.tokens, center, pixelsPerSchritt, radius).filter(
                ({ token: target, point }) =>
                    target.id !== token.id &&
                    region.testPoint({ ...point, elevation: target.elevation || 0 }),
            )
        }
        const roll = await new Roll(`${state.diceCount}d6`).evaluate()
        const dice = roll.dice.flatMap((die) =>
            die.results.filter((result) => result.active).map((result) => result.result),
        )
        const { _applyDamageDirectly } =
            await import('../../combat/dialogs/shared-dialog-helpers.js')
        const speaker = ChatMessage.getSpeaker({ actor: caster })
        for (const target of targets) {
            const retainedDice = retainedDiceAtDistance(dice, target.distance, profile)
            const damage = retainedDice.reduce((sum, die) => sum + die, 0)
            if (damage > 0)
                await _applyDamageDirectly(
                    target.token.actor,
                    damage,
                    profile.damageType,
                    false,
                    speaker,
                    {
                        sourceName: state.spellName || sphere.name || 'Zauberkugel',
                        damageRoll: {
                            retainedDice: retainedDice.length,
                            totalDice: dice.length,
                        },
                    },
                )
        }
        return true
    } finally {
        if (scene.tokens?.get(state.tokenId))
            await scene.deleteEmbeddedDocuments('Token', [state.tokenId])
        if (game.actors.get(sphereActorId)) await sphere.delete()
        const markerIds = entries(caster?.effects)
            .filter(
                (effect) =>
                    effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                    effect.flags?.ilaris?.summonedTokenId === state.tokenId,
            )
            .map((effect) => effect.id)
        if (markerIds.length) await caster.deleteEmbeddedDocuments('ActiveEffect', markerIds)
    }
}

export async function cleanupSpellSphereActor(token) {
    if (!activeGM()) return
    const actorId = token?.flags?.ilaris?.spellSphere?.actorId
    const sphere = game.actors?.get?.(actorId)
    if (
        !sphere?.flags?.ilaris?.spellSphere ||
        detonationsInFlight.has(actorId) ||
        cleanupsInFlight.has(actorId)
    )
        return
    cleanupsInFlight.add(actorId)
    try {
        const state = sphere.flags.ilaris.spellSphere
        const caster = state.casterUuid ? await fromUuid(state.casterUuid) : null
        const markerIds = entries(caster?.effects)
            .filter(
                (effect) =>
                    effect.flags?.ilaris?.sourceType === 'spellSphereMarker' &&
                    effect.flags?.ilaris?.summonedTokenId === token.id,
            )
            .map((effect) => effect.id)
        if (markerIds.length) await caster.deleteEmbeddedDocuments('ActiveEffect', markerIds)
        await sphere.delete()
    } finally {
        cleanupsInFlight.delete(actorId)
    }
}
