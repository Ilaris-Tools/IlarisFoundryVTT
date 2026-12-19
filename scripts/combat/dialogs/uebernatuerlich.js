import { evaluate_roll_with_crit, postRollToChat } from '../../dice/wuerfel_misc.js'
import { signed } from '../../dice/chatutilities.js'
import { handleModifications } from './shared-dialog-helpers.js'
import { CombatDialog } from './combat-dialog.js'
import * as hardcoded from '../../actors/data/hardcodedvorteile.js'
import { sanitizeEnergyCost, isNumericCost, formatDiceFormula } from '../../core/utilities.js'
import {
    IlarisGameSettingNames,
    IlarisAutomatisierungSettingNames,
    ConfigureGameSettingsCategories,
} from '../../settings/configure-game-settings.model.js'
import { ILARIS } from '../../core/config.js'
import {
    callIlarisHookAllWithGlobalMirror,
    callIlarisHookWithGlobalMirror,
} from '../hooks/global_combat_hooks.js'
import { applyPreEffects } from '../../effects/pre-effects/pre-effects-processor.js'
import { IlarisModifierTarget } from '../../effects/utils/ilaris-modifier-constants.js'
import {
    getIlarisSituationTags as expandIlarisSituationTags,
    getRelevantSupernaturalSituationControls,
} from '../../effects/utils/ilaris-roll-situations.js'
import {
    normalizeSpellModifications,
    resolveSpellModificationContext,
} from '../../items/data/spell-modifications.js'
import {
    getCasterToken,
    getZoneRangeBonus,
    placeZonePreview,
    validateZonePlacement,
} from '../zones/zone-region-adapter.js'
import { submitGMSpellRequest, waitForGMZoneCastResult } from '../gm-spell-requests.js'
import { materializeZoneGeometry, resolvePersistentZoneDuration } from '../zones/zone-profile.js'
import {
    createPersistentZone,
    createZoneDraftRegion,
    deleteZoneDraftRegion,
    getZoneDraftRegionData,
    dispatchInitialBallisticZone,
    resolveInstantZoneTargets,
    waitForZoneDraft,
} from '../zones/zone-lifecycle.js'
import { resolveCastSkillContext } from './cast-skill-context.js'
import {
    createMagicResistanceChallenge,
    resolveMagicResistanceTarget,
} from '../magic-resistance.js'
import { handleMagicResistanceRequest } from '../magic-resistance-chat.js'
import {
    resolveDamageExecutorUserId,
    resolveTargetActorForDamage,
} from './shared-dialog-helpers.js'
import {
    getCreatureSourceOptions,
    normalizeCreatureTypes,
} from '../../effects/pre-effects/summoned-creatures.js'
import { getEligibleWeaponOptions } from '../../effects/pre-effects/weapon-enchantments.js'
import { getEligibleItemOptions } from '../../effects/pre-effects/item-target-effects.js'
import { createBallisticDefenseRoll, postBallisticOutcome } from '../ballistic-spell-resolution.js'
import {
    createConcentrationProvenance,
    interruptCasterConcentration,
    requiresConcentration,
} from '../../effects/concentration-lifecycle.js'

const SINGLE_ACTOR_TARGETS = new Set([
    'Einzelperson',
    'Einzelwesen',
    'Einzelobjekt',
    'Einzelwesen, Einzelobjekt',
    'einzelnes Elementar',
    'Tier',
    'einzelner Dämon',
    'einzelnes Tier',
    'Vertrautentier',
])

export class UebernatuerlichDialog extends CombatDialog {
    /** @override */
    static DEFAULT_OPTIONS = {
        ...super.DEFAULT_OPTIONS,
        classes: ['uebernatuerlich-dialog'],
        actions: {
            ...super.DEFAULT_OPTIONS.actions,
            energieErfolg: UebernatuerlichDialog.#onEnergieErfolg,
            energieMisserfolg: UebernatuerlichDialog.#onEnergieMisserfolg,
            placeZone: UebernatuerlichDialog.#onPlaceZone,
            requestMagicResistance: UebernatuerlichDialog.#onRequestMagicResistance,
        },
    }

    /** @override */
    static PARTS = {
        settings: {
            template: 'systems/Ilaris/scripts/combat/templates/dialogs/uebernatuerlich.hbs',
        },
        summaries: {
            template: 'systems/Ilaris/scripts/combat/templates/dialogs/summaries.hbs',
        },
    }

    constructor(actor, item, options = {}) {
        super(actor, item, {
            ...options,
            window: { title: `Übernatürliche Fertigkeit: ${item.name}` },
        })

        // Specific properties for supernatural abilities
        this.text_energy = ''
        this.is16OrHigher = false
        // Dialog-session state — never written to the item document
        this.blutmagie = { value: 0 }
        this.verbotene_pforten = { multiplier: 4, activated: false }
        this.set_energy_cost = { value: null }
        this.calculatedWounds = 0
        this.ilarisSituationSelection = []
        this.ilarisSituationControls = { boolean: [], exclusive: [] }
        this.armedInputValues = {}
        const { groups, modifications } = normalizeSpellModifications(this.item.system)
        const modificationById = new Map(modifications.map((form) => [form.id, form]))
        this.selectedSpellModificationIds = []
        for (const requestedId of Array.isArray(options.selectedSpellModificationIds)
            ? options.selectedSpellModificationIds
            : []) {
            const form = modificationById.get(String(requestedId || '').trim())
            if (!form) continue
            if (
                form.group &&
                this.selectedSpellModificationIds.some(
                    (selectedId) => modificationById.get(selectedId)?.group === form.group,
                )
            ) {
                continue
            }
            if (!this.selectedSpellModificationIds.includes(form.id)) {
                this.selectedSpellModificationIds.push(form.id)
            }
        }
        for (const group of groups) {
            if (
                group.defaultFormId &&
                !this.selectedSpellModificationIds.some(
                    (selectedId) => modificationById.get(selectedId)?.group === group.id,
                )
            ) {
                this.selectedSpellModificationIds.push(group.defaultFormId)
            }
        }
        this.aimedHitZoneSelection = ''
        this.spellModificationContext = resolveSpellModificationContext(
            this.item,
            this.selectedSpellModificationIds,
        )
        this.zonePlacement = null
        this.zoneCasterTokenId = ''
        this.zoneRangeBonus = 0
        this.castSkillContext = resolveCastSkillContext(actor, item)
        this.castSkill = this.castSkillContext.castSkill
        this.magicResistanceChallenge = null
        this.summonCreatureSelections = new Map()
        this.weaponEnchantmentSelections = new Map()
        this.itemTargetSelections = new Map()
    }

    /**
     * @override
     * @param {object} context - Prepared context data
     * @param {object} options - Render options
     */
    async _onRender(context, options) {
        await super._onRender(context, options)

        // Setup modifier display with debounced listeners
        this.setupModifierDisplay()
        this.element.querySelectorAll('.spell-modification').forEach((input) => {
            input.addEventListener('change', async () => {
                const hadPlacement = this.zonePlacement || this._zonePreviewRequest
                await this._discardZoneDraft()
                this._updateSpellModificationSelection()
                if (hadPlacement)
                    ui.notifications.info(
                        'Die Zauberform hat sich geändert. Platziere die Zone erneut.',
                    )
                await this.render()
                await this.updateModifierDisplay()
            })
        })
        this.element.querySelector('.aimed-hit-zone')?.addEventListener('change', async (event) => {
            this.aimedHitZoneSelection = event.currentTarget.value
            await this.render()
            await this.updateModifierDisplay()
        })
        this.element.querySelectorAll('.summon-creature-type').forEach((input) => {
            input.addEventListener('change', () => {
                const index = Number(input.dataset.preEffectIndex)
                const selection = this.summonCreatureSelections.get(index) || {}
                this.summonCreatureSelections.set(index, {
                    ...selection,
                    kreaturentyp: input.value,
                    uuid: '',
                    option: null,
                })
                this.spellModificationContext = null
                this.render()
            })
        })
        this.element.querySelectorAll('.summon-creature-source').forEach((input) => {
            input.addEventListener('change', () => {
                const index = Number(input.dataset.preEffectIndex)
                const selection = this.summonCreatureSelections.get(index) || {}
                this.summonCreatureSelections.set(index, { ...selection, uuid: input.value })
                this.spellModificationContext = null
                this.render()
            })
        })
        this.element.querySelectorAll('.weapon-enchantment-source').forEach((input) => {
            input.addEventListener('change', () => {
                this.weaponEnchantmentSelections.set(
                    Number(input.dataset.preEffectIndex),
                    input.value,
                )
            })
        })
        this.element.querySelectorAll('.item-target-source').forEach((input) => {
            input.addEventListener('change', () => {
                this.itemTargetSelections.set(Number(input.dataset.preEffectIndex), input.value)
            })
        })
    }

    /* -------------------------------------------- */
    /*  Action Handlers                             */
    /* -------------------------------------------- */

    /**
     * Handle the "energieErfolg" action button click.
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onEnergieErfolg(event, target) {
        await this._energieAbrechnenKlick(true)
    }

    /**
     * Handle the "energieMisserfolg" action button click.
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onEnergieMisserfolg(event, target) {
        await this._energieAbrechnenKlick(false)
    }

    static async #onPlaceZone(event, target) {
        await this._placeZone()
    }

    static async #onRequestMagicResistance(event, target) {
        await this._requestMagicResistance()
    }

    /**
     * Returns base values specific to UebernatuerlichDialog
     */
    getBaseValues() {
        return {
            basePW: this.castSkillContext.basePW ?? (this.item.system.pw || 0),
        }
    }

    getResolvedCastSkill() {
        return this.castSkill || ''
    }

    getIlarisFertigkeitContext() {
        return this.getResolvedCastSkill() || super.getIlarisFertigkeitContext()
    }

