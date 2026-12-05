import {
    getDamageTypeBehavior,
    resolveDotDamageType,
    resolveTargetActorForDamage,
} from '../../combat/dialogs/shared-dialog-helpers.js'
import { resolveNoDamageElementalCheck } from '../elemental-side-effects.js'
import { IlarisGameSettingNames } from '../../settings/configure-game-settings.model.js'
import { sendResistPrompt } from './resist-handler.js'
import {
    IlarisSupernaturalStackingMode,
    targetFromMainAttributePath,
} from '../utils/ilaris-modifier-constants.js'
import { materializeArmedCombat } from './armed-combat-effects.js'
import { summonItemFromPreEffect } from './summoned-items.js'
import { summonCreatureFromPreEffect } from './summoned-creatures.js'
import { createSpellSphereFromPreEffect } from './spell-spheres.js'
import { applyWeaponEnchantment } from './weapon-enchantments.js'
import { createItemTargetEffects } from './item-target-effects.js'
import { addConditionSource } from '../status-conditions.js'
import { isPassiveZoneEffect } from '../zone-effect-ownership.js'
import { createConcentrationProvenance, requiresConcentration } from '../concentration-lifecycle.js'

const pendingPassiveZoneCreations = new Map()

/** Normalize Foundry v14 ObjectField data to a real array. */
export function toArray(val) {
    if (Array.isArray(val)) return val
    if (val && typeof val === 'object') return Object.values(val)
    return []
}

/** Remove only duplicates inherited by damage in this same Pre-Effect payload. */
export function getIndependentSideEffectIds(preEffect) {
    const inherited = new Set(
        toArray(preEffect?.changes)
            .filter((change) => change?.key === 'system.gesundheit.wunden')
            .map((change) => getDamageTypeBehavior(change.damageType)?.elementalSideEffect)
            .filter(Boolean),
    )
    return [...new Set(toArray(preEffect?.elementalSideEffectIds))].filter(
        (id) => !inherited.has(id),
    )
}

function getSupernaturalEffectStackingMode() {
    try {
        return (
            game.settings.get('Ilaris', IlarisGameSettingNames.supernaturalEffectStacking) ||
            IlarisSupernaturalStackingMode.Ilaris
        )
    } catch (_error) {
        return IlarisSupernaturalStackingMode.Ilaris
    }
}

function getActorEffects(targetActor) {
    if (Array.isArray(targetActor?.effects)) return targetActor.effects
    return Array.from(targetActor?.effects?.values?.() || [])
}

function passiveZoneCreationKey(targetActor, ownership) {
    return [
        targetActor?.uuid || targetActor?.id || '',
        ownership.regionId,
        ownership.applicationId,
        ownership.tokenId,
        ownership.spellUuid,
        ownership.preEffectIndex,
    ].join(':')
}

function getActorItems(targetActor) {
    if (Array.isArray(targetActor?.items)) return targetActor.items
    return Array.from(targetActor?.items?.values?.() || [])
}

function getSelectedWeaponSlot(armedInputValues) {
    const selector = armedInputValues?.selector
    if (selector === 'Hauptwaffe') return 'hauptwaffe'
    if (selector === 'Nebenwaffe') return 'nebenwaffe'
    return ''
}

function isOwnerLocalPreEffect(preEffect) {
    return Boolean(
        preEffect?.itemTarget?.enabled ||
        preEffect?.summonItem?.enabled ||
        preEffect?.summonItem?.sourceUuid ||
        preEffect?.summonCreature?.enabled ||
        preEffect?.spellSphere?.enabled,
    )
}

/** Apply the bounded non-effect maneuver operations after a pre-effect resolves. */
export async function applyPreEffectOperation(targetActor, preEffect, armedInputValues = {}) {
    if (preEffect?.operation !== 'deselectEquippedWeapon') return

    const slot = getSelectedWeaponSlot(armedInputValues)
    if (!slot) {
        ui?.notifications?.warn('Entwaffnen benötigt die Auswahl Hauptwaffe oder Nebenwaffe.')
        return
    }

    const weapon = getActorItems(targetActor).find(
        (item) =>
            (item.type === 'nahkampfwaffe' || item.type === 'fernkampfwaffe') &&
            item.system?.[slot],
    )
    if (!weapon) {
        ui?.notifications?.warn(
            `${targetActor.name} führt keine Waffe als ${slot === 'hauptwaffe' ? 'Hauptwaffe' : 'Nebenwaffe'}.`,
        )
        return
    }
    await weapon.update({ [`system.${slot}`]: false })
}

