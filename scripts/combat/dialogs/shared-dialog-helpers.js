import { signed } from '../../dice/chatutilities.js'
import {
    ConfigureGameSettingsCategories,
    IlarisGameSettingNames,
} from '../../settings/configure-game-settings.model.js'
import { requestDamageElementalCheck } from '../../effects/elemental-side-effects.js'
import { requestConcentrationDisturbance } from '../../effects/concentration-lifecycle.js'

const DEFAULT_DAMAGE_TYPE_BEHAVIOR = {
    healing: false,
    targetsErschoepfung: false,
    bypassesArmor: false,
    elementalSideEffect: null,
    elementalSideEffectAttribute: null,
}
let cachedDamageTypesRaw
let cachedDamageTypes = []
let hasCachedDamageTypes = false
const warnedDamageTypes = new Set()

export function formatHealingMessage({
    targetName,
    pool,
    amount,
    healingAmount = amount,
    lepMode = false,
}) {
    if (lepMode) return `${targetName} erhält ${amount} LEP zurück!`

    const poolName = pool === 'erschoepfung' ? 'Erschöpfung' : amount === 1 ? 'Wunde' : 'Wunden'
    return `${targetName} heilt ${amount} ${poolName}! (Heilung: ${healingAmount})`
}

function readDamageTypes() {
    let raw = ''
    try {
        raw = game.settings.get(
            ConfigureGameSettingsCategories.Ilaris,
            IlarisGameSettingNames.damageTypes,
        )
        if (hasCachedDamageTypes && raw === cachedDamageTypesRaw) return

        const parsed = JSON.parse(raw || '[]')
        cachedDamageTypes = Array.isArray(parsed) ? parsed : []
        cachedDamageTypesRaw = raw
        hasCachedDamageTypes = true
        warnedDamageTypes.clear()
    } catch (error) {
        console.warn('Ilaris | Failed to parse damageTypes setting:', error)
        cachedDamageTypes = []
        cachedDamageTypesRaw = raw
        hasCachedDamageTypes = true
        warnedDamageTypes.clear()
    }
}

/**
 * Resolve a requested damage-type key against the world registry.
 *
 * @param {string} damageType - The requested configured type key
 * @param {{warnIfMissing?: boolean}} options - Keep the legacy fallback notice by default
 * @returns {{value: string, label: string, exists: boolean, behavior: {healing: boolean, targetsErschoepfung: boolean, bypassesArmor: boolean}}}
 */
export function resolveDamageType(damageType, { warnIfMissing = true } = {}) {
    readDamageTypes()

    const configuredType =
        !damageType || damageType === 'NORMAL'
            ? null
            : cachedDamageTypes.find((type) => type.value === damageType)
    const profan = cachedDamageTypes.find((type) => type.value === 'PROFAN')
    if (
        warnIfMissing &&
        damageType &&
        damageType !== 'NORMAL' &&
        !configuredType &&
        !warnedDamageTypes.has(damageType)
    ) {
        warnedDamageTypes.add(damageType)
        ui?.notifications?.warn(
            `Schadenstyp "${damageType}" existiert nicht in den Einstellungen. ` +
                'Standard (Profan / Wunden) wird verwendet.',
        )
    }

    const effectiveType = configuredType || profan
    return {
        value: configuredType?.value || 'PROFAN',
        label: effectiveType?.label || 'Profan',
        exists: !!configuredType,
        behavior: {
            healing: effectiveType?.behavior?.healing ?? DEFAULT_DAMAGE_TYPE_BEHAVIOR.healing,
            targetsErschoepfung:
                effectiveType?.behavior?.targetsErschoepfung ??
                DEFAULT_DAMAGE_TYPE_BEHAVIOR.targetsErschoepfung,
            bypassesArmor:
                effectiveType?.behavior?.bypassesArmor ??
                DEFAULT_DAMAGE_TYPE_BEHAVIOR.bypassesArmor,
            elementalSideEffect:
                effectiveType?.behavior?.elementalSideEffect ??
                DEFAULT_DAMAGE_TYPE_BEHAVIOR.elementalSideEffect,
            elementalSideEffectAttribute:
                effectiveType?.behavior?.elementalSideEffectAttribute ??
                DEFAULT_DAMAGE_TYPE_BEHAVIOR.elementalSideEffectAttribute,
        },
    }
}