    /**
     * Override getDiceFormula to handle the special xd20 logic for supernatural abilities.
     */
    getDiceFormula(xd20_choice = null) {
        if (xd20_choice === null) {
            xd20_choice =
                Number(this.element.querySelector('input[name="xd20"]:checked')?.value) || 0
            xd20_choice = xd20_choice == 0 ? 1 : 3
        }
        return super.getDiceFormula(xd20_choice)
    }

    getSummaryContext(baseValues, statusMods, nahkampfMods, diceFormula) {
        const { basePW } = baseValues
        return {
            title: 'Würfelaktionen:',
            isEmpty: false,
            isError: false,
            sections: [
                this.getTalentSummaryContext(basePW, statusMods, nahkampfMods, diceFormula),
                this.getEnergySummaryContext(),
            ],
        }
    }

    /**
     * Creates talent/spell roll summary
     */
    getTalentSummaryContext(basePW, statusMods, nahkampfMods, diceFormula) {
        const maneuverMod = this.mod_at || 0
        const totalMod = maneuverMod + statusMods + nahkampfMods
        const finalPW = basePW + totalMod
        const formattedDice = formatDiceFormula(diceFormula)
        const finalFormula =
            finalPW >= 0 ? `${formattedDice}+${finalPW}` : `${formattedDice}${finalPW}`

        const itemType = this.item.type === 'zauber' ? 'Zauber' : 'Liturgie'
        const icon = this.item.type === 'zauber' ? '🔮' : '✨'

        const difficultyRows = []
        const schwierigkeit = this.getEffectiveSpellProfile().difficulty
        const difficulty = this._getCastingDifficulty()
        if (difficulty !== null) {
            if (this._isAutomaticMagicResistance()) {
                difficultyRows.push({
                    label: 'Magieresistenz',
                    value: `${difficulty}`,
                    cssClass: 'modifier-item base-value',
                })
            } else {
                difficultyRows.push({
                    label: 'Schwierigkeit',
                    value: `${difficulty}`,
                    cssClass: 'modifier-item base-value',
                })
            }
        } else if (schwierigkeit) {
            difficultyRows.push({
                label: 'Schwierigkeit',
                value: `${schwierigkeit}`,
                cssClass: 'modifier-item neutral',
            })
        }

        const maneuverSection = this._buildModifierSectionData(this.text_at, {
            sectionTitle: 'Manöver:',
        })
        const ilarisProbeResult =
            this.ilarisProbeResult || this.getIlarisModifierResult(IlarisModifierTarget.Probe)

        const rollDisabled = this._isRollDisabled()
        return {
            action: rollDisabled ? null : 'angreifen',
            cssClass: `modifier-summary spell-summary talent-summary ${rollDisabled ? 'zone-roll-disabled' : 'clickable-summary'}`,
            heading: `${icon} ${itemType}: ${finalFormula}`,
            rows: [
                {
                    label: 'Basis PW',
                    value: `${basePW}`,
                    cssClass: 'modifier-item base-value',
                },
                ...difficultyRows,
                this._buildSignedModifierData(statusMods, 'Status (Wunden/Furcht)'),
                this._buildSignedModifierData(nahkampfMods, 'Token Status'),
                ...this.getIlarisModifierRows(ilarisProbeResult),
            ].filter((row) => row),
            sections: maneuverSection ? [maneuverSection] : [],
            totalRow: this._buildTotalModifierData(totalMod),
            suppression: this.getIlarisSuppressionContext(ilarisProbeResult),
            showDivider: Boolean(maneuverSection || totalMod),
        }
    }

    /**
     * Creates energy cost summary
     */
    getEnergySummaryContext() {
        const baseEnergy = this.mod_energy || 0
        const icon = '⚡'

        // Base energy cost
        let originalCost = this.getEffectiveSpellProfile().cost
        if (this.energy_override != null) {
            originalCost = this.energy_override
        }
        const availableEnergy = this.getAvailableEnergy()

        const modifierSection = this._buildModifierSectionData(this.text_energy, {
            sectionTitle: 'Modifikatoren:',
            getLineClass: (line) => {
                if (line.includes('-')) return 'positive'
                if (line.includes('+')) return 'negative'
                return 'neutral'
            },
        })

        const footerRows = [
            {
                label: 'Verfügbar',
                value: `${availableEnergy} Energie`,
                cssClass: 'modifier-item base-value',
            },
        ]

        if (baseEnergy > availableEnergy) {
            const shortage = baseEnergy - availableEnergy
            footerRows.push({
                text: `Fehlend: ${shortage} Energie`,
                cssClass: 'modifier-item negative',
                strong: true,
            })
        } else {
            const remaining = availableEnergy - baseEnergy
            footerRows.push({
                label: 'Verbleibend',
                value: `${remaining} Energie`,
                cssClass: 'modifier-item positive',
            })
        }

        const difficulty = this._getCastingDifficulty()
        const isNonStandardDifficulty = difficulty === null

        const rollDisabled = this._isRollDisabled()
        return {
            cssClass: 'modifier-summary energy-summary',
            heading: `${icon} Energiekosten: ${baseEnergy} Energie`,
            rows: [
                {
                    label: 'Basiskosten',
                    value: `${originalCost} Energie`,
                    cssClass: 'modifier-item base-value',
                },
            ],
            sections: modifierSection ? [modifierSection] : [],
            footerRows,
            actionButtons: isNonStandardDifficulty
                ? [
                      {
                          action: rollDisabled ? null : 'energieErfolg',
                          text: '✅ Erfolgreich gewirkt',
                          cssClass: `clickable-summary energie-erfolg ${rollDisabled ? 'zone-roll-disabled' : ''}`,
                          style: 'cursor: pointer; padding: 8px; margin: 4px 0; background: rgba(0, 150, 0, 0.1); border: 1px solid rgba(0, 150, 0, 0.3); border-radius: 4px; text-align: center;',
                      },
                      {
                          action: rollDisabled ? null : 'energieMisserfolg',
                          text: '❌ Misslungen',
                          cssClass: `clickable-summary energie-misserfolg ${rollDisabled ? 'zone-roll-disabled' : ''}`,
                          style: 'cursor: pointer; padding: 8px; margin: 4px 0; background: rgba(220, 0, 0, 0.1); border: 1px solid rgba(220, 0, 0, 0.3); border-radius: 4px; text-align: center;',
                      },
                  ]
                : [],
            showDivider: true,
        }
    }

    /**
     * @override
     * @param {object} options - Render options
     * @returns {Promise<object>} Context data for the template
     */
    async _prepareContext(options) {
        const context = await super._prepareContext(options)

        this.ilarisSituationControls = getRelevantSupernaturalSituationControls(this.actor, {
            fertigkeit: this.getIlarisFertigkeitContext(),
            talent: this.item?.system?.talent || '',
            itemId: this.item?.id || '',
        })
        this.ilarisSituationControls.boolean = this.ilarisSituationControls.boolean.map(
            (condition) => ({
                ...condition,
                selected: this.ilarisSituationSelection.includes(condition.id),
            }),
        )
        this.ilarisSituationControls.exclusive = this.ilarisSituationControls.exclusive.map(
            (group) => ({
                ...group,
                options: group.options.map((condition) => ({
                    ...condition,
                    selected: this.ilarisSituationSelection.includes(condition.id),
                })),
            }),
        )

        const hasBlutmagie =
            this.actor.vorteil.magie.some((v) => v.name === 'Blutmagie') &&
            this.item.type === 'zauber'

        const restrictEnergyCostSetting = game.settings.get(
            ConfigureGameSettingsCategories.Ilaris,
            IlarisGameSettingNames.restrictEnergyCostSetting,
        )

        const canSetEnergyCost =
            !restrictEnergyCostSetting ||
            this.actor.vorteil?.magie?.some((v) => v.name === 'Unitatio') ||
            !isNumericCost(sanitizeEnergyCost(this.item.system.kosten))

        const hasVerbotenePforten = this.hasVerbotenePfortenAccess()

        const difficulty = this._getCastingDifficulty()
        const isNonStandardDifficulty = difficulty === null
        const summonCreatureSelectors = await this._getSummonCreatureSelectors()
        const weaponEnchantmentSelectors = this._getWeaponEnchantmentSelectors()
        const itemTargetSelectors = this._getItemTargetSelectors()

        const zonePlacementEnabled = this._hasZonePlacementRequirement()
        const targetRequirement = this._getSingleActorTargetRequirement()
        return {
            ...context,
            choices_xd20: CONFIG.ILARIS.xd20_choice,
            checked_xd20: '1',
            choices_verbotene_pforten: {
                0: 'Deaktiviert',
                4: '1 Vorteil (WS+4)',
                8: '2 Vorteile (WS+8)',
            },
            hasBlutmagie,
            hasVerbotenePforten,
            isNonStandardDifficulty,
            canSetEnergyCost,
            blutmagie: this.blutmagie,
            verbotene_pforten: this.verbotene_pforten,
            set_energy_cost: this.set_energy_cost,
            ilarisSituationControls: this.ilarisSituationControls,
            armedInputs: this._getArmedInputs(),
            zonePlacement: this.zonePlacement,
            zonePlacementEnabled,
            zonePlacementReady: this._hasZoneDraft(),
            targetRequirement,
            magicResistance: this._getMagicResistanceTemplateContext(),
            hasCreatureSummon: this.getEffectiveSpellModificationContext().preEffects.some(
                (preEffect) => preEffect?.summonCreature?.enabled,
            ),
            summonCreatureSelectors,
            weaponEnchantmentSelectors,
            itemTargetSelectors,
            ...this._getSpellModificationTemplateContext(),
            aimedHitZoneOptions: CONFIG.ILARIS.trefferzonenOptions.filter(
                (option) => option.value !== '0',
            ),
        }
    }

    /* -------------------------------------------- */
    /*  Combat Actions                              */
    /* -------------------------------------------- */