function matchesPreviousSpellApplication(effect, spellUuid, applicationId) {
    const flags = effect?.flags?.ilaris
    return (
        flags?.sourceType === 'uebernatuerlich' &&
        flags.spellUuid === spellUuid &&
        flags.applicationId !== applicationId
    )
}

async function replacePreviousSpellApplication(targetActor, spellUuid, applicationId) {
    if (getSupernaturalEffectStackingMode() !== IlarisSupernaturalStackingMode.Foundry) return

    const ids = getActorEffects(targetActor)
        .filter((effect) => matchesPreviousSpellApplication(effect, spellUuid, applicationId))
        .map((effect) => effect.id)
        .filter(Boolean)
    if (ids.length) await targetActor.deleteEmbeddedDocuments('ActiveEffect', ids)
}

/** Materialize amplified magic/liturgy values when an ActiveEffect is created. */
export function materializePreEffectValue(change, maechtigeQs, field = 'value') {
    let value = change?.[field] || '0'
    if (change?.amplifiedByMaechtigeMagie && maechtigeQs > 0 && change?.maechtigBonus) {
        const interval = Math.max(1, Math.floor(Number(change.maechtigEvery) || 1))
        const applications = Math.floor(maechtigeQs / interval)
        const bonus =
            change.maechtigBonus.startsWith('+') || change.maechtigBonus.startsWith('-')
                ? change.maechtigBonus
                : `+${change.maechtigBonus}`
        value = `${value}${bonus.repeat(applications)}`
    }
    return value
}

function materializeIlarisModifier(modifier, maechtigeQs, armedInputValues = {}) {
    const operation = modifier.operation || 'add'
    const stepped =
        operation === 'multiply' &&
        modifier.amplifiedByMaechtigeMagie &&
        modifier.maechtigIncrement !== undefined &&
        modifier.maechtigIncrement !== null &&
        modifier.maechtigIncrement !== ''
    let baseValue = stepped
        ? String(modifier.value ?? '')
        : materializePreEffectValue(modifier, maechtigeQs)
    if (stepped) {
        const baseFactor = Number(baseValue)
        const increment = Number(modifier.maechtigIncrement)
        const every = Number(modifier.maechtigEvery)
        const hasMaximum =
            modifier.maechtigMaxFactor !== undefined &&
            modifier.maechtigMaxFactor !== null &&
            modifier.maechtigMaxFactor !== ''
        const maximum = hasMaximum ? Number(modifier.maechtigMaxFactor) : Infinity
        if (
            !Number.isFinite(baseFactor) ||
            baseFactor <= 0 ||
            !Number.isFinite(increment) ||
            increment <= 0 ||
            !Number.isInteger(every) ||
            every <= 0 ||
            (hasMaximum && (!Number.isFinite(maximum) || maximum < baseFactor))
        ) {
            throw new TypeError(
                'Gestufte Multiplikatoren benötigen positive Faktoren und eine gültige QS-Stufe.',
            )
        }
        const steps = Math.floor(Math.max(0, Number(maechtigeQs) || 0) / every)
        const factor = Math.min(maximum, baseFactor + steps * increment)
        if (!Number.isFinite(factor) || factor <= 0) {
            throw new TypeError('Der gestufte Multiplikator muss endlich und größer als 0 sein.')
        }
        baseValue = String(factor)
    } else if (operation === 'multiply' && modifier.amplifiedByMaechtigeMagie && maechtigeQs > 0) {
        const factor = Number(modifier.maechtigFactor)
        if (!Number.isFinite(factor) || factor <= 0) {
            throw new TypeError('Multiplikative Mächtigkeitsfaktoren müssen größer als 0 sein.')
        }
        const interval = Math.max(1, Math.floor(Number(modifier.maechtigEvery) || 1))
        baseValue = String(Number(baseValue) * factor ** Math.floor(maechtigeQs / interval))
    }
    const numericInput = Number(armedInputValues.inputValue)
    const value =
        operation !== 'multiply' && modifier.scaleWithInput && Number.isFinite(numericInput)
            ? String(Number(baseValue) * numericInput)
            : baseValue
    return {
        operation,
        phase: modifier.phase || 'roll',
        target: modifier.target || 'probe',
        value,
        comparisonValue:
            modifier.comparisonValue === undefined || modifier.comparisonValue === ''
                ? ''
                : materializePreEffectValue(modifier, maechtigeQs, 'comparisonValue'),
        selector: modifier.selector || {},
    }
}

