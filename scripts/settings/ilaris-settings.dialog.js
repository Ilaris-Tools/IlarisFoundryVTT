import {
    IlarisGameSettingNames,
    ConfigureGameSettingsCategories,
} from './configure-game-settings.model.js'
import {
    normalizeDamageType,
    prepareDamageTypeRows,
    validateDamageTypeKey,
} from './damage-types.js'
import {
    getConfiguredSideEffectDefinitions,
    indexSideEffectDefinitions,
    itemReferencesSideEffect,
    normalizeSideEffectDefinition,
    resolveSideEffectSelection,
    SIDE_EFFECT_BEHAVIOR_OPTIONS,
    validateSideEffectDefinitions,
} from './side-effect-definitions.js'
import {
    resetPresentSideEffects,
    restoreMissingSideEffects,
    resetPresentDamageTypes,
    restoreMissingDamageTypes,
    missingDefaultSideEffectDependencies,
} from './default-side-effect-reset.js'
import {
    editableSettingsForUser,
    createSettingsDraft,
    resetSettingsDraft,
} from './dialog-editable-settings.js'
import {
    DEFAULT_ILARIS_SITUATIONS,
    getConfiguredIlarisSituations,
    validateIlarisSituations,
} from '../effects/utils/ilaris-roll-situations.js'

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api
const TAB_IDS = {
    USED_COMPENDIEN: 'USED_COMPENDIEN',
    AUTOMATION: 'AUTOMATION',
    GENERAL: 'GENERAL',
}

export class IlarisSettingsDialog extends HandlebarsApplicationMixin(ApplicationV2) {
    /** @override */
    static DEFAULT_OPTIONS = {
        classes: ['ilaris', 'settings-dialog'],
        position: {
            width: 900,
            height: 'auto',
        },
        window: {
            resizable: true,
            title: 'Ilaris Einstellungen',
        },
        actions: {
            saveSettings: IlarisSettingsDialog.#onSaveSettings,
            resetSettings: IlarisSettingsDialog.#onResetSettings,
        },
        id: 'settings-dialog',
    }

    /** @override */
    static PARTS = {
        header: {
            template: 'systems/Ilaris/scripts/settings/templates/ilaris-settings_header.hbs',
        },
        tabs: {
            template: 'systems/Ilaris/scripts/settings/templates/ilaris-settings_navigation.hbs',
        },
        [TAB_IDS.AUTOMATION]: {
            template: 'systems/Ilaris/scripts/settings/templates/ilaris-settings_automation.hbs',
            scrollable: [''],
        },
        [TAB_IDS.USED_COMPENDIEN]: {
            template: 'systems/Ilaris/scripts/settings/templates/ilaris-settings_compendien.hbs',
            scrollable: [''],
        },
        [TAB_IDS.GENERAL]: {
            template: 'systems/Ilaris/scripts/settings/templates/ilaris-settings_general.hbs',
            scrollable: [''],
        },
        footer: {
            template: 'systems/Ilaris/scripts/settings/templates/ilaris-settings_footer.hbs',
        },
    }

    /** @override */
    static TABS = {
        primary: {
            initial: TAB_IDS.USED_COMPENDIEN,
            tabs: [
                { id: TAB_IDS.USED_COMPENDIEN, label: 'Benutzte Kompendien' },
                { id: TAB_IDS.AUTOMATION, label: 'Automatisierung' },
                { id: TAB_IDS.GENERAL, label: 'Allgemein' },
            ],
        },
    }

    constructor(options = {}) {
        super(options)
        this.damageTypes = null
        this.sideEffectDefinitions = null
        this.rollSituations = null
        this.initialRollSituations = null
        this.settingsDraft = null
    }

