import { openSkillDialog } from '../../skills/skills-api.js'
import {
    buildAssociatedTalentOptions,
    getOwnedSkillTalents,
} from '../../dice/skill-dialog-options.js'
import { toArray } from './pre-effects-processor.js'
import { resolveTargetActorForDamage } from '../../combat/dialogs/shared-dialog-helpers.js'
import { indexSideEffectDefinitions } from '../../settings/side-effect-definitions.js'

/**
 * Resolve the Actor that receives a resistance prompt or result.
 *
 * Current prompts retain their token-aware target payload so unlinked Token
 * Actors are selected before a world Actor with the same source id. Older
 * rendered prompts may only carry a UUID or actor id, which remain safe
 * compatibility fallbacks in that order.
 *
 * @param {object} preEffectData - Serialized resistance prompt payload
 * @returns {Promise<Actor|null>}
 */
export async function resolveResistTargetActor(preEffectData = {}) {
    const target = preEffectData.target
    if (preEffectData.target) {
        const { targetActor } = resolveTargetActorForDamage(target)
        if (targetActor) return targetActor
    }

    if (preEffectData.targetActorUuid) {
        const document = await foundry.utils.fromUuid(preEffectData.targetActorUuid)
        if (document?.documentName === 'Actor') {
            if (!target?.tokenId && target?.actorLink !== false) return document
            if (
                target?.actorLink === true &&
                target.actorId &&
                document.id === target.actorId &&
                document.uuid === `Actor.${target.actorId}`
            )
                return document
            if (
                target?.tokenId &&
                document.token?.id === target.tokenId &&
                (!target.sceneId || document.token.parent?.id === target.sceneId)
            )
                return document
        }
    }

    if (target?.tokenId || target?.actorLink === false) return null
    return game.actors.get(preEffectData.targetActorId) || null
}

function resistanceDamageTarget(preEffectData, actor) {
    const target = preEffectData.target
    if (!target) return null
    if (target.actorLink === true && !resolveTargetActorForDamage(target).targetActor)
        return { actorId: actor.id, actorLink: true }
    return { ...target, sceneId: target.sceneId || actor.token?.parent?.id }
}

/**
 * Register the resist test system: socket listener, click delegation, and resolution.
 */
export function registerResistHandler() {
    // Click delegation for resist buttons
    if (!window._ilarisResistButtonHookRegistered) {
        window._ilarisResistButtonHookRegistered = true
        Hooks.on('renderChatMessageHTML', (message, htmlDOM) => {
            htmlDOM.querySelectorAll('.resist-button').forEach((button) => {
                button.addEventListener('click', async function () {
                    const clickedButton = this
                    clickedButton.disabled = true

                    let preEffectData
                    try {
                        preEffectData = JSON.parse(
                            decodeURIComponent(this.dataset.preEffectData || '{}'),
                        )
                    } catch (e) {
                        console.error('Failed to parse resist preEffect data:', e)
                        return
                    }

                    const actor = await resolveResistTargetActor(preEffectData)
                    if (!actor) {
                        ui.notifications.warn('Akteur wurde nicht gefunden.')
                        clickedButton.disabled = false
                        return
                    }

                    // Mark prompt as handled
                    const chatMessage = htmlDOM.closest('.chat-message')
                    chatMessage.classList.remove('ilaris-resist-prompt-highlight')
                    chatMessage.classList.add('resist-handled')
                    htmlDOM.querySelectorAll('.resist-button').forEach((b) => {
                        b.disabled = true
                    })

                    await handleResistClick(actor, preEffectData, clickedButton)
                    if (!clickedButton.disabled) {
                        chatMessage.classList.remove('resist-handled')
                        chatMessage.classList.add('ilaris-resist-prompt-highlight')
                    }
                })
            })
        })
    }
}

export function resolveInitialResistTalent(talents, configuredTalent) {
    return talents?.some((talent) => talent.name === configuredTalent) ? configuredTalent : ''
}

const DEFAULT_RESIST_DIFFICULTY = 12

