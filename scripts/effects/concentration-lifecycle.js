import { openSkillDialog } from '../skills/skills-api.js'
import {
    buildFertigkeitProbeDialogOptions,
    getOwnedSkillTalents,
} from '../dice/skill-dialog-options.js'
import { getConditionSources, removeConditionSource } from './status-conditions.js'
import { detonateSpellSphere, isSpellSphereAuthority } from './pre-effects/spell-spheres.js'

const FLAG_SCOPE = 'ilaris'
const CONCENTRATION_FLAG = 'concentration'
const interruptionInFlight = new Map()
const disturbanceRequestsSeen = new Set()

function entries(collection) {
    if (Array.isArray(collection)) return collection
    if (collection?.contents) return collection.contents
    return Array.from(collection?.values?.() || collection || [])
}

function isSameApplication(provenance, casterUuid, applicationId) {
    return provenance?.casterUuid === casterUuid && provenance?.applicationId === applicationId
}

function artifactProvenance(document) {
    return document?.flags?.[FLAG_SCOPE]?.[CONCENTRATION_FLAG] || null
}

function zoneProvenance(region) {
    return region?.flags?.Ilaris?.zone?.[CONCENTRATION_FLAG] || null
}

function allActors() {
    const actors = new Set(entries(game?.actors))
    for (const scene of entries(game?.scenes)) {
        for (const token of entries(scene?.tokens)) {
            if (token?.actor) actors.add(token.actor)
        }
    }
    return [...actors]
}

function matchingIds(documents, casterUuid, applicationId) {
    return entries(documents)
        .filter((document) =>
            isSameApplication(artifactProvenance(document), casterUuid, applicationId),
        )
        .map((document) => document.id)
        .filter(Boolean)
}

function matchingApplicationIds(casterUuid, { excludeSpentSphereApplications = false } = {}) {
    const ids = new Set()
    const spentSphereIds = new Set()
    const collect = (provenance) => {
        if (provenance?.casterUuid === casterUuid && provenance.applicationId)
            ids.add(provenance.applicationId)
    }
    for (const actor of allActors()) {
        const sphere = actor.flags?.ilaris?.spellSphere
        if (sphere) {
            const provenance = artifactProvenance(actor)
            collect(provenance)
            if (
                excludeSpentSphereApplications &&
                sphere.spent &&
                provenance?.casterUuid === casterUuid
            )
                spentSphereIds.add(provenance.applicationId)
        }
        for (const effect of entries(actor?.effects)) collect(artifactProvenance(effect))
        for (const effect of entries(actor?.effects))
            for (const source of getConditionSources(effect)) collect(source?.concentration)
        for (const item of entries(actor?.items)) {
            collect(artifactProvenance(item))
            for (const effect of entries(item?.effects)) collect(artifactProvenance(effect))
        }
    }
    for (const scene of entries(game?.scenes)) {
        for (const token of entries(scene?.tokens)) collect(artifactProvenance(token))
        for (const region of entries(scene?.regions)) collect(zoneProvenance(region))
    }
    // The spent flag is set before blast damage. Its Token and marker stay until the blast resolves.
    return [...ids].filter((id) => !spentSphereIds.has(id))
}

/** Create the immutable provenance shared by all artifacts of one concentrated cast. */
export function createConcentrationProvenance(caster, applicationId = '') {
    const casterUuid = caster?.uuid || ''
    if (!casterUuid) return null
    return {
        casterUuid,
        applicationId:
            applicationId ||
            globalThis.foundry?.utils?.randomID?.(16) ||
            globalThis.crypto?.randomUUID?.(),
    }
}

/** Return whether an Item's complete application requires concentration. */
export function requiresConcentration(item) {
    return item?.system?.requiresConcentration === true
}

/**
 * Remove every artifact carrying one exact concentration provenance.
 * Repeating the call is harmless because only documents still present are deleted.
 */
export async function interruptConcentration({ casterUuid, applicationId } = {}) {
    if (!casterUuid || !applicationId) return

    const hasSphere = entries(game?.actors).some(
        (actor) =>
            actor.flags?.ilaris?.spellSphere &&
            isSameApplication(artifactProvenance(actor), casterUuid, applicationId),
    )
    if (hasSphere && game.user && !isSpellSphereAuthority()) {
        const caster = await fromUuid(casterUuid)
        if (
            !caster?.uuid ||
            (!game.user.isGM &&
                !caster.testUserPermission?.(
                    game.user,
                    globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3,
                ))
        )
            return false
        await caster.update({
            'flags.ilaris.concentrationInterruptionRequest': {
                applicationId,
                requestId: foundry.utils.randomID(),
            },
        })
        return true
    }

    const key = `${casterUuid}:${applicationId}`
    if (interruptionInFlight.has(key)) return interruptionInFlight.get(key)
    const operation = Promise.resolve()
        .then(() => interruptConcentrationAsGM(casterUuid, applicationId))
        .finally(() => interruptionInFlight.delete(key))
    interruptionInFlight.set(key, operation)
    return operation
}

