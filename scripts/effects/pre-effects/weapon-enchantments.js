/** Item-bound weapon enchantments for persistent supernatural effects. */

const WEAPON_TYPES = new Set(['nahkampfwaffe', 'fernkampfwaffe'])
const ENCHANTMENT_PATH = 'flags.ilaris.weaponEnchantments'

function asArray(value) {
    if (Array.isArray(value)) return value
    if (value && typeof value === 'object') return Object.values(value)
    return []
}

function itemValues(items) {
    if (!items) return []
    return Array.from(items.values?.() || items)
}

function getOwnedItem(actor, itemId) {
    if (!actor || !itemId) return null
    return actor.items?.get?.(itemId) || itemValues(actor.items).find((item) => item.id === itemId)
}

function deepClone(value) {
    if (globalThis.foundry?.utils?.deepClone) return foundry.utils.deepClone(value)
    return JSON.parse(JSON.stringify(value))
}

function applicationId() {
    return (
        globalThis.foundry?.utils?.randomID?.() ||
        globalThis.crypto?.randomUUID?.() ||
        `${Date.now()}`
    )
}

function asFiniteInteger(value, fallback = 0) {
    const number = Number(value)
    return Number.isFinite(number) ? Math.trunc(number) : fallback
}

function normalizeLifecycle(config = {}, effectiveDuration = 0) {
    if (config.type === 'persistent') return { type: 'persistent' }
    const remaining = Math.max(
        0,
        asFiniteInteger(config.remaining, asFiniteInteger(effectiveDuration, 0)),
    )
    return { type: 'ownerTurns', remaining }
}

export function isEligibleWeapon(item) {
    return WEAPON_TYPES.has(item?.type)
}

/** Return sorted owned-weapon options suitable for an explicit dialog selector. */
export function getEligibleWeaponOptions(actor) {
    return itemValues(actor?.items)
        .filter(isEligibleWeapon)
        .map((item) => ({ id: item.id, name: item.name, type: item.type }))
        .sort((left, right) => left.name.localeCompare(right.name, 'de'))
}

/** Normalize legacy ObjectField-shaped data before consumers inspect enchantments. */
export function getWeaponEnchantments(item) {
    return asArray(item?.flags?.ilaris?.weaponEnchantments)
}

/** Present legacy weapon enchantments with an explanation derived from stored effects. */
export function getWeaponEnchantmentRows(item) {
    return getWeaponEnchantments(item).map((entry) => {
        const descriptions = []
        if (entry.magisch === true) descriptions.push('Schadenstyp Magisch')
        if (Number(entry.banishmentBonus) > 0)
            descriptions.push(`AT +${entry.banishmentBonus} gegen beschworene Wesen`)
        const persistent = entry.lifecycle?.type === 'persistent'
        return {
            ...entry,
            sourceLabel: entry.source?.spellName || 'Unbekannte Quelle',
            lifecycleLabel: persistent
                ? 'Bis Bindung gelöst wird'
                : `${Number(entry.lifecycle?.remaining || 0)} Initiativephasen`,
            banishmentBonusLabel:
                Number(entry.banishmentBonus) > 0
                    ? `+${entry.banishmentBonus} gegen Beschworene`
                    : '',
            persistent,
            tooltip: descriptions.length
                ? descriptions.join(' · ')
                : 'Weitere Wirkung: Details der Verzauberung prüfen',
        }
    })
}

function activeItemEffects(item) {
    return itemValues(item?.effects).filter(
        (effect) => !effect?.disabled && !effect?.isSuppressed && effect?.active !== false,
    )
}

/** Resolve the prepared weapon type, keeping older magic flags as a fallback. */
export function getWeaponDamageType(item) {
    const preparedType = item?.system?.schadenstyp || 'PROFAN'
    const hasItemOverride = activeItemEffects(item).some(
        (effect) =>
            effect.transfer !== true &&
            asArray(effect.changes).some(
                (change) => change?.key === 'system.schadenstyp' && change.type === 'override',
            ),
    )
    if (hasItemOverride || preparedType !== 'PROFAN') return preparedType
    return getWeaponEnchantments(item).some((entry) => entry?.magisch === true)
        ? 'MAGISCH'
        : preparedType
}