function toFiniteNumber(value) {
    if (value === undefined || value === null || value === '') return null
    const number = typeof value === 'number' ? value : Number(value)
    return Number.isFinite(number) ? number : null
}

/** Resolve the immutable difficulty of a resistance prompt. */
export function resolveResistDifficulty(preEffectData) {
    const avoidTest = preEffectData?.avoidTest || {}
    const elementalMagicBonus =
        Array.isArray(preEffectData?.elementalSideEffectIds) &&
        preEffectData.elementalSideEffectIds.length > 0 &&
        preEffectData.elementalSource !== 'damage'
            ? (toFiniteNumber(preEffectData?.maechtigeQs) ?? 0) * 4
            : 0
    if (avoidTest.resistDifficultySource === 'triggeringRoll') {
        const triggeringRollTotal = toFiniteNumber(preEffectData?.triggeringRollTotal)
        if (triggeringRollTotal !== null) {
            return {
                difficulty: triggeringRollTotal + elementalMagicBonus,
                missingTriggeringRoll: false,
            }
        }
        return {
            difficulty: DEFAULT_RESIST_DIFFICULTY + elementalMagicBonus,
            missingTriggeringRoll: true,
        }
    }

    const baseDifficulty = toFiniteNumber(avoidTest.resistDifficulty) ?? DEFAULT_RESIST_DIFFICULTY
    const maechtigeQs = toFiniteNumber(preEffectData?.maechtigeQs) ?? 0
    return { difficulty: baseDifficulty + maechtigeQs * 4, missingTriggeringRoll: false }
}

/**
 * Handle a resist button click: open FertigkeitDialog and wait for result.
 */
async function handleResistClick(actor, preEffectData, button) {
    const avoidTest = { ...(preEffectData.avoidTest || {}) }
    const eventId = preEffectData.eventId
    const spellItemUuid = preEffectData.spellUuid
    const spellName = preEffectData.spellName || ''

    const { difficulty: resistDifficulty, missingTriggeringRoll } =
        resolveResistDifficulty(preEffectData)
    if (missingTriggeringRoll) {
        ui?.notifications?.warn(
            'Die auslösende Probe ist nicht verfügbar. Widerstandsschwierigkeit ist 12.',
        )
    }

    const attributeChoices = (avoidTest.attributChoices || []).filter(
        (attribute) => actor.system?.attribute?.[attribute]?.pw !== undefined,
    )
    if (attributeChoices.length > 1) {
        const selectedAttribute = await foundry.applications.api.DialogV2.wait({
            window: { title: 'Widerstandsprobe' },
            content: '<p>Wähle das Attribut für die Widerstandsprobe.</p>',
            buttons: attributeChoices.map((attribute) => ({
                action: attribute,
                label: `${CONFIG.ILARIS.label?.[attribute] || attribute} (PW ${actor.system.attribute[attribute].pw})`,
                callback: () => attribute,
            })),
            rejectClose: false,
        })
        if (!selectedAttribute) {
            button.disabled = false
            return
        }
        avoidTest.attribut = selectedAttribute
    }

    // Resolve skill or attribute for the dialog
    let dialogOptions

    if (avoidTest.fertigkeit) {
        // Skill-based resist: find the skill by name in the actor's profan.fertigkeiten array
        const skills = Array.isArray(actor.profan?.fertigkeiten) ? actor.profan.fertigkeiten : []
        const skillIndex = skills.findIndex((f) => f.name === avoidTest.fertigkeit)

        if (skillIndex === -1) {
            await resolveMissingCreatureResistance(actor, preEffectData, button)
            return
        }

        const skill = skills[skillIndex]

        const { options: talentOptions } = await buildAssociatedTalentOptions(
            skill.name,
            getOwnedSkillTalents(actor, skill),
            actor,
        )
        const initialTalent = resolveInitialResistTalent(talentOptions, avoidTest.talent)

        dialogOptions = {
            probeType: 'fertigkeit',
            fertigkeitKey: skill.id,
            fertigkeitName: skill.name,
            pw: skill.system.pw,
            talentOptions,
            initialTalent,
            initialTalentKey: initialTalent ? undefined : '-2',
            success_val: resistDifficulty,
            resistAgainst: spellName,
            attributeTargets: [
                skill.system.attribut_0,
                skill.system.attribut_1,
                skill.system.attribut_2,
            ],
        }
    } else if (avoidTest.attribut) {
        // Attribute-based resist: compute PW from actor's attribute
        const attributKey = avoidTest.attribut
        const attributValue = actor.system.attribute[attributKey]?.pw
        const attributLabel = CONFIG.ILARIS.label[attributKey] || attributKey

        if (attributValue === undefined) {
            ui.notifications.warn(`Attribut "${attributKey}" nicht auf diesem Akteur gefunden.`)
            button.disabled = false
            return
        }

        dialogOptions = {
            probeType: 'attribut',
            fertigkeitKey: attributKey,
            fertigkeitName: attributLabel,
            pw: attributValue,
            success_val: resistDifficulty,
            resistAgainst: spellName,
            attributeTargets: [attributKey],
        }
    } else {
        // Fallback: neither fertigkeit nor attribut configured
        ui.notifications.warn('Keine Fertigkeit oder Attribut für Widerstandsprobe konfiguriert.')
        button.disabled = false
        return
    }

    // Open FertigkeitDialog for resist test
    const dialog = await openSkillDialog(actor, dialogOptions)

    if (!dialog) {
        button.disabled = false
        return
    }

    // Attach resist context for the resolution hook
    dialog._resistContext = {
        eventId,
        preEffectData,
        spellUuid: spellItemUuid,
    }
}