const DOT_HEALTH_POOLS = new Map([
    ['system.gesundheit.wunden', 'wunden'],
    ['system.gesundheit.erschoepfung', 'erschoepfung'],
    ['system.gesundheit.erschoepfungen', 'erschoepfung'],
])

/** Validate a DOT target against the configured damage behavior before rolling. */
export function resolveDotDamageType(key, configuredDamageType) {
    const pool = DOT_HEALTH_POOLS.get(key)
    if (!pool) return { valid: false, error: `Ungültiges Schaden-über-Zeit-Ziel: ${key}` }

    const damageType =
        String(configuredDamageType || '').trim() || (pool === 'wunden' ? 'PROFAN' : '')
    if (!damageType)
        return { valid: false, error: 'Für Erschöpfungsschaden fehlt ein Schadenstyp.' }

    const resolved = resolveDamageType(damageType, { warnIfMissing: false })
    if (!resolved.exists)
        return { valid: false, error: `Schadenstyp "${damageType}" ist nicht konfiguriert.` }
    if (resolved.behavior.healing)
        return {
            valid: false,
            error: `Schadenstyp "${damageType}" heilt und ist für Schaden über Zeit ungültig.`,
        }
    if (resolved.behavior.targetsErschoepfung !== (pool === 'erschoepfung'))
        return {
            valid: false,
            error: `Schadenstyp "${damageType}" passt nicht zum Schaden-über-Zeit-Ziel ${key}.`,
        }

    return { valid: true, damageType: resolved.value, label: resolved.label }
}

export function isSupportedDotHealthKey(key) {
    return DOT_HEALTH_POOLS.has(key)
}

/**
 * Returns the behavior flags configured for a damage type.
 *
 * @param {string} damageType - The configured damage type key
 * @returns {{healing: boolean, targetsErschoepfung: boolean, bypassesArmor: boolean, elementalSideEffect: string|null}}
 */
export function getDamageTypeBehavior(damageType) {
    return resolveDamageType(damageType).behavior
}
/**
 * Applies the specified operator to the current value
 * @param {number} currentValue - The current value to modify
 * @param {number} value - The value to apply
 * @param {string} operator - The operator to use (DIVIDE, MULTIPLY, ADD, SUBTRACT)
 * @returns {number} The result of the operation
 */
export function applyOperator(currentValue, value, operator) {
    switch (operator) {
        case 'DIVIDE':
            return Math.ceil(currentValue / value)
        case 'MULTIPLY':
            return Math.ceil(currentValue * value)
        case 'ADD':
            return currentValue + value
        case 'SUBTRACT':
            return currentValue - value
    }
}

/**
 * Processes a single modification and updates the rollValues object.
 * @param {Object} modification - The modification object.
 * @param {number} number - The multiplier for the modification value.
 * @param {string} manoeverName - The name of the maneuver.
 * @param {string|null} trefferzone - The hit zone (optional).
 * @param {Object} rollValues - The object containing roll values to be updated.
 * @param {number} originalRessourceCost - The original resource cost.
 * @returns {Object} Object containing updated rollValues and originalRessourceCost.
 */