    async _prepareContext(options) {
        const context = await super._prepareContext(options)
        if (!game.user.isGM && this.tabGroups.primary !== TAB_IDS.GENERAL) {
            this.tabGroups.primary = TAB_IDS.GENERAL
        }
        context.tabs = this._prepareTabs('primary')
        context.isGM = game.user.isGM
        this.settingsDraft ??= createSettingsDraft(game.settings, game.user.isGM)
        context.compendienPacks = this._generateAllPacksContext()
        context.defaultRangedDodgeOptions = await this._getDefaultRangedDodgeOptions()
        context.defaultConcentrationCheckOptions = await this._getDefaultConcentrationCheckOptions()
        context.settings = Object.fromEntries(
            editableSettingsForUser(game.user.isGM).map(({ name, key }) => [
                key,
                this.settingsDraft[name],
            ]),
        )

        context.damageTypes = this.damageTypes ??= this._parseDamageTypes()
        if (!this.rollSituations) {
            this.rollSituations = structuredClone(getConfiguredIlarisSituations())
            this.initialRollSituations = JSON.stringify(this.rollSituations)
        }
        const situationLabels = new Map(this.rollSituations.map((entry) => [entry.id, entry.label]))
        context.rollSituations = this.rollSituations.map((entry) => ({
            ...entry,
            parentLabels: (entry.parents || [])
                .map((id) => situationLabels.get(id) || id)
                .join(', '),
        }))
        context.sideEffectDefinitions = this.sideEffectDefinitions ??= [
            ...getConfiguredSideEffectDefinitions(),
        ]
        context.sideEffectRows = context.sideEffectDefinitions.map((definition) => ({
            ...definition,
            behaviorLabel:
                SIDE_EFFECT_BEHAVIOR_OPTIONS.find(
                    (option) => option.value === definition.behaviorKind,
                )?.label || definition.behaviorKind,
        }))
        context.damageTypeRows = prepareDamageTypeRows(
            context.damageTypes,
            indexSideEffectDefinitions(context.sideEffectDefinitions),
        )

        return context
    }

    _parseDamageTypes() {
        try {
            const raw = game.settings.get(
                ConfigureGameSettingsCategories.Ilaris,
                IlarisGameSettingNames.damageTypes,
            )
            const damageTypes = JSON.parse(raw || '[]')
            if (!Array.isArray(damageTypes)) return []
            return damageTypes.map((type) => ({
                value: type.value || '',
                label: type.label || '',
                behavior: {
                    healing: type.behavior?.healing === true,
                    targetsErschoepfung: type.behavior?.targetsErschoepfung === true,
                    bypassesArmor: type.behavior?.bypassesArmor === true,
                    elementalSideEffect: type.behavior?.elementalSideEffect || null,
                    elementalSideEffectAttribute:
                        type.behavior?.elementalSideEffectAttribute || null,
                },
            }))
        } catch (e) {
            console.warn('Ilaris | Failed to parse damageTypes setting:', e)
            return []
        }
    }

    async _getDefaultRangedDodgeOptions() {
        const options = [{ value: '', label: '-- Kein Alternativ-Talent --' }]

        // Talent options only from selected talente packs
        const selectedTalentePacks = JSON.parse(
            this.settingsDraft?.[IlarisGameSettingNames.talentePacks] ??
                game.settings.get(
                    ConfigureGameSettingsCategories.Ilaris,
                    IlarisGameSettingNames.talentePacks,
                ) ??
                '[]',
        )

        const talents = new Map()
        for (const packId of selectedTalentePacks) {
            const pack = game.packs.get(packId)
            if (!pack || pack.metadata.type !== 'Item') continue
            try {
                const index = pack.index?.size ? pack.index : await pack.getIndex()
                for (const indexEntry of index) {
                    if (indexEntry.type !== 'talent') continue
                    const uuid = `Compendium.${pack.collection}.${indexEntry._id}`
                    talents.set(uuid, indexEntry.name)
                }
            } catch (error) {
                console.warn(`Could not read pack index for ${pack.collection}`, error)
            }
        }

        const sortedTalents = Array.from(talents.entries()).sort((a, b) =>
            a[1].localeCompare(b[1], 'de'),
        )
        for (const [value, label] of sortedTalents) {
            options.push({ value, label })
        }

        return options
    }

