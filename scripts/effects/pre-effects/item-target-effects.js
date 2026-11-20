/** Existing Actor-owned Item targets for supernatural Pre-Effects. */
import { IlarisGameSettingNames } from '../../settings/configure-game-settings.model.js'
import { IlarisSupernaturalStackingMode } from '../utils/ilaris-modifier-constants.js'
import {
    afterBindingDeletion,
    BINDING_QUERY,
    commitItemBinding,
    bindingWriter,
    getItemBindings,
    guardBindingDeletion,
    makeItemBinding,
    requireBindingCaster,
    requireBindingOwner,
    serializeBinding,
} from './item-enchantment-bindings.js'

const SUPPORTED_CHANGE_TYPES = new Set(['add', 'multiply', 'override'])
const NUMERIC_FIELDS = new Set(['system.haerte', 'system.rs', 'system.schadenBonus'])
const TEXT_FIELDS = new Set(['system.schadenstyp'])

/** Explain supported Item changes without claiming effects that are not present. */
export function describeItemChanges(changes, damageTypeLabels = {}) {
    return asArray(changes).map((change) => {
        const value = String(change?.value ?? '').trim()
        if (change?.key === 'system.schadenstyp' && change.type === 'override') {
            const label = damageTypeLabels[value] || (value === 'MAGISCH' ? 'Magisch' : value)
            return `Schadenstyp ${label}`
        }
        const label = {
            'system.haerte': 'Härte',
            'system.rs': 'Rüstungsschutz',
            'system.schadenBonus': 'Schadensbonus',
        }[change?.key]
        if (!label) return 'Weitere Gegenstandswirkung (Details prüfen)'
        const operation = { add: '+', multiply: '×', override: '=' }[change.type] || ''
        return `${label} ${operation}${value}`
    })
}

function describeTransferredModifiers(modifiers) {
    return asArray(modifiers).map((modifier) => {
        if (
            modifier.target === 'at' &&
            modifier.selector?.situation === 'banishmentAgainstSummoned'
        )
            return `AT +${modifier.value} gegen beschworene Wesen`
        return 'Weitere übertragene Wirkung (Details prüfen)'
    })
}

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
            const type = String(change.type || '')
            if (
                !SUPPORTED_CHANGE_TYPES.has(type) ||
                !(NUMERIC_FIELDS.has(key) || TEXT_FIELDS.has(key))
            )
                throw new TypeError(`Nicht unterstützter Item-Effektpfad: ${key}`)
            const prepared = foundry.utils.getProperty(item, key)
            if (prepared === undefined)
                throw new TypeError(`Der Item-Effektpfad ${key} existiert nicht.`)
            if (NUMERIC_FIELDS.has(key) && typeof prepared !== 'number')
                throw new TypeError(`Der Item-Effektpfad ${key} muss numerisch sein.`)
            if (TEXT_FIELDS.has(key) && (type !== 'override' || typeof prepared !== 'string'))
                throw new TypeError(`Der Item-Effektpfad ${key} erfordert einen Text-Override.`)
            const value = NUMERIC_FIELDS.has(key)
                ? String(numericValue(change, maechtigeQs))
                : String(change.value || '').trim()
            if (TEXT_FIELDS.has(key) && !value)
                throw new TypeError(`Der Item-Effektpfad ${key} benötigt einen Textwert.`)
            return { key, type, value, priority: Number(change.priority) || null }
        })
}

function effectiveDuration(profile, fallback) {
    return Math.max(0, Math.trunc(Number(fallback ?? profile.baseDuration) || 0))
}

function changePriority(change) {
    return Number(change.priority) || globalThis.CONST.ACTIVE_EFFECT_CHANGE_TYPES[change.type]
}

function getStackingMode() {
    try {
        return game.settings.get('Ilaris', IlarisGameSettingNames.supernaturalEffectStacking)
    } catch (_error) {
        return IlarisSupernaturalStackingMode.Ilaris
    }
}