    async _angreifenKlick() {
        if (this._failedChargedCast) {
            ui.notifications.error(
                'Die Energiekosten wurden bereits abgerechnet, aber die Wurfnachricht konnte nicht erstellt werden. Bitte prüfe die Abrechnung, bevor du den Dialog erneut öffnest.',
            )
            return
        }
        this._updateSpellModificationSelection()
        const targetResolution = this._resolveCastRecipient({ notify: true })
        if (!targetResolution.valid) return
        this._validatedCastRecipient = targetResolution
        const spellProfile = this.getEffectiveSpellModificationContext().profile
        if (spellProfile.aimedHitZone?.enabled && !this.aimedHitZoneSelection) {
            ui.notifications.warn('Wähle für Gezielter Strahl eine Trefferzone aus.')
            return
        }
        if (this._isMagicResistancePending()) {
            ui.notifications.warn('Fordere zuerst den W20 für die Magieresistenz an.')
            return
        }
        if (callIlarisHookWithGlobalMirror('Ilaris.preAngriff', this) === false) return
        let xd20_choice =
            Number(this.element.querySelector('input[name="xd20"]:checked')?.value) || 0
        xd20_choice = xd20_choice == 0 ? 1 : 3
        let diceFormula = this.getDiceFormula(xd20_choice)
        if ((await this.manoeverAuswaehlen()) === false) return
        await this.updateManoeverMods()
        this.updateStatusMods()
        if (!(await this._requireZonePlacement())) return
        await interruptCasterConcentration(this.actor)
        this._concentrationProvenance = requiresConcentration(this.item)
            ? createConcentrationProvenance(this.actor)
            : null

        // Initialize and check energy values
        await this.initializeEnergyValues()

        let label = `${this.item.name}`
        let formula = `${diceFormula} ${signed(this.item.system.pw)} \
            ${signed(this.at_abzuege_mod)} \
            ${signed(this.mod_at)}`

        // Parse difficulty from item's schwierigkeit
        let difficulty = this._getCastingDifficulty()
        let additionalText = ''
        const schwierigkeit = this.getEffectiveSpellProfile().difficulty
        if (difficulty === null && schwierigkeit) {
            const parsedDifficulty = parseInt(schwierigkeit)
            if (!isNaN(parsedDifficulty)) {
                difficulty = parsedDifficulty
            } else {
                additionalText = `\n${schwierigkeit}`
            }
        }
        additionalText += this.getEffectiveSpellProfileText()

        const rollResult = await evaluate_roll_with_crit(
            formula,
            label,
            this.text_at +
                '\n' +
                this.getIlarisModifierText(this.ilarisProbeResult || { selected: [] }) +
                '\n' +
                this.text_energy +
                additionalText,
            difficulty,
            this.fumble_val,
            true,
        )
        if (!this._isCastRecipientAvailable(targetResolution)) {
            ui.notifications.warn(
                'Das ausgewählte Ziel ist nicht mehr verfügbar; der Zauber wurde nicht abgeschlossen.',
            )
            return
        }

        if (spellProfile.aimedHitZone?.enabled) {
            rollResult.ilarisAimedHitZone = {
                value: this.aimedHitZoneSelection,
                label: CONFIG.ILARIS.trefferzonen[this.aimedHitZoneSelection] || '',
            }
        }

        // Zone occupants become known only when the placed Region is resolved.
        const ballisticZone = this._isBallisticSpell() && this._hasZonePlacementRequirement()
        this.attackType = this._isBallisticSpell() && !ballisticZone ? 'ranged' : undefined
        const isSuccess = rollResult.success
        const is16OrHigher = rollResult.is16OrHigher
        this.is16OrHigher = is16OrHigher
        if (difficulty) {
            try {
                rollResult.templateData.energyCost = await this.applyEnergyCost(
                    isSuccess,
                    is16OrHigher,
                    { postChat: false },
                )
            } catch (error) {
                console.error('Ilaris | Die Energiekosten konnten nicht abgerechnet werden.', error)
                ui.notifications.error(
                    'Die Energiekosten konnten nicht abgerechnet werden; der Zauber wurde nicht abgeschlossen.',
                )
                return
            }
        }
        let castMessage
        try {
            castMessage = await postRollToChat(rollResult, this.speaker, this.rollmode, {
                flags: {
                    Ilaris: {
                        spellCast: {
                            success: rollResult.success === true,
                            casterUuid: this.actor.uuid,
                            spellUuid: this.item.uuid,
                            ...(ballisticZone
                                ? {
                                      crit: rollResult.crit,
                                      fumble: rollResult.fumble,
                                      castSkill: this.getResolvedCastSkill(),
                                  }
                                : {}),
                        },
                    },
                },
            })
            if (!castMessage?.id) throw new Error('Die Wurfnachricht hat keine ID.')
        } catch (error) {
            this._failedChargedCast = Boolean(difficulty)
            console.error('Ilaris | Die Zauberwurfnachricht konnte nicht erstellt werden.', error)
            ui.notifications.error(
                difficulty
                    ? 'Die Energiekosten wurden abgerechnet, aber die Wurfnachricht konnte nicht erstellt werden. Bitte prüfe die Abrechnung.'
                    : 'Die Wurfnachricht konnte nicht erstellt werden; der Zauber wurde nicht abgeschlossen.',
            )
            return
        }
        this.castMessageId = castMessage?.id || ''
        callIlarisHookAllWithGlobalMirror('Ilaris.postAngriff', rollResult, this)

        if (difficulty) {
            // If not enough resources, show error
            if (this.currentEnergy < this.endCost) {
                ui.notifications.error(
                    `Nicht genug Ressourcen! Benötigt: ${this.endCost}, Vorhanden: ${this.currentEnergy}. Unter bestimmten Voraussetzungen zieht dir das System einfach Energie ab, bis du bei 0 angelangt bist. Du kannst diese Information nach eigenem Ermessen weiterverwenden.`,
                )
            }
            // Refresh dialog data after energy application
            const preEffectManeuverState = {
                maneuverDurationBonus: this.maneuverDurationBonus || 0,
                maechtigeMagieQs: this.maechtigeMagieQs || 0,
            }
            await this.refreshActorData()
            Object.assign(this, preEffectManeuverState)
        }
        super._updateSchipsStern()

        if (isSuccess) await this._resolveSuccessfulSpellEffects(rollResult, targetResolution)
        else {
            this._concentrationProvenance = null
            await this._discardZoneDraft()
        }
    }

    async _energieAbrechnenKlick(isSuccess) {
        this._updateSpellModificationSelection()
        const targetResolution = this._resolveCastRecipient({ notify: true })
        if (!targetResolution.valid) return
        this._validatedCastRecipient = targetResolution
        if (this._isMagicResistancePending()) {
            ui.notifications.warn('Fordere zuerst den W20 für die Magieresistenz an.')
            return
        }
        if ((await this.manoeverAuswaehlen()) === false) return
        await this.updateManoeverMods()
        if (!(await this._requireZonePlacement())) return
        const effectiveContext = this.getEffectiveSpellModificationContext()
        const ballisticTarget = Boolean(
            isSuccess && this._usesBallisticTargetResolution(effectiveContext, targetResolution),
        )
        const ballisticZone = Boolean(
            isSuccess && this._isBallisticSpell() && this._hasZonePlacementRequirement(),
        )
        let attackTotal
        if (ballisticTarget || ballisticZone) {
            const input = await foundry.applications.api.DialogV2.input({
                window: { title: 'Ballistischer Zauber' },
                content:
                    '<label>Ergebnis des Angriffswurfs <input type="number" step="1" name="total" required autofocus></label>',
                ok: { label: 'Erfolg bestätigen' },
                rejectClose: false,
            })
            if (
                input?.total == null ||
                input.total === '' ||
                !Number.isInteger(Number(input.total))
            )
                return
            attackTotal = Number(input.total)
        }
        if (!this._isCastRecipientAvailable(targetResolution)) {
            ui.notifications.warn(
                'Das ausgewählte Ziel ist nicht mehr verfügbar; der Zauber wurde nicht abgeschlossen.',
            )
            return
        }
        await interruptCasterConcentration(this.actor)
        this._concentrationProvenance = requiresConcentration(this.item)
            ? createConcentrationProvenance(this.actor)
            : null
        // Initialize and check energy values
        await this.initializeEnergyValues()

        await this.applyEnergyCost(isSuccess, this.is16OrHigher)

        // If not enough resources, show error
        if (this.currentEnergy < this.endCost) {
            ui.notifications.error(
                `Nicht genug Ressourcen! Benötigt: ${this.endCost}, Vorhanden: ${this.currentEnergy}. Unter bestimmten Voraussetzungen zieht dir das System einfach Energie ab, bis du bei 0 angelangt bist. Du kannst diese Information nach eigenem Ermessen weiterverwenden.`,
            )
        }

        // Refresh dialog data after energy application
        await this.refreshActorData()

        // Create chat message with energy cost information
        const label = `${this.item.name} (Kosten: ${this.endCost} Energie)`
        const html_roll = await foundry.applications.handlebars.renderTemplate(
            'systems/Ilaris/scripts/skills/templates/chat/probenchat_profan.hbs',
            {
                title: label,
                text: isSuccess ? this.text_energy : '',
            },
        )

        const castMessage = await ChatMessage.create({
            speaker: this.speaker,
            content: html_roll,
            style: CONST.CHAT_MESSAGE_STYLES.ROLL,
            flags: {
                Ilaris: {
                    spellCast: {
                        success: isSuccess === true,
                        casterUuid: this.actor.uuid,
                        spellUuid: this.item.uuid,
                        ...(attackTotal !== undefined
                            ? { attackTotal, castSkill: this.getResolvedCastSkill() }
                            : {}),
                    },
                },
            },
            whisper:
                this.rollmode === 'gmroll'
                    ? ChatMessage.getWhisperRecipients('GM')
                    : this.rollmode === 'selfroll'
                      ? [game.user.id]
                      : undefined,
            blind: this.rollmode === 'blindroll',
        })
        this.castMessageId = castMessage?.id || ''

        if (ballisticTarget) {
            const rollResult = { success: true, roll: { total: attackTotal } }
            this.attackType = 'ranged'
            callIlarisHookAllWithGlobalMirror('Ilaris.postAngriff', rollResult, this)
        }

        if (isSuccess)
            await this._resolveSuccessfulSpellEffects(
                attackTotal === undefined
                    ? { success: true }
                    : { success: true, roll: { total: attackTotal } },
                targetResolution,
            )
        else {
            this._concentrationProvenance = null
            await this._discardZoneDraft()
        }
    }