    async _getDefaultConcentrationCheckOptions() {
        const options = [{ value: '', label: 'Standard: Willenskraft' }]
        const getSelectedPackIds = (settingName) => {
            const rawValue =
                this.settingsDraft?.[settingName] ??
                game.settings.get(ConfigureGameSettingsCategories.Ilaris, settingName) ??
                '[]'
            if (Array.isArray(rawValue))
                return rawValue.filter((value) => typeof value === 'string')
            if (typeof rawValue !== 'string') return []
            try {
                const parsed = JSON.parse(rawValue)
                return Array.isArray(parsed)
                    ? parsed.filter((value) => typeof value === 'string')
                    : []
            } catch (error) {
                console.warn(
                    `Could not parse configured compendium packs for ${settingName}`,
                    error,
                )
                return []
            }
        }
        const selectedFertigkeitenPacks = getSelectedPackIds(
            IlarisGameSettingNames.fertigkeitenPacks,
        )
        const selectedTalentePacks = getSelectedPackIds(IlarisGameSettingNames.talentePacks)
        const entries = []
        for (const [packIds, supportedTypes, kind] of [
            [selectedFertigkeitenPacks, ['fertigkeit'], 'Fertigkeit'],
            [selectedTalentePacks, ['talent'], 'Talent'],
        ]) {
            for (const packId of packIds) {
                const pack = game.packs.get(packId)
                if (!pack || pack.metadata.type !== 'Item') continue
                try {
                    const index = pack.index?.size ? pack.index : await pack.getIndex()
                    for (const entry of index) {
                        if (!supportedTypes.includes(entry.type)) continue
                        entries.push({
                            value: `Compendium.${pack.collection}.${entry._id}`,
                            label: `${kind}: ${entry.name}`,
                            packLabel: pack.metadata.label || pack.collection,
                        })
                    }
                } catch (error) {
                    console.warn(`Could not read pack index for ${pack.collection}`, error)
                }
            }
        }
        const selected =
            this.settingsDraft?.[IlarisGameSettingNames.defaultConcentrationCheck] ??
            game.settings.get(
                ConfigureGameSettingsCategories.Ilaris,
                IlarisGameSettingNames.defaultConcentrationCheck,
            ) ??
            ''
        if (selected && !entries.some((entry) => entry.value === selected)) {
            entries.push({ value: selected, label: `Nicht verfügbar: ${selected}` })
        }
        const labelCounts = new Map()
        for (const entry of entries) {
            labelCounts.set(entry.label, (labelCounts.get(entry.label) ?? 0) + 1)
        }
        options.push(
            ...entries
                .map(({ value, label, packLabel }) => ({
                    value,
                    label: labelCounts.get(label) > 1 ? `${label} (${packLabel})` : label,
                }))
                .sort((a, b) => a.label.localeCompare(b.label, 'de')),
        )
        return options
    }

    async _preparePartContext(partId, context) {
        switch (partId) {
            case TAB_IDS.USED_COMPENDIEN:
            case TAB_IDS.AUTOMATION:
            case TAB_IDS.GENERAL:
                context.tab = context.tabs[partId]
                break
            default:
        }
        return context
    }

