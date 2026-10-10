const DEFAULT_BEHAVIOR = {
    healing: false,
    targetsErschoepfung: false,
    bypassesArmor: false,
    elementalSideEffect: null,
    elementalSideEffectAttribute: null,
}

const DEFAULT_DAMAGE_TYPE_DEFINITIONS = [
    ['PROFAN', 'Profan (Wunden)'],
    ['STUMPF', 'Stumpf (Erschöpfung)', { targetsErschoepfung: true }],
    ['MAGISCH', 'Magisch'],
    ['GEWEIHT', 'Geweiht'],
    ['DAEMONISCH', 'Dämonisch'],
    ['FEUER', 'Feuer', { elementalSideEffect: 'nachbrennen', elementalSideEffectAttribute: 'KO' }],
    ['EIS', 'Eis', { elementalSideEffect: 'erfrieren', elementalSideEffectAttribute: 'KO' }],
    ['ERZ', 'Erz', { elementalSideEffect: 'niederschmettern', elementalSideEffectAttribute: 'KK' }],
    ['HUMUS', 'Humus', { elementalSideEffect: 'fesseln', elementalSideEffectAttribute: 'GE' }],
    ['LUFT', 'Luft', { elementalSideEffect: 'zurueckstossen', elementalSideEffectAttribute: 'KK' }],
    ['WASSER', 'Wasser', { elementalSideEffect: 'ertraenken', elementalSideEffectAttribute: 'GE' }],
    ['HEALING_WOUND', 'Heilung (Wunden)', { healing: true }],
    ['HEALING_EXHAUSTION', 'Heilung (Erschöpfung)', { healing: true, targetsErschoepfung: true }],
    ['TRUE_DAMAGE', 'SP-Schaden', { bypassesArmor: true }],
]

export const DEFAULT_DAMAGE_TYPES = DEFAULT_DAMAGE_TYPE_DEFINITIONS.map(
    ([value, label, behavior = {}]) => ({
        value,
        label,
        behavior: { ...DEFAULT_BEHAVIOR, ...behavior },
    }),
)

/** Normalize the editor's flat dialog payload into the persisted registry shape. */
export function normalizeDamageType(type = {}) {
    const sideEffect = type.elementalSideEffect?.trim?.() || null
    const sideEffectAttribute = type.elementalSideEffectAttribute?.trim?.() || null
    return {
        value: type.value?.trim?.() || '',
        label: type.label?.trim?.() || '',
        behavior: {
            healing: type.healing === true || type.healing === 'on',
            targetsErschoepfung:
                type.targetsErschoepfung === true || type.targetsErschoepfung === 'on',
            bypassesArmor: type.bypassesArmor === true || type.bypassesArmor === 'on',
            elementalSideEffect: sideEffect,
            elementalSideEffectAttribute: sideEffectAttribute,
        },
    }
}

export function serializeDefaultDamageTypes() {
    return JSON.stringify(DEFAULT_DAMAGE_TYPES)
}

/** Add read-only labels for the settings list without changing persisted registry entries. */
export function prepareDamageTypeRows(types = [], sideEffects = {}) {
    return types.map((type) => {
        const behavior = type.behavior || {}
        const sideEffectKey = behavior.elementalSideEffect
        const sideEffect = sideEffects[sideEffectKey]
        return {
            ...type,
            behaviorChips: [
                behavior.healing ? 'Heilung' : 'Schaden',
                behavior.targetsErschoepfung ? 'Erschöpfung' : 'Wunden',
                ...(behavior.bypassesArmor ? ['Rüstung ignorieren'] : []),
            ],
            sideEffectLabel: sideEffectKey
                ? sideEffect?.label || `Unbekannter Nebeneffekt (${sideEffectKey})`
                : '',
            sideEffectAttribute:
                behavior.elementalSideEffectAttribute || sideEffect?.attribute || '',
        }
    })
}
