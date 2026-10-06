/** Existing Actor-owned Item targets for supernatural Pre-Effects. */
import { IlarisGameSettingNames } from '../../settings/configure-game-settings.model.js'
import { IlarisSupernaturalStackingMode } from '../utils/ilaris-modifier-constants.js'

const CHANGE_MODES = Object.freeze({ add: 2, multiply: 1, override: 5 })
const NUMERIC_FIELDS = new Set(['system.haerte', 'system.rs', 'system.schadenBonus'])
const TEXT_FIELDS = new Set(['system.schadenstyp'])

function asArray(value) {
    if (Array.isArray(value)) return value
    if (value && typeof value === 'object') return Object.values(value)
    return []
}

function collectionValues(collection) {
    return Array.from(collection?.values?.() || collection || [])
}

function getOwnedItem(actor, id) {
    return actor?.items?.get?.(id) || collectionValues(actor?.items).find((item) => item.id === id)
}

function itemTypes(profile) {
    return asArray(profile?.types).map(String).filter(Boolean)
}

function itemIsEligible(item, profile) {
    if (!item || !itemTypes(profile).includes(item.type)) return false
    const maxWeight = Number(profile.maxWeight)
    return (
        !Number.isFinite(maxWeight) || maxWeight <= 0 || Number(item.system?.gewicht) <= maxWeight
    )
}

export function getEligibleItemOptions(actor, profile) {
    return collectionValues(actor?.items)
        .filter((item) => itemIsEligible(item, profile))
        .map((item) => ({ id: item.id, name: item.name, type: item.type }))
        .sort((a, b) => a.name.localeCompare(b.name, 'de') || a.id.localeCompare(b.id))
}

export function validateItemTarget(actor, profile) {
    const selectedId = String(profile?.selectedItemId || '')
    const item = getOwnedItem(actor, selectedId)
    if (!item || (item.parent && item.parent !== actor))
        throw new TypeError('Wähle einen eigenen Gegenstand aus.')
    if (!itemTypes(profile).includes(item.type))
        throw new TypeError('Der ausgewählte Gegenstand hat nicht den passenden Typ.')
    const maxWeight = Number(profile.maxWeight)
    if (Number.isFinite(maxWeight) && maxWeight > 0 && Number(item.system?.gewicht) > maxWeight)
        throw new TypeError(`Der ausgewählte Gegenstand wiegt mehr als ${maxWeight} Stein.`)
    return item
}

function numericValue(change, maechtigeQs) {
    const base = Number(change.value)
    if (!Number.isFinite(base) || String(change.value ?? '').trim() === '')
        throw new TypeError('Der Item-Effekt benötigt einen numerischen Wert.')
    if (!change.amplifiedByMaechtigeMagie) return base
    const bonus = Number(change.maechtigBonus)
    const every = Number(change.maechtigEvery || 1)
    if (!Number.isFinite(bonus) || !Number.isInteger(every) || every < 1)
        throw new TypeError('Die Mächtige-Magie-Stufe des Item-Effekts ist ungültig.')
    return base + bonus * Math.floor(Math.max(0, Number(maechtigeQs) || 0) / every)
}

export function materializeItemChanges(item, profile, maechtigeQs = 0) {
    return asArray(profile?.changes)
        .filter(
            (change) =>
                !asArray(change.forTypes).length || asArray(change.forTypes).includes(item.type),
        )
        .map((change) => {
            const key = String(change.key || '')
            const mode = CHANGE_MODES[change.type]
            if (!mode || !(NUMERIC_FIELDS.has(key) || TEXT_FIELDS.has(key)))
                throw new TypeError(`Nicht unterstützter Item-Effektpfad: ${key}`)
            const prepared = foundry.utils.getProperty(item, key)
            if (prepared === undefined)
                throw new TypeError(`Der Item-Effektpfad ${key} existiert nicht.`)
            if (NUMERIC_FIELDS.has(key) && typeof prepared !== 'number')
                throw new TypeError(`Der Item-Effektpfad ${key} muss numerisch sein.`)
            if (
                TEXT_FIELDS.has(key) &&
                (mode !== CHANGE_MODES.override || typeof prepared !== 'string')
            )
                throw new TypeError(`Der Item-Effektpfad ${key} erfordert einen Text-Override.`)
            const value = NUMERIC_FIELDS.has(key)
                ? String(numericValue(change, maechtigeQs))
                : String(change.value || '').trim()
            if (TEXT_FIELDS.has(key) && !value)
                throw new TypeError(`Der Item-Effektpfad ${key} benötigt einen Textwert.`)
            return { key, mode, value, priority: Number(change.priority) || null }
        })
}

function effectiveDuration(profile, fallback) {
    return Math.max(0, Math.trunc(Number(fallback ?? profile.baseDuration) || 0))
}

function getStackingMode() {
    try {
        return game.settings.get('Ilaris', IlarisGameSettingNames.supernaturalEffectStacking)
    } catch (_error) {
        return IlarisSupernaturalStackingMode.Ilaris
    }
}

