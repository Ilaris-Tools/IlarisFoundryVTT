import {
    applyDamageToTarget,
    resolveDamageExecutorUserId,
    resolveTargetActorForDamage,
} from '../dialogs/shared-dialog-helpers.js'
import {
    IlarisAutomatisierungSettingNames,
    ConfigureGameSettingsCategories,
    IlarisGameSettingNames,
} from '../../settings/configure-game-settings.model.js'

const pendingManeuverDefenseMessages = new Set()
const pendingManeuverDefensePairs = new Set()

function activeGM() {
    const users = Array.from(game.users?.values?.() || game.users || [])
    return users.find((user) => user.active && user.isGM)?.id === game.user?.id
}

function rollOutcome(roll, item) {
    const face = roll?.dice?.[0]?.results?.find((result) => result.active)?.result
    if (!Number.isFinite(Number(face))) return null
    const threshold = Number(item.system?.computed?.combatMechanics?.fumbleThreshold ?? 1)
    return { crit: Number(face) === 20, fumble: Number(face) <= threshold }
}

/** Resolve owner-authored attack and defense messages into a trusted defense outcome. */
export async function authorizeManeuverDefenseMessage(defenseMessageId) {
    if (!activeGM() || !defenseMessageId || pendingManeuverDefenseMessages.has(defenseMessageId))
        return null

    pendingManeuverDefenseMessages.add(defenseMessageId)
    try {
        const defenseMessage = game.messages?.get?.(defenseMessageId)
        const defenseEvidence = defenseMessage?.flags?.Ilaris?.defenseResolution
        if (
            !defenseMessage ||
            defenseMessage.flags?.Ilaris?.defenseResolutionConsumed ||
            !defenseEvidence?.attackMessageId ||
            !defenseEvidence.actorUuid ||
            !defenseEvidence.itemUuid ||
            !Array.isArray(defenseEvidence.selectedManeuvers)
        )
            return null

        const attackMessage = game.messages?.get?.(defenseEvidence.attackMessageId)
        const attackEvidence = attackMessage?.flags?.Ilaris?.attackResolution
        if (
            !attackMessage ||
            !attackEvidence?.actorUuid ||
            !attackEvidence.itemUuid ||
            !Array.isArray(attackEvidence.targetActorUuids) ||
            !attackEvidence.targetActorUuids.includes(defenseEvidence.actorUuid) ||
            attackMessage.flags?.Ilaris?.defenseResolutionConsumedActors?.includes(
                defenseEvidence.actorUuid,
            )
        )
            return null

        const [attacker, attackerItem, defender, defenderItem] = await Promise.all([
            fromUuid(attackEvidence.actorUuid),
            fromUuid(attackEvidence.itemUuid),
            fromUuid(defenseEvidence.actorUuid),
            fromUuid(defenseEvidence.itemUuid),
        ])
        const attackAuthor = attackMessage.author
        const defenseAuthor = defenseMessage.author
        const ownerLevel = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3
        if (
            attacker?.documentName !== 'Actor' ||
            defender?.documentName !== 'Actor' ||
            attackerItem?.parent?.uuid !== attacker.uuid ||
            defenderItem?.parent?.uuid !== defender.uuid ||
            !['nahkampfwaffe', 'angriff'].includes(defenderItem.type) ||
            !attackAuthor ||
            !defenseAuthor ||
            attackMessage.speaker?.actor !== attacker.id ||
            defenseMessage.speaker?.actor !== defender.id ||
            attacker.testUserPermission?.(attackAuthor, ownerLevel) !== true ||
            defender.testUserPermission?.(defenseAuthor, ownerLevel) !== true
        )
            return null

        const attackRoll = attackMessage.rolls?.[0]
        const defenseRoll = defenseMessage.rolls?.[0]
        const attackTotal = Number(attackRoll?.total)
        const defenseTotal = Number(defenseRoll?.total)
        const attack = rollOutcome(attackRoll, attackerItem)
        const defense = rollOutcome(defenseRoll, defenderItem)
        if (!Number.isFinite(attackTotal) || !Number.isFinite(defenseTotal) || !attack || !defense)
            return null

        const defenderWins =
            (attack.crit && defense.crit) || (attack.fumble && defense.fumble)
                ? defenseTotal >= attackTotal
                : attack.crit
                  ? false
                  : defense.crit
                    ? true
                    : attack.fumble
                      ? true
                      : defense.fumble
                        ? false
                        : defenseTotal >= attackTotal
        if (!defenderWins) return null

        let selectedPacks
        try {
            selectedPacks = JSON.parse(
                game.settings.get(
                    ConfigureGameSettingsCategories.Ilaris,
                    IlarisGameSettingNames.manoeverPacks,
                ) || '[]',
            )
        } catch {
            return null
        }

        const maneuvers = []
        for (const [index, selection] of defenseEvidence.selectedManeuvers.entries()) {
            if (!selection?.uuid) continue
            const maneuver = await fromUuid(selection.uuid)
            if (
                maneuver?.type !== 'manoever' ||
                maneuver.system?.gruppe != 13 ||
                !selectedPacks.includes(maneuver.pack) ||
                maneuver._manoeverRequirementsFulfilled?.(defender, defenderItem) !== true
            )
                continue

            const input = maneuver.system?.input || {}
            const submitted = selection.inputValue || {}
            let inputValue = submitted.value
            if (submitted.field !== input.field) continue
            if (input.field === 'NUMBER') {
                inputValue = Number(inputValue)
                if (
                    !Number.isFinite(inputValue) ||
                    inputValue < Number(input.min ?? -Infinity) ||
                    inputValue > Number(input.max ?? Infinity)
                )
                    continue
            } else if (input.field === 'CHECKBOX') {
                if (inputValue !== true) continue
            } else if (input.field === 'SELECTOR') {
                const choices = Array.isArray(input.choices) ? input.choices : []
                if (!choices.some((choice) => (choice.value ?? choice.id ?? choice) === inputValue))
                    continue
            }

            const preEffects = (
                Array.isArray(maneuver.system?.preEffects)
                    ? maneuver.system.preEffects
                    : Object.values(maneuver.system?.preEffects || {})
            ).filter((effect) => effect.activation === 'onSuccessfulDefense')
            if (preEffects.length)
                maneuvers.push({
                    maneuver,
                    input: { field: input.field, value: inputValue },
                    preEffects,
                    applicationId: `${defenseMessage.id}:${index}`,
                })
        }

        if (!maneuvers.length) return null
        const consumedActors = attackMessage.flags?.Ilaris?.defenseResolutionConsumedActors || []
        await attackMessage.setFlag('Ilaris', 'defenseResolutionConsumedActors', [
            ...consumedActors,
            defender.uuid,
        ])
        await defenseMessage.update({ 'flags.Ilaris.defenseResolutionConsumed': true })
        return { attackMessage, defenseMessage, attacker, defender, defenseTotal, maneuvers }
    } finally {
        pendingManeuverDefenseMessages.delete(defenseMessageId)
    }
}