/** Return the magic classification and narrowly contextual combat bonus for one weapon. */
export function getWeaponEnchantmentCombatContext(
    item,
    { banishmentAgainstSummoned = false } = {},
) {
    const enchantments = getWeaponEnchantments(item)
    const activeTransferApplications = new Set(
        activeItemEffects(item)
            .filter(
                (effect) =>
                    effect.transfer === true && effect.flags?.ilaris?.itemEffectKind === 'transfer',
            )
            .map((effect) => effect.flags.ilaris.applicationId)
            .filter(Boolean),
    )
    return {
        magisch: enchantments.some((entry) => entry?.magisch === true),
        banishmentBonus: banishmentAgainstSummoned
            ? enchantments.reduce(
                  (total, entry) =>
                      total +
                      (activeTransferApplications.has(entry?.applicationId)
                          ? 0
                          : asFiniteInteger(entry?.banishmentBonus, 0)),
                  0,
              )
            : 0,
    }
}

/** Add or replace one fully materialized enchantment without touching weapon source fields. */
export async function applyWeaponEnchantment({
    caster,
    selectedWeaponId,
    spellItem,
    preEffect,
    effectiveDuration = 0,
    preEffectIndex = 0,
    applicationId: suppliedApplicationId = applicationId(),
} = {}) {
    const weapon = getOwnedItem(caster, selectedWeaponId)
    if (!isEligibleWeapon(weapon))
        throw new TypeError('Wähle eine eigene Nahkampf- oder Fernkampfwaffe aus.')

    const config = preEffect?.weaponEnchantment || {}
    if (config.enabled === false) return null

    const entry = {
        applicationId: suppliedApplicationId,
        source: {
            spellUuid: spellItem?.uuid || '',
            spellName: spellItem?.name || '',
            casterUuid: caster?.uuid || '',
            preEffectIndex,
        },
        magisch: config.magisch === true,
        banishmentBonus: asFiniteInteger(config.banishmentBonus, 0),
        lifecycle: normalizeLifecycle(config.lifecycle, effectiveDuration),
        ...(config.range ? { range: deepClone(config.range) } : {}),
    }
    const existing = getWeaponEnchantments(weapon).filter(
        (current) => current?.applicationId !== suppliedApplicationId,
    )
    await weapon.update({ [ENCHANTMENT_PATH]: [...existing, entry] })
    return entry
}

/** Remove exactly one known enchantment application from an owned weapon. */
export async function releaseWeaponEnchantment(weapon, applicationId) {
    if (!isEligibleWeapon(weapon) || !applicationId) return false
    const current = getWeaponEnchantments(weapon)
    const remaining = current.filter((entry) => entry?.applicationId !== applicationId)
    if (remaining.length === current.length) return false
    await weapon.update({ [ENCHANTMENT_PATH]: remaining })
    return true
}

/** Decrement owner-turn enchantments for all weapons belonging to a combatant. */
export async function reduceWeaponEnchantmentsForCombatant(combatant) {
    const actor = combatant?.actor
    if (!actor) return
    for (const weapon of itemValues(actor.items).filter(isEligibleWeapon)) {
        const current = getWeaponEnchantments(weapon)
        const next = current
            .map((entry) => {
                if (entry?.lifecycle?.type !== 'ownerTurns') return entry
                const remaining = asFiniteInteger(entry.lifecycle.remaining, 0) - 1
                return remaining > 0
                    ? { ...entry, lifecycle: { ...entry.lifecycle, remaining } }
                    : null
            })
            .filter(Boolean)
        if (JSON.stringify(next) !== JSON.stringify(current))
            await weapon.update({ [ENCHANTMENT_PATH]: next })
    }
}