    /* -------------------------------------------- */
    /*  Energy Management                           */
    /* -------------------------------------------- */

    _isZoneAutomationEnabled() {
        return game.settings.get(
            ConfigureGameSettingsCategories.Ilaris,
            IlarisAutomatisierungSettingNames.useTargetSelection,
        )
    }

    _isAutomaticMagicResistance() {
        const requirement = this.getEffectiveSpellProfile().magicResistance
        return Boolean(this._isZoneAutomationEnabled() && requirement?.enabled)
    }

    _resolveMagicResistanceTarget() {
        return resolveMagicResistanceTarget(this.selectedActors, {
            resolveActor: (target) => resolveTargetActorForDamage(target).targetActor,
        })
    }

    _getCastingDifficulty() {
        if (this._isAutomaticMagicResistance()) {
            return Number.isFinite(this.magicResistanceChallenge?.difficulty)
                ? this.magicResistanceChallenge.difficulty
                : null
        }
        if (!Number.isFinite(Number.parseInt(this.item.system.schwierigkeit, 10))) return null
        const difficulty = Number.parseInt(this.getEffectiveSpellProfile().difficulty, 10)
        return Number.isFinite(difficulty) ? difficulty : null
    }

    _isMagicResistancePending() {
        return this._isAutomaticMagicResistance() && this._getCastingDifficulty() === null
    }

    _isRollDisabled() {
        return this._isZonePlacementMissing() || this._isMagicResistancePending()
    }

    _getMagicResistanceTemplateContext() {
        if (!this._isAutomaticMagicResistance()) {
            return this.getEffectiveSpellProfile().magicResistance?.enabled
                ? {
                      enabled: true,
                      status: 'manual',
                      message:
                          'Ohne automatische Zielauswahl wird Magieresistenz manuell abgewickelt: MR des Ziels + 1W20.',
                  }
                : { enabled: false }
        }
        const target = this._resolveMagicResistanceTarget()
        if (!target) {
            return {
                enabled: true,
                status: 'missing-target',
                message: 'Wähle genau ein Actor-Ziel für die Magieresistenz.',
            }
        }
        const challenge = this.magicResistanceChallenge
        if (
            challenge?.targetActorUuid === target.actor.uuid &&
            Number.isFinite(challenge.difficulty)
        ) {
            return {
                enabled: true,
                status: 'resolved',
                targetName: target.actor.name,
                magicResistance: challenge.magicResistance,
                d20: challenge.d20,
                difficulty: challenge.difficulty,
            }
        }
        return {
            enabled: true,
            status: 'pending',
            targetName: target.actor.name,
            magicResistance: target.magicResistance,
        }
    }

    async _requestMagicResistance() {
        const target = this._resolveMagicResistanceTarget()
        if (!this._isAutomaticMagicResistance() || !target) {
            ui.notifications.warn('Wähle genau ein Actor-Ziel für die Magieresistenz.')
            return false
        }
        const executorUserId = resolveDamageExecutorUserId(target.actor)
        if (!executorUserId) {
            ui.notifications.warn(
                `Keine berechtigte Benutzerinstanz für ${target.actor.name} ist aktiv.`,
            )
            return false
        }
        const challenge = createMagicResistanceChallenge({
            dialogId: this.dialogId,
            target,
            executorUserId,
            requestId: foundry.utils.randomID(16),
        })
        if (!challenge) return false
        this.magicResistanceChallenge = challenge
        const request = { ...challenge, spellName: this.item.name }
        game.socket.emit('system.Ilaris', { type: 'requestMagicResistance', data: request })
        if (executorUserId === game.user.id) await handleMagicResistanceRequest(request)
        await this.render()
        return true
    }

    _hasZonePlacementRequirement() {
        const zone = this.getEffectiveSpellModificationContext().zone
        return Boolean(this._isZoneAutomationEnabled() && zone)
    }

    _hasZoneDraft() {
        return Boolean(this.zonePlacement?.draftId && this.zonePlacement.confirmed !== false)
    }

    _isZonePlacementMissing() {
        return this._hasZonePlacementRequirement() && !this._hasZoneDraft()
    }

    async _requireZonePlacement() {
        if (!this._hasZonePlacementRequirement()) return true
        if (this._zoneFinalizationPromise) {
            ui.notifications.warn('Die Spielleitung verarbeitet die Zone noch.')
            return false
        }
        if (
            this._hasZoneDraft() &&
            this.zonePlacement.maechtigeMagieQs !== undefined &&
            this.zonePlacement.maechtigeMagieQs !== (this.maechtigeMagieQs || 0)
        ) {
            await this._discardZoneDraft()
            await this.updateModifierDisplay()
            ui.notifications.warn('Die Zonengröße hat sich geändert. Platziere die Zone erneut.')
            return false
        }
        if (this._hasZoneDraft()) {
            const regionData = this._getZoneDraftRegionData()
            const position = regionData?.shapes?.[0]
            if (position) {
                const zone = this.getEffectiveSpellModificationContext().zone
                const casterToken = globalThis.canvas?.tokens?.get?.(this.zoneCasterTokenId)
                if (validateZonePlacement(zone, casterToken, position, this.zoneRangeBonus))
                    return true
            }
            await this._discardZoneDraft()
            await this.updateModifierDisplay()
            ui.notifications.warn(
                position
                    ? 'Die Zone liegt außerhalb der zulässigen Reichweite. Platziere die Zone erneut.'
                    : 'Die bestätigte Zonenplatzierung ist nicht mehr verfügbar.',
            )
            return false
        }
        ui.notifications.warn('Platziere zuerst die Zone.')
        return false
    }

    _getZoneDraftRegionData() {
        if (!this._hasZoneDraft()) return null
        const scene = globalThis.canvas?.scene
        if (this.zonePlacement.sceneId && this.zonePlacement.sceneId !== scene?.id) return null
        return getZoneDraftRegionData(
            scene,
            this.zonePlacement.draftId,
            game.user.id,
            this.dialogId,
        )
    }

    async _placeZone() {
        if (this._zoneFinalizationPromise) return
        if ((await this.manoeverAuswaehlen()) === false) return
        await this.updateManoeverMods()
        const maechtigeMagieQs = this.maechtigeMagieQs || 0
        const rangeBonus = this.zoneRangeBonus || 0
        const zone = materializeZoneGeometry(
            this.getEffectiveSpellModificationContext().zone,
            maechtigeMagieQs,
        )
        if (!this._isZoneAutomationEnabled() || !zone) return

        const hadDraft = this._hasZoneDraft()
        await this._discardZoneDraft()
        if (hadDraft) await this.updateModifierDisplay()

        const casterToken = getCasterToken(this.actor)
        const scene = globalThis.canvas?.scene
        if (!scene || !casterToken) {
            ui.notifications.error(
                'Zonenplatzierung benötigt eine aktive Szene und einen Zauberer-Token.',
            )
            return
        }

        const previewRequest = Symbol()
        this._zonePreviewRequest = previewRequest
        const placement = await placeZonePreview(zone, casterToken, { rangeBonus })
        if (this._zonePreviewRequest !== previewRequest) return
        this._zonePreviewRequest = null
        if (scene !== canvas.scene) return
        if (!placement) {
            await this.updateModifierDisplay()
            return
        }

        const draftId =
            globalThis.foundry?.utils?.randomID?.(16) ||
            globalThis.crypto?.randomUUID?.() ||
            `${Date.now()}`
        const draftPlacement = { draftId, sceneId: scene.id, maechtigeMagieQs, confirmed: false }
        this.zonePlacement = draftPlacement
        const draftRequest = {
            sceneId: scene.id,
            regionData: placement.regionData,
            draftId,
            ownerUserId: game.user.id,
            dialogId: this.dialogId,
            spellUuid: this.item?.uuid || '',
            casterTokenId: casterToken.id,
            selectedSpellModificationIds: this.selectedSpellModificationIds || [],
            maechtigeMagieQs,
            rangeBonus,
        }
        const isGM = game.user.isGM
        const draft = isGM
            ? await createZoneDraftRegion({ scene, ...draftRequest })
            : await submitGMSpellRequest(this.actor, 'createZoneDraft', draftRequest)
        const ready = draft && (isGM || (await waitForZoneDraft(scene, draftId)))
        if (this.zonePlacement !== draftPlacement) {
            if (ready) {
                if (isGM) await deleteZoneDraftRegion({ scene, ...draftRequest })
                else await submitGMSpellRequest(this.actor, 'deleteZoneDraft', draftRequest)
            }
            return
        }
        if (!ready) {
            await this._discardZoneDraft()
            ui.notifications.warn(
                'Die Zonenplatzierung konnte nicht bestätigt werden. Platziere die Zone erneut.',
            )
            await this.updateModifierDisplay()
            return
        }
        draftPlacement.draftId = isGM ? draft.id : draftId
        draftPlacement.confirmed = true
        this.zoneCasterTokenId = casterToken.id
        ui.notifications.info('Zone platziert. Jetzt kann der Zauber gewirkt werden.')
        await this.updateModifierDisplay()
    }

