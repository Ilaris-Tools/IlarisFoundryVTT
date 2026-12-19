import { IlarisItemSheet } from './item.js'
import { collectActorSystemPaths } from '../../effects/utils/field-path-collector.js'
import {
    getPreEffectCapabilities,
    PRE_EFFECT_FEATURES,
} from '../capabilities/pre-effect-capabilities.js'
import { summarizeDamage, summarizePreEffect } from './summaries.js'
import {
    IlarisModifierPhase,
    IlarisModifierPhaseLabels,
    IlarisModifierTarget,
    IlarisModifierTargetLabels,
} from '../../effects/utils/ilaris-modifier-constants.js'
import { IlarisGameSettingNames } from '../../settings/configure-game-settings.model.js'
import {
    createIlarisSituation,
    getConfiguredIlarisSituations,
} from '../../effects/utils/ilaris-roll-situations.js'
import {
    DEFAULT_SIDE_EFFECT_DEFINITIONS,
    getConfiguredSideEffectDefinitions,
    indexSideEffectDefinitions,
} from '../../settings/side-effect-definitions.js'
import { getMappedSideEffectDamageTypes } from '../../settings/damage-types.js'
import {
    getSummonItemChoices,
    getSummonItemSourceDisplay,
    resolveSummonItemSelection,
} from './summon-item-source.js'

const DEFAULT_SIDE_EFFECT_ORDER = DEFAULT_SIDE_EFFECT_DEFINITIONS.map((entry) => entry.id)

/** Normalize Foundry ObjectField data before mutating an indexed form array. */
export function toPreEffectArray(value) {
    if (Array.isArray(value)) return value
    if (value && typeof value === 'object') return Object.values(value)
    return []
}

/** Normalize one Pre-Effect's nested array fields back to arrays. */
export function normalizePreEffect(preEffect) {
    if (!preEffect || typeof preEffect !== 'object') return preEffect

    const { elementalSideEffectSelection, ...source } = preEffect
    const hasElementalSideEffectIds =
        elementalSideEffectSelection !== undefined || preEffect.elementalSideEffectIds !== undefined
    const elementalSideEffectIds = elementalSideEffectSelection
        ? Object.keys(elementalSideEffectSelection)
              .filter(
                  (id) =>
                      id !== '__present' &&
                      (elementalSideEffectSelection[id] === true ||
                          elementalSideEffectSelection[id] === 'true'),
              )
              .sort((first, second) => {
                  const firstIndex = DEFAULT_SIDE_EFFECT_ORDER.indexOf(first)
                  const secondIndex = DEFAULT_SIDE_EFFECT_ORDER.indexOf(second)
                  return (
                      (firstIndex < 0 ? DEFAULT_SIDE_EFFECT_ORDER.length : firstIndex) -
                      (secondIndex < 0 ? DEFAULT_SIDE_EFFECT_ORDER.length : secondIndex)
                  )
              })
        : toPreEffectArray(preEffect.elementalSideEffectIds)

    const itemTarget = preEffect.itemTarget
        ? {
              ...preEffect.itemTarget,
              types: preEffect.itemTarget.typeSelection
                  ? Object.keys(preEffect.itemTarget.typeSelection).filter(
                        (type) =>
                            type !== '__present' &&
                            (preEffect.itemTarget.typeSelection[type] === true ||
                                preEffect.itemTarget.typeSelection[type] === 'true'),
                    )
                  : toPreEffectArray(preEffect.itemTarget.types),
              changes: toPreEffectArray(preEffect.itemTarget.changes),
              ilarisModifiers: toPreEffectArray(preEffect.itemTarget.ilarisModifiers),
          }
        : null
    if (itemTarget) delete itemTarget.typeSelection

    const normalizeOutcome = (outcome) => ({
        ...outcome,
        changes: toPreEffectArray(outcome.changes),
        ilarisModifiers: toPreEffectArray(outcome.ilarisModifiers),
    })

    return {
        ...source,
        ...(hasElementalSideEffectIds ? { elementalSideEffectIds } : {}),
        changes: toPreEffectArray(preEffect.changes),
        ilarisModifiers: toPreEffectArray(preEffect.ilarisModifiers),
        ...(itemTarget && { itemTarget }),
        ...(preEffect.summonItem && {
            summonItem: {
                ...preEffect.summonItem,
                overrides: toPreEffectArray(preEffect.summonItem.overrides),
            },
        }),
        ...(preEffect.summonCreature && {
            summonCreature: {
                ...preEffect.summonCreature,
                overrides: toPreEffectArray(preEffect.summonCreature.overrides),
                ...(preEffect.summonCreature.dominationChecks && {
                    dominationChecks: {
                        ...preEffect.summonCreature.dominationChecks,
                        entries: toPreEffectArray(
                            preEffect.summonCreature.dominationChecks.entries,
                        ),
                    },
                }),
            },
        }),
        ...(preEffect.resistanceOutcomes && {
            resistanceOutcomes: Object.fromEntries(
                Object.entries(preEffect.resistanceOutcomes).map(([outcome, value]) => [
                    outcome,
                    normalizeOutcome(value),
                ]),
            ),
        }),
    }
}