export function processModification(
    modification,
    number,
    manoeverName,
    trefferzone,
    rollValues,
    originalRessourceCost,
) {
    let value = modification.value
    let targetValue = 0

    if (modification.target) {
        const path = modification.target.split('.')
        targetValue = rollValues.context // Assuming context is passed in rollValues
        for (const key of path) {
            if (targetValue && targetValue[key] !== undefined) {
                targetValue = targetValue[key]
            } else {
                targetValue = 0
                break
            }
        }
        if (!isNaN(targetValue)) {
            value += Number(targetValue)
        }
    }
    value = modification.affectedByInput ? number * value : value

    // Special case for "Zielen" with "Ruhige Hand"
    let isZielenMitRuhigeHand = false
    if (manoeverName === 'Zielen' && rollValues.context) {
        const ruhigeHand = rollValues.context.actor?.vorteil?.kampf?.find(
            (vorteil) => vorteil.name === 'Ruhige Hand',
        )
        if (ruhigeHand && modification.type === 'ATTACK') {
            value = value * 2 // Double the bonus with Ruhige Hand
            isZielenMitRuhigeHand = true
        }
    }

    let text
    switch (modification.operator) {
        case 'DIVIDE':
            text = `${manoeverName}${
                trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
            }: ${signed(value)} / \n`
            break
        case 'MULTIPLY':
            text = `${manoeverName}${
                trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
            }: ${signed(value)} * \n`
            break
        case 'ADD':
            text = `${manoeverName}${isZielenMitRuhigeHand ? ' (Ruhige Hand)' : ''}${
                trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
            }: ${signed(value)}\n`
            break
        case 'SUBTRACT':
            text = `${manoeverName}${
                trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
            }: -${value}\n`
            break
    }

    switch (modification.type) {
        case 'ATTACK':
            rollValues.mod_at = applyOperator(rollValues.mod_at, value, modification.operator)
            rollValues.text_at = rollValues.text_at.concat(text)
            break
        case 'DAMAGE':
            rollValues.mod_dm = applyOperator(rollValues.mod_dm, value, modification.operator)
            rollValues.text_dm = rollValues.text_dm.concat(text)
            break
        case 'DEFENCE':
            rollValues.mod_vt = applyOperator(rollValues.mod_vt, value, modification.operator)
            rollValues.text_vt = rollValues.text_vt.concat(text)
            break
        case 'WEAPON_DAMAGE':
            if (modification.operator === 'ADD' || modification.operator === 'SUBTRACT') {
                rollValues.schaden = rollValues.schaden.concat(
                    `${modification.operator === 'SUBTRACT' ? '-' : '+'}${value}`,
                )
                text = `${manoeverName}${
                    trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
                }: ${
                    modification.operator === 'SUBTRACT' ? '-' + value : signed(value)
                } Waffenschaden\n`
            } else if (modification.operator === 'DIVIDE') {
                rollValues.schaden = `(${rollValues.schaden})/${value}`
                text = `${manoeverName}${
                    trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
                }: ${value} / Waffenschaden\n`
            } else {
                const expandWeaponDamageMultipliers = game.settings.get(
                    ConfigureGameSettingsCategories.Ilaris,
                    IlarisGameSettingNames.expandWeaponDamageMultipliers,
                )
                if (expandWeaponDamageMultipliers) {
                    try {
                        rollValues.schaden = new Roll(rollValues.schaden).alter(value, 0, {
                            multiplyNumeric: true,
                        }).formula
                    } catch (error) {
                        console.warn(
                            'Ilaris | Failed to expand weapon damage multiplier formula:',
                            error,
                        )
                        rollValues.schaden = `(${rollValues.schaden})*${value}`
                    }
                } else {
                    rollValues.schaden = `(${rollValues.schaden})*${value}`
                }
                text = `${manoeverName}${
                    trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
                }: ${value} * Waffenschaden\n`
            }
            rollValues.text_dm = rollValues.text_dm.concat(text)
            break
        case 'ZERO_DAMAGE':
            rollValues.schaden = '0'
            rollValues.mod_dm = 0
            text = `${manoeverName}${
                trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
            }: Kein Schaden\n`
            rollValues.text_dm = rollValues.text_dm.concat(text)
            break
        case 'CHANGE_DAMAGE_TYPE':
            const resolvedDamageType = resolveDamageType(modification.value)
            text = `${manoeverName}${
                trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
            }: Schadenstyp zu ${resolvedDamageType.label}\n`
            rollValues.text_dm = rollValues.text_dm.concat(text)
            rollValues.damageType = resolvedDamageType.value
            break
        case 'ARMOR_BREAKING':
            text = `${manoeverName}${
                trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
            }: Ignoriert Rüstung\n`
            rollValues.text_dm = rollValues.text_dm.concat(text)
            rollValues.trueDamage = true
            break
        case 'SPECIAL_TEXT':
            text = `${manoeverName}${
                trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
            }: ${modification.value}\n`
            rollValues.text_dm = rollValues.text_dm.concat(text)
            break
        case 'SPECIAL_RESOURCE':
            let result
            if (modification.operator === 'SET') {
                result = value
                rollValues.mod_energy = result
                originalRessourceCost = result
            } else if (modification.operator === 'MULTIPLY') {
                result = originalRessourceCost * value
                if (value < 1) {
                    result = Math.ceil(result) * -1
                } else {
                    result = Math.ceil(result) - originalRessourceCost
                }
                rollValues.mod_energy = rollValues.mod_energy + result
            } else if (modification.operator === 'DIVIDE') {
                result = originalRessourceCost / value
                if (value < 1) {
                    result = Math.ceil(result) - originalRessourceCost
                } else {
                    result = Math.ceil(result) * -1
                }
                rollValues.mod_energy = rollValues.mod_energy + result
            } else {
                result = value
                rollValues.mod_energy = applyOperator(
                    rollValues.mod_energy,
                    value,
                    modification.operator,
                )
            }

            if (modification.operator === 'SET') {
                text = `${manoeverName}: Setzt die Basiskosten auf ${result} Energie\n`
            } else {
                text = `${manoeverName}${
                    trefferzone ? ` (${CONFIG.ILARIS.trefferzonen[trefferzone]})` : ''
                }: ${
                    modification.operator === 'SUBTRACT' ? '-' + result : signed(result)
                } Energiekosten\n`
            }
            rollValues.text_energy = rollValues.text_energy.concat(text)
            break
        case 'DURATION':
            rollValues.durationBonus =
                (rollValues.durationBonus || 0) +
                (modification.operator === 'ADD'
                    ? value
                    : modification.operator === 'MULTIPLY'
                      ? value
                      : 0)
            text = `${manoeverName}: Wirkungsdauer ${
                modification.operator === 'ADD' ? '+' + value : '×' + value
            }\n`
            rollValues.text_energy = rollValues.text_energy.concat(text)
            break
        case 'MAECHTIGE_MAGIE':
            rollValues.maechtigeMagieQs = (rollValues.maechtigeMagieQs || 0) + (value || 1)
            text = `${manoeverName}: Mächtige Magie QS +${value || 1}\n`
            rollValues.text_at = rollValues.text_at.concat(text)
            break
    }

    return { rollValues, originalRessourceCost }
}