    async _discardZoneDraft() {
        this._zonePreviewRequest = null
        if (this._zoneFinalizationPromise) await this._zoneFinalizationPromise
        if (this._zoneDraftDiscardPromise) return this._zoneDraftDiscardPromise
        const draftId = this.zonePlacement?.draftId
        if (!draftId) {
            this.zonePlacement = null
            this.zoneCasterTokenId = ''
            return false
        }
        const request = {
            sceneId: this.zonePlacement.sceneId || canvas.scene?.id,
            draftId,
            ownerUserId: game.user.id,
            dialogId: this.dialogId,
            spellUuid: this.item?.uuid || '',
        }
        this._zoneDraftDiscardPromise = (async () => {
            if (game.user.isGM) {
                const scene =
                    canvas.scene?.id === request.sceneId
                        ? canvas.scene
                        : game.scenes?.get(request.sceneId)
                await deleteZoneDraftRegion({ scene, ...request })
            } else await submitGMSpellRequest(this.actor, 'deleteZoneDraft', request)
            this.zonePlacement = null
            this.zoneCasterTokenId = ''
            return true
        })()
        try {
            return await this._zoneDraftDiscardPromise
        } finally {
            this._zoneDraftDiscardPromise = null
        }
    }

    async _resolveSuccessfulSpellEffects(rollResult, targetResolution = null) {
        const context = this.getEffectiveSpellModificationContext()
        const concentration =
            this._concentrationProvenance ||
            (requiresConcentration(this.item) ? createConcentrationProvenance(this.actor) : null)
        const preEffectContext = {
            preEffects: this._getPreEffectsForExecution(context.preEffects),
            spellModificationId: this.getSelectedSpellModificationId(),
            selectedSpellModificationIds: this.selectedSpellModificationIds || [],
            castMessageId: this.castMessageId,
            concentration,
        }
        const recipient = targetResolution || this._resolveCastRecipient()
        if (recipient.singleActorTarget) {
            preEffectContext.targets = recipient.targets
            preEffectContext.targetingMode = recipient.targetingMode
            if (!this._isCastRecipientAvailable(recipient)) {
                ui.notifications.warn(
                    'Das ausgewählte Ziel ist nach dem Zauber nicht mehr verfügbar; die Zieleffekte wurden nicht angewendet.',
                )
                return
            }
        }
        if (this._usesBallisticTargetResolution(context, recipient)) return
        if (!context.zone || !this._isZoneAutomationEnabled()) {
            if (context.preEffects.length)
                await applyPreEffects(rollResult, this, this.armedInputValues, preEffectContext)
            return
        }
        const regionData = this._getZoneDraftRegionData()
        if (!regionData) {
            ui.notifications.error('Die bestätigte Zonenplatzierung ist nicht mehr verfügbar.')
            return
        }

        if (context.zone.lifecycle === 'persistent') {
            const zone = resolvePersistentZoneDuration(
                materializeZoneGeometry(context.zone, this.maechtigeMagieQs),
                this.actor,
            )
            if (!zone) {
                ui.notifications.error('Die Dauerquelle der Zone konnte nicht aufgelöst werden.')
                return
            }
            const persistentContext = { ...context, zone }
            if (!game.user.isGM) {
                const request = this._serializePersistentZoneRequest(
                    persistentContext,
                    concentration,
                )
                this._zoneFinalizationPromise = (async () => {
                    try {
                        const requestId = await submitGMSpellRequest(
                            this.actor,
                            'createPersistentZone',
                            request,
                        )
                        return await waitForGMZoneCastResult(request.castMessageId, requestId)
                    } catch (error) {
                        console.error('Ilaris | Die Zonenanfrage ist fehlgeschlagen.', error)
                        return null
                    }
                })()
                try {
                    const result = await this._zoneFinalizationPromise
                    if (result === false)
                        ui.notifications.error(
                            'Die Spielleitung hat die Zonenplatzierung abgelehnt.',
                        )
                    if (result === null)
                        ui.notifications.warn(
                            'Die Spielleitung hat die Zonenplatzierung nicht bestätigt.',
                        )
                } finally {
                    this._zoneFinalizationPromise = null
                    await this._discardZoneDraft()
                    await this.updateModifierDisplay()
                }
                return
            }
            const region = await createPersistentZone({
                scene: canvas.scene,
                regionData,
                dialog: this,
                zone,
                preEffects: context.preEffects,
                concentration,
                ballisticRoll: context.profile.ballistic?.enabled ? rollResult : null,
            })
            if (!region) ui.notifications.error('Die Zone konnte nicht erstellt werden.')
            await this._discardZoneDraft()
            await this.updateModifierDisplay()
            return
        }

        this.selectedActors = await resolveInstantZoneTargets(regionData, {
            zone: context.zone,
            casterTokenId: this.zoneCasterTokenId,
        })
        if (context.profile.ballistic?.enabled)
            await dispatchInitialBallisticZone(
                rollResult,
                this,
                this.selectedActors,
                preEffectContext,
            )
        else if (context.preEffects.length)
            await applyPreEffects(rollResult, this, this.armedInputValues, preEffectContext)
        await this._discardZoneDraft()
        await this.updateModifierDisplay()
    }

    _getPreEffectsForExecution(preEffects) {
        const executionPreEffects = foundry.utils.deepClone(preEffects)
        for (const [index, selection] of this.summonCreatureSelections) {
            if (selection?.uuid && executionPreEffects[index]?.summonCreature)
                executionPreEffects[index].summonCreature.selectedCreatureUuid = selection.uuid
        }
        for (const [index, selectedWeaponId] of this.weaponEnchantmentSelections || []) {
            if (executionPreEffects[index]?.weaponEnchantment)
                executionPreEffects[index].weaponEnchantment.selectedWeaponId = selectedWeaponId
        }
        for (const [index, selectedItemId] of this.itemTargetSelections || []) {
            if (executionPreEffects[index]?.itemTarget)
                executionPreEffects[index].itemTarget.selectedItemId = selectedItemId
        }
        return executionPreEffects
    }

    _isBallisticSpell() {
        return this.getEffectiveSpellModificationContext().profile.ballistic?.enabled === true
    }

    updateSelectedActorsDisplay() {
        super.updateSelectedActorsDisplay()
        const warning = this.element?.querySelector('.target-selection-warning')
        if (!warning) return
        const message = this._getSingleActorTargetRequirement().message
        warning.textContent = message
        warning.hidden = !message
    }

    _getSingleActorTargetRequirement() {
        const profile = this.getEffectiveSpellModificationContext().profile
        const target = String(profile.target || '').trim()
        const self = target.toLocaleLowerCase('de') === 'selbst'
        const zone = this._hasZonePlacementRequirement()
        const modificationContext = this.getEffectiveSpellModificationContext()
        const preEffects = modificationContext.preEffects || []
        const hasItemOnlyTargeting =
            target === 'Einzelobjekt' &&
            preEffects.some(
                (effect) =>
                    effect?.itemTarget?.enabled ||
                    effect?.weaponEnchantment?.enabled ||
                    effect?.summonItem?.enabled ||
                    effect?.summonItem?.sourceUuid,
            ) &&
            preEffects.every(
                (effect) =>
                    effect?.itemTarget?.enabled ||
                    effect?.weaponEnchantment?.enabled ||
                    effect?.summonItem?.enabled ||
                    effect?.summonItem?.sourceUuid,
            )
        const singleActorTarget = SINGLE_ACTOR_TARGETS.has(target) && !hasItemOnlyTargeting
        const automated = this._isTargetAutomationEnabled()
        const selection = this.selectedActors || []
        let message = ''
        if (singleActorTarget && automated && !zone) {
            if (selection.length === 0) message = 'Wähle genau ein gültiges Ziel aus.'
            else if (selection.length > 1) message = 'Wähle genau ein Ziel aus.'
            else if (!resolveTargetActorForDamage(selection[0]).targetActor)
                message =
                    'Das ausgewählte Ziel ist nicht mehr verfügbar. Wähle ein gültiges Ziel aus.'
        }
        return {
            required: singleActorTarget && automated && !zone,
            singleActorTarget,
            self,
            zone,
            message,
        }
    }

    _resolveCastRecipient({ notify = false } = {}) {
        const requirement = this._getSingleActorTargetRequirement()
        const { required, singleActorTarget, self, zone } = requirement
        if (self) {
            return {
                valid: true,
                singleActorTarget: true,
                targetingMode: 'self',
                targets: [this._getCasterTargetReference()],
            }
        }
        if (!singleActorTarget || zone)
            return { valid: true, singleActorTarget: false, targets: [] }
        if (!required) {
            return {
                valid: true,
                singleActorTarget: true,
                targetingMode: 'manual',
                targets: [this._getCasterTargetReference()],
            }
        }

        const selection = this.selectedActors || []
        const resolved =
            selection.length === 1 ? resolveTargetActorForDamage(selection[0]).targetActor : null
        if (selection.length === 1 && resolved) {
            return {
                valid: true,
                singleActorTarget: true,
                targetingMode: 'automatic',
                targets: [selection[0]],
            }
        }
        if (notify) {
            const message =
                selection.length > 1
                    ? 'Wähle genau ein Ziel aus.'
                    : selection.length === 1
                      ? 'Das ausgewählte Ziel ist nicht mehr verfügbar. Wähle ein gültiges Ziel aus.'
                      : 'Wähle genau ein gültiges Ziel aus.'
            ui.notifications.warn(message)
        }
        return { valid: false, singleActorTarget: true, targets: [] }
    }

    _isCastRecipientAvailable(recipient) {
        if (!recipient?.valid) return false
        if (!recipient.singleActorTarget || recipient.targetingMode === 'manual') return true
        const target = recipient.targets?.[0]
        if (!target) return false
        if (target.isCasterTarget) return true
        return Boolean(resolveTargetActorForDamage(target).targetActor)
    }

