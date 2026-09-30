import { openSkillDialog } from '../skills/skills-api.js'
import { getConditionSources, removeConditionSource } from './status-conditions.js'

const FLAG_SCOPE = 'ilaris'
const CONCENTRATION_FLAG = 'concentration'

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

function matchingApplicationIds(casterUuid) {
    const ids = new Set()
    const collect = (provenance) => {
        if (provenance?.casterUuid === casterUuid && provenance.applicationId)
            ids.add(provenance.applicationId)
    }
    for (const actor of allActors()) {
        if (actor.flags?.ilaris?.spellSphere) collect(artifactProvenance(actor))
        for (const effect of entries(actor?.effects)) collect(artifactProvenance(effect))
        for (const effect of entries(actor?.effects))
            for (const source of getConditionSources(effect)) collect(source?.concentration)
        for (const item of entries(actor?.items)) collect(artifactProvenance(item))
    }
    for (const scene of entries(game?.scenes)) {
        for (const token of entries(scene?.tokens)) collect(artifactProvenance(token))
        for (const region of entries(scene?.regions)) collect(zoneProvenance(region))
    }
    return [...ids]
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

    for (const actor of allActors()) {
        const effectIds = matchingIds(actor?.effects, casterUuid, applicationId)
        if (effectIds.length) await actor.deleteEmbeddedDocuments('ActiveEffect', effectIds)

        for (const effect of entries(actor?.effects)) {
            for (const source of getConditionSources(effect)) {
                if (isSameApplication(source?.concentration, casterUuid, applicationId))
                    await removeConditionSource(actor, effect, source.id)
            }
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
 * Open the caster-owned Willenskraft disturbance check after newly suffered wounds.
 * Damage itself never ends concentration; only this check's failed outcome does.
 */
export async function requestConcentrationDisturbance(caster, newlyInflictedWounds) {
    const wounds = Math.max(0, Math.floor(Number(newlyInflictedWounds) || 0))
    if (!wounds || !caster?.uuid) return null

    const applicationIds = matchingApplicationIds(caster.uuid)
    if (!applicationIds.length) return null

    const skills = caster.profan?.fertigkeiten || caster.system?.profan?.fertigkeiten || []
    const fertigkeitKey = skills.findIndex((skill) =>
        (skill?.system?.talente || []).some((talent) => talent?.name === 'Willenskraft'),
    )
    const legacySkillKey = skills.findIndex((skill) => skill?.name === 'Willenskraft')
    const resolvedSkillKey = fertigkeitKey >= 0 ? fertigkeitKey : legacySkillKey
    const skill = skills[resolvedSkillKey]
    if (!skill) {
        ui?.notifications?.warn(
            `${caster.name || 'Der Akteur'} kann keine Konzentrationsprobe ablegen: Willenskraft fehlt.`,
        )
        return null
    }

    const difficulty = 16 + 4 * wounds
    const dialog = await openSkillDialog(caster, {
        probeType: 'fertigkeit',
        fertigkeitKey: resolvedSkillKey,
        fertigkeitName: skill.name || 'Willenskraft',
        pw: skill.system?.pw || 0,
        talentList: Object.fromEntries(
            (skill.system?.talente || []).map((talent, index) => [index, talent.name]),
        ),
        initialTalent: (skill.system?.talente || []).some(
            (talent) => talent?.name === 'Willenskraft',
        )
            ? 'Willenskraft'
            : '',
        success_val: difficulty,
        resistAgainst: 'Konzentration',
        attributeTargets: [
            skill.system?.attribut_0 || 'MU',
            skill.system?.attribut_1 || 'KL',
            skill.system?.attribut_2 || 'IN',
        ],
    })
    if (!dialog) return null
    dialog._concentrationDisturbanceContext = {
        casterUuid: caster.uuid,
        applicationIds,
        difficulty,
    }
    return dialog
}

/** Register ordinary-skill interruption and the exempt disturbance resolution. */
export function registerConcentrationLifecycle() {
    if (globalThis.window?._ilarisConcentrationLifecycleRegistered) return
    window._ilarisConcentrationLifecycleRegistered = true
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