/** Let the GM judge a missing creature resistance without inventing a probe value. */
async function resolveMissingCreatureResistance(actor, preEffectData, button) {
    if (!game.user?.isGM) {
        ui.notifications.warn(
            'Die Fertigkeit fehlt. Ein Spielleiter muss den Widerstand entscheiden.',
        )
        button.disabled = false
        return
    }

    const escape = (value) =>
        String(value ?? '').replace(
            /[&<>"']/g,
            (character) =>
                ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#39;',
                })[character],
        )
    const decision = await foundry.applications.api.DialogV2.wait({
        window: { title: 'Widerstand manuell entscheiden' },
        content: `<p><strong>${escape(actor.name)}</strong> besitzt die geforderte Fertigkeit <strong>${escape(preEffectData.avoidTest?.fertigkeit)}</strong> für <strong>${escape(preEffectData.spellName)}</strong> nicht. Entscheide den Widerstand manuell; es wird kein Probenwert angenommen.</p>`,
        buttons: [
            { action: 'success', label: 'Widerstand gelungen', callback: () => true },
            { action: 'failure', label: 'Widerstand misslungen', callback: () => false },
        ],
        rejectClose: false,
    })
    if (typeof decision !== 'boolean') {
        button.disabled = false
        return
    }
    await processResistResult(null, { rollResult: { success: decision } }, preEffectData)
}

/**
 * Register the postSkillRoll listener that processes resist test results.
 */