async function interruptConcentrationAsGM(casterUuid, applicationId) {
    const spheres = entries(game?.actors).filter(
        (actor) =>
            actor.flags?.ilaris?.spellSphere &&
            isSameApplication(artifactProvenance(actor), casterUuid, applicationId),
    )
    let detonationError
    for (const sphere of spheres) {
        try {
            await detonateSpellSphere({ sphereActorId: sphere.id, userId: game.user.id })
        } catch (error) {
            detonationError ??= error
        }
    }

    for (const actor of allActors()) {
        const effectIds = matchingIds(actor?.effects, casterUuid, applicationId)
        if (effectIds.length) await actor.deleteEmbeddedDocuments('ActiveEffect', effectIds)

        for (const effect of entries(actor?.effects)) {
            for (const source of getConditionSources(effect)) {
                if (isSameApplication(source?.concentration, casterUuid, applicationId))
                    await removeConditionSource(actor, effect, source.id)
            }
        }

        for (const item of entries(actor?.items)) {
            const itemEffectIds = matchingIds(item?.effects, casterUuid, applicationId)
            if (itemEffectIds.length)
                await item.deleteEmbeddedDocuments('ActiveEffect', itemEffectIds)
        }

        const itemIds = matchingIds(actor?.items, casterUuid, applicationId)
        if (itemIds.length) await actor.deleteEmbeddedDocuments('Item', itemIds)
    }

    for (const scene of entries(game?.scenes)) {
        const tokenIds = matchingIds(scene?.tokens, casterUuid, applicationId)
        if (tokenIds.length) await scene.deleteEmbeddedDocuments('Token', tokenIds)

        const regions = entries(scene?.regions).filter((region) =>
            isSameApplication(zoneProvenance(region), casterUuid, applicationId),
        )
        await Promise.all(regions.map((region) => region.delete()))
    }

    // A Token removed before the interruption cannot trigger deleteToken's
    // normal sphere-Actor cleanup. Clear that remaining world Actor here.
    for (const sphere of spheres) {
        const state = sphere.flags?.ilaris?.spellSphere
        const token = game.scenes?.get?.(state?.sceneId)?.tokens?.get?.(state?.tokenId)
        if (!token && game.actors?.get?.(sphere.id)) await sphere.delete()
    }
    if (detonationError) throw detonationError
    return true
}

/** End every active concentrated application belonging to one caster. */
export async function interruptCasterConcentration(caster) {
    const casterUuid = caster?.uuid || ''
    if (!casterUuid) return
    await Promise.all(
        matchingApplicationIds(casterUuid).map((applicationId) =>
            interruptConcentration({ casterUuid, applicationId }),
        ),
    )
}

/**
 * Open the caster-owned Willenskraft disturbance check after a positive damage event.
 * Damage itself never ends concentration; only this check's failed outcome does.
 */
