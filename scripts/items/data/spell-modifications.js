/**
 * Pure, dialog-safe resolution for persisted supernatural spell forms.
 * Selections are intentionally never written back to the source Item.
 */
import { resolveZoneProfile } from '../../combat/zones/zone-profile.js'
import { normalizeMagicResistance } from '../../combat/magic-resistance.js'

function toArray(value) {
    if (Array.isArray(value)) return value
    if (value && typeof value === 'object') return Object.values(value)
    return []
}

function clone(value) {
    if (value === undefined) return undefined
    if (globalThis.foundry?.utils?.deepClone) return foundry.utils.deepClone(value)
    return JSON.parse(JSON.stringify(value ?? null))
}

function asText(value) {
    return typeof value === 'string' ? value.trim() : ''
}

function numeric(value, fallback = 0) {
    const parsed = Number.parseInt(value, 10)
    return Number.isFinite(parsed) ? parsed : fallback
}

function normalizeProfile(profile) {
    const source = profile && typeof profile === 'object' ? profile : {}
    const cost = source.cost && typeof source.cost === 'object' ? source.cost : {}
    const costMode = cost.mode === 'set' || cost.mode === 'add' ? cost.mode : ''
    return {
        difficulty: numeric(source.difficulty),
        aimedHitZone: { enabled: source.aimedHitZone?.enabled === true },
        cost:
            costMode && Number.isFinite(Number(cost.value))
                ? { mode: costMode, value: Number(cost.value) }
                : null,
        permanentCost: asText(source.permanentCost),
        target: asText(source.target),
        range: asText(source.range),
        duration: asText(source.duration),
        magicResistance: normalizeMagicResistance(source.magicResistance),
        ballistic: normalizeBallistic(source.ballistic),
    }
}

function normalizeBallistic(value, { absentValue = null } = {}) {
    if (value === undefined) return absentValue
    return { enabled: value?.enabled === true }
}

/** Normalize Foundry ObjectField values to structurally safe form data. */
export function normalizeSpellModifications(system = {}) {
    const groups = toArray(system.spellModificationGroups)
        .filter((group) => group && typeof group === 'object' && asText(group.id))
        .map((group) => ({
            id: asText(group.id),
            label: asText(group.label) || asText(group.id),
            required: Boolean(group.required),
            requestedDefaultFormId: asText(group.defaultFormId),
        }))

    const knownGroupIds = new Set(groups.map((group) => group.id))
    const ids = new Set()
    const modifications = toArray(system.spellModifications)
        .filter((modification) => modification && typeof modification === 'object')
        .map((modification) => ({
            id: asText(modification.id),
            name: asText(modification.name),
            description: asText(modification.description),
            group: asText(modification.group),
            effectMode: ['inherit', 'extend', 'replace'].includes(modification.effectMode)
                ? modification.effectMode
                : 'inherit',
            profile: normalizeProfile(modification.profile),
            zone: clone(modification.zone),
            preEffects: toArray(clone(modification.preEffects)),
        }))
        .filter((modification) => {
            if (!modification.id || ids.has(modification.id)) return false
            ids.add(modification.id)
            return !modification.group || knownGroupIds.has(modification.group)
        })

    const normalizedGroups = groups.map((group) => {
        const { requestedDefaultFormId, ...normalized } = group
        if (!requestedDefaultFormId) return normalized

        if (
            modifications.some(
                (modification) =>
                    modification.id === requestedDefaultFormId && modification.group === group.id,
            )
        ) {
            return { ...normalized, defaultFormId: requestedDefaultFormId }
        }

        console.warn(
            `Ilaris | Ignoring defaultFormId "${requestedDefaultFormId}" because it does not belong to group "${group.id}".`,
        )
        return normalized
    })

    return { groups: normalizedGroups, modifications }
}

function baseProfile(system = {}) {
    return {
        difficulty: numeric(system.schwierigkeit),
        cost: numeric(system.kosten),
        permanentCost: '',
        target: asText(system.ziel),
        range: asText(system.reichweite),
        duration: asText(system.wirkungsdauer),
        magicResistance: normalizeMagicResistance(system.magicResistance, {
            absentValue: { enabled: false },
        }),
        ballistic: normalizeBallistic(system.ballistic, { absentValue: { enabled: false } }),
    }
}