    /** @override */
    _onRender(context, options) {
        super._onRender(context, options)

        this.element.querySelector('.add-roll-situation')?.addEventListener('click', () => {
            this._captureSituationControls()
            this.rollSituations.push({
                id: foundry.utils.randomID(16),
                label: '',
                category: '',
                parents: [],
                exclusiveGroup: '',
                dialogs: ['fertigkeit', 'uebernatuerlich'],
            })
            this.render()
        })
        this.element.querySelectorAll('.delete-roll-situation').forEach((button) => {
            button.addEventListener('click', async () => {
                this._captureSituationControls()
                const index = Number(button.dataset.index)
                const entry = this.rollSituations[index]
                if (!entry) return
                if (this.rollSituations.some((item) => item.parents?.includes(entry.id))) {
                    ui.notifications.warn('Diese Situation wird von einer anderen eingeschlossen.')
                    return
                }
                const confirmed = await foundry.applications.api.DialogV2.confirm({
                    window: { title: 'Situation entfernen' },
                    content:
                        '<p>Effekte, die diese Situation verwenden, zeigen anschließend einen unbekannten Schlüssel. Prüfe deine Vorteile, Zauber und Hausregeln.</p>',
                    yes: { label: 'Entfernen' },
                    no: { label: 'Abbrechen' },
                    rejectClose: false,
                })
                if (!confirmed || !game.user.isGM) return
                this.rollSituations.splice(index, 1)
                this.render()
            })
        })
        this.element.querySelector('.restore-roll-situations')?.addEventListener('click', () => {
            this._captureSituationControls()
            const ids = new Set(this.rollSituations.map((entry) => entry.id))
            this.rollSituations.push(
                ...structuredClone(DEFAULT_ILARIS_SITUATIONS.filter((entry) => !ids.has(entry.id))),
            )
            this.render()
        })

        if (this._draftListenerElement !== this.element) {
            this._draftInputHandler = () => this._captureControls()
            this.element.addEventListener('input', this._draftInputHandler)
            this.element.addEventListener('change', this._draftInputHandler)
            this._draftListenerElement = this.element
        }

        this.element
            .querySelector('.add-side-effect-definition')
            ?.addEventListener('click', async (event) => {
                event.preventDefault()
                const definition = await this.#openSideEffectDialog()
                if (!definition) return
                this.sideEffectDefinitions.push(definition)
                this.render()
            })

        this.element
            .querySelector('.side-effect-definition-list')
            ?.addEventListener('click', async (event) => {
                const editButton = event.target.closest('.edit-side-effect-definition')
                const deleteButton = event.target.closest('.delete-side-effect-definition')
                if (!editButton && !deleteButton) return
                event.preventDefault()
                const index = Number((editButton || deleteButton).dataset.index)
                const existing = this.sideEffectDefinitions[index]
                if (!existing) return
                if (deleteButton) {
                    const usedByDamageType = this.damageTypes.some(
                        (type) => type.behavior?.elementalSideEffect === existing.id,
                    )
                    const usedByWorldItem = [
                        ...game.items,
                        ...[...game.actors].flatMap((actor) => [...actor.items]),
                    ].some((item) => itemReferencesSideEffect(item, existing.id))
                    let usedByCompendium = false
                    if (!usedByDamageType && !usedByWorldItem) {
                        try {
                            for (const pack of game.packs) {
                                if (pack.documentName !== 'Item') continue
                                const index = await pack.getIndex({
                                    fields: ['system.preEffects', 'system.spellModifications'],
                                })
                                if (
                                    [...index].some((item) =>
                                        itemReferencesSideEffect(item, existing.id),
                                    )
                                ) {
                                    usedByCompendium = true
                                    break
                                }
                            }
                        } catch (error) {
                            console.warn(
                                'Ilaris | Failed to inspect compendium side-effect references:',
                                error,
                            )
                            ui.notifications.warn(
                                'Nebeneffekt kann nicht gelöscht werden: Kompendium-Verweise konnten nicht geprüft werden.',
                            )
                            return
                        }
                    }
                    if (usedByDamageType || usedByWorldItem || usedByCompendium) {
                        ui.notifications.warn(
                            `Nebeneffekt ${existing.id} wird bereits verwendet und kann nicht gelöscht werden.`,
                        )
                        return
                    }
                    this.sideEffectDefinitions.splice(index, 1)
                    this.render()
                    return
                }
                const definition = await this.#openSideEffectDialog(existing)
                if (!definition) return
                this.sideEffectDefinitions[index] = definition
                this.render()
            })

        for (const [selector, registry, transform, title] of [
            [
                '.reset-present-side-effects',
                'sideEffectDefinitions',
                resetPresentSideEffects,
                'Standard-Nebeneffekte zurücksetzen',
            ],
            [
                '.restore-missing-side-effects',
                'sideEffectDefinitions',
                restoreMissingSideEffects,
                'Fehlende Standard-Nebeneffekte wiederherstellen',
            ],
            [
                '.reset-present-damage-types',
                'damageTypes',
                resetPresentDamageTypes,
                'Standard-Schadensarten zurücksetzen',
            ],
            [
                '.restore-missing-damage-types',
                'damageTypes',
                restoreMissingDamageTypes,
                'Fehlende Standard-Schadensarten wiederherstellen',
            ],
        ]) {
            this.element.querySelector(selector)?.addEventListener('click', async (event) => {
                event.preventDefault()
                if (!game.user.isGM) return
                this._captureControls()
                try {
                    const current = this[registry]
                    const proposed = transform(current)
                    const changed = proposed.filter(
                        (entry) =>
                            JSON.stringify(
                                current.find((item) =>
                                    registry === 'damageTypes'
                                        ? item.value === entry.value
                                        : item.id === entry.id,
                                ),
                            ) !== JSON.stringify(entry),
                    )
                    const dependencies =
                        registry === 'damageTypes'
                            ? missingDefaultSideEffectDependencies(
                                  proposed,
                                  this.sideEffectDefinitions,
                              )
                            : []
                    const html = await foundry.applications.handlebars.renderTemplate(
                        'systems/Ilaris/scripts/settings/templates/registry-reset-confirmation.hbs',
                        {
                            title,
                            changed: changed.map((entry) => ({
                                label: entry.label,
                                key: entry.value ?? entry.id,
                            })),
                            dependencies,
                            isRestore: selector.includes('restore'),
                        },
                    )
                    const content = document.createElement('div')
                    content.innerHTML = html
                    const confirmed = await foundry.applications.api.DialogV2.confirm({
                        window: { title },
                        content,
                        yes: { label: 'Übernehmen' },
                        no: { label: 'Abbrechen' },
                        rejectClose: false,
                        modal: true,
                    })
                    if (!confirmed || !game.user.isGM) return
                    this[registry] = proposed
                    this.settingsDraft[
                        registry === 'damageTypes'
                            ? IlarisGameSettingNames.damageTypes
                            : IlarisGameSettingNames.sideEffectDefinitions
                    ] = JSON.stringify(proposed)
                    this.render()
                } catch (error) {
                    ui.notifications.warn(error.message)
                }
            })
        }

        this.element.querySelector('.add-damage-type')?.addEventListener('click', async (event) => {
            event.preventDefault()
            const damageType = await this.#openDamageTypeDialog()
            if (!damageType) return
            this.damageTypes.push(damageType)
            this.render()
        })

        this.element
            .querySelector('.damage-type-list')
            ?.addEventListener('click', async (event) => {
                const btn = event.target.closest('.delete-damage-type')
                const editBtn = event.target.closest('.edit-damage-type')
                if (!btn && !editBtn) return
                event.preventDefault()

                const index = Number((btn || editBtn).dataset.index)
                if (index < 0) return

                if (btn) {
                    this.damageTypes.splice(index, 1)
                    this.render()
                    return
                }

                const damageType = await this.#openDamageTypeDialog(this.damageTypes[index])
                if (!damageType) return
                this.damageTypes[index] = damageType
                this.render()
            })
    }