export async function requestConcentrationDisturbance(
    caster,
    newlyInflictedWounds,
    applicationIds = null,
    selectionOverride = undefined,
    unavailableCheckName = '',
) {
    const wounds = Math.max(0, Math.floor(Number(newlyInflictedWounds) || 0))
    if (!caster?.uuid) return null

    applicationIds ||= matchingApplicationIds(caster.uuid, { excludeSpentSphereApplications: true })
    if (!applicationIds.length) return null

    const skills = caster.profan?.fertigkeiten || caster.system?.profan?.fertigkeiten || []
    const selection =
        selectionOverride ?? game.settings?.get?.('Ilaris', 'defaultConcentrationCheck') ?? ''
    let checkName = 'Willenskraft'
    let resolvedSkillIndex = -1
    let initialTalent = ''
    let configuredTalentOwned = false
    if (unavailableCheckName) {
        checkName = unavailableCheckName
    } else if (selection) {
        let document
        try {
            if (typeof selection === 'string' && selection.startsWith('Compendium.'))
                document = await fromUuid(selection)
        } catch (_error) {
            // Unavailable compendium entries use the manual fallback.
        }
        checkName = document?.name || `Nicht verfügbare Auswahl (${selection})`
        if (document?.name && ['fertigkeit', 'talent'].includes(document.type)) {
            const skillName =
                document.type === 'talent' ? document.system?.fertigkeit : document.name
            if (typeof skillName === 'string' && skillName.trim()) {
                const matches = skills.flatMap((skill, index) =>
                    skill?.name === skillName ? [index] : [],
                )
                if (
                    matches.length === 1 &&
                    skills[matches[0]]?.system &&
                    Number.isFinite(skills[matches[0]].system.pw)
                ) {
                    resolvedSkillIndex = matches[0]
                    if (document.type === 'talent') {
                        const prepared = (skills[resolvedSkillIndex].system?.talente || []).filter(
                            (talent) => talent.name === document.name,
                        )
                        const embedded = entries(caster.items).filter(
                            (item) =>
                                item.type === 'talent' &&
                                item.name === document.name &&
                                item.system?.fertigkeit === skillName,
                        )
                        if (prepared.length > 1 || embedded.length > 1) resolvedSkillIndex = -1
                        else {
                            initialTalent = document.name
                            configuredTalentOwned = getOwnedSkillTalents(
                                caster,
                                skills[resolvedSkillIndex],
                            ).some((talent) => talent.name === document.name)
                            if (
                                configuredTalentOwned &&
                                !Number.isFinite(skills[resolvedSkillIndex].system.pwt)
                            )
                                resolvedSkillIndex = -1
                        }
                    }
                }
            }
        }
    } else {
        const talentKey = skills.findIndex((skill) =>
            (skill?.system?.talente || []).some((talent) => talent?.name === 'Willenskraft'),
        )
        const legacyKey = skills.findIndex((skill) => skill?.name === 'Willenskraft')
        resolvedSkillIndex = talentKey >= 0 ? talentKey : legacyKey
        if (talentKey >= 0) initialTalent = 'Willenskraft'
    }
    const skill = skills[resolvedSkillIndex]
    if (!skill) {
        if (!game.user?.isGM) {
            const activeGM = entries(game.users).find((user) => user.active && user.isGM)
            if (!activeGM) {
                ui.notifications.warn(
                    `${checkName} ist nicht verfügbar. Ohne aktive Spielleitung wurde die Konzentrationsprobe nicht gewürfelt; sie muss manuell abgewickelt werden.`,
                )
                return null
            }
            if (
                !caster.testUserPermission?.(
                    game.user,
                    globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3,
                )
            ) {
                ui.notifications.warn(
                    'Die Konzentrationsprobe wurde nicht gewürfelt: Die Berechtigung für den Akteur fehlt. Bitte die Spielleitung um manuelle Abwicklung.',
                )
                return null
            }
            const requestId = foundry.utils.randomID(16)
            try {
                await caster.update({
                    [`flags.ilaris.concentrationDisturbanceRequests.${requestId}`]: {
                        wounds,
                        applicationIds,
                        selection,
                        unavailableCheckName: checkName,
                    },
                })
            } catch (error) {
                console.error('Ilaris | Konzentrationsprobe konnte nicht angefordert werden', error)
                ui.notifications.warn(
                    'Die Konzentrationsprobe wurde nicht gewürfelt und muss manuell abgewickelt werden.',
                )
                return null
            }
            ui.notifications.warn(
                `${checkName} ist nicht verfügbar. Die Spielleitung wurde um einen Probenwert gebeten.`,
            )
            return null
        }
        const content = await foundry.applications.handlebars.renderTemplate(
            'systems/Ilaris/scripts/effects/templates/concentration-fallback.hbs',
            { actorName: caster.name || 'Der Akteur', checkName },
        )
        const result = await foundry.applications.api.DialogV2.input({
            window: { title: 'Konzentrationsprobe: Probenwert' },
            content,
            ok: { label: 'Probe öffnen' },
            rejectClose: false,
        })
        if (result?.pw == null || result.pw === '' || !Number.isInteger(Number(result.pw))) {
            ui.notifications.warn(
                'Die Konzentrationsprobe wurde nicht gewürfelt und muss manuell abgewickelt werden.',
            )
            return null
        }
        const difficulty = 16 + 4 * wounds
        const dialog = await openSkillDialog(caster, {
            probeType: 'simple',
            fertigkeitName: checkName,
            pw: Number(result.pw),
            success_val: difficulty,
            resistAgainst: 'Konzentration',
        })
        if (!dialog) return null
        dialog._concentrationDisturbanceContext = {
            casterUuid: caster.uuid,
            applicationIds,
            difficulty,
            ...(selection ? { selection, checkName } : {}),
        }
        return dialog
    }

    const difficulty = 16 + 4 * wounds
    const options = buildFertigkeitProbeDialogOptions(skill.id, skill)
    const talents = (skill.system?.talente || []).map((talent) => ({
        name: talent.name,
        owned: true,
    }))
    if (selection && initialTalent && !talents.some((talent) => talent.name === initialTalent))
        talents.push({ name: initialTalent, owned: configuredTalentOwned })
    const dialog = await openSkillDialog(caster, {
        ...options,
        talentOptions: talents,
        initialTalent,
        ...(selection && !initialTalent ? { initialTalentKey: '-2' } : {}),
        success_val: difficulty,
        resistAgainst: 'Konzentration',
    })
    if (!dialog) return null
    dialog._concentrationDisturbanceContext = {
        casterUuid: caster.uuid,
        applicationIds,
        difficulty,
        ...(selection ? { selection, checkName } : {}),
    }
    return dialog
}

