import { addPendingNachbrennen } from './nachbrennen-effect.js'
import { addConditionSource } from './status-conditions.js'
import {
    DEFAULT_SIDE_EFFECT_DEFINITIONS,
    indexSideEffectDefinitions,
} from '../settings/side-effect-definitions.js'

export const ELEMENTAL_SIDE_EFFECTS = Object.freeze(
    Object.fromEntries(
        DEFAULT_SIDE_EFFECT_DEFINITIONS.map((definition) => [definition.id, definition]),
    ),
)

const warnedUnknownIds = new Set()

function supportedIds(ids) {
    const unique = [...new Set(Array.isArray(ids) ? ids : [])]
    const definitions = indexSideEffectDefinitions()
    for (const id of unique) {
        if (definitions[id] || warnedUnknownIds.has(id)) continue
        warnedUnknownIds.add(id)
        console.warn(`Ilaris | Unbekannter elementarer Nebeneffekt: ${id}`)
    }
    return unique.filter((id) => definitions[id])
}

export function resolveDamageElementalCheck({ effectId, behavior = {}, woundsInflicted } = {}) {
    const definition = indexSideEffectDefinitions()[effectId]
    if (!definition || Number(woundsInflicted) < 2 || !Number.isFinite(Number(woundsInflicted)))
        return null

    return {
        effectIds: [effectId],
        attribute: behavior.elementalSideEffectAttribute || definition.attribute,
        difficulty: 20 + 4 * (Math.floor(Number(woundsInflicted)) - 2),
    }
}

export function resolveNoDamageElementalCheck({ effectIds, avoidTest = {}, behavior = {} } = {}) {
    const ids = supportedIds(effectIds)
    if (!ids.length) return null

    const selected = { ...avoidTest, enabled: true }
    if (!selected.fertigkeit && !selected.attribut) {
        const configured = behavior.elementalSideEffectAttribute
        const fallbackAttributes = [
            ...new Set(ids.map((id) => indexSideEffectDefinitions()[id].attribute)),
        ]
        if (fallbackAttributes.length > 1) {
            throw new Error(
                'Mehrere elementare Nebeneffekte benötigen ein Attribut oder eine Fertigkeit für die Konterprobe.',
            )
        }
        selected.attribut = configured || fallbackAttributes[0]
    }
    return { effectIds: ids, avoidTest: selected }
}

/** Request the already-resolved damage check from the target owner. */
export async function requestDamageElementalCheck(
    targetActor,
    { effectId, behavior = {}, woundsInflicted, speaker } = {},
) {
    if (effectId) supportedIds([effectId])
    const check = resolveDamageElementalCheck({ effectId, behavior, woundsInflicted })
    if (!targetActor || !check) return false

    const { sendResistPrompt } = await import('./pre-effects/resist-handler.js')
    await sendResistPrompt(
        targetActor,
        {
            elementalSideEffectIds: check.effectIds,
            elementalSource: 'damage',
            avoidTest: {
                enabled: true,
                attribut: check.attribute,
                resistDifficulty: check.difficulty,
                resistDifficultySource: 'fixed',
            },
            maechtigeQs: 0,
        },
        indexSideEffectDefinitions()[effectId].label,
        speaker || ChatMessage.getSpeaker({ actor: targetActor }),
    )
    return true
}

function activeGms() {
    return game.users.filter((user) => user.active && user.isGM).map((user) => user.id)
}

async function createTimedMarker(actor, { markerId, label, remaining, sourceId }) {
    const [effect] = await ActiveEffect.createDocuments(
        [
            {
                name: label,
                img: 'systems/Ilaris/assets/images/icon/ilaris-fvtt_magic_white.svg',
                changes: [],
                duration: { turns: remaining },
                system: {
                    ilarisSource: 'uebernatuerlich',
                    ilarisMarker: true,
                    ilarisTiming: {
                        durationType: 'ownerTurns',
                        expiresOn: 'turnStart',
                        remaining,
                        originalValue: remaining,
                    },
                },
                flags: { ilaris: { markerId, sourceId } },
            },
        ],
        { parent: actor },
    )
    return effect
}

async function notifyTableManagedPush(actor) {
    const whisper = activeGms()
    if (!whisper.length) return
    await ChatMessage.create({
        content: `<p><strong>Zurückstoßen</strong>: ${foundry.utils.escapeHTML(actor.name)} wird 4 Schritt zurückgeworfen. Die Spielleitung verschiebt den Token nach den Regeln.</p>`,
        speaker: ChatMessage.getSpeaker({ actor }),
        whisper,
        flags: { ilaris: { tableManagedDisplacement: true, targetActorUuid: actor.uuid || '' } },
    })
}

/** Resolve the failed target check into each selected, stable rule outcome. */
export async function applyElementalSideEffectOutcomes(targetActor, effectIds, context = {}) {
    if (!targetActor) return []
    const ids = supportedIds(effectIds)
    const sourceId = context.sourceId || foundry.utils.randomID(16)
    const results = []
    for (const id of ids) {
        let document
        let status = 'unconfirmed'
        try {
            switch (indexSideEffectDefinitions()[id].behaviorKind) {
                case 'nachbrennen':
                    document = await addPendingNachbrennen(targetActor, `${sourceId}:${id}`)
                    break
                case 'erfrieren': {
                    const current = Number(targetActor.system?.gesundheit?.erschoepfung || 0)
                    document = await targetActor.update({
                        'system.gesundheit.erschoepfung': current + 1,
                    })
                    break
                }
                case 'ertraenken':
                    document = await createTimedMarker(targetActor, {
                        markerId: 'handlungsunfaehig',
                        label: 'Handlungsunfähig',
                        remaining: 2,
                        sourceId: `${sourceId}:${id}`,
                    })
                    break
                case 'fesseln':
                    document = await createTimedMarker(targetActor, {
                        markerId: 'gefesselt',
                        label: 'Gefesselt (Bewegung)',
                        remaining: 4,
                        sourceId: `${sourceId}:${id}`,
                    })
                    break
                case 'niederschmettern':
                    document = await addConditionSource(targetActor, 'Position4', {
                        id: `${sourceId}:${id}`,
                        type: 'elementalSideEffect',
                    })
                    break
                case 'zurueckstossen':
                    await notifyTableManagedPush(targetActor)
                    status = 'manual'
                    break
                default:
                    break
            }
        } catch (error) {
            console.error('Ilaris | Failed to apply side effect:', id, error)
        }
        if (document) status = 'applied'
        results.push({ id, status })
    }
    return results
}