function addError(errors, message) {
    if (!errors.includes(message)) errors.push(message)
}

/**
 * Resolve selected form ids against an Item without mutating it.
 * @returns {{valid: boolean, errors: string[], selectedForms: object[], profile: object, preEffects: object[]}}
 */
export function resolveSpellModificationContext(item, selectedIds = []) {
    const system = item?.system || {}
    const { groups, modifications } = normalizeSpellModifications(system)
    const errors = []
    const uniqueIds = [...new Set(toArray(selectedIds).map(asText).filter(Boolean))]
    const byId = new Map(modifications.map((modification) => [modification.id, modification]))
    const selectedForms = []
    for (const id of uniqueIds) {
        const form = byId.get(id)
        if (!form) addError(errors, `Unbekannte Zaubermodifikation: ${id}`)
        else selectedForms.push(form)
    }

    for (const group of groups) {
        const selectedInGroup = selectedForms.filter((form) => form.group === group.id)
        if (selectedInGroup.length > 1)
            addError(errors, `Für ${group.label} darf nur eine Modifikation gewählt werden.`)
        if (group.required && selectedInGroup.length !== 1)
            addError(errors, `Für ${group.label} muss genau eine Modifikation gewählt werden.`)
    }

    const profile = baseProfile(system)
    profile.aimedHitZone = { enabled: false }
    const overrideOwners = new Map()
    let preEffects = toArray(clone(system.preEffects))
    for (const form of modifications.filter((candidate) => uniqueIds.includes(candidate.id))) {
        profile.difficulty += form.profile.difficulty
        if (form.profile.aimedHitZone.enabled) profile.aimedHitZone = { enabled: true }
        if (form.profile.cost) {
            if (form.profile.cost.mode === 'add') profile.cost += form.profile.cost.value
            else if (overrideOwners.has('cost') && profile.cost !== form.profile.cost.value) {
                addError(errors, 'Mehrere Zaubermodifikationen setzen unterschiedliche Kosten.')
            } else {
                profile.cost = form.profile.cost.value
                overrideOwners.set('cost', form.id)
            }
        }
        for (const [key, value] of Object.entries({
            permanentCost: form.profile.permanentCost,
            target: form.profile.target,
            range: form.profile.range,
            duration: form.profile.duration,
        })) {
            if (!value) continue
            if (overrideOwners.has(key) && profile[key] !== value) {
                addError(
                    errors,
                    'Mehrere Zaubermodifikationen überschreiben dieselbe Profilangabe.',
                )
                continue
            }
            profile[key] = value
            overrideOwners.set(key, form.id)
        }
        if (form.profile.magicResistance !== null) {
            if (
                overrideOwners.has('magicResistance') &&
                JSON.stringify(profile.magicResistance) !==
                    JSON.stringify(form.profile.magicResistance)
            ) {
                addError(errors, 'Mehrere Zaubermodifikationen überschreiben Magieresistenz.')
            } else {
                profile.magicResistance = form.profile.magicResistance
                overrideOwners.set('magicResistance', form.id)
            }
        }
        if (form.profile.ballistic !== null) {
            if (
                overrideOwners.has('ballistic') &&
                JSON.stringify(profile.ballistic) !== JSON.stringify(form.profile.ballistic)
            ) {
                addError(errors, 'Mehrere Zaubermodifikationen überschreiben Ballistik.')
            } else {
                profile.ballistic = form.profile.ballistic
                overrideOwners.set('ballistic', form.id)
            }
        }
        if (form.effectMode === 'extend') preEffects.push(...clone(form.preEffects))
        if (form.effectMode === 'replace') preEffects = clone(form.preEffects)
    }

    const selectedZone = selectedForms.reduce(
        (zone, form) => resolveZoneProfile(zone, form.zone),
        system.zone || null,
    )
    return {
        valid: errors.length === 0,
        errors,
        selectedForms,
        profile,
        preEffects,
        zone: selectedZone,
    }
}