/**
 * Applies damage to a target actor and calculates wounds based on WS*
 * @param {Object} target - The target object containing actorId
 * @param {number} damage - The total damage to apply
 * @param {string} damageType - The type of damage being dealt
 * @param {boolean} trueDamage - If true, damage ignores WS* calculation
 * @param {Object} speaker - The speaker object for chat messages
 */
export async function applyDamageToTarget(
    target,
    damage,
    damageType = 'PROFAN',
    trueDamage = false,
    speaker,
) {
    await routeDamageToOwner(target, damage, damageType, trueDamage, speaker)
}

/**
 * Resolve the concrete actor document that should receive damage.
 * For unlinked tokens, this prefers the token actor instance.
 *
 * @param {Object} target - Target payload from dialog selection
 * @returns {{ targetActor: Actor|null, targetToken: Token|null, actorLink: boolean }}
 */
export function resolveTargetActorForDamage(target) {
    const targetToken = target?.tokenId
        ? target.sceneId
            ? game.scenes?.get?.(target.sceneId)?.tokens?.get?.(target.tokenId)
            : globalThis.canvas?.tokens?.get(target.tokenId)
        : null
    const actorLink =
        target?.actorLink ?? targetToken?.document?.actorLink ?? targetToken?.actorLink ?? true

    if (target?.tokenId && !targetToken) return { targetActor: null, targetToken, actorLink }

    const targetActor = !actorLink
        ? targetToken?.actor || null
        : game.actors.get(target?.actorId || target?._id) || targetToken?.actor

    return { targetActor, targetToken, actorLink }
}

/**
 * Select the responsible active user who should execute a damage update.
 * Priority: active non-GM OWNER -> active GM -> requesting user (if possible).
 *
 * @param {Actor|null} targetActor - Actor that should receive damage
 * @returns {string|null} User id of executor, or null when no eligible user exists
 */