function getEffectPayload(preEffect, maechtigeQs, armedInputValues = {}) {
    const changes = []
    const dotDamageTypes = []
    const ilarisModifiers = toArray(preEffect.ilarisModifiers).map((modifier) =>
        materializeIlarisModifier(modifier, maechtigeQs, armedInputValues),
    )

    for (const change of toArray(preEffect.changes)) {
        const target = targetFromMainAttributePath(change.key)
        if (target) {
            if (change.type && change.type !== 'add') {
                throw new TypeError('Direct attribute changes must be additive.')
            }
            ilarisModifiers.push({
                phase: 'roll',
                target,
                value: materializePreEffectValue(change, maechtigeQs),
                comparisonValue: '',
                selector: {},
            })
            continue
        }
        const materializedValue = materializePreEffectValue(change, maechtigeQs)
        changes.push({
            key: change.key || '',
            ...(change.type === 'dot' ? { type: 'dot' } : {}),
            mode:
                change.type === 'custom'
                    ? 10
                    : change.type === 'multiply'
                      ? 4
                      : change.type === 'override'
                        ? 1
                        : 2,
            value: materializedValue,
            priority: change.priority || null,
        })
        if (change.type === 'dot') {
            const resolved = resolveDotDamageType(change.key, change.damageType)
            if (!resolved.valid) throw new TypeError(resolved.error)
            dotDamageTypes.push({
                key: change.key || '',
                damageType: resolved.damageType,
            })
        }
    }
    return { changes, ilarisModifiers, dotDamageTypes }
}