    _getCasterTargetReference() {
        const tokenDocument = this.actor?.isToken
            ? this.actor.token
            : this.actor
                  ?.getActiveTokens?.(false, true)
                  ?.find((token) => token?.actor?.id === this.actor?.id)
        return {
            actorId: this.actor.id,
            ...(tokenDocument?.id ? { tokenId: tokenDocument.id } : {}),
            ...(tokenDocument?.parent?.id
                ? { sceneId: tokenDocument.parent.id }
                : tokenDocument?.scene?.id
                  ? { sceneId: tokenDocument.scene.id }
                  : {}),
            ...(tokenDocument ? { actorLink: tokenDocument.actorLink ?? !this.actor.isToken } : {}),
            isCasterTarget: true,
        }
    }

    _usesBallisticTargetResolution(context, recipient = null) {
        const target = String(context?.profile?.target || '')
            .trim()
            .toLocaleLowerCase('de')
        const selectedTargets = recipient?.singleActorTarget
            ? recipient.targets
            : this.selectedActors
        return Boolean(
            context?.profile?.ballistic?.enabled &&
            target !== 'selbst' &&
            !context.zone &&
            this._isTargetAutomationEnabled() &&
            selectedTargets?.length === 1,
        )
    }

    _isTargetAutomationEnabled() {
        return game.settings.get(
            ConfigureGameSettingsCategories.Ilaris,
            IlarisAutomatisierungSettingNames.useTargetSelection,
        )
    }

    createBallisticTargetRoll(rollResult, target) {
        const context = this.getEffectiveSpellModificationContext()
        const preEffectContext = {
            preEffects: context.preEffects,
            spellModificationId: this.getSelectedSpellModificationId(),
            targets: [target],
            castMessageId: this.castMessageId,
            concentration: this._concentrationProvenance || null,
        }
        return createBallisticDefenseRoll(
            rollResult,
            target,
            async ({ defended, resolutionId }) => {
                if (!resolveTargetActorForDamage(target).targetActor) {
                    ui.notifications.warn(
                        'Das ausgewählte Ziel ist nicht mehr verfügbar; die Zieleffekte wurden nicht angewendet.',
                    )
                    return
                }
                if (defended) {
                    await this._postBallisticOutcome(target, 'wird erfolgreich abgewehrt von')
                    return
                }
                await this._applyBallisticPreEffects(rollResult, {
                    ...preEffectContext,
                    applicationId: resolutionId,
                })
                await this._postBallisticOutcome(target, 'trifft')
            },
            context.profile.aimedHitZone?.enabled
                ? {
                      value: this.aimedHitZoneSelection,
                      label: CONFIG.ILARIS.trefferzonen[this.aimedHitZoneSelection] || '',
                  }
                : null,
        )
    }

    async _applyBallisticPreEffects(rollResult, preEffectContext) {
        await applyPreEffects(rollResult, this, this.armedInputValues, preEffectContext)
    }

    async _postBallisticOutcome(target, action) {
        const hitZone = this.getEffectiveSpellModificationContext().profile.aimedHitZone?.enabled
            ? CONFIG.ILARIS.trefferzonen[this.aimedHitZoneSelection]
            : ''
        await postBallisticOutcome(this, target, action, hitZone)
    }

    _serializePersistentZoneRequest(context, concentration = null) {
        return {
            sceneId: canvas.scene.id,
            zone: context.zone,
            preEffects: context.preEffects,
            casterActorUuid: this.actor.uuid,
            casterTokenId: this.zoneCasterTokenId,
            spellUuid: this.item.uuid,
            spellModificationId: this.getSelectedSpellModificationId(),
            selectedSpellModificationIds: this.selectedSpellModificationIds || [],
            castMessageId: this.castMessageId || '',
            armedInputValues: this.armedInputValues,
            maneuverDurationBonus: this.maneuverDurationBonus || 0,
            maechtigeMagieQs: this.maechtigeMagieQs || 0,
            draftRegionId: this.zonePlacement.draftId,
            draftOwnerUserId: game.user.id,
            dialogId: this.dialogId,
            concentration,
        }
    }

    async close(options = {}) {
        await this._discardZoneDraft()
        return super.close(options)
    }

    async initializeEnergyValues() {
        // Check if we have enough resources
        if (this.actor.type == 'held') {
            if (this.item.type === 'zauber') {
                this.currentEnergy = this.actor.system.abgeleitete.asp_stern
                this.energyPath = 'system.abgeleitete.asp_stern'
            } else {
                this.currentEnergy = this.actor.system.abgeleitete.kap_stern
                this.energyPath = 'system.abgeleitete.kap_stern'
            }
        } else {
            if (this.item.type === 'zauber') {
                this.currentEnergy = this.actor.system.energien.asp.value
                this.energyPath = 'system.energien.asp.value'
            } else {
                this.currentEnergy = this.actor.system.energien.kap.value
                this.energyPath = 'system.energien.kap.value'
            }
        }
    }

    async applyEnergyCost(isSuccess, is16OrHigher, { postChat = true } = {}) {
        let costModifier = 2
        // hardcoded failed liturgie cost
        if (
            this.actor.type == 'held' &&
            this.item.type == 'liturgie' &&
            this.actor.vorteil.karma.some((v) => v.name == 'Liturgische Sorgfalt')
        ) {
            costModifier = 4
        }
        // Calculate cost based on success
        let cost = isSuccess
            ? this.mod_energy
            : Math.ceil(this.getEffectiveSpellProfile().cost / costModifier)

        // Apply all cost modifications from advantages and styles
        cost = hardcoded.calculateModifiedCost(
            this.actor,
            this.item,
            isSuccess,
            is16OrHigher,
            cost,
            this.energy_override,
        )

        // Update resources and apply wounds if using Verbotene Pforten
        const updates = {
            [this.energyPath]: Math.max(0, this.currentEnergy - cost),
        }

        // Apply wounds from Verbotene Pforten if any
        if (this.verbotene_pforten?.activated && this.calculatedWounds > 0) {
            updates['system.gesundheit.wunden'] =
                this.actor.system.gesundheit.wunden + this.calculatedWounds
        }

        this.endCost = cost

        await this.actor.update(updates)

        const result = { success: isSuccess, cost: this.endCost, costModifier }
        if (!postChat) return result

        // Create chat message with energy cost information
        const html_roll = await foundry.applications.handlebars.renderTemplate(
            'systems/Ilaris/scripts/dice/templates/spell_result.hbs',
            {
                success: isSuccess,
                cost: this.endCost,
                costModifier: costModifier,
            },
        )

        await ChatMessage.create({
            speaker: this.speaker,
            content: html_roll,
            style: CONST.CHAT_MESSAGE_STYLES.ROLL,
            whisper:
                this.rollmode === 'gmroll'
                    ? ChatMessage.getWhisperRecipients('GM')
                    : this.rollmode === 'selfroll'
                      ? [game.user.id]
                      : undefined,
            blind: this.rollmode === 'blindroll',
        })
        return result
    }

    /* -------------------------------------------- */
    /*  Maneuver Processing                         */
    /* -------------------------------------------- */

    /**
     * Parse maneuver selections from the dialog form.
     */
    async manoeverAuswaehlen({ notifyErrors = true } = {}) {
        if (!this.element) {
            return false
        }

        this._updateSpellModificationSelection()
        const spellModificationContext = this.getEffectiveSpellModificationContext()
        if (!spellModificationContext.valid) {
            if (notifyErrors) ui.notifications.error(spellModificationContext.errors.join(' '))
            return false
        }
        // Ensure manoever exists
        if (!this.item.system.manoever) {
            this.item.system.manoever = ILARIS.manoever_ueber
        }
        let manoever = this.item.system.manoever

        // Ensure all required manoever properties exist
        if (!manoever.kbak) {
            manoever.kbak = { selected: false }
        }
        if (!manoever.mod) {
            manoever.mod = { selected: 0 }
        }
        // allgemeine optionen
        manoever.kbak.selected = this.element.querySelector('#kbak')?.checked || false // Kombinierte Aktion

        // Read Blutmagie/Verbotene Pforten/EnergieOverride into dialog-local state (not item document)
        this.blutmagie.value = Number(this.element.querySelector('#blutmagie')?.value) || 0

        // For verbotene_pforten, check if a radio button is selected (not the default "0")
        const verbotenePfortenValue = this.element.querySelector(
            'input[name="verbotene_pforten_toggle"]:checked',
        )?.value
        this.verbotene_pforten = {
            multiplier: Number(verbotenePfortenValue) || 4,
            activated: verbotenePfortenValue !== undefined && verbotenePfortenValue !== '0',
        }
        if (!this._validateItemBindingEnergy(notifyErrors)) return false

        const energyOverride = this.element.querySelector(
            'input[name="item.system.manoever.energyOverride"]',
        )?.value
        this.set_energy_cost.value =
            energyOverride !== '' && energyOverride != null ? +energyOverride : null

        this.armedInputValues = {}
        for (const input of this._getArmedInputs()) {
            this.armedInputValues[input.key] = this.element.querySelector(
                `[name="ilaris-armed-input-${input.key}"]`,
            )?.value
        }

        if (!this._hasValidWeaponEnchantmentSelection()) {
            ui.notifications.error('Wähle eine eigene Nahkampf- oder Fernkampfwaffe aus.')
            return false
        }
        if (!this._hasValidItemTargetSelection()) {
            ui.notifications.error('Wähle einen eigenen passenden Gegenstand aus.')
            return false
        }

        manoever.mod.selected =
            Number(this.element.querySelector(`#modifikator-${this.dialogId}`)?.value) || 0 // Modifikator
        await super.manoeverAuswaehlen()
        return true
    }