/** Materialize linked Item and Actor-facing effects without writing Item source fields. */
export async function createItemTargetEffects(options = {}, requestingUser = null) {
    const {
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
    } = options
    if (itemTarget?.enabled === false) return []
    const item = validateItemTarget(targetActor, itemTarget)
    const previous =
        getStackingMode() === IlarisSupernaturalStackingMode.Foundry
            ? collectionValues(item.effects).filter((effect) => {
                  const flags = effect.flags?.ilaris
                  return (
                      flags?.itemEffectKind &&
                      flags.spellUuid === spellItem?.uuid &&
                      flags.applicationId !== applicationId
                  )
              })
            : []
    const previousBindings = getItemBindings(item, previous)
    const tracked = Boolean(itemTarget.boundResourceCost?.enabled || previousBindings.length)
    if (tracked && !requestingUser) {
        const writer = bindingWriter(caster)
        if (!writer)
            throw new Error(
                'Die Bindung benötigt eine aktive Spielleitung oder einen Besitzer des Zaubernden.',
            )
        const params = { ...options, applicationId }
        if (writer.id === game.user.id)
            return serializeBinding(() => createItemTargetEffects(params, game.user))
        const ids = await writer.query(BINDING_QUERY, {
            action: 'apply',
            itemUuid: item.uuid,
            casterUuid: caster.uuid,
            spellUuid: spellItem.uuid,
            itemTarget,
            applicationId,
            preEffectIndex,
            duration,
            maechtigeQs,
            concentration,
            spellModificationId,
        })
        return ids.map((id) => item.effects.get(id)).filter(Boolean)
    }
    if (requestingUser) {
        requireBindingOwner(item, requestingUser)
        requireBindingOwner(caster, requestingUser)
        if (bindingWriter(caster)?.id !== game.user.id)
            throw new Error('Die zuständige Spielleitung hat gewechselt. Bitte erneut versuchen.')
        const applied = collectionValues(item.effects).filter((effect) => {
            const flags = effect.flags?.ilaris
            return (
                flags?.boundResource &&
                flags.applicationId === applicationId &&
                flags.casterUuid === caster.uuid &&
                flags.preEffectIndex === preEffectIndex
            )
        })
        if (applied.length) return applied
    }
    const changes = materializeItemChanges(item, itemTarget, maechtigeQs)
    const modifiers = asArray(itemTarget.ilarisModifiers).map((modifier) => ({
        operation: modifier.operation || 'add',
        phase: modifier.phase || 'roll',
        target: modifier.target || 'probe',
        value: String(modifier.value ?? ''),
        comparisonValue: modifier.comparisonValue || '',
        selector: { ...modifier.selector, itemId: item.id },
    }))
    if (!changes.length && !modifiers.length) return []
    const persistent = itemTarget.lifecycle?.type === 'persistent'
    if (itemTarget.boundResourceCost?.enabled && !persistent)
        throw new Error('Gebundene Energie erfordert eine dauerhafte Verzauberung.')
    const boundResource = makeItemBinding(caster, item, itemTarget.boundResourceCost, applicationId)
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
        ...(boundResource ? { boundResource } : {}),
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
    if (tracked) return commitItemBinding(item, previous, data, boundResource)
    const previousIds = previous.map((effect) => effect.id)
    if (previousIds.length) await item.deleteEmbeddedDocuments('ActiveEffect', previousIds)
    return item.createEmbeddedDocuments('ActiveEffect', data)
}

/** Called after Actor base preparation, before Ilaris weapon and armor calculations. */
export function prepareItemTargetEffects(item) {
    const changes = collectionValues(item?.effects)
        .filter((effect) => effect.flags?.ilaris?.itemEffectKind === 'item')
        .filter((effect) => !effect.disabled && !effect.isSuppressed && !effect.transfer)
        .flatMap((effect) => asArray(effect.changes).map((change) => ({ effect, change })))
        .sort((left, right) => changePriority(left.change) - changePriority(right.change))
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
        if (TEXT_FIELDS.has(key) && (change.type !== 'override' || typeof prepared !== 'string'))
            throw new TypeError(`Der Item-Effektpfad ${key} erfordert einen Text-Override.`)
        effect.constructor.applyChange(item, change, { modifyTarget: true })
    }
}