/** Apply all pre-effects from a spell to its targets. */
export async function applyPreEffects(rollResult, dialog, armedInputValues = {}, context = {}) {
    if (!rollResult?.success) return

    const item = context.sourceItem || dialog.item
    const preEffects = toArray(context.preEffects || item?.system?.preEffects)
    if (!preEffects.length) return

    const caster = context.sourceActor || dialog.actor
    const concentration =
        context.concentration ||
        (requiresConcentration(item) ? createConcentrationProvenance(caster) : null)
    const sourceType = context.sourceType || 'uebernatuerlich'
    const speaker = dialog.speaker
    const maneuverDurationBonus = dialog.maneuverDurationBonus || 0
    const maechtigeQs = dialog.maechtigeMagieQs || 0
    const castSkill = context.castSkill || dialog.getResolvedCastSkill?.() || ''
    const triggeringRollTotal = Number(rollResult?.roll?.total)

    // Weapon enchantments are bound to one explicitly selected caster Item,
    // not to every Actor target of the spell. Apply them once before the
    // ordinary target loop and exclude them from generic ActiveEffect creation.
    const weaponEnchantmentPreEffects = preEffects.filter(
        (preEffect) =>
            preEffect?.weaponEnchantment?.enabled !== false && preEffect?.weaponEnchantment,
    )
    for (const [preEffectIndex, preEffect] of preEffects.entries()) {
        if (!weaponEnchantmentPreEffects.includes(preEffect)) continue
        const selectedWeaponId = preEffect.weaponEnchantment.selectedWeaponId
        await applyWeaponEnchantment({
            caster,
            selectedWeaponId,
            spellItem: item,
            preEffect: { ...preEffect, castSkill, concentration },
            effectiveDuration:
                Number(preEffect.baseDuration || 0) + Number(dialog.maneuverDurationBonus || 0) + 1,
            preEffectIndex,
            applicationId: context.applicationId
                ? `${context.applicationId}:${caster.id}`
                : foundry.utils.randomID(),
        })
    }
    const targetPreEffects = preEffects
        .map((preEffect, preEffectIndex) => ({ preEffect, preEffectIndex }))
        .filter(({ preEffect }) => !weaponEnchantmentPreEffects.includes(preEffect))
    if (!targetPreEffects.length) return

    const explicitTargets = Array.isArray(context.targets) ? context.targets : null
    const targets =
        explicitTargets ||
        (dialog.selectedActors?.length ? dialog.selectedActors : [{ actorId: caster.id }])
    const summonedCreaturePreEffects = new Set()
    const summonedSpherePreEffects = new Set()
    for (const target of targets) {
        const targetActor = target?.isCasterTarget
            ? caster
            : resolveTargetActorForDamage(target).targetActor
        if (!targetActor) continue
        const isSelfCast = caster.id === targetActor.id
        const passiveZone = context.passiveZone || null
        const applicationId = passiveZone
            ? `${passiveZone.applicationId}:${target.tokenId}`
            : context.applicationId
              ? `${context.applicationId}:${targetActor.id}`
              : foundry.utils.randomID()

        for (const { preEffectIndex, preEffect } of targetPreEffects) {
            // External single-target spells in manual mode still resolve
            // caster-owned operations and item/summon choices, but must never
            // turn an absent target into an automatic effect on the caster.
            if (context.targetingMode === 'manual' && !isOwnerLocalPreEffect(preEffect)) continue
            const appliedPreEffect = { ...preEffect, castSkill, concentration }
            if (Array.isArray(appliedPreEffect.elementalSideEffectIds)) {
                const independentIds = getIndependentSideEffectIds(appliedPreEffect)
                appliedPreEffect.elementalSideEffectIds = independentIds
                if (independentIds.length) {
                    try {
                        const elementalCheck = resolveNoDamageElementalCheck({
                            effectIds: independentIds,
                            avoidTest: appliedPreEffect.avoidTest,
                            behavior: appliedPreEffect.elementalDamageType
                                ? getDamageTypeBehavior(appliedPreEffect.elementalDamageType)
                                : {},
                        })
                        if (elementalCheck) {
                            appliedPreEffect.elementalSideEffectIds = elementalCheck.effectIds
                            appliedPreEffect.avoidTest = elementalCheck.avoidTest
                        }
                    } catch (error) {
                        ui?.notifications?.warn(error.message)
                        continue
                    }
                }
            }
            const avoidTest = appliedPreEffect.avoidTest || {}
            if (avoidTest.enabled) {
                await sendResistPromptForEffect(
                    targetActor,
                    target,
                    appliedPreEffect,
                    item,
                    caster,
                    speaker,
                    maechtigeQs,
                    maneuverDurationBonus,
                    isSelfCast,
                    preEffectIndex,
                    applicationId,
                    armedInputValues,
                    sourceType,
                    triggeringRollTotal,
                    context.spellModificationId || '',
                    context.zoneRegionId || '',
                    passiveZone,
                    target.tokenId || '',
                )
                continue
            }

            const effectiveDuration =
                appliedPreEffect.baseDuration + maneuverDurationBonus + (isSelfCast ? 1 : 0)
            if (appliedPreEffect.itemTarget?.enabled) {
                try {
                    await createItemTargetEffects({
                        targetActor,
                        caster,
                        spellItem: item,
                        itemTarget: appliedPreEffect.itemTarget,
                        effectiveDuration,
                        maechtigeQs,
                        preEffectIndex,
                        applicationId,
                        concentration,
                        spellModificationId: context.spellModificationId || '',
                    })
                } catch (error) {
                    ui?.notifications?.error(error.message)
                }
            } else if (
                appliedPreEffect.summonItem?.enabled ||
                appliedPreEffect.summonItem?.sourceUuid
            ) {
                await summonItemFromPreEffect({
                    targetActor,
                    preEffect: appliedPreEffect,
                    caster,
                    spellItem: item,
                    effectiveDuration,
                    maechtigeQs,
                    preEffectIndex,
                    applicationId,
                    spellModificationId: context.spellModificationId || '',
                    concentration,
                })
            } else if (appliedPreEffect.summonCreature?.enabled) {
                if (summonedCreaturePreEffects.has(preEffectIndex)) continue
                summonedCreaturePreEffects.add(preEffectIndex)
                await summonCreatureFromPreEffect({
                    caster,
                    preEffect: appliedPreEffect,
                    selectedCreatureUuid: appliedPreEffect.summonCreature.selectedCreatureUuid,
                    effectiveDuration: appliedPreEffect.baseDuration + maneuverDurationBonus,
                    maechtigeQs,
                    spellItem: item,
                    preEffectIndex,
                    applicationId,
                    concentration,
                })
            } else if (appliedPreEffect.spellSphere?.enabled) {
                if (summonedSpherePreEffects.has(preEffectIndex)) continue
                summonedSpherePreEffects.add(preEffectIndex)
                await createSpellSphereFromPreEffect({
                    caster,
                    spellItem: item,
                    preEffect: appliedPreEffect,
                    preEffectIndex,
                    maechtigeQs,
                    applicationId,
                    concentration,
                    castMessageId: context.castMessageId || '',
                })
            } else if (appliedPreEffect.instant) {
                await applyInstantPreEffect(
                    targetActor,
                    appliedPreEffect,
                    maechtigeQs,
                    speaker,
                    target,
                    ...(context.zoneRegionId ? [{ sourceName: item.name }] : []),
                )
            } else {
                await createActiveEffectFromPreEffect(
                    targetActor,
                    appliedPreEffect,
                    caster,
                    item,
                    effectiveDuration,
                    maechtigeQs,
                    preEffectIndex,
                    applicationId,
                    armedInputValues,
                    sourceType,
                    context.spellModificationId || '',
                    context.zoneRegionId || '',
                    passiveZone,
                    target.tokenId || '',
                    concentration,
                )
            }
        }
    }
}