export function registerResistResolutionListener() {
    if (globalThis.CONFIG?.queries) {
        CONFIG.queries['Ilaris.resolveResistance'] = async (request, { user }) => {
            if (!game.user?.isGM || typeof request?.success !== 'boolean')
                throw new Error('Ungültige Widerstandsentscheidung.')
            const prompt = game.messages?.contents?.find(
                (message) =>
                    message.flags?.ilaris?.resistPrompt &&
                    message.flags.ilaris.eventId === request.eventId,
            )
            const encoded = prompt?.content?.match(/data-pre-effect-data="([^"]+)"/)?.[1]
            if (!encoded) throw new Error('Die Widerstandsaufforderung ist nicht mehr verfügbar.')
            const data = JSON.parse(decodeURIComponent(encoded))
            if (data.eventId !== request.eventId)
                throw new Error('Ungültige Widerstandsaufforderung.')
            const actor = await resolveResistTargetActor(data)
            if (
                !actor ||
                (!user.isGM &&
                    !actor.testUserPermission(user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER))
            )
                throw new Error('Keine Berechtigung für diese Widerstandsentscheidung.')
            await processResistResult(
                null,
                { rollResult: { success: request.success } },
                data,
                true,
            )
        }
    }
    if (!window._ilarisResistResolutionRegistered) {
        window._ilarisResistResolutionRegistered = true
        Hooks.on('Ilaris.postSkillRoll', async (dialog, payload) => {
            if (!dialog._resistContext) return

            const { eventId, preEffectData, spellUuid } = dialog._resistContext

            try {
                await processResistResult(dialog, payload, preEffectData)
            } catch (e) {
                console.error('Ilaris | Failed to process resist result:', e)
            }

            // Clean up
            delete dialog._resistContext
        })
    }
}

/**
 * Process a resist test result: apply or skip the pre-effect.
 */
const processedResistEvents = new Map()

async function processResistResult(dialog, payload, preEffectData, authorizedWriter = false) {
    const success = payload?.rollResult?.success
    if (typeof success !== 'boolean') return
    const eventId = preEffectData?.eventId
    const activeGM = game.users?.activeGM
    if (eventId && activeGM && activeGM.id !== game.user?.id && !authorizedWriter) {
        return activeGM.query('Ilaris.resolveResistance', { eventId, success })
    }
    if (
        eventId &&
        game.messages?.contents?.some(
            (message) =>
                message.flags?.ilaris?.resistResult && message.flags.ilaris.eventId === eventId,
        )
    )
        return
    if (eventId && processedResistEvents.has(eventId)) return processedResistEvents.get(eventId)
    let applicationStarted = false
    const processing = (async () => {
        const actor = await resolveResistTargetActor(preEffectData)
        if (!actor) throw new Error('Der Zielakteur für die Widerstandsprobe ist nicht verfügbar.')
        applicationStarted = true
        const sideResults = await applyResistResult(dialog, payload, preEffectData)
        const executor = resolveResistExecutorUserId(actor)
        const recipients = [
            ...new Set(
                [
                    executor,
                    ...game.users.filter((user) => user.active && user.isGM).map((user) => user.id),
                ].filter(Boolean),
            ),
        ]
        if (!recipients.length) return
        let description = describeResistanceOutcomes(preEffectData, { result: true })[
            success ? 'success' : 'failure'
        ]
        if (!success && Array.isArray(sideResults) && sideResults.length) {
            const base = describeResistanceOutcomes(
                {
                    ...preEffectData,
                    elementalSideEffectIds: [],
                },
                { result: true },
            ).failure
            const definitions = indexSideEffectDefinitions()
            const sideDescriptions = sideResults.map(({ id, status }) => {
                const label = definitions[id]?.label || 'Unbekannter Nebeneffekt'
                if (status === 'manual') return `${label} (Spielleitung: Token manuell bewegen)`
                return `${label} (${status === 'applied' ? 'angewendet' : 'Wirkung nicht bestätigt'})`
            })
            const unknown = toArray(preEffectData.elementalSideEffectIds).some(
                (id) => !definitions[id],
            )
            description = [
                base === 'Wirkung prüfen' ? '' : base,
                ...sideDescriptions,
                unknown ? 'unbekannter Nebeneffekt (Wirkung prüfen)' : '',
            ]
                .filter(Boolean)
                .join('; ')
        }
        const content = await foundry.applications.handlebars.renderTemplate(
            'systems/Ilaris/scripts/effects/pre-effects/templates/resistance-result.hbs',
            { outcome: success ? 'gelungen' : 'misslungen', description },
        )
        await ChatMessage.create({
            content,
            speaker: ChatMessage.getSpeaker({ actor }),
            whisper: recipients,
            flags: { ilaris: { resistResult: true, eventId: eventId || '' } },
        })
    })()
    if (eventId) {
        processedResistEvents.set(eventId, processing)
        if (processedResistEvents.size > 1000)
            processedResistEvents.delete(processedResistEvents.keys().next().value)
    }
    try {
        await processing
    } catch (error) {
        if (eventId && !applicationStarted) processedResistEvents.delete(eventId)
        if (applicationStarted)
            ui?.notifications?.error(
                'Die Widerstandsfolge wurde möglicherweise teilweise verarbeitet. Bitte Ergebnis und Wirkungen manuell prüfen, bevor erneut ausgelöst wird.',
            )
        throw error
    }
}