/** Register ordinary-skill interruption and the exempt disturbance resolution. */
export function registerConcentrationLifecycle() {
    if (globalThis.window?._ilarisConcentrationLifecycleRegistered) return
    window._ilarisConcentrationLifecycleRegistered = true
    Hooks.on('updateActor', async (actor, changed, _options, userId) => {
        if (!isSpellSphereAuthority()) return false
        const request =
            foundry.utils.getProperty?.(changed, 'flags.ilaris.concentrationInterruptionRequest') ||
            changed?.['flags.ilaris.concentrationInterruptionRequest']
        if (!request?.applicationId || !request?.requestId || !actor?.uuid) return false
        const user = game.users.get(userId)
        if (
            !user ||
            (!user.isGM &&
                !actor.testUserPermission?.(
                    user,
                    globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3,
                ))
        )
            return false
        if (!matchingApplicationIds(actor.uuid).includes(request.applicationId)) return false
        try {
            return await interruptConcentration({
                casterUuid: actor.uuid,
                applicationId: request.applicationId,
            })
        } finally {
            if (
                actor.flags?.ilaris?.concentrationInterruptionRequest?.requestId ===
                request.requestId
            )
                await actor.update({ 'flags.ilaris.concentrationInterruptionRequest': null })
        }
    })
    Hooks.on('updateActor', async (actor, changed, _options, userId) => {
        if (!isSpellSphereAuthority() || !actor?.uuid) return
        const user = game.users.get(userId)
        if (
            !user ||
            (!user.isGM &&
                actor.testUserPermission?.(
                    user,
                    globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3,
                ) !== true)
        )
            return
        const prefix = 'flags.ilaris.concentrationDisturbanceRequests'
        const requests = foundry.utils.getProperty?.(changed, prefix) || changed?.[prefix] || {}
        const flatRequests = Object.fromEntries(
            Object.entries(changed || {})
                .filter(([key]) => key.startsWith(`${prefix}.`))
                .map(([key, value]) => [key.slice(prefix.length + 1), value]),
        )
        await Promise.all(
            Object.entries({ ...requests, ...flatRequests }).map(async ([requestId, request]) => {
                if (
                    !/^[A-Za-z0-9]+$/.test(requestId) ||
                    !Number.isInteger(request?.wounds) ||
                    request.wounds < 0 ||
                    !Array.isArray(request.applicationIds)
                )
                    return
                const key = `${actor.uuid}:${requestId}`
                if (disturbanceRequestsSeen.has(key)) return
                disturbanceRequestsSeen.add(key)
                const activeIds = matchingApplicationIds(actor.uuid, {
                    excludeSpentSphereApplications: true,
                })
                const relevantIds = request.applicationIds.filter((id) => activeIds.includes(id))
                await actor.update({ [`${prefix}.-=${requestId}`]: null })
                if (relevantIds.length)
                    await requestConcentrationDisturbance(
                        actor,
                        request.wounds,
                        relevantIds,
                        typeof request.selection === 'string' ? request.selection : undefined,
                        typeof request.unavailableCheckName === 'string'
                            ? request.unavailableCheckName
                            : '',
                    )
            }),
        )
    })
    Hooks.on('Ilaris.postSkillRoll', async (dialog, payload) => {
        const disturbance = dialog?._concentrationDisturbanceContext
        if (disturbance) {
            delete dialog._concentrationDisturbanceContext
            if (payload?.rollResult?.success) return
            await Promise.all(
                (disturbance.applicationIds || []).map((applicationId) =>
                    interruptConcentration({
                        casterUuid: disturbance.casterUuid,
                        applicationId,
                    }),
                ),
            )
            return
        }
        await interruptCasterConcentration(dialog?.actor)
    })
}