    async #openDamageTypeDialog(existing = null) {
        const sideEffects = this.sideEffectDefinitions ?? getConfiguredSideEffectDefinitions()
        const definition = sideEffects.find(
            (entry) => entry.id === existing?.behavior?.elementalSideEffect,
        )
        const existingUnknownId =
            existing?.behavior?.elementalSideEffect && !definition
                ? existing.behavior.elementalSideEffect
                : null
        const html = await foundry.applications.handlebars.renderTemplate(
            'systems/Ilaris/scripts/settings/templates/damage-type-dialog.hbs',
            {
                value: existing?.value || '',
                label: existing?.label || '',
                behavior: existing?.behavior || {},
                sideEffectLabel:
                    definition?.label ||
                    (existingUnknownId ? `Unbekannter Nebeneffekt (${existingUnknownId})` : ''),
                sideEffectOptions: sideEffects,
                existingUnknownId,
                attributeOptions: CONFIG.ILARIS.attribute || [],
                defaultElementalAttribute: definition?.attribute || '',
            },
        )
        const content = document.createElement('div')
        content.innerHTML = html
        const formData = await foundry.applications.api.DialogV2.input({
            window: { title: existing ? 'Schadenstyp bearbeiten' : 'Neuer Schadenstyp' },
            content,
            ok: { label: 'Übernehmen' },
        })
        if (!formData) return null