async function applyResistResult(dialog, payload, preEffectData) {
    const resistSuccess = payload?.rollResult?.success
    let sideResults = []

    if (preEffectData?.traversal) {
        const targetActor = await resolveResistTargetActor(preEffectData)
        if (!targetActor) return
        const { resolveZoneTraversalResistance } =
            await import('../../combat/zones/zone-lifecycle.js')
        await resolveZoneTraversalResistance(targetActor, preEffectData.traversal, resistSuccess)
        return
    }

    if (preEffectData?.zoneMovementResistance) {
        const targetActor = await resolveResistTargetActor(preEffectData)
        if (!targetActor) return
        const { resolveZoneMovementResistance } =
            await import('../../combat/zones/zone-lifecycle.js')
        await resolveZoneMovementResistance(
            targetActor,
            preEffectData.zoneMovementResistance,
            resistSuccess,
        )
        return
    }

    if (Array.isArray(preEffectData?.elementalSideEffectIds)) {
        if (!resistSuccess) {
            const targetActor = await resolveResistTargetActor(preEffectData)
            const { applyElementalSideEffectOutcomes } =
                await import('../elemental-side-effects.js')
            sideResults = await applyElementalSideEffectOutcomes(
                targetActor,
                preEffectData.elementalSideEffectIds,
                {
                    sourceId: preEffectData.eventId,
                },
            )
        }
        if (preEffectData.elementalSource === 'damage') return sideResults
    }

    if (resistSuccess && hasResistanceOutcome(preEffectData, 'success')) {
        await applyPreEffectFromResist(selectResistanceOutcome(preEffectData, 'success'))
    } else if (resistSuccess) {
        const avoidTest = preEffectData.avoidTest || {}

        if (avoidTest.diminishedOnly) {
            // Apply diminished effect
            await applyDiminishedEffect(preEffectData)
        }
        // else: effect entirely avoided — do nothing
    } else if (hasResistanceOutcome(preEffectData, 'failure')) {
        await applyPreEffectFromResist(selectResistanceOutcome(preEffectData, 'failure'))
    } else {
        // Resist failed — apply full effect
        await applyPreEffectFromResist(preEffectData)
    }
    return sideResults
}

const RESISTANCE_OUTCOME_FIELDS = [
    'changes',
    'ilarisModifiers',
    'marker',
    'condition',
    'tableManagedDisplacement',
]

function hasResistanceOutcome(preEffectData, outcome, { notify = true } = {}) {
    const selected = preEffectData?.resistanceOutcomes?.[outcome]
    if (selected?.enabled !== true) return false
    if (selected.marker?.enabled && (!selected.marker.id || !selected.marker.label)) {
        if (notify)
            ui?.notifications?.warn(
                'Ein Hinweis-Effekt für eine Widerstandsprobe benötigt Marker-ID und Anzeige.',
            )
        return false
    }
    if (
        selected.tableManagedDisplacement?.enabled === true &&
        (selected.marker?.enabled !== true || !selected.marker.id || !selected.marker.label)
    ) {
        if (notify)
            ui?.notifications?.warn(
                'Zurückstoßen (Spielleitung) benötigt einen aktivierten Hinweis-Effekt mit Marker-ID und Anzeige.',
            )
        return false
    }
    return true
}