export function resolveDamageExecutorUserId(targetActor) {
    if (!targetActor) return null

    const ownerLevel = CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER
    const activeNonGmOwners = game.users
        .filter(
            (user) =>
                user.active &&
                !user.isGM &&
                targetActor.testUserPermission(user, ownerLevel, { exact: false }),
        )
        .sort((a, b) => a.id.localeCompare(b.id))

    if (activeNonGmOwners.length > 0) {
        return activeNonGmOwners[0].id
    }

    const activeGms = game.users
        .filter((user) => user.active && user.isGM)
        .sort((a, b) => a.id.localeCompare(b.id))

    if (activeGms.length > 0) {
        return activeGms[0].id
    }

    if (targetActor.canUserModify(game.user, 'update')) {
        return game.user.id
    }

    return null
}

/**
 * Route damage handling to the responsible owner client via socket event.
 *
 * @param {Object} target - The target object containing actor/token reference
 * @param {number} damage - The total damage to apply
 * @param {string} damageType - The type of damage being dealt
 * @param {boolean} trueDamage - If true, damage ignores WS* calculation
 * @param {Object} speaker - The speaker object for chat messages
 */
export async function routeDamageToOwner(
    target,
    damage,
    damageType = 'PROFAN',
    trueDamage = false,
    speaker,
    { suppressElementalSideEffect = false, sourceName = '' } = {},
) {
    const { targetActor, targetToken, actorLink } = resolveTargetActorForDamage(target)

    if (!targetActor) {
        ui.notifications.error('Zielakteur wurde nicht gefunden.')
        return
    }

    const eventId = foundry.utils.randomID(16)
    const executorUserId = resolveDamageExecutorUserId(targetActor)

    if (!executorUserId) {
        ui.notifications.error(
            `Schaden konnte nicht angewendet werden: Kein berechtigter Benutzer online für ${targetActor.name}.`,
        )
        return
    }

    const payload = {
        eventId,
        executorUserId,
        requesterUserId: game.user.id,
        timestamp: Date.now(),
        target: {
            actorId: target?.actorId || target?._id || targetActor.id,
            tokenId: target?.tokenId || null,
            actorLink,
            sceneId:
                target?.sceneId ||
                targetToken?.document?.parent?.id ||
                targetToken?.parent?.id ||
                (targetToken ? globalThis.canvas?.scene?.id : null) ||
                null,
        },
        damage,
        damageType,
        trueDamage,
        speaker,
        suppressElementalSideEffect,
        ...(sourceName ? { sourceName } : {}),
    }

    game?.socket?.emit('system.Ilaris', {
        type: 'applyDamageByOwner',
        data: payload,
    })

    if (executorUserId === game.user.id) {
        if (!window._ilarisProcessedDamageEvents) {
            window._ilarisProcessedDamageEvents = new Set()
        }
        window._ilarisProcessedDamageEvents.add(eventId)
        await _applyDamageDirectly(targetActor, damage, damageType, trueDamage, speaker, {
            suppressElementalSideEffect,
            ...(sourceName ? { sourceName } : {}),
        })
    } else {
        ui.notifications.info(`Schadensanfrage gesendet: ${targetActor.name}`)
    }
}

/** Format the optional spell-sphere roll detail for the existing damage message. */
export function formatDamageRollDetail(sourceName, damageRoll, damage) {
    if (
        !sourceName ||
        !Number.isInteger(damageRoll?.retainedDice) ||
        !Number.isInteger(damageRoll?.totalDice)
    )
        return ''
    const escapedSource = foundry.utils.escapeHTML(String(sourceName))
    return `<p>${escapedSource} · ${damageRoll.retainedDice} von ${damageRoll.totalDice}W6 · ${damage} TP</p>`
}

/**
 * Internal function that actually applies the damage to an actor
 * This is called either directly if user has permission, or by GM via socket
 * Exported so it can be called by the socket handler in hooks.js
 */