/** Apply effects authorized from the stored attack and defense rolls. */
export async function handleManeuverDefenseEffectRequest(data) {
    const defenseId = data?.defenseMessageId
    const resolution = game.messages?.get?.(defenseId)?.flags?.Ilaris?.defenseResolution
    if (!defenseId || !resolution?.attackMessageId || !resolution.actorUuid) return
    const pairKey = `${resolution.attackMessageId}:${resolution.actorUuid}`
    if (pendingManeuverDefensePairs.has(pairKey)) return
    pendingManeuverDefensePairs.add(pairKey)
    try {
        const evidence = await authorizeManeuverDefenseMessage(defenseId)
        if (!evidence) return
        const { applyPreEffects, toArray } =
            await import('../../effects/pre-effects/pre-effects-processor.js')
        for (const { maneuver, input, preEffects, applicationId } of evidence.maneuvers) {
            const selectedManeuver = {
                id: maneuver.id,
                uuid: maneuver.uuid,
                name: maneuver.name,
                system: { preEffects: toArray(preEffects) },
                inputValue: input,
                applicationId,
            }
            await applyPreEffects(
                { success: true, roll: { total: evidence.defenseTotal } },
                {
                    item: selectedManeuver,
                    actor: evidence.defender,
                    speaker: ChatMessage.getSpeaker({ actor: evidence.defender }),
                    selectedActors: [{ actorId: evidence.attacker.id }],
                },
                {
                    selector: input.field === 'SELECTOR' ? input.value : '',
                    inputValue: input.value,
                },
                {
                    sourceItem: selectedManeuver,
                    sourceActor: evidence.defender,
                    sourceType: 'maneuver',
                    preEffects,
                    applicationId,
                },
            )
        }
    } finally {
        pendingManeuverDefensePairs.delete(pairKey)
    }
}