/** Create a result-only copy without mutating serialized source data. */
export function selectResistanceOutcome(preEffectData, outcome) {
    const selected = preEffectData?.resistanceOutcomes?.[outcome]
    if (!selected?.enabled) return preEffectData

    const effective = foundry.utils.deepClone(preEffectData)
    for (const field of RESISTANCE_OUTCOME_FIELDS) {
        const fallback =
            field === 'marker' || field === 'condition'
                ? {}
                : field === 'tableManagedDisplacement'
                  ? { enabled: false }
                  : []
        effective[field] = foundry.utils.deepClone(selected[field] || fallback)
    }
    effective.resistanceOutcome = outcome
    return effective
}

/**
 * Apply the pre-effect with full values (resist failed).
 */
async function applyPreEffectFromResist(preEffectData) {
    const targetActor = await resolveResistTargetActor(preEffectData)
    if (!targetActor) return

    const spellItem = await foundry.utils.fromUuid(preEffectData.spellUuid)
    const caster = await foundry.utils.fromUuid(preEffectData.casterUuid)

    const effectiveDuration =
        preEffectData.baseDuration +
        (preEffectData.maneuverBonus || 0) +
        (preEffectData.isSelfCast ? 1 : 0)
    const maechtigeQs = preEffectData.maechtigeQs || 0

    const { createActiveEffectFromPreEffect, applyInstantPreEffect } =
        await import('./pre-effects-processor.js')

    // Build the preEffect object from serialized data
    const preEffect = {
        ...preEffectData,
        changes: preEffectData.changes || [],
    }

    if (preEffectData.instant) {
        // Instant damage — apply directly, no ActiveEffect
        const speaker = ChatMessage.getSpeaker({ actor: targetActor })
        await applyInstantPreEffect(
            targetActor,
            preEffect,
            maechtigeQs,
            speaker,
            resistanceDamageTarget(preEffectData, targetActor),
            ...(preEffectData.zoneRegionId && spellItem?.name
                ? [{ sourceName: spellItem.name }]
                : []),
        )
        return
    }

    await createActiveEffectFromPreEffect(
        targetActor,
        preEffect,
        caster,
        spellItem,
        effectiveDuration,
        maechtigeQs,
        preEffectData.preEffectIndex,
        preEffectData.applicationId,
        preEffectData.armedInputValues || {},
        preEffectData.sourceType || 'uebernatuerlich',
        preEffectData.spellModificationId || '',
        preEffectData.zoneRegionId || '',
        null,
        '',
        preEffectData.concentration || null,
    )
    await sendTableManagedDisplacementNotice(targetActor, preEffectData, spellItem)
}

/**
 * Tell the target owner and active GMs that a rules outcome requires table-managed
 * displacement. This intentionally never updates a Token document.
 */
async function sendTableManagedDisplacementNotice(targetActor, preEffectData, spellItem) {
    if (preEffectData.tableManagedDisplacement?.enabled !== true) return

    const whisper = game.users
        .filter(
            (user) =>
                user.active &&
                (user.isGM ||
                    targetActor.testUserPermission(user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER)),
        )
        .map((user) => user.id)
    if (whisper.length === 0) return

    await ChatMessage.create({
        content: `<div class="ilaris-table-managed-displacement"><p><strong>Zurückstoßen (Spielleitung)</strong></p><p>${targetActor.name} hat der Widerstandsprobe gegen ${spellItem?.name || 'den Zauber'} nicht standgehalten. Zustand und Hinweis-Effekt wurden angewendet. Die Spielleitung positioniert den Token nach den Regeln für Zurückstoßen manuell neu.</p></div>`,
        speaker: ChatMessage.getSpeaker({ actor: targetActor }),
        whisper,
        flags: {
            ilaris: {
                tableManagedDisplacement: true,
                spellUuid: preEffectData.spellUuid || '',
                spellModificationId: preEffectData.spellModificationId || '',
                targetActorUuid: targetActor.uuid || '',
                targetTokenId: preEffectData.target?.tokenId || preEffectData.targetTokenId || '',
            },
        },
    })
}

/**
 * Apply diminished effect (resist succeeded with diminishedOnly).
 */