async function sendResistPromptForEffect(
    targetActor,
    target,
    preEffect,
    spellItem,
    caster,
    speaker,
    maechtigeQs,
    maneuverDurationBonus,
    isSelfCast,
    preEffectIndex,
    applicationId,
    armedInputValues,
    sourceType,
    triggeringRollTotal,
    spellModificationId,
    zoneRegionId,
    passiveZone,
    targetTokenId,
) {
    const serialized = {
        ...preEffect,
        maneuverBonus: maneuverDurationBonus,
        isSelfCast,
        maechtigeQs,
        casterUuid: caster.uuid,
        spellUuid: spellItem.uuid,
        targetActorId: targetActor.id,
        target: {
            actorId: target?.actorId || targetActor.id,
            tokenId: target?.tokenId || '',
            actorLink: target?.actorLink ?? !targetActor.isToken,
            ...(target?.sceneId ||
            targetActor.token?.parent?.id ||
            (target?.tokenId && globalThis.canvas?.scene?.id)
                ? {
                      sceneId:
                          target?.sceneId ||
                          targetActor.token?.parent?.id ||
                          globalThis.canvas.scene.id,
                  }
                : {}),
        },
        preEffectIndex,
        applicationId,
        armedInputValues,
        sourceType,
        spellModificationId,
        zoneRegionId,
        passiveZone,
        targetTokenId,
        ...(Number.isFinite(triggeringRollTotal) ? { triggeringRollTotal } : {}),
    }
    await sendResistPrompt(targetActor, serialized, spellItem.name, speaker)
}

/** Apply an instant pre-effect (direct damage). */
export async function applyInstantPreEffect(
    targetActor,
    preEffect,
    maechtigeQs,
    speaker,
    target = null,
    { sourceName = '' } = {},
) {
    const { _applyDamageDirectly, routeDamageToOwner } =
        await import('../../combat/dialogs/shared-dialog-helpers.js')

    for (const change of toArray(preEffect.changes)) {
        const value = materializePreEffectValue(change, maechtigeQs)
        let resolvedValue
        try {
            const roll = new Roll(value.replace(/[Ww]/g, 'd'))
            await roll.evaluate()
            resolvedValue = roll.total
        } catch (error) {
            console.warn('Ilaris | Failed to evaluate instant pre-effect formula:', value, error)
            resolvedValue = parseInt(value) || 0
        }
        const options = { suppressElementalSideEffect: change.suppressElementalSideEffect === true }
        if (sourceName) options.sourceName = sourceName
        const needsRouting = targetActor.canUserModify?.(game.user, 'update') === false
        const damageTarget = target || {
            actorId: targetActor.id,
            tokenId: targetActor.token?.id || null,
            actorLink: !targetActor.isToken,
            sceneId: targetActor.token?.parent?.id || null,
        }
        await (needsRouting ? routeDamageToOwner : _applyDamageDirectly)(
            needsRouting ? damageTarget : targetActor,
            resolvedValue,
            change.damageType || 'PROFAN',
            false,
            speaker,
            options,
        )
    }
}