export async function _applyDamageDirectly(
    targetActor,
    damage,
    damageType,
    trueDamage,
    speaker,
    { suppressElementalSideEffect = false, sourceName = '', damageRoll = null } = {},
) {
    const damageRollDetail = formatDamageRollDetail(sourceName, damageRoll, damage)
    const sourceFlavor =
        sourceName && !damageRollDetail
            ? { flavor: foundry.utils.escapeHTML(String(sourceName)) }
            : {}
    const resolvedDamageType = resolveDamageType(damageType)
    const behavior = resolvedDamageType.behavior
    const healthKey = behavior.targetsErschoepfung ? 'erschoepfung' : 'wunden'
    const statKey = `system.gesundheit.${healthKey}`
    const ignoresArmor = trueDamage || behavior.bypassesArmor
    const damageTypeLabel = resolvedDamageType.label

    // Get WS and WS* of the target
    const useLepSystem = game.settings.get(
        ConfigureGameSettingsCategories.Ilaris,
        IlarisGameSettingNames.lepSystem,
    )
    let ws = targetActor.system.abgeleitete.ws
    let ws_stern = targetActor.system.abgeleitete.ws_stern ?? ws

    if (targetActor.type === 'kreatur') {
        ws = targetActor.system.kampfwerte.ws
        ws_stern = targetActor.system.kampfwerte.ws_stern ?? targetActor.system.kampfwerte.ws
    }

    // Calculate wounds: Damage must be STRICTLY GREATER than WS to cause wounds
    // Formula: Math.floor((damage - 1) / ws) counts how many full WS thresholds are exceeded
    // Examples with WS=5: damage=5 -> 0 wounds, damage=6 -> 1 wound, damage=10 -> 1 wound,
    //                     damage=11 -> 2 wounds, damage=16 -> 3 wounds
    // The (damage - 1) shift ensures damage must exceed WS, not just equal it

    // --- Healing branch ---
    if (behavior.healing) {
        const healAmount = Math.max(0, damage)

        if (useLepSystem && !behavior.targetsErschoepfung) {
            const currentDamage = targetActor.system.gesundheit.wunden || 0
            // LEP is maximum health minus accumulated wounds damage.
            const remainingDamage = Math.max(0, currentDamage - healAmount)
            if (remainingDamage < currentDamage) {
                await targetActor.update({ 'system.gesundheit.wunden': remainingDamage })
                await ChatMessage.create({
                    content: formatHealingMessage({
                        targetName: targetActor.name,
                        amount: currentDamage - remainingDamage,
                        lepMode: true,
                    }),
                    speaker: speaker,
                    style: CONST.CHAT_MESSAGE_STYLES.OTHER,
                })
            }
        } else {
            const currentValue = targetActor.system.gesundheit[healthKey] || 0
            const woundsToRemove = healAmount > ws ? Math.floor((healAmount - 1) / ws) : 0

            if (woundsToRemove > 0) {
                const newValue = Math.max(0, currentValue - woundsToRemove)
                await targetActor.update({ [statKey]: newValue })
                await ChatMessage.create({
                    content: formatHealingMessage({
                        targetName: targetActor.name,
                        pool: behavior.targetsErschoepfung ? 'erschoepfung' : 'wunden',
                        amount: woundsToRemove,
                        healingAmount: healAmount,
                    }),
                    speaker: speaker,
                    style: CONST.CHAT_MESSAGE_STYLES.OTHER,
                })
            } else {
                await ChatMessage.create({
                    content: `${targetActor.name} erhält keine Heilung - die Heilung (${healAmount}) war nicht hoch genug (WS ${ws}).`,
                    speaker: speaker,
                    style: CONST.CHAT_MESSAGE_STYLES.OTHER,
                })
            }
        }
        return
    }

    const damageAmount = Math.max(0, damage)
    let woundsToAdd = ignoresArmor
        ? damageAmount > ws
            ? Math.floor((damageAmount - 1) / ws)
            : 0
        : damageAmount > ws_stern
          ? Math.floor((damageAmount - 1) / ws_stern)
          : 0
    const inflictedWounds = woundsToAdd

    if (useLepSystem && !behavior.targetsErschoepfung) {
        woundsToAdd = ignoresArmor ? damageAmount : damageAmount - ws_stern

        if (woundsToAdd > 0) {
            await targetActor.update({
                [`system.gesundheit.wunden`]:
                    (targetActor.system.gesundheit.wunden || 0) + woundsToAdd,
            })

            // Send a message to chat
            await ChatMessage.create({
                content: `${damageRollDetail}${targetActor.name} erleidet ${woundsToAdd} Schaden! (${damageTypeLabel})`,
                speaker: speaker,
                ...sourceFlavor,
                style: CONST.CHAT_MESSAGE_STYLES.OTHER,
            })
        } else if (damageRollDetail) {
            await ChatMessage.create({
                content: `${damageRollDetail}${targetActor.name} erleidet keinen Schaden.`,
                speaker,
                style: CONST.CHAT_MESSAGE_STYLES.OTHER,
            })
        }
    } else {
        // Calculate wounds based on whether it's true damage

        if (woundsToAdd > 0) {
            // Get current value and update the appropriate stat based on damage type
            const currentValue = targetActor.system.gesundheit[healthKey] || 0

            await targetActor.update({
                [statKey]: currentValue + woundsToAdd,
            })

            // Send a message to chat
            await ChatMessage.create({
                content: `${damageRollDetail}${targetActor.name} erleidet ${woundsToAdd} Einschränkung${
                    woundsToAdd > 1 ? 'en' : ''
                }! (${damageTypeLabel} Schaden: ${damage})`,
                speaker: speaker,
                ...sourceFlavor,
                style: CONST.CHAT_MESSAGE_STYLES.OTHER,
            })
        } else {
            // Send a message when damage wasn't high enough
            await ChatMessage.create({
                content: `${damageRollDetail}${targetActor.name} erleidet keine Einschränkungen - der Schaden (${damage}) war nicht hoch genug.`,
                speaker: speaker,
                ...sourceFlavor,
                style: CONST.CHAT_MESSAGE_STYLES.OTHER,
            })
        }
    }

    // Some spells specify their own side-effect check independently of damage.
    if (healthKey === 'wunden' && inflictedWounds >= 2 && !suppressElementalSideEffect) {
        await requestDamageElementalCheck(targetActor, {
            effectId: behavior.elementalSideEffect,
            behavior,
            woundsInflicted: inflictedWounds,
            speaker,
        })
    }
    if (damageAmount > 0) await requestConcentrationDisturbance(targetActor, inflictedWounds)
}