async function applyDiminishedEffect(preEffectData) {
    const targetActor = await resolveResistTargetActor(preEffectData)
    if (!targetActor) return

    const spellItem = await foundry.utils.fromUuid(preEffectData.spellUuid)
    const caster = await foundry.utils.fromUuid(preEffectData.casterUuid)
    if (!spellItem || !caster) return

    const effectiveDuration =
        preEffectData.baseDuration +
        (preEffectData.maneuverBonus || 0) +
        (preEffectData.isSelfCast ? 1 : 0)
    const maechtigeQs = preEffectData.maechtigeQs || 0
    const avoidTest = preEffectData.avoidTest || {}

    const { createActiveEffectFromPreEffect, applyInstantPreEffect } =
        await import('./pre-effects-processor.js')

    if (preEffectData.instant) {
        // Diminished instant damage
        const speaker = ChatMessage.getSpeaker({ actor: targetActor })
        const diminishedPreEffect = {
            ...preEffectData,
            changes: toArray(preEffectData.changes).map((change) => ({
                ...change,
                value: change.diminishedValue || change.value,
                maechtigBonus: change.diminishedMaechtigBonus || change.maechtigBonus || '',
            })),
            ilarisModifiers: toArray(preEffectData.ilarisModifiers).map((modifier) => ({
                ...modifier,
                value: modifier.diminishedValue || modifier.value,
                maechtigBonus: modifier.diminishedMaechtigBonus || modifier.maechtigBonus || '',
                comparisonValue:
                    modifier.diminishedComparisonValue || modifier.comparisonValue || '',
            })),
        }
        await applyInstantPreEffect(
            targetActor,
            diminishedPreEffect,
            maechtigeQs,
            speaker,
            resistanceDamageTarget(preEffectData, targetActor),
            ...(preEffectData.zoneRegionId && spellItem?.name
                ? [{ sourceName: spellItem.name }]
                : []),
        )
        return
    }

    // Build diminished preEffect — use each change's own diminishedValue and diminishedMaechtigBonus
    const diminishedPreEffect = {
        ...preEffectData,
        changes: toArray(preEffectData.changes).map((change) => ({
            ...change,
            value: change.diminishedValue || change.value,
            maechtigBonus: change.diminishedMaechtigBonus || change.maechtigBonus || '',
        })),
        ilarisModifiers: toArray(preEffectData.ilarisModifiers).map((modifier) => ({
            ...modifier,
            value: modifier.diminishedValue || modifier.value,
            maechtigBonus: modifier.diminishedMaechtigBonus || modifier.maechtigBonus || '',
            comparisonValue: modifier.diminishedComparisonValue || modifier.comparisonValue || '',
        })),
    }

    await createActiveEffectFromPreEffect(
        targetActor,
        diminishedPreEffect,
        caster,
        spellItem,
        effectiveDuration,
        maechtigeQs,
        preEffectData.preEffectIndex,
        preEffectData.applicationId,
        preEffectData.armedInputValues || {},
        preEffectData.sourceType || 'uebernatuerlich',
        preEffectData.spellModificationId || '',
        preEffectData.zoneRegionId || '',
        null,
        '',
        preEffectData.concentration || null,
    )
}

/**
 * Send a resist prompt to a target actor.
 * @param {Actor} targetActor
 * @param {object} preEffect - Full pre-effect data (serializable)
 * @param {string} spellName
 * @param {object} speaker
 */