/** Create a persistent ActiveEffect from a pre-effect template. */
export async function createActiveEffectFromPreEffect(
    targetActor,
    preEffect,
    caster,
    spellItem,
    effectiveDuration,
    maechtigeQs,
    preEffectIndex = 0,
    applicationId = foundry.utils.randomID(),
    armedInputValues = {},
    sourceType = 'uebernatuerlich',
    spellModificationId = '',
    zoneRegionId = '',
    passiveZone = null,
    targetTokenId = '',
    concentration = null,
) {
    let payload
    try {
        payload = getEffectPayload(preEffect, maechtigeQs, armedInputValues)
    } catch (error) {
        globalThis.ui?.notifications?.error(error.message)
        return
    }
    const { changes, ilarisModifiers, dotDamageTypes } = payload
    const ilarisArmedCombat = materializeArmedCombat(
        preEffect.armedCombat,
        armedInputValues,
        maechtigeQs,
    )
    await applyPreEffectOperation(targetActor, preEffect, armedInputValues)
    const durationType = passiveZone ? 'infinite' : preEffect.durationType || 'ownerTurns'

    // Older pre-effects may only contain a statusId. In newly authored
    // pre-effects, an explicitly disabled condition must not be applied.
    const conditionStatusId =
        preEffect.condition?.enabled === false ? '' : preEffect.condition?.statusId
    if (conditionStatusId) {
        await addConditionSource(targetActor, conditionStatusId, {
            id: `${applicationId}:${preEffectIndex}`,
            type: 'preEffect',
            origin: spellItem.uuid,
            sourceItemUuid: spellItem.uuid,
            spellUuid: spellItem.uuid,
            spellName: spellItem.name,
            casterUuid: caster.uuid,
            preEffectIndex,
            applicationId,
            ...(concentration ? { concentration } : {}),
            castSkill: preEffect.castSkill || '',
            resistanceOutcome: preEffect.resistanceOutcome || '',
            ...(passiveZone
                ? {
                      passiveZone: {
                          regionId: passiveZone.regionId,
                          applicationId,
                          tokenId: targetTokenId,
                          spellUuid: spellItem.uuid,
                          preEffectIndex,
                      },
                  }
                : {}),
            ...(durationType === 'ownerTurns'
                ? {
                      timing: {
                          durationType,
                          expiresOn: 'turnEnd',
                          remaining: effectiveDuration,
                      },
                  }
                : {}),
        })
    }

    const ilarisEnding = preEffect.ilarisEnding?.type
        ? { ...preEffect.ilarisEnding, sourceActorUuid: caster.uuid }
        : {}
    const intervalSource = String(preEffect.physicalExertion?.intervalSource || '').trim()
    if (
        preEffect.physicalExertion?.enabled &&
        intervalSource &&
        !/^system(?:\.[A-Za-z_$][\w$]*)+$/.test(intervalSource)
    ) {
        globalThis.ui?.notifications?.error('Die Intervallquelle muss ein Actor-Systempfad sein.')
        return
    }
    const sourceValue = intervalSource
        ? foundry.utils.getProperty(targetActor, intervalSource)
        : targetActor.system?.abgeleitete?.dh
    const sourceInterval = Number(sourceValue)
    const numericSource = !intervalSource || typeof sourceValue === 'number'
    const ilarisPhysicalExertion = preEffect.physicalExertion?.enabled
        ? {
              interval:
                  numericSource && Number.isFinite(sourceInterval) && sourceInterval > 0
                      ? Math.max(1, Math.floor(sourceInterval))
                      : intervalSource
                        ? 0
                        : 1,
              ...(intervalSource ? { intervalSource } : {}),
              progress: 0,
          }
        : {}
    const ilarisMarker = preEffect.marker?.enabled === true
    const markerId = ilarisMarker ? preEffect.marker?.id || '' : ''
    const markerLabel = ilarisMarker ? preEffect.marker?.label || '' : ''
    if (
        changes.length === 0 &&
        ilarisModifiers.length === 0 &&
        !ilarisArmedCombat &&
        !ilarisEnding.type &&
        Object.keys(ilarisPhysicalExertion).length === 0 &&
        !ilarisMarker
    )
        return

    const effectData = {
        name: markerLabel ? `${markerLabel} — ${spellItem.name}` : spellItem.name,
        origin: caster.uuid,
        changes,
        duration: durationType === 'ownerTurns' ? { turns: effectiveDuration } : {},
        system: {
            ilarisSource: sourceType === 'maneuver' ? 'ordinary' : 'uebernatuerlich',
            ilarisModifiers,
            ilarisArmedCombat,
            ilarisEnding,
            ilarisPhysicalExertion,
            ilarisMarker,
            ilarisTiming: {
                durationType,
                expiresOn: 'turnEnd',
                remaining: durationType === 'infinite' ? 0 : effectiveDuration,
                originalValue: durationType === 'infinite' ? 0 : effectiveDuration,
            },
        },
        flags: {
            ilaris: {
                sourceType,
                spellName: spellItem.name,
                spellUuid: spellItem.uuid,
                sourceItemUuid: spellItem.uuid,
                casterUuid: caster.uuid,
                sourceActorUuid: caster.uuid,
                maneuverUuid: sourceType === 'maneuver' ? spellItem.uuid : '',
                fertigkeiten: spellItem.system?.fertigkeiten || '',
                castSkill: preEffect.castSkill || '',
                preEffectIndex,
                applicationId,
                resistanceOutcome: preEffect.resistanceOutcome || '',
                markerId,
                spellModificationId,
                zoneRegionId: passiveZone?.regionId || zoneRegionId,
                zoneApplicationId: passiveZone ? applicationId : '',
                passiveZone: Boolean(passiveZone),
                targetTokenId:
                    targetTokenId || preEffect.target?.tokenId || preEffect.targetTokenId || '',
                dotDamageTypes,
                ...(concentration ? { concentration } : {}),
            },
        },
    }

    const createEffect = async () => {
        try {
            if (
                sourceType === 'maneuver' &&
                getActorEffects(targetActor).some(
                    (effect) =>
                        effect?.flags?.ilaris?.sourceType === 'maneuver' &&
                        effect.flags.ilaris.applicationId === applicationId &&
                        effect.flags.ilaris.preEffectIndex === preEffectIndex,
                )
            )
                return
            if (
                passiveZone &&
                getActorEffects(targetActor).some((effect) =>
                    isPassiveZoneEffect(effect, {
                        regionId: passiveZone.regionId,
                        applicationId,
                        tokenId: targetTokenId,
                        spellUuid: spellItem.uuid,
                        preEffectIndex,
                    }),
                )
            )
                return
            if (!passiveZone)
                await replacePreviousSpellApplication(targetActor, spellItem.uuid, applicationId)
            await ActiveEffect.createDocuments([effectData], { parent: targetActor })
            console.log(
                'Ilaris | Created pre-effect ActiveEffect on',
                targetActor.name,
                ':',
                effectData.name,
            )
        } catch (error) {
            console.error('Ilaris | Failed to create pre-effect ActiveEffect:', error)
        }
    }

    if (!passiveZone) return createEffect()
    const ownership = {
        regionId: passiveZone.regionId,
        applicationId,
        tokenId: targetTokenId,
        spellUuid: spellItem.uuid,
        preEffectIndex,
    }
    const key = passiveZoneCreationKey(targetActor, ownership)
    const existing = pendingPassiveZoneCreations.get(key)
    if (existing) return existing

    const creation = createEffect()
    pendingPassiveZoneCreations.set(key, creation)
    try {
        return await creation
    } finally {
        if (pendingPassiveZoneCreations.get(key) === creation)
            pendingPassiveZoneCreations.delete(key)
    }
}