/**
 * Hook handler for `Ilaris.postAngriff`.
 *
 * Dispatches defense prompts (as whispered chat messages) to all selected
 * target actors after an attack roll has been posted to chat.
 *
 * Previously this logic lived in `CombatDialog.handleTargetSelection`.
 *
 * @param {object} rollResult - The evaluated attack roll result.
 * @param {CombatDialog} dialog  - The dialog that fired the hook.
 */
export async function dispatchAttackDefensePrompts(rollResult, dialog) {
    const useTargetSelection = game.settings.get(
        ConfigureGameSettingsCategories.Ilaris,
        IlarisAutomatisierungSettingNames.useTargetSelection,
    )
    if (!useTargetSelection) return

    const castRecipient = dialog._validatedCastRecipient
    const targets = castRecipient?.singleActorTarget
        ? castRecipient.targetingMode === 'automatic'
            ? castRecipient.targets
            : []
        : dialog.selectedActors
    if (!targets?.length) return

    const attackType = dialog.attackType

    // For ranged attacks only dispatch when the attack was successful;
    // for melee always dispatch.
    if (!((rollResult.success && attackType === 'ranged') || attackType === 'melee')) return

    for (const target of targets) {
        const { targetActor } = resolveTargetActorForDamage(target)
        if (!targetActor) continue

        const targetRollResult = dialog.createBallisticTargetRoll
            ? dialog.createBallisticTargetRoll(rollResult, target)
            : rollResult
        if (!targetRollResult) continue

        let weapons = []

        if (
            targetActor.type === 'kreatur' &&
            targetActor.angriffe &&
            Array.isArray(targetActor.angriffe)
        ) {
            weapons = targetActor.angriffe
            if (attackType === 'ranged') {
                weapons = weapons.filter((weapon) =>
                    weapon.system?.eigenschaften?.find((eig) => eig.name === 'Schild'),
                )
            }
        } else {
            const mainWeapon = targetActor.items.find(
                (item) => item.type === 'nahkampfwaffe' && item.system.hauptwaffe === true,
            )
            const secondaryWeapon = targetActor.items.find(
                (item) =>
                    item.type === 'nahkampfwaffe' &&
                    item.system.nebenwaffe === true &&
                    (!mainWeapon || item.id !== mainWeapon.id),
            )

            if (mainWeapon) weapons.push(mainWeapon)
            if (secondaryWeapon) weapons.push(secondaryWeapon)

            if (attackType === 'ranged') {
                weapons = weapons.filter((weapon) => weapon.system?.eigenschaften?.schild === true)
            }
        }

        let buttonsHtml = ''
        for (const weapon of weapons) {
            buttonsHtml += `
                <button class="defend-button" data-actor-id="${
                    targetActor.id
                }" data-weapon-id="${weapon.id}" data-distance="${
                    target.distance
                }" data-attacker-id="${
                    dialog.actor.id
                }" data-attack-type="${attackType}" data-attack-message-id="${
                    dialog.lastAttackMessageId || ''
                }" data-roll-result='${encodeURIComponent(
                    JSON.stringify(targetRollResult, (key, value) =>
                        typeof value === 'function' ? undefined : value,
                    ),
                )}'>
                    <i class="fas fa-shield-alt"></i>
                    Verteidigen mit ${weapon.name}
                </button>`
        }

        // Akrobatik defense button for ranged attacks
        if (attackType === 'ranged') {
            buttonsHtml += `
                <button class="defend-button defend-akrobatik" data-actor-id="${
                    targetActor.id
                }" data-weapon-id="akrobatik" data-distance="${
                    target.distance
                }" data-attacker-id="${
                    dialog.actor.id
                }" data-attack-type="${attackType}" data-attack-message-id="${
                    dialog.lastAttackMessageId || ''
                }" data-roll-result='${encodeURIComponent(
                    JSON.stringify(targetRollResult, (key, value) =>
                        typeof value === 'function' ? undefined : value,
                    ),
                )}'>
                    <i class="fas fa-running"></i>
                    Verteidigen mit Akrobatik
                </button>`
        }

        if (attackType === 'ranged') {
            buttonsHtml += `
                <button class="defend-button" data-actor-id="${targetActor.id}"
                    data-weapon-id="no-defense" data-distance="${target.distance}"
                    data-attacker-id="${dialog.actor.id}" data-attack-type="${attackType}"
                    data-attack-message-id="${dialog.lastAttackMessageId || ''}"
                    data-roll-result='${encodeURIComponent(JSON.stringify(targetRollResult))}'>
                    Nicht verteidigen
                </button>`
        }

        if (!buttonsHtml) {
            buttonsHtml = '<p style="color: #aa0000;">Keine Haupt- oder Nebenwaffe gefunden.</p>'
        }

        const content = `
            <div class="defense-prompt" style="padding: 10px;">
                <p>${dialog.actor.name} greift dich mit ${dialog.item.name} an!</p>
                <p>Entfernung: ${target.distance} Distanz</p>
                <div class="defense-buttons" style="display: flex; flex-wrap: wrap;">
                    ${buttonsHtml}
                </div>
            </div>
        `

        await routeDefensePromptToOwner(targetActor, content)
    }
}