/** Materialize linked Item and Actor-facing effects without writing Item source fields. */
export async function createItemTargetEffects({
    targetActor,
    caster,
    spellItem,
    itemTarget,
    preEffectIndex = 0,
    applicationId = foundry.utils.randomID(),
    effectiveDuration: duration,
    maechtigeQs = 0,
    concentration = null,
    spellModificationId = '',
} = {}) {
    if (itemTarget?.enabled === false) return []
    const item = validateItemTarget(targetActor, itemTarget)
    const changes = materializeItemChanges(item, itemTarget, maechtigeQs)
    const modifiers = asArray(itemTarget.ilarisModifiers).map((modifier) => ({
        operation: modifier.operation || 'add',
        phase: modifier.phase || 'roll',
        target: modifier.target || 'probe',
        value: String(modifier.value ?? ''),
        stacking: modifier.stacking || 'strongest-supernatural',
        comparisonValue: modifier.comparisonValue || '',
        selector: { ...modifier.selector, itemId: item.id },
    }))
    if (!changes.length && !modifiers.length) return []
    const persistent = itemTarget.lifecycle?.type === 'persistent'
    const remaining = persistent ? 0 : effectiveDuration(itemTarget, duration)
    const provenance = {
        sourceType: 'uebernatuerlich',
        spellUuid: spellItem?.uuid || '',
        sourceItemUuid: spellItem?.uuid || '',
        spellName: spellItem?.name || '',
        casterUuid: caster?.uuid || '',
        sourceActorUuid: caster?.uuid || '',
        targetActorUuid: targetActor?.uuid || '',
        targetItemId: item.id,
        preEffectIndex,
        applicationId,
        spellModificationId,
        ...(itemTarget.range ? { range: foundry.utils.deepClone(itemTarget.range) } : {}),
        ...(concentration ? { concentration } : {}),
    }
    const common = {
        name: spellItem?.name || 'Item-Effekt',
        origin: caster?.uuid || '',
        duration: persistent ? {} : { turns: remaining },
    }
    const timing = {
        durationType: persistent ? 'infinite' : 'ownerTurns',
        expiresOn: 'turnEnd',
        remaining,
        originalValue: remaining,
    }
    const data = []
    if (changes.length)
        data.push({
            ...common,
            transfer: false,
            changes,
            system: { ilarisSource: 'uebernatuerlich', ilarisTiming: timing, ilarisModifiers: [] },
            flags: { ilaris: { ...provenance, itemEffectKind: 'item' } },
        })
    if (modifiers.length)
        data.push({
            ...common,
            transfer: true,
            changes: [],
            system: {
                ilarisSource: 'uebernatuerlich',
                ilarisTiming: timing,
                ilarisModifiers: modifiers,
            },
            flags: { ilaris: { ...provenance, itemEffectKind: 'transfer' } },
        })
    if (getStackingMode() === IlarisSupernaturalStackingMode.Foundry) {
        const previous = collectionValues(item.effects)
            .filter((effect) => effect.flags?.ilaris?.spellUuid === spellItem?.uuid)
            .filter((effect) => effect.flags?.ilaris?.itemEffectKind)
            .filter((effect) => effect.flags.ilaris.applicationId !== applicationId)
            .map((effect) => effect.id)
            .filter(Boolean)
        if (previous.length) await item.deleteEmbeddedDocuments('ActiveEffect', previous)
    }
    return item.createEmbeddedDocuments('ActiveEffect', data)
}

/** Called after Actor base preparation, before Ilaris weapon and armor calculations. */
export function prepareItemTargetEffects(item) {
    const changes = collectionValues(item?.effects)
        .filter((effect) => effect.flags?.ilaris?.itemEffectKind === 'item')
        .filter((effect) => !effect.disabled && !effect.isSuppressed && !effect.transfer)
        .flatMap((effect) => asArray(effect.changes).map((change) => ({ effect, change })))
        .sort(
            (left, right) =>
                (Number(left.change.priority) || left.change.mode * 10) -
                (Number(right.change.priority) || right.change.mode * 10),
        )
    for (const { effect, change } of changes) {
        const key = String(change.key || '')
        if (!(NUMERIC_FIELDS.has(key) || TEXT_FIELDS.has(key)))
            throw new TypeError(`Nicht unterstützter Item-Effektpfad: ${key}`)
        const prepared = foundry.utils.getProperty(item, key)
        if (prepared === undefined)
            throw new TypeError(`Der Item-Effektpfad ${key} existiert nicht.`)
        if (
            NUMERIC_FIELDS.has(key) &&
            (!Number.isFinite(Number(change.value)) || typeof prepared !== 'number')
        )
            throw new TypeError(`Der Item-Effektpfad ${key} benötigt einen numerischen Wert.`)
        if (
            TEXT_FIELDS.has(key) &&
            (change.mode !== CHANGE_MODES.override || typeof prepared !== 'string')
        )
            throw new TypeError(`Der Item-Effektpfad ${key} erfordert einen Text-Override.`)
        effect.constructor.applyChange(item, change, { modifyTarget: true })
    }
}

export function getItemEffectApplications(item) {
    const applications = new Map()
    for (const effect of collectionValues(item?.effects)) {
        const flags = effect.flags?.ilaris
        if (!flags?.itemEffectKind || !flags.applicationId) continue
        if (applications.has(flags.applicationId)) continue
        const timing = effect.system?.ilarisTiming || {}
        const persistent = timing.durationType === 'infinite'
        applications.set(flags.applicationId, {
            applicationId: flags.applicationId,
            sourceLabel: flags.spellName || effect.name || 'Unbekannte Quelle',
            lifecycleLabel: persistent
                ? 'Bis Bindung gelöst wird'
                : `${Number(timing.remaining || 0)} Initiativephasen`,
            persistent,
            itemEffectKind: flags.itemEffectKind,
        })
    }
    return Array.from(applications.values())
}

/** Release all linked effects of exactly one application on this Item. */
export async function releaseItemEffect(item, applicationId) {
    const ids = collectionValues(item?.effects)
        .filter((effect) => effect.flags?.ilaris?.itemEffectKind)
        .filter((effect) => effect.flags.ilaris.applicationId === applicationId)
        .map((effect) => effect.id)
        .filter(Boolean)
    if (!ids.length) return false
    await item.deleteEmbeddedDocuments('ActiveEffect', ids)
    return true
}