export function describeResistanceOutcomes(preEffect = {}, { result = false } = {}) {
    const definitions = indexSideEffectDefinitions()
    const describeBranch = (outcome) => {
        const selected = preEffect.resistanceOutcomes?.[outcome]
        const explicit = hasResistanceOutcome(preEffect, outcome, { notify: false })
        const payload = explicit ? selected : preEffect
        if (outcome === 'success' && !explicit) {
            return preEffect.avoidTest?.diminishedOnly ? 'abgeschwächte Wirkung' : 'keine Wirkung'
        }
        const parts = []
        if (payload.marker?.enabled)
            parts.push(
                payload.marker.label
                    ? `${payload.marker.label}${result ? ' (Wirkung prüfen)' : ''}`
                    : 'Hinweis-Effekt (Wirkung prüfen)',
            )
        if (payload.condition?.enabled) {
            const id = payload.condition.statusId
            const status = globalThis.CONFIG?.statusEffects?.find?.((entry) => entry.id === id)
            parts.push(
                status?.name
                    ? `${status.name}${result ? ' (Wirkung prüfen)' : ''}`
                    : 'Zustand (Wirkung prüfen)',
            )
        }
        if (toArray(payload.changes).length) parts.push('konfigurierte Änderung (Wirkung prüfen)')
        if (toArray(payload.ilarisModifiers).length)
            parts.push('konfigurierter Modifikator (Wirkung prüfen)')
        if (payload.tableManagedDisplacement?.enabled)
            parts.push('Zurückstoßen (Spielleitung: Token manuell bewegen)')
        if (outcome === 'failure') {
            for (const id of new Set(toArray(preEffect.elementalSideEffectIds))) {
                const definition = definitions[id]
                if (!definition) {
                    parts.push('unbekannter Nebeneffekt (Wirkung prüfen)')
                    continue
                }
                parts.push(
                    definition.behaviorKind === 'zurueckstossen'
                        ? `${definition.label} (Spielleitung: Token manuell bewegen)`
                        : definition.label,
                )
            }
            if (preEffect.traversal || preEffect.zoneMovementResistance)
                parts.push('Bewegungsfolge (Spielleitung: Wirkung prüfen)')
        }
        return [...new Set(parts)].join('; ') || 'Wirkung prüfen'
    }
    return { success: describeBranch('success'), failure: describeBranch('failure') }
}

export async function sendResistPrompt(targetActor, preEffect, spellName, speaker) {
    const avoidTest = preEffect.avoidTest || {}
    const testName = avoidTest.fertigkeit || avoidTest.attribut || 'Widerstand'
    const descriptions = describeResistanceOutcomes(preEffect)
    const eventId = foundry.utils.randomID(16)

    // Serialize preEffect data for the button
    const serialized = encodeURIComponent(
        JSON.stringify({
            ...preEffect,
            eventId,
            targetActorUuid: targetActor.uuid || '',
            targetActorId: targetActor.id,
            spellName,
        }),
    )

    const content = await foundry.applications.handlebars.renderTemplate(
        'systems/Ilaris/scripts/effects/pre-effects/templates/resistance-prompt.hbs',
        { spellName, testName, ...descriptions, actorId: targetActor.id, serialized },
    )

    // Route to the target's owner client
    await routeResistPromptToOwner(targetActor, content, eventId, speaker)
}

/**
 * Route a resist prompt to the target's controlling client.
 */
async function routeResistPromptToOwner(targetActor, content, eventId, speaker) {
    const executorUserId = resolveResistExecutorUserId(targetActor)
    if (!executorUserId) return

    const whisperUserIds = [executorUserId]
    // Add active GMs
    for (const user of game.users) {
        if (user.active && user.isGM && !whisperUserIds.includes(user.id)) {
            whisperUserIds.push(user.id)
        }
    }

    const messageData = {
        content,
        speaker,
        whisper: whisperUserIds,
        flags: {
            ilaris: {
                resistPrompt: true,
                eventId,
            },
        },
    }

    await ChatMessage.create(messageData)
}

/**
 * Resolve the user who should receive the resist prompt.
 */
function resolveResistExecutorUserId(targetActor) {
    if (!targetActor) return null

    const activeNonGmOwners = game.users.filter(
        (user) =>
            user.active &&
            !user.isGM &&
            targetActor.testUserPermission(user, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER),
    )

    if (activeNonGmOwners.length > 0) return activeNonGmOwners[0].id

    const activeGms = game.users.filter((user) => user.active && user.isGM)
    if (activeGms.length > 0) return activeGms[0].id

    return null
}