    _validateItemBindingEnergy(notifyErrors = true) {
        const bindings = this.getEffectiveSpellModificationContext()
            .preEffects.map((effect) => effect?.itemTarget)
            .filter((target) => target?.enabled && target.boundResourceCost?.enabled)
        if (!bindings.length) return true
        let message = ''
        if (this.actor.type !== 'held') {
            message =
                'Gebundene Energie wird nur für Helden automatisch unterstützt. Bitte manuell behandeln.'
        } else if (this.blutmagie?.value > 0 || this.verbotene_pforten?.activated) {
            message =
                'Verzauberungen mit gebundener Energie und Blutmagie oder Verbotenen Pforten müssen manuell behandelt werden.'
        } else if (
            bindings.some(
                ({ boundResourceCost: cost }) =>
                    Number(
                        this.actor.system.abgeleitete[
                            cost.resource === 'gkap' ? 'kap_stern' : 'asp_stern'
                        ],
                    ) < Number(cost.amount),
            )
        ) {
            message =
                'Für die gebundene Energie reichen die eigenen aktuellen AsP oder KaP nicht aus.'
        }
        if (message && notifyErrors) ui.notifications.error(message)
        return !message
    }

    _getArmedInputs() {
        const inputs = []
        const preEffects = this.getEffectiveSpellModificationContext().preEffects
        for (const preEffect of Array.isArray(preEffects)
            ? preEffects
            : Object.values(preEffects || {})) {
            const armedInputs = preEffect?.armedCombat?.inputs
            for (const input of Array.isArray(armedInputs)
                ? armedInputs
                : Object.values(armedInputs || {})) {
                if (input?.key && !inputs.some((entry) => entry.key === input.key))
                    inputs.push(input)
            }
        }
        return inputs
    }

    _getWeaponEnchantmentSelectors() {
        const selectors = []
        const options = getEligibleWeaponOptions(this.actor)
        for (const [
            index,
            preEffect,
        ] of this.getEffectiveSpellModificationContext().preEffects.entries()) {
            if (!preEffect?.weaponEnchantment?.enabled) continue
            const selectedWeaponId = this.weaponEnchantmentSelections.get(index)
            const selected = options.some((option) => option.id === selectedWeaponId)
                ? selectedWeaponId
                : options[0]?.id || ''
            this.weaponEnchantmentSelections.set(index, selected)
            selectors.push({ index, options, selectedWeaponId: selected })
        }
        return selectors
    }

    _itemTargetActor() {
        if (this.selectedActors?.length === 1) {
            return resolveTargetActorForDamage(this.selectedActors[0]).targetActor || this.actor
        }
        return this.actor
    }

    _getItemTargetSelectors() {
        const selectors = []
        const actor = this._itemTargetActor()
        for (const [
            index,
            preEffect,
        ] of this.getEffectiveSpellModificationContext().preEffects.entries()) {
            const profile = preEffect?.itemTarget
            if (!profile?.enabled) continue
            const options = getEligibleItemOptions(actor, profile)
            const previous = this.itemTargetSelections.get(index)
            const selectedItemId = options.some((option) => option.id === previous)
                ? previous
                : options[0]?.id || ''
            this.itemTargetSelections.set(index, selectedItemId)
            selectors.push({
                index,
                options,
                selectedItemId,
                boundResourceLabel:
                    profile.boundResourceCost?.enabled &&
                    Number(profile.boundResourceCost.amount) > 0
                        ? `${profile.boundResourceCost.amount} ${profile.boundResourceCost.resource === 'gkap' ? 'gKaP' : 'gAsP'}`
                        : null,
                heading: profile.types?.every((type) =>
                    ['nahkampfwaffe', 'fernkampfwaffe'].includes(type),
                )
                    ? 'Waffe verzaubern'
                    : 'Gegenstand verzaubern',
                label: profile.types?.every((type) =>
                    ['nahkampfwaffe', 'fernkampfwaffe'].includes(type),
                )
                    ? 'Waffe:'
                    : 'Gegenstand:',
            })
        }
        return selectors
    }

    _hasValidItemTargetSelection() {
        const actor = this._itemTargetActor()
        for (const [
            index,
            preEffect,
        ] of this.getEffectiveSpellModificationContext().preEffects.entries()) {
            if (!preEffect?.itemTarget?.enabled) continue
            const options = getEligibleItemOptions(actor, preEffect.itemTarget)
            if (!options.some((option) => option.id === this.itemTargetSelections.get(index)))
                return false
        }
        return true
    }

    _hasValidWeaponEnchantmentSelection() {
        const options = getEligibleWeaponOptions(this.actor)
        for (const [
            index,
            preEffect,
        ] of this.getEffectiveSpellModificationContext().preEffects.entries()) {
            if (!preEffect?.weaponEnchantment?.enabled) continue
            const selectedWeaponId = this.weaponEnchantmentSelections.get(index)
            if (!options.some((option) => option.id === selectedWeaponId)) return false
        }
        return true
    }

    /**
     * Gets the available energy for the current actor and item type
     * @returns {number} Available energy (AsP or KaP)
     */
    getAvailableEnergy() {
        if (this.actor.type == 'held') {
            if (this.item.type === 'zauber') {
                return this.actor.system.abgeleitete.asp_stern
            } else {
                return this.actor.system.abgeleitete.kap_stern
            }
        } else {
            if (this.item.type === 'zauber') {
                return this.actor.system.energien.asp.value
            } else {
                return this.actor.system.energien.kap.value
            }
        }
    }

    /**
     * Determines whether the actor has access to Verbotene Pforten functionality
     * @returns {boolean} True if the actor can use Verbotene Pforten
     */
    hasVerbotenePfortenAccess() {
        // Direct advantage "Verbotene Pforten"
        if (this.actor.vorteil.magie.some((v) => v.name === 'Verbotene Pforten')) {
            return true
        }

        if (this.actor.uebernatuerlich.zauber.some((z) => z.name === 'Blut des Dolches (passiv)')) {
            return true
        }

        // Borbaradianer tradition access (only for spells)
        if (this.item.type === 'zauber') {
            if (this.actor.type === 'kreatur') {
                // For creatures, check in all advantage categories
                return (
                    this.actor.vorteil.allgemein.some((v) => v.name.includes('Borbaradianer')) ||
                    this.actor.vorteil.magie.some((v) => v.name.includes('Borbaradianer')) ||
                    this.actor.vorteil.zaubertraditionen.some((v) =>
                        v.name.includes('Borbaradianer'),
                    )
                )
            } else {
                // For heroes, check selected style
                return hardcoded
                    .getSelectedStil(this.actor, 'uebernatuerlich')
                    ?.name.includes('Borbaradianer')
            }
        }

        return false
    }

    /**
     * Calculates the number of wounds needed to provide enough energy
     * @param {number} ws - Wundschwelle of the character
     * @param {number} multiplier - Selected multiplier (4 or 8)
     * @param {number} energyNeeded - Amount of energy still needed
     * @returns {number} Number of wounds required
     */
    calculateRequiredWounds(ws, multiplier, energyNeeded) {
        if (energyNeeded <= 0) return 0
        const energyPerWound = ws + multiplier
        return Math.ceil(energyNeeded / energyPerWound)
    }

    /**
     * Refreshes the dialog's actor reference and updates displays after actor changes.
     */
    async refreshActorData() {
        // Get the updated actor from the game
        const updatedActor = this.actor.isToken
            ? this.actor.token?.actor
            : game.actors.get(this.actor.id)
        if (updatedActor) {
            // Update the dialog's actor reference
            this.actor = updatedActor

            // Update energy values based on the refreshed actor
            await this.initializeEnergyValues()

            if (this.element) {
                this.updateModifierDisplay()
            }
        }
    }