/** Normalize indexed form data back to the array shapes used by Pre-Effect authoring. */
export function normalizePreEffectFormData(updateData) {
    if (!updateData.system?.preEffects) return updateData

    return {
        ...updateData,
        system: {
            ...updateData.system,
            preEffects: toPreEffectArray(updateData.system.preEffects).map(normalizePreEffect),
        },
    }
}

/** Remove only explicit side effects already supplied by a configured damage type. */
export function removeDamageDerivedSideEffectDuplicates(preEffects, damageTypes, definitions) {
    const definitionIds = new Set(definitions.map((definition) => definition.id))
    const damageSideEffects = new Map(
        damageTypes.map((type) => [type.value, type.behavior?.elementalSideEffect]),
    )
    return toPreEffectArray(preEffects).map((preEffect) => {
        const inheritedIds = new Set(
            toPreEffectArray(preEffect.changes)
                .filter((change) => change.key === 'system.gesundheit.wunden')
                .map((change) => damageSideEffects.get(change.damageType))
                .filter((id) => definitionIds.has(id)),
        )
        if (!inheritedIds.size) return preEffect
        return {
            ...preEffect,
            elementalSideEffectIds: toPreEffectArray(preEffect.elementalSideEffectIds).filter(
                (id) => !inheritedIds.has(id),
            ),
        }
    })
}

/**
 * Retain nested editor data which AppV2 omits from a partial form submission.
 * Array entries are edited and removed through dedicated document updates, so an
 * empty submitted array must not erase the persisted entries during another
 * field's regular form update.
 */
function mergePartialPreEffectValue(persisted, submitted) {
    if (!submitted || typeof submitted !== 'object') return submitted

    if (Array.isArray(persisted) || Array.isArray(submitted)) {
        const persistedEntries = toPreEffectArray(persisted)
        const submittedEntries = toPreEffectArray(submitted)
        if (!submittedEntries.length) return persistedEntries
        return submittedEntries.map((entry, index) =>
            mergePartialPreEffectValue(persistedEntries[index], entry),
        )
    }

    const merged = { ...(persisted || {}), ...submitted }
    for (const [key, value] of Object.entries(submitted)) {
        if (key === 'elementalSideEffectIds') continue
        const existing = persisted?.[key]
        if (value && typeof value === 'object') {
            merged[key] = mergePartialPreEffectValue(existing, value)
        }
    }
    return merged
}

/** Merge partial Pre-Effect form values into the persisted array by index. */
export function mergePreEffectFormData(persistedPreEffects, submittedPreEffects) {
    const persisted = toPreEffectArray(persistedPreEffects)
    return toPreEffectArray(submittedPreEffects).map((preEffect, index) =>
        mergePartialPreEffectValue(persisted[index], preEffect),
    )
}

/** Normalize indexed structured spell-modification form data back to arrays. */
export function normalizeSpellModificationFormData(updateData) {
    if (!updateData.system) return updateData
    const system = { ...updateData.system }

    if (system.spellModifications != null) {
        system.spellModifications = toPreEffectArray(system.spellModifications).map(
            (modification) => ({
                ...modification,
                preEffects: toPreEffectArray(modification.preEffects).map(normalizePreEffect),
            }),
        )
    }
    if (system.spellModificationGroups != null) {
        system.spellModificationGroups = toPreEffectArray(system.spellModificationGroups)
    }

    return { ...updateData, system }
}

/** Preserve the inactive alternatives omitted by contextual authoring controls. */
export function mergeAuthoringFormData(persistedSystem, updateData) {
    if (!updateData.system) return updateData
    const system = { ...updateData.system }
    for (const key of ['preEffects', 'spellModifications', 'spellModificationGroups', 'zone']) {
        if (system[key] != null) {
            system[key] = mergePartialPreEffectValue(persistedSystem?.[key], system[key])
        }
    }
    return { ...updateData, system }
}

/** Editor-only visibility; inherited modes resolve against the base zone. */
export function prepareZoneEditor(zone = {}, baseZone = {}) {
    const shape = zone.shape || baseZone?.shape
    const lifecycle = zone.lifecycle || baseZone?.lifecycle
    const source = zone.duration?.source || baseZone?.duration?.source || 'fixed'
    return {
        zone: {
            ...zone,
            movementResistance: {
                ...zone.movementResistance,
                resistDifficulty: zone.movementResistance?.resistDifficulty ?? 12,
            },
        },
        showAngle: shape === 'cone',
        showWidth: shape === 'rectangle',
        showDuration: lifecycle === 'persistent',
        showFixedDuration: lifecycle === 'persistent' && source === 'fixed',
        showAttributeDuration: lifecycle === 'persistent' && source === 'casterAttribute',
        showMovementResistance: !!zone.movementResistance?.enabled,
    }
}