export function getItemEffectApplications(item) {
    const applications = new Map()
    for (const effect of collectionValues(item?.effects)) {
        const flags = effect.flags?.ilaris
        if (!flags?.itemEffectKind || !flags.applicationId) continue
        const existing = applications.get(flags.applicationId)
        if (existing) {
            for (const description of [
                ...describeItemChanges(effect.changes),
                ...describeTransferredModifiers(effect.system?.ilarisModifiers),
            ]) {
                if (!existing.descriptions.includes(description))
                    existing.descriptions.push(description)
            }
            continue
        }
        const timing = effect.system?.ilarisTiming || {}
        const persistent = timing.durationType === 'infinite'
        applications.set(flags.applicationId, {
            applicationId: flags.applicationId,
            boundResourceLabel:
                flags.boundResource && flags.boundResource.targetItemUuid === item.uuid
                    ? `${flags.boundResource.amount} ${flags.boundResource.resource === 'gasp' ? 'gAsP' : 'gKaP'} · ${flags.boundResource.casterName || flags.casterUuid}`
                    : '',
            sourceLabel: flags.spellName || effect.name || 'Unbekannte Quelle',
            lifecycleLabel: persistent
                ? 'Bis Bindung gelöst wird'
                : `${Number(timing.remaining || 0)} Initiativephasen`,
            persistent,
            itemEffectKind: flags.itemEffectKind,
            descriptions: [
                ...describeItemChanges(effect.changes),
                ...describeTransferredModifiers(effect.system?.ilarisModifiers),
            ],
        })
    }
    return Array.from(applications.values()).map((application) => ({
        ...application,
        tooltip: application.descriptions.length
            ? application.descriptions.join(' · ')
            : 'Weitere Wirkung: Details des aktiven Effekts prüfen',
    }))
}

/** Release all linked effects of exactly one application on this Item. */
export async function releaseItemEffect(item, applicationId, requestingUser = null) {
    const effects = collectionValues(item?.effects)
        .filter((effect) => effect.flags?.ilaris?.itemEffectKind)
        .filter((effect) => effect.flags.ilaris.applicationId === applicationId)
    const ids = effects.map((effect) => effect.id).filter(Boolean)
    if (!ids.length) return false
    const bindings = getItemBindings(item, effects)
    if (bindings.length) {
        const writer = bindingWriter(requireBindingCaster(bindings[0].casterUuid))
        if (!writer)
            throw new Error(
                'Zum Lösen wird eine aktive Spielleitung oder ein Besitzer des Zaubernden benötigt.',
            )
        if (!requestingUser) {
            if (writer.id === game.user.id)
                return serializeBinding(() => releaseItemEffect(item, applicationId, game.user))
            return writer.query(BINDING_QUERY, {
                action: 'release',
                itemUuid: item.uuid,
                applicationId,
            })
        }
        requireBindingOwner(item, requestingUser)
        await commitItemBinding(item, effects)
        return true
    }
    await item.deleteEmbeddedDocuments('ActiveEffect', ids)
    return true
}

export function registerItemBindingLifecycle() {
    CONFIG.queries[BINDING_QUERY] = async (request, { user }) => {
        const item = await fromUuid(request.itemUuid)
        if (
            item?.documentName !== 'Item' ||
            item.parent?.documentName !== 'Actor' ||
            item.inCompendium
        )
            throw new Error('Der verzauberte Gegenstand ist nicht erreichbar.')
        requireBindingOwner(item, user)
        if (request.action === 'release')
            return serializeBinding(() => releaseItemEffect(item, request.applicationId, user))
        if (request.action !== 'apply') throw new Error('Unbekannte Bindungsaktion.')
        const caster = requireBindingCaster(request.casterUuid)
        requireBindingOwner(caster, user)
        const spellItem = await fromUuid(request.spellUuid)
        if (
            spellItem?.documentName !== 'Item' ||
            !spellItem.testUserPermission(user, 'OBSERVER') ||
            request.itemTarget?.selectedItemId !== item.id
        )
            throw new Error('Quelle oder Ziel der Verzauberung ist nicht erreichbar.')
        const effects = await serializeBinding(() =>
            createItemTargetEffects(
                {
                    targetActor: item.parent,
                    caster,
                    spellItem,
                    itemTarget: request.itemTarget,
                    applicationId: request.applicationId,
                    preEffectIndex: request.preEffectIndex,
                    effectiveDuration: request.duration,
                    maechtigeQs: request.maechtigeQs,
                    concentration: request.concentration,
                    spellModificationId: request.spellModificationId,
                },
                user,
            ),
        )
        return effects.map((effect) => effect.id)
    }
    Hooks.on('preDeleteActiveEffect', (effect) =>
        effect.parent?.documentName === 'Item'
            ? guardBindingDeletion(effect.parent, [effect])
            : undefined,
    )
    Hooks.on('preDeleteItem', (item) => guardBindingDeletion(item, item.effects))
    Hooks.on('deleteActiveEffect', (effect) =>
        effect.parent?.documentName === 'Item'
            ? afterBindingDeletion(effect.parent, [effect])
            : undefined,
    )
    Hooks.on('deleteItem', (item) => afterBindingDeletion(item, item.effects, true))
}