    async updateManoeverMods() {
        this._updateIlarisSituationSelection()
        const spellModificationContext = this.getEffectiveSpellModificationContext()
        this.spellModificationContext = spellModificationContext
        let manoever = this.item.system.manoever

        let mod_at = 0
        let mod_vt = 0
        let mod_dm = 0
        let mod_energy = spellModificationContext.profile.cost
        this.energy_override = spellModificationContext.selectedForms.length
            ? spellModificationContext.profile.cost
            : null
        if (this.set_energy_cost?.value != null) {
            mod_energy = this.set_energy_cost.value
            this.energy_override = this.set_energy_cost.value
        }
        let text_at = ''
        let text_vt = ''
        let text_dm = ''
        let text_energy = ''
        let schaden = null
        let nodmg = { name: '', value: false }
        let trefferzone = 0
        let fumble_val = 1
        let damageType = 'NORMAL'
        let trueDamage = false
        let durationBonus = 0
        let maechtigeMagieQs = 0

        // Get the minimum available resource based on actor and item type
        const availableEnergy = this.getAvailableEnergy()

        // Collect all modifications from all maneuvers
        const allModifications = []
        let manoeverAmount = 0
        let baseManoeverCount = 0

        this.item.manoever.forEach((dynamicManoever) => {
            let check = undefined
            let number = undefined
            let trefferZoneInput = undefined
            if (dynamicManoever.inputValue.value) {
                if (dynamicManoever.inputValue.field == 'CHECKBOX') {
                    check = dynamicManoever.inputValue.value
                } else if (dynamicManoever.inputValue.field == 'NUMBER') {
                    number = dynamicManoever.inputValue.value
                } else if (dynamicManoever.inputValue.field == 'SELECTOR') {
                    number = 1
                } else {
                    trefferZoneInput = dynamicManoever.inputValue.value
                }
            }
            if (
                check == undefined &&
                (number == undefined || number == 0) &&
                (trefferZoneInput == undefined || trefferZoneInput == 0)
            )
                return

            manoeverAmount++

            // Count base maneuvers for Gildenmagier II bonus
            if (dynamicManoever.system.isBaseManoever) {
                baseManoeverCount++
            }

            // Add valid modifications to the collection
            Object.values(dynamicManoever.system.modifications).forEach((modification) => {
                allModifications.push({
                    modification,
                    manoever: dynamicManoever,
                    number,
                    check,
                    trefferZoneInput,
                })
            })
        })

        this.zoneRangeBonus = getZoneRangeBonus(spellModificationContext.zone, allModifications)

        // Process all modifications in order
        ;[
            mod_at,
            mod_vt,
            mod_dm,
            mod_energy,
            text_at,
            text_vt,
            text_dm,
            text_energy,
            trefferzone,
            schaden,
            nodmg,
            damageType,
            trueDamage,
            durationBonus,
            maechtigeMagieQs,
            this.energy_override,
        ] = handleModifications(allModifications, {
            mod_at,
            mod_vt,
            mod_dm,
            mod_energy,
            text_at,
            text_vt,
            text_dm,
            text_energy,
            trefferzone,
            schaden: null,
            nodmg: null,
            damageType,
            trueDamage,
            durationBonus,
            maechtigeMagieQs,
            context: this,
        })

        // Kombinierte Aktion kbak
        if (manoever.kbak.selected) {
            mod_at -= 4
            text_at = text_at.concat('Kombinierte Aktion\n')
        }

        // Modifikator
        let modifikator = Number(manoever.mod.selected)
        if (modifikator != 0) {
            mod_vt += modifikator
            mod_at += modifikator
            text_vt = text_vt.concat(`Modifikator: ${modifikator}\n`)
            text_at = text_at.concat(`Modifikator: ${modifikator}\n`)
        }

        // Gildenmagier II Bonus: +2 wenn mindestens 2 verschiedene Basismanöver verwendet werden
        if (baseManoeverCount >= 2 && this.actor.type === 'held' && this.item.type === 'zauber') {
            const selectedStil = hardcoded.getSelectedStil(this.actor, 'uebernatuerlich')
            if (selectedStil?.name.includes('Gildenmagier') && selectedStil.stufe >= 2) {
                mod_at += 2
                text_at = text_at.concat('Gildenmagier II: +2\n')
            }
        }

        // Handle Blutmagie and Verbotene Pforten
        if (this.blutmagie?.value || this.verbotene_pforten?.activated) {
            // Handle Blutmagie
            if (this.blutmagie?.value) {
                const blutmagieReduction = Math.min(mod_energy, this.blutmagie.value)
                if (blutmagieReduction > 0) {
                    mod_energy -= blutmagieReduction
                    text_energy = text_energy.concat(`Blutmagie: -${blutmagieReduction} Energie\n`)
                }
            }

            // Handle Verbotene Pforten
            if (this.verbotene_pforten?.activated) {
                const ws =
                    this.actor.type === 'held'
                        ? this.actor.system.abgeleitete.ws
                        : this.actor.system.kampfwerte.ws
                const multiplier = this.verbotene_pforten.multiplier

                // Ensure mod_energy doesn't go below availableEnergy
                const maxReduction = mod_energy - availableEnergy

                // Calculate required wounds using the extracted method
                this.calculatedWounds = this.calculateRequiredWounds(ws, multiplier, maxReduction)

                if (this.calculatedWounds > 0 && maxReduction > 0) {
                    const verbotenePfortenReduction = (ws + multiplier) * this.calculatedWounds
                    const actualReduction = Math.min(verbotenePfortenReduction, maxReduction)
                    mod_energy -= actualReduction
                    text_energy = text_energy.concat(
                        `Verbotene Pforten (${this.calculatedWounds} Wunden): ${actualReduction} Energie\n`,
                    )
                }
            }
        }

        // Ensure mod_energy is never less than 0
        mod_energy = Math.max(0, mod_energy)

        this.ilarisProbeResult = this.getIlarisModifierResult(IlarisModifierTarget.Probe)
        mod_at += this.ilarisProbeResult.value

        // Track Mächtige Magie QS and maneuver duration bonus for pre-effects
        this.maechtigeMagieQs = maechtigeMagieQs || 0
        this.maneuverDurationBonus = durationBonus || 0

        this.mod_at = mod_at
        this.mod_vt = mod_vt
        this.mod_dm = mod_dm
        this.mod_energy = mod_energy
        this.text_at = text_at
        this.text_vt = text_vt
        this.text_dm = text_dm
        this.text_energy = text_energy
        this.schaden = schaden
        this.fumble_val = fumble_val
        this.damageType = damageType
        this.trueDamage = trueDamage
    }

    getEffectiveSpellProfileText() {
        const context = this.getEffectiveSpellModificationContext()
        if (!context.selectedForms.length) return ''
        const profile = context.profile
        const formNames = context.selectedForms.map((form) => form.name).join(', ')
        const descriptions = context.selectedForms
            .map((form) => form.description)
            .filter(Boolean)
            .join('\n')
        const hitZone =
            profile.aimedHitZone?.enabled && this.aimedHitZoneSelection
                ? `\nTrefferzone: ${CONFIG.ILARIS.trefferzonen[this.aimedHitZoneSelection]}`
                : ''
        return `\nZaubermodifikation: ${formNames}\nSchwierigkeit: ${profile.difficulty}\nZiel: ${profile.target || this.item.system.ziel}\nReichweite: ${profile.range || this.item.system.reichweite}\nWirkungsdauer: ${profile.duration || this.item.system.wirkungsdauer}${profile.permanentCost ? `\nPermanente Kosten: ${profile.permanentCost}` : ''}${descriptions ? `\nWirkung: ${descriptions}` : ''}${hitZone}`
    }

    _updateSpellModificationSelection() {
        if (!this.element?.querySelectorAll) return
        this.selectedSpellModificationIds = Array.from(
            this.element.querySelectorAll('.spell-modification:checked'),
        )
            .map((input) => input.value)
            .filter(Boolean)
        this.spellModificationContext = resolveSpellModificationContext(
            this.item,
            this.selectedSpellModificationIds,
        )
    }

    getEffectiveSpellModificationContext() {
        if (!this.spellModificationContext) {
            const context = resolveSpellModificationContext(
                this.item,
                this.selectedSpellModificationIds,
            )
            context.preEffects = foundry.utils.deepClone(context.preEffects)
            for (const [index, selection] of this.summonCreatureSelections || []) {
                if (context.preEffects[index]?.summonCreature && selection.uuid) {
                    context.preEffects[index].summonCreature.selectedCreatureUuid = selection.uuid
                }
            }
            this.spellModificationContext = context
        }
        return this.spellModificationContext
    }

    getEffectiveSpellProfile() {
        const profile = { ...this.getEffectiveSpellModificationContext().profile }
        const selectedCreature = Array.from(this.summonCreatureSelections.values()).find(
            (selection) => selection.option?.uuid === selection.uuid,
        )?.option
        if (selectedCreature) {
            profile.difficulty = selectedCreature.summoningDifficulty
            profile.cost = selectedCreature.summoningCost
        }
        return profile
    }

    async _getSummonCreatureSelectors() {
        const selectors = []
        for (const [
            index,
            preEffect,
        ] of this.getEffectiveSpellModificationContext().preEffects.entries()) {
            const config = preEffect?.summonCreature
            if (!config?.enabled) continue
            // A fixed source is resolved by summonCreatureFromPreEffect. It must
            // not depend on the generic picker or its configured-pack index.
            if (config.sourceUuid) continue
            const kreaturentypen = normalizeCreatureTypes(config.kreaturentypen)
            const current = this.summonCreatureSelections.get(index) || {}
            const kreaturentyp = kreaturentypen.includes(current.kreaturentyp)
                ? current.kreaturentyp
                : kreaturentypen[0] || ''
            const options = await getCreatureSourceOptions(kreaturentyp ? [kreaturentyp] : [])
            const option =
                options.find((entry) => entry.uuid === current.uuid) || options[0] || null
            this.summonCreatureSelections.set(index, {
                kreaturentyp,
                uuid: option?.uuid || '',
                option,
            })
            if (option && this.spellModificationContext?.preEffects[index]?.summonCreature) {
                this.spellModificationContext.preEffects[
                    index
                ].summonCreature.selectedCreatureUuid = option.uuid
            }
            selectors.push({
                index,
                kreaturentypen,
                kreaturentyp,
                options,
                selectedUuid: option?.uuid || '',
            })
        }
        return selectors
    }

    getSelectedSpellModificationId() {
        return this.getEffectiveSpellModificationContext().selectedForms.at(-1)?.id || ''
    }

    _getSpellModificationTemplateContext() {
        const { groups, modifications } = normalizeSpellModifications(this.item.system)
        const selectedIds = this.selectedSpellModificationIds
        return {
            spellModificationGroups: groups.map((group) => ({
                ...group,
                hasSelection: modifications.some(
                    (form) => form.group === group.id && selectedIds.includes(form.id),
                ),
                forms: modifications
                    .filter((form) => form.group === group.id)
                    .map((form) => ({ ...form, selected: selectedIds.includes(form.id) })),
            })),
            ungroupedSpellModifications: modifications
                .filter((form) => !form.group)
                .map((form) => ({ ...form, selected: selectedIds.includes(form.id) })),
            spellModificationProfile: this.getEffectiveSpellProfile(),
            aimedHitZoneSelection: this.aimedHitZoneSelection,
            spellModificationErrors: this.getEffectiveSpellModificationContext().errors,
        }
    }

    getIlarisSituationTags() {
        return expandIlarisSituationTags(this.ilarisSituationSelection)
    }

    _updateIlarisSituationSelection() {
        const element = this.element
        if (!element?.querySelectorAll) return

        const selected = Array.from(
            element.querySelectorAll('input[name="ilaris-situation"]:checked'),
        ).map((input) => input.value)
        for (const group of this.ilarisSituationControls.exclusive) {
            const input = element.querySelector(
                `input[name="ilaris-situation-${group.id}"]:checked`,
            )
            if (input?.value) selected.push(input.value)
        }
        this.ilarisSituationSelection = selected
    }
}