/**
 * Route a defense prompt to the responsible owner client.
 *
 * @param {Actor} targetActor - Defender actor
 * @param {string} content - Chat message HTML
 */
async function routeDefensePromptToOwner(targetActor, content) {
    const executorUserId = resolveDamageExecutorUserId(targetActor)
    if (!executorUserId) {
        ui.notifications.warn(
            `Keine berechtigte aktive Benutzerinstanz fuer Verteidigung von ${targetActor.name} gefunden.`,
        )
        return
    }

    const whisperUserIds = getDefensePromptWhisperRecipients(executorUserId)
    const eventId = foundry.utils.randomID(16)

    const payload = {
        eventId,
        executorUserId,
        targetActorId: targetActor.id,
        content,
        whisperUserIds,
    }

    game?.socket?.emit('system.Ilaris', {
        type: 'createDefensePromptByOwner',
        data: payload,
    })

    if (executorUserId === game.user.id) {
        await handleDefensePromptSocketEvent(payload)
    }
}

/**
 * Build whisper recipients for defense prompts.
 * Includes designated executor and all active GMs.
 *
 * @param {string} executorUserId - Selected owner executor
 * @returns {string[]} Recipient user ids
 */
function getDefensePromptWhisperRecipients(executorUserId) {
    const recipients = new Set([executorUserId])
    for (const user of game.users) {
        if (user.active && user.isGM) {
            recipients.add(user.id)
        }
    }
    return Array.from(recipients)
}

/**
 * Handle defense prompt socket event on the designated client.
 *
 * @param {Object} data - Socket payload
 */
export async function handleDefensePromptSocketEvent(data) {
    const { eventId, executorUserId, targetActorId, content, whisperUserIds } = data || {}
    if (!eventId || !executorUserId || !targetActorId || !content) return
    if (executorUserId !== game.user.id) return

    if (!window._ilarisProcessedDefensePromptEvents) {
        window._ilarisProcessedDefensePromptEvents = new Set()
    }
    if (window._ilarisProcessedDefensePromptEvents.has(eventId)) return
    window._ilarisProcessedDefensePromptEvents.add(eventId)

    if (window._ilarisProcessedDefensePromptEvents.size > 1000) {
        const iterator = window._ilarisProcessedDefensePromptEvents.values()
        const first = iterator.next().value
        window._ilarisProcessedDefensePromptEvents.delete(first)
    }

    await ChatMessage.create({
        speaker: { alias: 'Combat System' },
        content,
        whisper: whisperUserIds?.length ? whisperUserIds : ChatMessage.getWhisperRecipients('GM'),
        flags: {
            Ilaris: {
                defensePrompt: true,
                targetActorId,
                defensePromptEventId: eventId,
            },
        },
    })
}

/**
 * Hook handler for `Ilaris.postSchaden`.
 *
 * Applies the damage roll result to all selected target actors.
 *
 * Previously this logic lived inline in `AngriffDialog._schadenKlick` and
 * `FernkampfAngriffDialog._schadenKlick`.
 *
 * @param {object} rollResult - The evaluated damage roll result.
 * @param {CombatDialog} dialog  - The dialog that fired the hook.
 */
async function handlePostSchaden(rollResult, dialog) {
    if (!dialog.selectedActors || dialog.selectedActors.length === 0) return

    for (const target of dialog.selectedActors) {
        await applyDamageToTarget(
            target,
            rollResult.roll.total,
            dialog.damageType,
            dialog.trueDamage,
            dialog.speaker,
        )
    }
}

/**
 * Register all combat-dialog hook handlers.
 *
 * Call this once during system initialisation (from `scripts/combat/hooks.js`).
 * Each handler is registered exactly once via a guard flag.
 */
export function registerCombatDialogHandlers() {
    if (window._ilarisCombatDialogHandlersRegistered) return
    window._ilarisCombatDialogHandlersRegistered = true

    Hooks.on('Ilaris.postAngriff', dispatchAttackDefensePrompts)
    Hooks.on('Ilaris.postSchaden', handlePostSchaden)
}