        const value = formData.value?.trim()
        const label = formData.label?.trim()
        if (!value || !label) {
            ui.notifications.warn('Schadenstypen benötigen einen Key und einen Anzeigenamen.')
            return null
        }
        try {
            validateDamageTypeKey(value, this.damageTypes, existing?.value)
            const elementalSideEffect = resolveSideEffectSelection(
                formData.elementalSideEffect,
                sideEffects,
                existingUnknownId,
            )
            return normalizeDamageType({ ...formData, value, label, elementalSideEffect })
        } catch (error) {
            ui.notifications.warn(error.message)
            return null
        }
    }

    async #openSideEffectDialog(existing = null) {
        const html = await foundry.applications.handlebars.renderTemplate(
            'systems/Ilaris/scripts/settings/templates/side-effect-definition-dialog.hbs',
            {
                definition: existing || {},
                existing: Boolean(existing),
                behaviorOptions: SIDE_EFFECT_BEHAVIOR_OPTIONS,
                attributeOptions: CONFIG.ILARIS.attribute || [],
            },
        )
        const content = document.createElement('div')
        content.innerHTML = html
        const formData = await foundry.applications.api.DialogV2.input({
            window: { title: existing ? 'Nebeneffekt bearbeiten' : 'Neuer Nebeneffekt' },
            content,
            ok: { label: 'Übernehmen' },
        })
        if (!formData) return null
        try {
            if (existing && formData.id !== existing.id)
                throw new Error('Ein bestehender Nebeneffekt-Key kann nicht geändert werden.')
            const definition = normalizeSideEffectDefinition(formData)
            validateSideEffectDefinitions([
                ...this.sideEffectDefinitions.filter((entry) => entry.id !== existing?.id),
                definition,
            ])
            return definition
        } catch (error) {
            ui.notifications.warn(error.message)
            return null
        }
    }

    _generateAllPacksContext() {
        const getSelection = (settingName) =>
            JSON.parse(
                this.settingsDraft?.[settingName] ??
                    game.settings.get(ConfigureGameSettingsCategories.Ilaris, settingName) ??
                    '[]',
            )

        const fertigkeitenSelection = getSelection(IlarisGameSettingNames.fertigkeitenPacks)
        const waffenSelection = getSelection(IlarisGameSettingNames.waffenPacks)
        const gegenstandeSelection = getSelection(IlarisGameSettingNames.gegenstandPacks)
        const kreaturenSelection = getSelection(IlarisGameSettingNames.kreaturenPacks)
        const talenteSelection = getSelection(IlarisGameSettingNames.talentePacks)
        const manoeverSelection = getSelection(IlarisGameSettingNames.manoeverPacks)
        const vorteileSelection = getSelection(IlarisGameSettingNames.vorteilePacks)
        const waffeneigenschaftenSelection = getSelection(
            IlarisGameSettingNames.waffeneigenschaftenPacks,
        )
        const abgeleiteteWerteSelection = getSelection(IlarisGameSettingNames.abgeleiteteWertePacks)

        const result = {
            fertigkeiten: [],
            waffen: [],
            gegenstande: [],
            kreaturen: [],
            talente: [],
            manoever: [],
            vorteile: [],
            waffeneigenschaften: [],
            abgeleiteteWerte: [],
        }

        for (const pack of game.packs) {
            if (pack.index.size === 0) continue

            const isSystemPack = pack.metadata.id?.startsWith('Ilaris.')
            const entry = (selected) => ({
                id: pack.collection,
                name: pack.metadata.label,
                selected,
                isSystemPack,
            })
            const contents = pack.index.contents

            if (pack.metadata.type === 'Actor') {
                if (contents.some((i) => i.type === 'kreatur')) {
                    result.kreaturen.push(entry(kreaturenSelection.includes(pack.collection)))
                }
                continue
            }

            if (pack.metadata.type !== 'Item') continue

            if (
                contents.some(
                    (i) =>
                        i.type === 'fertigkeit' ||
                        i.type === 'uebernatuerliche_fertigkeit' ||
                        i.type === 'uebernatuerlicheFertigkeit',
                )
            ) {
                result.fertigkeiten.push(entry(fertigkeitenSelection.includes(pack.collection)))
            }
            if (contents.some((i) => i.type === 'fernkampfwaffe' || i.type === 'nahkampfwaffe')) {
                result.waffen.push(entry(waffenSelection.includes(pack.collection)))
            }
            if (contents.some((i) => i.type === 'gegenstand')) {
                result.gegenstande.push(entry(gegenstandeSelection.includes(pack.collection)))
            }
            if (
                contents.some(
                    (i) => i.type === 'talent' || i.type === 'liturgie' || i.type === 'zauber',
                )
            ) {
                result.talente.push(entry(talenteSelection.includes(pack.collection)))
            }
            if (contents.some((i) => i.type === 'manoever')) {
                result.manoever.push(entry(manoeverSelection.includes(pack.collection)))
            }
            if (contents.some((i) => i.type === 'vorteil')) {
                result.vorteile.push(entry(vorteileSelection.includes(pack.collection)))
            }
            if (contents.some((i) => i.type === 'waffeneigenschaft')) {
                result.waffeneigenschaften.push(
                    entry(waffeneigenschaftenSelection.includes(pack.collection)),
                )
            }
            if (
                contents.some(
                    (i) => i.type === 'abgeleiteterWert' || i.type === 'abgeleiteter-wert',
                )
            ) {
                result.abgeleiteteWerte.push(
                    entry(abgeleiteteWerteSelection.includes(pack.collection)),
                )
            }
        }

        return result
    }

    _captureControls() {
        this.settingsDraft ??= createSettingsDraft(game.settings, game.user.isGM)
        const form = this.element
        if (!form) return
        this._captureSituationControls()
        for (const field of editableSettingsForUser(game.user.isGM)) {
            if (field.kind === 'registry') continue
            if (field.kind === 'packs') {
                const prefix = `compendien.${field.key}.`
                const checkboxes = [...form.querySelectorAll(`input[name^="${prefix}"]`)]
                if (checkboxes.length) {
                    this.settingsDraft[field.name] = JSON.stringify(
                        checkboxes
                            .filter((input) => input.checked)
                            .map((input) => input.name.slice(prefix.length)),
                    )
                }
                continue
            }
            const selector = `input[name="${field.group}.${field.key}"], select[name="${field.group}.${field.key}"]`
            const input = form.querySelector(selector)
            if (input)
                this.settingsDraft[field.name] =
                    field.kind === 'checkbox' ? input.checked : input.value
        }
    }

    _captureSituationControls() {
        if (!this.element || !this.rollSituations) return
        for (const row of this.element.querySelectorAll('.roll-situation-row')) {
            const entry = this.rollSituations[Number(row.dataset.index)]
            if (!entry) continue
            entry.label = row.querySelector('[data-field="label"]').value
            entry.category = row.querySelector('[data-field="category"]').value
            entry.exclusiveGroup = row.querySelector('[data-field="exclusiveGroup"]').value
            entry.parents = row
                .querySelector('[data-field="parents"]')
                .value.split(',')
                .map((value) => value.trim())
                .filter(Boolean)
                .map(
                    (value) =>
                        this.rollSituations.find((item) => item.label === value)?.id || value,
                )
        }
    }

    static async #onSaveSettings() {
        this._captureControls()
        const isGM = game.user.isGM
        if (isGM) {
            try {
                if (
                    this.initialRollSituations !== null &&
                    this.initialRollSituations !== JSON.stringify(getConfiguredIlarisSituations())
                ) {
                    throw new Error(
                        'Die Situationen wurden zwischenzeitlich geändert. Bitte den Dialog erneut öffnen und die Änderungen prüfen.',
                    )
                }
                const definitions = validateSideEffectDefinitions(
                    this.sideEffectDefinitions ?? getConfiguredSideEffectDefinitions(),
                )
                const types = this.damageTypes ?? this._parseDamageTypes()
                const seen = new Set()
                for (const type of types) {
                    validateDamageTypeKey(type.value, [], type.value)
                    if (seen.has(type.value))
                        throw new Error(`Schadenstyp-Key ${type.value} ist bereits vorhanden.`)
                    seen.add(type.value)
                }
                this.settingsDraft[IlarisGameSettingNames.sideEffectDefinitions] =
                    JSON.stringify(definitions)
                this.settingsDraft[IlarisGameSettingNames.damageTypes] = JSON.stringify(types)
                this.settingsDraft[IlarisGameSettingNames.rollSituations] = JSON.stringify(
                    validateIlarisSituations(
                        this.rollSituations ?? getConfiguredIlarisSituations(),
                    ),
                )
                for (const field of editableSettingsForUser(true)) {
                    if (field.kind === 'packs') JSON.parse(this.settingsDraft[field.name])
                }
            } catch (error) {
                ui.notifications.warn(error.message)
                return
            }
        }

        let hasChanges = false
        try {
            for (const { name } of editableSettingsForUser(isGM)) {
                const value = this.settingsDraft[name]
                if (value === undefined) continue
                const current = game.settings.get(ConfigureGameSettingsCategories.Ilaris, name)
                if (JSON.stringify(current) === JSON.stringify(value)) continue
                await game.settings.set(ConfigureGameSettingsCategories.Ilaris, name, value)
                hasChanges = true
            }
        } catch (error) {
            ui.notifications.error(
                `Ilaris-Einstellungen konnten nicht vollständig gespeichert werden: ${error.message}`,
            )
            return
        }
        await this.close()
        if (hasChanges) foundry.applications.settings.SettingsConfig.reloadConfirm()
    }

    static async #onResetSettings() {
        this._captureControls()
        const isGM = game.user.isGM
        try {
            const next = resetSettingsDraft(this.settingsDraft, game.settings, isGM)
            const html = await foundry.applications.handlebars.renderTemplate(
                'systems/Ilaris/scripts/settings/templates/global-reset-confirmation.hbs',
                { isGM },
            )
            const content = document.createElement('div')
            content.innerHTML = html
            const confirmed = await foundry.applications.api.DialogV2.confirm({
                window: {
                    title: isGM
                        ? 'Alle Ilaris-Einstellungen zurücksetzen'
                        : 'Meine Ilaris-Einstellungen zurücksetzen',
                },
                content,
                yes: { label: 'Zurücksetzen' },
                no: { label: 'Abbrechen' },
                rejectClose: false,
                modal: true,
            })
            if (!confirmed || game.user.isGM !== isGM) return
            this.settingsDraft = next
            if (isGM) {
                this.damageTypes = JSON.parse(next[IlarisGameSettingNames.damageTypes])
                this.sideEffectDefinitions = validateSideEffectDefinitions(
                    JSON.parse(next[IlarisGameSettingNames.sideEffectDefinitions]),
                )
                this.rollSituations = validateIlarisSituations(
                    JSON.parse(
                        next[IlarisGameSettingNames.rollSituations] ||
                            JSON.stringify(DEFAULT_ILARIS_SITUATIONS),
                    ),
                )
            }
            this.render()
        } catch (error) {
            ui.notifications.warn(error.message)
        }
    }
}