/**
 * Handles multiple modifications and updates roll values accordingly.
 * @param {Object} allModifications - The modifications to be processed.
 * @param {Object} rollValues - The object containing roll values to be updated.
 * @returns {Array} Updated roll values.
 */
export function handleModifications(allModifications, rollValues) {
    // Sort all modifications by operator type
    allModifications.sort((a, b) => {
        const operatorOrder = { ADD: 0, SUBTRACT: 0, SET: 0, MULTIPLY: 1, DIVIDE: 1 }
        return operatorOrder[a.modification.operator] - operatorOrder[b.modification.operator]
    })

    // First check for ZERO_DAMAGE
    allModifications.forEach(({ modification, manoever }) => {
        if (modification.type === 'ZERO_DAMAGE') {
            rollValues.nodmg.name = manoever.name
            rollValues.nodmg.value = true
        }
    })

    let originalRessourceCost = rollValues.mod_energy || 0
    // Process all modifications in sorted order
    allModifications.forEach(
        ({ modification, manoever: dynamicManoever, number, check, trefferZoneInput }) => {
            let result
            if ((check && number) || number) {
                result = processModification(
                    modification,
                    number,
                    dynamicManoever.name,
                    null,
                    rollValues,
                    originalRessourceCost,
                )
                rollValues = result.rollValues
                originalRessourceCost = result.originalRessourceCost
            } else if (check) {
                result = processModification(
                    modification,
                    1,
                    dynamicManoever.name,
                    null,
                    rollValues,
                    originalRessourceCost,
                )
                rollValues = result.rollValues
                originalRessourceCost = result.originalRessourceCost
            } else if (trefferZoneInput) {
                rollValues.trefferzone = trefferZoneInput
                result = processModification(
                    modification,
                    1,
                    dynamicManoever.name,
                    trefferZoneInput,
                    rollValues,
                    originalRessourceCost,
                )
                rollValues = result.rollValues
                originalRessourceCost = result.originalRessourceCost
            }
        },
    )

    return [
        rollValues.mod_at,
        rollValues.mod_vt,
        rollValues.mod_dm,
        rollValues.mod_energy,
        rollValues.text_at,
        rollValues.text_vt,
        rollValues.text_dm,
        rollValues.text_energy,
        rollValues.trefferzone,
        rollValues.schaden,
        rollValues.nodmg,
        rollValues.damageType,
        rollValues.trueDamage,
        rollValues.durationBonus || 0,
        rollValues.maechtigeMagieQs || 0,
        originalRessourceCost,
    ]
}