/** Shared ItemSheetV2 lifecycle for the standard system.preEffects editor. */
export class PreEffectItemSheet extends IlarisItemSheet {
    static DEFAULT_OPTIONS = {
        ...IlarisItemSheet.DEFAULT_OPTIONS,
        actions: {
            ...IlarisItemSheet.DEFAULT_OPTIONS.actions,
            addAuthoringEntry: PreEffectItemSheet.onAuthoringEntry,
            deleteAuthoringEntry: PreEffectItemSheet.onAuthoringEntry,
            addPreEffect: PreEffectItemSheet.onAddPreEffect,
            addAutomationFeature: PreEffectItemSheet.onAddAutomationFeature,
            addZoneProfile: PreEffectItemSheet.onAddZoneProfile,
            clearZoneProfile: PreEffectItemSheet.onClearZoneProfile,
        },
        form: {
            ...IlarisItemSheet.DEFAULT_OPTIONS.form,
            handler: PreEffectItemSheet.#onSubmitForm,
        },
    }

    static PARTS = {
        preEffects: {
            template: 'systems/Ilaris/scripts/items/templates/pre-effects.hbs',
        },
    }

    /** Preserve Pre-Effect array fields after AppV2 expands dotted form paths. */
    static async #onSubmitForm(event, form, formData) {
        const expanded = foundry.utils.expandObject(formData.object)
        const updateData = normalizePreEffectFormData(normalizeSpellModificationFormData(expanded))
        const merged = mergeAuthoringFormData(this.document.system, updateData)
        const invalidSource = this._applySummonItemSourceSelections(merged.system)
        const damageTypes = this._getDamageTypeOptions()
        const definitions = getConfiguredSideEffectDefinitions()
        if (merged.system.preEffects) {
            merged.system.preEffects = removeDamageDerivedSideEffectDuplicates(
                merged.system.preEffects,
                damageTypes,
                definitions,
            )
        }
        if (merged.system.spellModifications) {
            merged.system.spellModifications = toPreEffectArray(
                merged.system.spellModifications,
            ).map((modification) => ({
                ...modification,
                preEffects: removeDamageDerivedSideEffectDuplicates(
                    modification.preEffects,
                    damageTypes,
                    definitions,
                ),
            }))
        }
        await this.document.update(merged)
        if (invalidSource) {
            ui.notifications.warn('Wähle die Beschwörungsquelle aus den Vorschlägen.')
            await this.render()
        }
    }

    _applySummonItemSourceSelections(system) {
        let invalid = false
        const apply = (effects, previousEffects) => {
            const previous = toPreEffectArray(previousEffects)
            effects?.forEach(({ summonItem }, index) => {
                if (typeof summonItem?.sourceSelection !== 'string') return
                const { sourceKind = 'waffe', sourceSelection } = summonItem
                delete summonItem.sourceSelection
                const selection = resolveSummonItemSelection(
                    sourceSelection,
                    previous[index]?.summonItem || {},
                    sourceKind,
                    this._summonItemChoices?.[sourceKind] || [],
                )
                if (selection) Object.assign(summonItem, selection)
                else invalid = true
            })
        }
        apply(system?.preEffects, this.document.system.preEffects)
        const previousForms = toPreEffectArray(this.document.system.spellModifications)
        system?.spellModifications?.forEach((form, index) =>
            apply(form.preEffects, previousForms[index]?.preEffects),
        )
        return invalid
    }

    static async onAddPreEffect() {
        const preEffects = this._clonePreEffects()
        preEffects.push(this._defaultPreEffect())
        await this.document.update({ 'system.preEffects': preEffects })
    }

    static async onAddAutomationFeature(event, target) {
        return this._addAutomationFeature(target.dataset.feature)
    }

    static async onAddZoneProfile() {
        await this.document.update({ 'system.zone': this._defaultZone() })
    }

    static async onClearZoneProfile() {
        await this.document.update({ 'system.zone': null })
    }

    /** AppV2 action target contains the complete payload path, including an outcome. */
    static async onAuthoringEntry(event, target) {
        const { path, entryIndex, action, entryType } = target.dataset
        if (!/^system\.(preEffects|spellModifications)(\.\d+|\.[a-zA-Z]+)*$/.test(path || ''))
            return
        if (path === 'system.spellModifications') return
        const root = path.split('.')[1]
        const entries = toPreEffectArray(foundry.utils.deepClone(this.document.system[root]))
        const holder = { system: { [root]: entries } }
        if (path.split('.').length > 2 && !entries[Number(path.split('.')[2])]) return
        const outcome = path.match(
            /^(system\.(?:preEffects\.\d+|spellModifications\.\d+\.preEffects\.\d+))\.resistanceOutcomes\.(failure|success)/,
        )
        if (outcome) {
            const preEffect = foundry.utils.getProperty(holder, outcome[1])
            if (!preEffect) return
            preEffect.resistanceOutcomes ??= {}
            preEffect.resistanceOutcomes[outcome[2]] ??= this._defaultResistanceOutcome()
        }
        let list = foundry.utils.getProperty(holder, path)
        if (!list) {
            list = []
            foundry.utils.setProperty(holder, path, list)
        }
        list = toPreEffectArray(list)
        foundry.utils.setProperty(holder, path, list)
        if (action === 'deleteAuthoringEntry') {
            const index = Number(entryIndex)
            if (!Number.isInteger(index) || index < 0 || index >= list.length) return
            list.splice(index, 1)
        } else {
            const defaults = {
                change: '_defaultChange',
                itemChange: '_defaultItemChange',
                modifier: '_defaultIlarisModifier',
                itemOverride: '_defaultSummonItemOverride',
                creatureOverride: '_defaultSummonCreatureOverride',
                dominationCheck: '_defaultDominationCheck',
            }
            const factory = defaults[entryType]
            if (!factory) return
            list.push(this[factory]())
        }
        await this.document.update({ [`system.${root}`]: entries })
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options)

        context.avoidTestSkillOptions = await this._buildAvoidTestSkillOptions()
        context.avoidTestTalentOptions = await this._buildAvoidTestTalentOptions()
        this._summonItemChoices = {
            waffe: getSummonItemChoices(await this._buildSummonItemOptions('waffe')),
            gegenstand: getSummonItemChoices(await this._buildSummonItemOptions('gegenstand')),
        }
        context.summonItemChoices = this._summonItemChoices
        context.summonCreatureOptions = await this._buildSummonCreatureOptions()
        context.avoidTestAttributeOptions = CONFIG.ILARIS.attribute || []
        context.damageTypeOptions = this._getDamageTypeOptions()
        this._relatedSkillAttributeIndex = await this._buildRelatedSkillAttributeIndex()
        const sideEffects = indexSideEffectDefinitions()
        context.sideEffectDamageTypeOptions = getMappedSideEffectDamageTypes(
            context.damageTypeOptions,
            sideEffects,
        ).map((type) => ({
            ...type,
            label: `${type.label} (${sideEffects[type.behavior.elementalSideEffect].label})`,
        }))
        context.ilarisModifierPhases = IlarisModifierPhaseLabels
        context.ilarisModifierTargets = IlarisModifierTargetLabels
        context.preEffects = this._getEditorPreEffects(this.item.system?.preEffects)
        context.zoneEditor = prepareZoneEditor(this.item.system?.zone || {})
        context.statusEffectOptions = Object.values(CONFIG.statusEffects || {}).map((effect) => ({
            id: effect.id,
            name: effect.name || effect.label || effect.id,
        }))

        const capabilities = getPreEffectCapabilities(this.document.type, 'base')
        context.preEffectCapabilities = capabilities
        context.availablePreEffectFeatures = PRE_EFFECT_FEATURES.filter(
            (feature) => capabilities[feature.flag],
        )
        context.canAuthorSpellModifications = false

        return context
    }

    /** Supply non-persistent defaults so legacy entries expose the new editor controls. */
    _getEditorPreEffects(preEffects) {
        return toPreEffectArray(preEffects).map((preEffect, index) =>
            this._prepareEditorPreEffect(preEffect, `system.preEffects.${index}`),
        )
    }

    /** Attach editor-only view state (pathPrefix, summary, normalized arrays) to a pre-effect. */
    _prepareEditorPreEffect(preEffect, pathPrefix, labels = this._summaryLabels()) {
        const damageTypes = this._getDamageTypeOptions()
        const sideEffectDefinitions = indexSideEffectDefinitions()
        const derivedSideEffects = toPreEffectArray(preEffect.changes)
            .filter((change) => change.key === 'system.gesundheit.wunden')
            .map((change) => damageTypes.find((type) => type.value === change.damageType))
            .filter((type) => sideEffectDefinitions[type?.behavior?.elementalSideEffect])
            .map((type) => ({
                damageType: type.label,
                id: type.behavior.elementalSideEffect,
                label: sideEffectDefinitions[type.behavior.elementalSideEffect].label,
            }))
        const inheritedIds = new Set(derivedSideEffects.map((effect) => effect.id))
        const outcomes = preEffect.resistanceOutcomes || {}
        const withDefaults = (outcome) => {
            const defaults = this._defaultResistanceOutcome()
            const configured = outcomes[outcome] || {}
            return {
                ...defaults,
                ...configured,
                marker: { ...defaults.marker, ...(configured.marker || {}) },
                condition: { ...defaults.condition, ...(configured.condition || {}) },
                tableManagedDisplacement: {
                    ...defaults.tableManagedDisplacement,
                    ...(configured.tableManagedDisplacement || {}),
                },
                changes: toPreEffectArray(configured.changes),
                ilarisModifiers: toPreEffectArray(configured.ilarisModifiers),
            }
        }
        const prepared = {
            ...preEffect,
            ...(preEffect.summonItem && {
                summonItem: {
                    ...preEffect.summonItem,
                    enabled: Boolean(
                        preEffect.summonItem.enabled || preEffect.summonItem.sourceUuid,
                    ),
                },
                summonItemSource: getSummonItemSourceDisplay(
                    preEffect.summonItem,
                    this._summonItemChoices?.[preEffect.summonItem.sourceKind || 'waffe'] || [],
                ),
            }),
            elementalSideEffectOptions: this._getSideEffectOptions(preEffect)
                .filter((option) => !inheritedIds.has(option.id))
                .map((option) => ({
                    ...option,
                    redundant: option.selected && inheritedIds.has(option.id),
                })),
            hasIndependentSideEffects: toPreEffectArray(preEffect.elementalSideEffectIds).some(
                (id) => !inheritedIds.has(id),
            ),
            derivedSideEffects,
            hasRedundantSideEffects: toPreEffectArray(preEffect.elementalSideEffectIds).some((id) =>
                inheritedIds.has(id),
            ),
            unknownElementalDamageType:
                preEffect.elementalDamageType &&
                !getMappedSideEffectDamageTypes(
                    this._getDamageTypeOptions(),
                    indexSideEffectDefinitions(),
                ).some((type) => type.value === preEffect.elementalDamageType)
                    ? preEffect.elementalDamageType
                    : null,
            changes: toPreEffectArray(preEffect.changes).map((change) => ({
                ...change,
                summary: summarizeDamage(change, labels),
            })),
            ilarisModifiers: toPreEffectArray(preEffect.ilarisModifiers).map((modifier) => {
                const relatedSkillPreview = this._getRelatedSkillPreview(modifier)
                return {
                    ...modifier,
                    ...(relatedSkillPreview && { relatedSkillPreview }),
                }
            }),
            itemTarget: preEffect.itemTarget
                ? {
                      ...preEffect.itemTarget,
                      types: toPreEffectArray(preEffect.itemTarget.types),
                      changes: toPreEffectArray(preEffect.itemTarget.changes),
                      ilarisModifiers: toPreEffectArray(preEffect.itemTarget.ilarisModifiers),
                  }
                : null,
            itemTargetTypeOptions: [
                { value: 'nahkampfwaffe', label: 'Nahkampfwaffe' },
                { value: 'fernkampfwaffe', label: 'Fernkampfwaffe' },
                { value: 'ruestung', label: 'Rüstung' },
            ].map((option) => ({
                ...option,
                selected: toPreEffectArray(preEffect.itemTarget?.types).includes(option.value),
            })),
            resistanceOutcomes: {
                failure: withDefaults('failure'),
                success: withDefaults('success'),
            },
        }
        const summary = summarizePreEffect(prepared, labels)
        const feature = PRE_EFFECT_FEATURES.find((feature) => {
            if (feature.id === 'damage') return prepared.changes.length
            return prepared[feature.id]?.enabled
        })
        return {
            ...prepared,
            pathPrefix,
            summary,
            title:
                prepared.marker?.label ||
                (prepared.changes.length ? 'Schaden' : feature?.label) ||
                'Pre-Effekt',
            summaryChips: summary === '—' ? ['Noch keine Wirkung'] : summary.split(' · '),
        }
    }

    /** Load configured Fertigkeiten index metadata for editor-only scope previews. */
    async _buildRelatedSkillAttributeIndex() {
        let packIds
        try {
            const configured = game.settings.get('Ilaris', IlarisGameSettingNames.fertigkeitenPacks)
            packIds = Array.isArray(configured) ? configured : JSON.parse(configured || '[]')
        } catch (error) {
            console.warn(
                'Ilaris | Could not read Fertigkeiten-Pakete for related-skill preview:',
                error,
            )
            return { available: false, skillsByAttribute: {} }
        }

        if (!packIds.length) return { available: false, skillsByAttribute: {} }

        const skills = []
        let complete = true
        let readablePacks = 0
        for (const packId of packIds) {
            const pack = game.packs.get(packId)
            if (!pack) {
                complete = false
                continue
            }
            try {
                await pack.getIndex({
                    fields: ['type', 'system.attribut_0', 'system.attribut_1', 'system.attribut_2'],
                })
                readablePacks += 1
                for (const entry of pack.index) {
                    if (entry.type !== 'fertigkeit' || !entry.name) continue
                    skills.push({
                        name: entry.name,
                        attributes: [
                            entry.system?.attribut_0,
                            entry.system?.attribut_1,
                            entry.system?.attribut_2,
                        ]
                            .filter(Boolean)
                            .map((attribute) => String(attribute).toLocaleUpperCase('de')),
                    })
                }
            } catch (error) {
                complete = false
                console.warn(`Ilaris | Could not read related-skill preview from ${packId}:`, error)
            }
        }

        if (!complete || !readablePacks) return { available: false, skillsByAttribute: {} }
        const skillsByAttribute = {}
        for (const skill of skills) {
            for (const attribute of skill.attributes) {
                skillsByAttribute[attribute] ??= []
                skillsByAttribute[attribute].push(skill.name)
            }
        }
        for (const names of Object.values(skillsByAttribute)) {
            names.sort((first, second) => first.localeCompare(second, 'de'))
        }
        return { available: true, skillsByAttribute }
    }

    /** Derive a read-only list for explicitly scoped related-skill probe modifiers. */
    _getRelatedSkillPreview(modifier) {
        const selector = modifier?.selector || {}
        const probeKinds = Array.isArray(selector.probeKind)
            ? selector.probeKind
            : String(selector.probeKind || '')
                  .split(',')
                  .map((value) => value.trim())
        if (modifier?.target !== 'probe' || !probeKinds.includes('fertigkeit')) return null

        const attributes = (
            Array.isArray(selector.attribute)
                ? selector.attribute
                : String(selector.attribute || '').split(',')
        )
            .map((attribute) => String(attribute).trim().toLocaleUpperCase('de'))
            .filter(Boolean)
        const index = this._relatedSkillAttributeIndex
        if (!index?.available) {
            return {
                available: false,
                message:
                    'Fertigkeitsdaten sind nicht verfügbar. Prüfe die konfigurierten Fertigkeiten-Pakete.',
            }
        }
        if (!attributes.length) {
            return {
                available: true,
                skills: [],
                message: 'Wähle ein Attribut, um passende Fertigkeiten anzuzeigen.',
            }
        }
        const skills = [
            ...new Set(attributes.flatMap((attribute) => index.skillsByAttribute[attribute] || [])),
        ]
        return {
            available: true,
            skills,
            message: skills.length
                ? `Gilt für: ${skills.join(', ')}`
                : `In den konfigurierten Paketen wurde keine Fertigkeit mit ${attributes.join(', ')} gefunden.`,
        }
    }

    _getSideEffectOptions(preEffect) {
        const selectedIds = toPreEffectArray(preEffect.elementalSideEffectIds)
        const definitions = getConfiguredSideEffectDefinitions()
        const knownIds = new Set(definitions.map((definition) => definition.id))
        return [
            ...definitions.map((definition) => ({
                id: definition.id,
                label: definition.label,
                selected: selectedIds.includes(definition.id),
            })),
            ...selectedIds
                .filter((id) => !knownIds.has(id))
                .map((id) => ({
                    id,
                    label: `Unbekannter Nebeneffekt (${id})`,
                    selected: true,
                })),
        ]
    }

    _summaryLabels() {
        const damageTypeLabels = Object.fromEntries(
            this._getDamageTypeOptions().map((option) => [option.value, option.label]),
        )
        const statusEffects = (typeof CONFIG !== 'undefined' && CONFIG.statusEffects) || {}
        const statusLabels = Object.fromEntries(
            Object.values(statusEffects).map((effect) => [
                effect.id,
                effect.name || effect.label || effect.id,
            ]),
        )
        return { damageTypes: damageTypeLabels, statusLabels }
    }

    _getDamageTypeOptions() {
        try {
            return JSON.parse(game.settings.get('Ilaris', 'damageTypes') || '[]')
        } catch (error) {
            console.warn('Ilaris | Failed to parse damageTypes setting:', error)
            return []
        }
    }

    async _buildAvoidTestSkillOptions() {
        const groups = []
        try {
            const packIds = JSON.parse(game.settings.get('Ilaris', 'fertigkeitenPacks') || '[]')
            for (const packId of packIds) {
                const pack = game.packs.get(packId)
                if (!pack) continue
                await pack.getIndex()
                const skills = Array.from(pack.index)
                    .filter((entry) => entry.type === 'fertigkeit')
                    .map((entry) => ({ name: entry.name, type: entry.type }))
                if (skills.length) groups.push({ packName: pack.metadata?.label || packId, skills })
            }
        } catch (error) {
            console.warn('Ilaris | Failed to build avoidTest skill options:', error)
        }
        return groups
    }

    async _buildAvoidTestTalentOptions() {
        const groups = []
        try {
            const packIds = JSON.parse(game.settings.get('Ilaris', 'talentePacks') || '[]')
            for (const packId of packIds) {
                const pack = game.packs.get(packId)
                if (!pack) continue
                await pack.getIndex({ fields: ['system.fertigkeit'] })
                const talents = Array.from(pack.index)
                    .filter((entry) => entry.type === 'talent' && entry.system?.fertigkeit)
                    .map((entry) => ({
                        name: entry.name,
                        fertigkeit: entry.system.fertigkeit,
                    }))
                if (talents.length)
                    groups.push({ packName: pack.metadata?.label || packId, talents })
            }
        } catch (error) {
            console.warn('Ilaris | Failed to build avoidTest talent options:', error)
        }
        return groups
    }

    /** Build source-Item options from the configured source-kind catalog. */
    async _buildSummonItemOptions(sourceKind = 'waffe') {
        const groups = []
        try {
            const settingName =
                sourceKind === 'gegenstand'
                    ? IlarisGameSettingNames.gegenstandPacks
                    : IlarisGameSettingNames.waffenPacks
            const packIds = JSON.parse(game.settings.get('Ilaris', settingName) || '[]')
            for (const packId of packIds) {
                const pack = game.packs.get(packId)
                if (!pack) continue
                await pack.getIndex({ fields: ['type'] })
                const items = Array.from(pack.index)
                    .filter(
                        (entry) =>
                            entry._id &&
                            entry.name &&
                            (sourceKind === 'gegenstand'
                                ? entry.type === 'gegenstand'
                                : entry.type === 'nahkampfwaffe' ||
                                  entry.type === 'fernkampfwaffe'),
                    )
                    .map((entry) => ({
                        name: entry.name,
                        type: entry.type || 'Item',
                        uuid: `Compendium.${pack.collection}.Item.${entry._id}`,
                    }))
                    .sort((left, right) => left.name.localeCompare(right.name, 'de'))
                if (items.length) groups.push({ packName: pack.metadata?.label || packId, items })
            }
        } catch (error) {
            console.warn('Ilaris | Failed to build summon Item options:', error)
        }
        return groups
    }

    /** Build selectable creature Actor sources from the configured creature compendia. */
    async _buildSummonCreatureOptions() {
        const groups = []
        try {
            const packIds = JSON.parse(
                game.settings.get('Ilaris', IlarisGameSettingNames.kreaturenPacks) || '[]',
            )
            for (const packId of packIds) {
                const pack = game.packs.get(packId)
                if (!pack || pack.metadata?.type !== 'Actor') continue
                await pack.getIndex({ fields: ['type'] })
                const actors = Array.from(pack.index)
                    .filter((entry) => entry._id && entry.name && entry.type === 'kreatur')
                    .map((entry) => ({
                        name: entry.name,
                        uuid: `Compendium.${pack.collection}.Actor.${entry._id}`,
                    }))
                    .sort((left, right) => left.name.localeCompare(right.name, 'de'))
                if (actors.length) groups.push({ packName: pack.metadata?.label || packId, actors })
            }
        } catch (error) {
            console.warn('Ilaris | Failed to build summon creature options:', error)
        }
        return groups
    }

    /** @override */
    _onRender(context, options) {
        super._onRender(context, options)
        this._injectPreEffectKeySuggestions()
        this._bindSituationSuggestions()
    }

    _bindSituationSuggestions() {
        const definitions = [...getConfiguredIlarisSituations()]
        for (const picker of this.element.querySelectorAll('.pre-effect-situation-picker')) {
            const hidden = picker.querySelector('input[type="hidden"]')
            const input = picker.querySelector('input[type="text"]')
            const list = picker.querySelector('datalist')
            picker
                .querySelector('.create-pre-effect-situation')
                ?.addEventListener('click', async () => {
                    try {
                        const created = await createIlarisSituation(input.value)
                        if (!created) return
                        definitions.push(created)
                        const option = document.createElement('option')
                        option.value = created.label
                        list.appendChild(option)
                        const values = hidden.value
                            .split(',')
                            .map((value) => value.trim())
                            .filter(Boolean)
                        hidden.value = [...new Set([...values, created.id])].join(', ')
                        hidden.dispatchEvent(new Event('change', { bubbles: true }))
                        showLabels()
                    } catch (error) {
                        ui.notifications.warn(error.message)
                    }
                })
            for (const definition of definitions) {
                const option = document.createElement('option')
                option.value = definition.label
                list.appendChild(option)
            }
            const showLabels = () => {
                input.value = hidden.value
                    .split(',')
                    .map((value) => value.trim())
                    .filter(Boolean)
                    .map(
                        (value) =>
                            definitions.find((definition) => definition.id === value)?.label ||
                            value,
                    )
                    .join(', ')
            }
            showLabels()
            input.addEventListener('change', () => {
                const values = input.value
                    .split(',')
                    .map((value) => value.trim())
                    .filter(Boolean)
                const existing = hidden.value.split(',').map((value) => value.trim())
                const ids = values.map((value) => {
                    const match = definitions.find(
                        (definition) =>
                            definition.label.toLocaleLowerCase('de') ===
                                value.toLocaleLowerCase('de') || definition.id === value,
                    )
                    return match?.id || (existing.includes(value) ? value : null)
                })
                if (ids.some((id) => !id)) {
                    ui.notifications.warn(
                        'Bitte eine Situation aus den Vorschlägen wählen oder in den Ilaris-Einstellungen anlegen.',
                    )
                    showLabels()
                    return
                }
                hidden.value = [...new Set(ids)].join(', ')
                hidden.dispatchEvent(new Event('change', { bubbles: true }))
                showLabels()
            })
        }
    }

    _addAutomationFeature(featureId) {
        if (!featureId) return
        const preEffects = this._clonePreEffects()
        preEffects.push(this._featurePreEffect(featureId))
        return this.document.update({ 'system.preEffects': preEffects })
    }

    /** Build a fresh pre-effect pre-configured for the chosen automation feature. */
    _featurePreEffect(featureId) {
        const base = this._defaultPreEffect()
        switch (featureId) {
            case 'damage':
                return {
                    ...base,
                    changes: [
                        {
                            ...this._defaultChange(),
                            key: 'system.gesundheit.wunden',
                            damageType: 'PROFAN',
                        },
                    ],
                }
            case 'status':
                return { ...base, condition: { enabled: true, statusId: '' } }
            case 'physicalExertion':
                return { ...base, physicalExertion: { enabled: true, intervalSource: '' } }
            case 'resistance':
                return { ...base, avoidTest: { ...base.avoidTest, enabled: true } }
            case 'summonItem':
                return { ...base, summonItem: { ...this._defaultSummonItem(), enabled: true } }
            case 'summonCreature':
                return {
                    ...base,
                    summonCreature: { ...this._defaultSummonCreature(), enabled: true },
                }
            case 'itemTarget':
                return { ...base, itemTarget: this._defaultItemTarget() }
            case 'spellSphere':
                return {
                    ...base,
                    spellSphere: {
                        enabled: true,
                        baseDice: 4,
                        dicePerQs: 1,
                        stepDistance: 1,
                        durationTurns: 2,
                        damageType: 'FEUER',
                    },
                }
            case 'armedCombat':
                return { ...base, armedCombat: { ...base.armedCombat, enabled: true } }
            default:
                return base
        }
    }

    _defaultZone() {
        return {
            shape: 'circle',
            distance: 1,
            angle: null,
            width: null,
            placement: { anchor: 'caster', range: 0 },
            lifecycle: 'instant',
            duration: { source: 'fixed', remaining: 1, attribute: '' },
            trigger: { triggerOnCreate: false, onEnter: false, onRoundStart: false },
            movementResistance: { enabled: false, attribut: '', resistDifficulty: 12 },
        }
    }

    _clonePreEffects() {
        return toPreEffectArray(foundry.utils.deepClone(this.document.system.preEffects))
    }

    _injectPreEffectKeySuggestions() {
        const section = this.element.querySelector('.pre-effects-section')
        if (!section) return
        let datalist = this.element.querySelector('#ilaris-pre-effect-keys')
        if (!datalist) {
            datalist = document.createElement('datalist')
            datalist.id = 'ilaris-pre-effect-keys'
            collectActorSystemPaths().forEach((key) => {
                const option = document.createElement('option')
                option.value = key
                datalist.appendChild(option)
            })
            section.appendChild(datalist)
        }
        section
            .querySelectorAll('input[name$=".key"], input[name$=".intervalSource"]')
            .forEach((input) => {
                input.setAttribute('list', 'ilaris-pre-effect-keys')
            })
    }

    _defaultPreEffect() {
        return {
            baseDuration: 0,
            instant: false,
            changes: [],
            ilarisModifiers: [],
            physicalExertion: { enabled: false, intervalSource: '' },
            marker: { enabled: false, id: '', label: '' },
            condition: { enabled: false, statusId: '' },
            armedCombat: {
                enabled: false,
                trigger: 'nextSuccessfulAttack',
                scope: 'any',
                attackBonus: 0,
                attackBonusAmplification: {
                    amplifiedByMaechtigeMagie: false,
                    maechtigBonus: 0,
                },
                damage: { input: '', perInput: 'W6' },
                inputs: [],
                charges: { base: 1, amplifiedByMaechtigeMagie: false, maechtigBonus: 0 },
            },
            summonItem: this._defaultSummonItem(),
            summonCreature: this._defaultSummonCreature(),
            avoidTest: {
                enabled: false,
                fertigkeit: '',
                talent: '',
                attribut: '',
                diminishedOnly: false,
                resistDifficulty: 12,
                resistDifficultySource: 'fixed',
            },
            resistanceOutcomes: {
                failure: this._defaultResistanceOutcome(),
                success: this._defaultResistanceOutcome(),
            },
        }
    }

    _defaultResistanceOutcome() {
        return {
            enabled: false,
            changes: [],
            ilarisModifiers: [],
            marker: { enabled: false, id: '', label: '' },
            condition: { enabled: false, statusId: '' },
            tableManagedDisplacement: { enabled: false },
        }
    }

    _defaultChange() {
        return {
            key: '',
            type: 'add',
            value: '',
            amplifiedByMaechtigeMagie: false,
            maechtigBonus: '',
            damageType: 'PROFAN',
            diminishedValue: '',
            diminishedMaechtigBonus: '',
            priority: null,
        }
    }

    _defaultItemTarget() {
        return {
            enabled: true,
            types: ['nahkampfwaffe'],
            lifecycle: { type: 'ownerTurns' },
            boundResourceCost: { enabled: false, resource: 'gasp', amount: 0 },
            changes: [this._defaultItemChange()],
            ilarisModifiers: [],
        }
    }

    _defaultItemChange() {
        return { key: 'system.schadenstyp', type: 'override', value: 'MAGISCH' }
    }

    _defaultSummonItem() {
        return {
            enabled: false,
            sourceKind: 'waffe',
            sourceUuid: '',
            sourceName: '',
            overrides: [],
        }
    }

    _defaultSummonCreature() {
        return {
            enabled: false,
            kreaturentypen: [],
            sourceUuid: '',
            lifetime: 'permanent',
            overrides: [],
            boundResourceCost: { enabled: false, resource: 'gasp', amount: 0 },
            dominationChecks: { enabled: false, entries: [] },
        }
    }

    _defaultDominationCheck() {
        return {
            kreaturentyp: '',
            difficulty: 12,
            probeType: 'attribut',
            attribut: '',
            fertigkeit: '',
            talent: '',
        }
    }

    _defaultSummonItemOverride() {
        return {
            path: '',
            value: '',
            amplifiedByMaechtigeMagie: false,
            maechtigBonus: '',
        }
    }

    _defaultSummonCreatureOverride() {
        return {
            path: '',
            value: '',
            amplifiedByMaechtigeMagie: false,
            maechtigBonus: '',
        }
    }

    _defaultIlarisModifier() {
        return {
            operation: 'add',
            phase: IlarisModifierPhase.Roll,
            target: IlarisModifierTarget.AT,
            value: '',
            comparisonValue: '',
            selector: { fertigkeit: [], talent: [], situation: [] },
            amplifiedByMaechtigeMagie: false,
            maechtigBonus: '',
            maechtigFactor: '',
            maechtigIncrement: '',
            maechtigEvery: '',
            maechtigMaxFactor: '',
            diminishedValue: '',
            diminishedMaechtigBonus: '',
            diminishedComparisonValue: '',
        }
    }
}
