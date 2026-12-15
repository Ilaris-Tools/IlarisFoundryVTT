import { evaluate_roll_with_crit, postRollToChat } from '../../dice/wuerfel_misc.js'
import { signed } from '../../dice/chatutilities.js'
import { handleModifications } from './shared-dialog-helpers.js'
import { CombatDialog } from './combat-dialog.js'
import { formatDiceFormula } from '../../core/utilities.js'
import {
    callIlarisHookAllWithGlobalMirror,
    callIlarisHookWithGlobalMirror,
} from '../hooks/global_combat_hooks.js'
import {
    getArmedAttackContext,
    resolveArmedAttack,
} from '../../effects/pre-effects/armed-combat-effects.js'
import { registerArmedAttackResolution } from '../armed-defense-resolution.js'
import {
    getWeaponDamageType,
    getWeaponEnchantmentCombatContext,
} from '../../effects/pre-effects/weapon-enchantments.js'

export class FernkampfAngriffDialog extends CombatDialog {
    getIlarisAttackType() {
        return 'ranged'
    }
    /** @override */
    static DEFAULT_OPTIONS = {
        ...super.DEFAULT_OPTIONS,
        classes: ['fernkampf-dialog'],
        actions: {
            ...super.DEFAULT_OPTIONS.actions,
            schaden: FernkampfAngriffDialog.#onSchaden,
        },
    }

    /** @override */
    static PARTS = {
        settings: {
            template: 'systems/Ilaris/scripts/combat/templates/dialogs/fernkampf_angriff.hbs',
        },
        summaries: {
            template: 'systems/Ilaris/scripts/combat/templates/dialogs/summaries.hbs',
        },
    }

    constructor(actor, item, options = {}) {
        super(actor, item, {
            ...options,
            window: { title: `Fernkampfangriff: ${item.name}` },
        })
        this.banishmentAgainstSummoned = false

        // Get fumble threshold from computed combat mechanics (calculated by eigenschaft system)
        if (this.item.system.computed?.combatMechanics?.fumbleThreshold) {
            this.fumble_val = this.item.system.computed.combatMechanics.fumbleThreshold
        }
    }

    /**
     * @override
     * @param {object} options - Render options
     * @returns {Promise<object>} Context data for the template
     */
    async _prepareContext(options) {
        const context = await super._prepareContext(options)
        return {
            ...context,
            banishmentAgainstSummoned: this.banishmentAgainstSummoned,
            combatSituationControls: this.getCombatSituationControls(['at', 'damage']),
            rw_choice: this.item.system.manoever.rw,
            rw_checked: false,
            gzkl_choice: CONFIG.ILARIS.gzkl_choice,
            lcht_choice: CONFIG.ILARIS.lcht_choice,
            wttr_choice: CONFIG.ILARIS.wttr_choice,
            bwng_choice: CONFIG.ILARIS.bwng_choice,
            dckg_choice: CONFIG.ILARIS.dckg_choice,
            kgtl_choice: CONFIG.ILARIS.kgtl_choice,
        }
    }

    /**
     * @override
     * @param {object} context - Prepared context data
     * @param {object} options - Render options
     */
    async _onRender(context, options) {
        await super._onRender(context, options)
        this.element.querySelectorAll('[data-combat-situation]').forEach((input) => {
            input.addEventListener('change', () => this.updateCombatSituationSelection())
        })

        // Setup modifier display with debounced listeners
        this.setupModifierDisplay()
    }

    /**
     * Handle the "schaden" action button click.
     * @param {PointerEvent} event
     * @param {HTMLElement} target
     */
    static async #onSchaden(event, target) {
        await this._schadenKlick()
    }

    /**
     * Gets the FK (Fernkampf/ranged combat) value for this attack.
     * For creature actors, falls back to system.at if system.fk is not present.
     * @returns {number} The FK value to use for the attack
     */
    _getFKValue() {
        return (
            this.item.system.fk ?? (this.actor.type === 'kreatur' ? (this.item.system.at ?? 0) : 0)
        )
    }

    /**
     * Returns base values specific to FernkampfAngriffDialog
     */
    getBaseValues() {
        return {
            baseFK: this._getFKValue(),
        }
    }

    getSummaryContext(baseValues, statusMods, nahkampfMods, diceFormula) {
        const { baseFK } = baseValues

        return {
            title: 'Würfelaktionen:',
            isEmpty: false,
            isError: false,
            sections: [
                this.getAttackSummaryContext(baseFK, statusMods, nahkampfMods, diceFormula),
                this.getDamageSummaryContext(),
            ],
        }
    }

    /**
     * Creates attack roll summary
     */
    getAttackSummaryContext(baseFK, statusMods, nahkampfMods, diceFormula) {
        const ilaris = this.getIlarisModifierResult('at')
        const weaponEnchantment = getWeaponEnchantmentCombatContext(this.item, {
            banishmentAgainstSummoned: this.banishmentAgainstSummoned,
        })
        const maneuverMod = this.mod_at || 0
        const totalMod =
            maneuverMod +
            statusMods +
            nahkampfMods +
            ilaris.value +
            weaponEnchantment.banishmentBonus
        const finalFK = baseFK + totalMod
        const formattedDice = formatDiceFormula(diceFormula)
        const finalFormula =
            finalFK >= 0 ? `${formattedDice}+${finalFK}` : `${formattedDice}${finalFK}`

        const rows = [
            {
                label: 'Basis FK',
                value: `${baseFK}`,
                cssClass: 'modifier-item base-value',
            },
            {
                label: 'Größenklasse',
                value: CONFIG.ILARIS.gzkl_choice[Number(this.item.system.manoever?.gzkl?.selected)],
                cssClass: 'modifier-item',
            },
            this._buildSignedModifierData(statusMods, 'Status (Wunden/Furcht)'),
            this._buildSignedModifierData(nahkampfMods, 'Token Status'),
            this._buildSignedModifierData(
                weaponEnchantment.banishmentBonus,
                'Bannschwert: Bannung beschworener Wesenheit',
            ),
            ...this.getIlarisModifierRows(ilaris),
        ].filter((row) => row)

        const maneuverSection = this._buildModifierSectionData(
            this.text_at.replace(/^Größenklasse:.*\n/gm, ''),
            {
                sectionTitle: 'Manöver:',
            },
        )
        const totalRow = this._buildTotalModifierData(totalMod)

        return {
            action: 'angreifen',
            cssClass: 'modifier-summary attack-summary clickable-summary',
            heading: `🏹 Fernkampf: ${finalFormula}`,
            rows,
            sections: maneuverSection ? [maneuverSection] : [],
            totalRow,
            showDivider: Boolean(maneuverSection || totalRow),
            suppression: this.getIlarisSuppressionContext(ilaris),
        }
    }

    /**
     * Creates damage roll summary
     */
    getDamageSummaryContext() {
        const ilaris = this.getIlarisModifierResult('damage')
        const baseDamage = this.getBaseDamageFormula()
        const maneuverMod = this.mod_dm || 0
        const hasDamageFormula = Boolean(baseDamage)
        let finalFormula = 'Kein Schadenwert'
        if (
            hasDamageFormula &&
            maneuverMod === 0 &&
            ilaris.value === 0 &&
            !ilaris.diceFormulas.length
        ) {
            finalFormula = baseDamage
        } else if (hasDamageFormula) {
            finalFormula = this.appendIlarisDamageFormula(
                maneuverMod
                    ? `${baseDamage} ${maneuverMod > 0 ? '+' : ''}${maneuverMod}`
                    : baseDamage,
                ilaris,
            )
        }

        const modifierSection = this._buildModifierSectionData(this.text_dm, {
            sectionTitle: 'Modifikatoren:',
            filterLine: (line) =>
                this.isGezieltSchlagActive() ||
                (!line.includes('Trefferzone:') && !line.includes('Gezielter Schlag:')),
            transformLine: (line) =>
                line.replace(/\s*Trefferzone gewählt$/i, '').replace(/\s*gewählt$/i, ''),
            getLineClass: (line) => {
                if (line.includes('Kein Schaden')) return 'negative'
                if (line.includes('+')) return 'positive'
                if (line.includes('-')) return 'negative'
                return 'neutral'
            },
        })

        return {
            action: hasDamageFormula ? 'schaden' : null,
            cssClass: `modifier-summary damage-summary${hasDamageFormula ? ' clickable-summary' : ''}`,
            heading: `🩸 Schaden: ${finalFormula}`,
            headingClass: hasDamageFormula ? '' : 'disabled',
            rows: [
                {
                    label: 'Basis Schaden',
                    value: hasDamageFormula ? `${baseDamage}` : 'Nicht gesetzt',
                    cssClass: 'modifier-item base-value',
                },
                ...this.getIlarisModifierRows(ilaris),
                this.getNextAttackDamagePreview(baseDamage, maneuverMod),
            ].filter(Boolean),
            sections: modifierSection ? [modifierSection] : [],
            showDivider: Boolean(modifierSection),
            suppression: this.getIlarisSuppressionContext(ilaris),
        }
    }

    getBaseDamageFormula() {
        return `${this.schaden || this.item.getTp() || ''}`.trim()
    }

    getDamageRollFormula() {
        const baseDamage = this.getBaseDamageFormula()
        if (!baseDamage) {
            return ''
        }

        const damageMod = signed(this.mod_dm)
        const formula = this.appendIlarisDamageFormula(
            damageMod ? `${baseDamage} ${damageMod}` : baseDamage,
        )
        return this.armedDamageFormula ? `${formula} + ${this.armedDamageFormula}` : formula
    }

    /* -------------------------------------------- */
    /*  Combat Actions                              */
    /* -------------------------------------------- */

    async _angreifenKlick() {
        if (callIlarisHookWithGlobalMirror('Ilaris.preAngriff', this) === false) return
        this.startArmedAttackResolution()
        let diceFormula = this.getDiceFormula()
        await this.manoeverAuswaehlen()
        await this.updateManoeverMods()
        this.updateStatusMods()
        super.eigenschaftenText()
        this.armedAttackContext = getArmedAttackContext(this.actor, 'ranged', this.item.id)
        const ilaris = this.getIlarisModifierResult('at', this.armedAttackContext)
        const weaponEnchantment = getWeaponEnchantmentCombatContext(this.item, {
            banishmentAgainstSummoned: this.banishmentAgainstSummoned,
        })
        this.text_at = `${this.text_at}${this.getIlarisModifierText(ilaris)}\n`
        if (weaponEnchantment.banishmentBonus)
            this.text_at += `Bannschwert: +${weaponEnchantment.banishmentBonus}\n`

        let label = `Fernkampf (${this.item.name})`
        let formula = `${diceFormula} ${signed(this._getFKValue())} \
            ${signed(this.at_abzuege_mod)} \
            ${signed(this.mod_at)} \
            ${signed(ilaris.value)} ${signed(weaponEnchantment.banishmentBonus)}`

        // Use the new evaluation function
        const rollResult = await evaluate_roll_with_crit(
            formula,
            label,
            this.text_at,
            12, // success_val
            this.fumble_val,
            true, // crit_eval
        )

        this.attackType = 'ranged'
        if (rollResult.success && this.selectedActors?.length)
            rollResult.ilarisArmedAttackResolution = registerArmedAttackResolution({
                resolutionId: this.armedAttackResolutionId,
                actor: this.actor,
                context: this.armedAttackContext,
                dialogId: this.dialogId,
            })
        rollResult.ilarisAttackDialogId = this.dialogId
        rollResult.ilarisWeaponEnchantmentContext = weaponEnchantment
        if (!rollResult.success || !this.selectedActors?.length) {
            this.armedDamageFormula = await resolveArmedAttack(
                this.actor,
                this.armedAttackContext,
                {
                    confirmedHit: rollResult.success,
                },
            )
        }
        this.updateModifierDisplay()
        super._updateSchipsStern()
        await this.handleTargetSelection(rollResult, 'ranged')
        callIlarisHookAllWithGlobalMirror('Ilaris.postAngriff', rollResult, this)
    }

    async _schadenKlick() {
        if (callIlarisHookWithGlobalMirror('Ilaris.preSchaden', this) === false) return
        await this.manoeverAuswaehlen()
        await this.updateManoeverMods()
        let label = `Schaden (${this.item.name})`
        let formula = this.getDamageRollFormula()
        if (!formula) {
            ui?.notifications?.warn('Für diesen Angriff ist kein Schadenswurf hinterlegt.')
            return
        }

        // Use the new evaluation function for damage (no crit evaluation)
        const rollResult = await evaluate_roll_with_crit(
            formula,
            label,
            this.text_dm,
            null, // success_val
            1, // fumble_val not used since crit_eval is false
            false, // crit_eval
        )

        await postRollToChat(rollResult, this.speaker, this.rollmode)
        callIlarisHookAllWithGlobalMirror('Ilaris.postSchaden', rollResult, this)
    }

    /* -------------------------------------------- */
    /*  Maneuver Processing                         */
    /* -------------------------------------------- */

    /**
     * Parse maneuver selections from the dialog form.
     */
    async manoeverAuswaehlen() {
        let manoever = this.item.system.manoever

        // allgemeine optionen
        manoever.kbak.selected =
            this.element.querySelector(`#kbak-${this.dialogId}`)?.checked || false // Kombinierte Aktion
        manoever.gzkl.selected =
            this.element.querySelector(`#gzkl-${this.dialogId}`)?.value || false // Größenklasse
        manoever.bwng.selected =
            this.element.querySelector(`#bwng-${this.dialogId}`)?.value || false // Bewegung
        manoever.lcht.selected =
            this.element.querySelector(`#lcht-${this.dialogId}`)?.value || false // Lichtverhältnisse
        manoever.wttr.selected =
            this.element.querySelector(`#wttr-${this.dialogId}`)?.value || false // Wetter
        manoever.dckg.selected =
            this.element.querySelector(`#dckg-${this.dialogId}`)?.value || false // Deckung
        manoever.kgtl.selected =
            this.element.querySelector(`#kgtl-${this.dialogId}`)?.value || false // Kampfgetümmel
        manoever.fm_gzss.selected =
            this.element.querySelector(`#fm_gzss-${this.dialogId}`)?.checked || false // Reflexschuss
        this.banishmentAgainstSummoned =
            this.element.querySelector(`#banishment-${this.dialogId}`)?.checked || false

        manoever.mod.selected =
            this.element.querySelector(`#modifikator-${this.dialogId}`)?.value || false // Modifikator
        await super.manoeverAuswaehlen()
    }

    async updateManoeverMods() {
        let manoever = this.item.system.manoever

        let mod_at = 0
        let mod_vt = 0
        let mod_dm = 0
        let mod_energy = 0
        let text_at = ''
        let text_vt = ''
        let text_dm = ''
        let text_energy = ''
        let nodmg = { name: '', value: false }
        let trefferzone = 0
        let schaden = this.item.getTp()
        let fumble_val = 1
        let damageType = getWeaponDamageType(this.item)
        let trueDamage = false

        // Kombinierte Aktion kbak
        if (manoever.kbak.selected) {
            mod_at -= 4
            text_at = text_at.concat('Kombinierte Aktion\n')
        }
        //Größenklasse gzkl
        let gklasse = Number(manoever.gzkl.selected)
        if (gklasse == 0) mod_at += 8
        else if (gklasse == 1) mod_at += 4
        else if (gklasse == 3) mod_at -= 4
        else if (gklasse == 4) mod_at -= 8
        else if (gklasse == 5) mod_at -= 12
        text_at = text_at.concat(`Größenklasse: ${CONFIG.ILARIS.gzkl_choice[gklasse]}\n`)

        // Lichtverhältnisse
        let licht = Number(manoever.lcht.selected)
        let licht_angepasst = Number(manoever.lcht.angepasst)
        if (licht == 4) {
            mod_at -= 32
            text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]}: -32\n`)
        } else if (licht == 3) {
            if (licht_angepasst == 0) {
                mod_at -= 16
                text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]}: -16\n`)
            } else if (licht_angepasst == 1) {
                mod_at -= 8
                text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]} (Angepasst I): -8\n`)
            } else if (licht_angepasst == 2) {
                mod_at -= 4
                text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]} (Angepasst II): -4\n`)
            }
        } else if (licht == 2) {
            if (licht_angepasst == 0) {
                mod_at -= 8
                text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]}: -8\n`)
            } else if (licht_angepasst == 1) {
                mod_at -= 4
                text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]} (Angepasst I): -4\n`)
            } else if (licht_angepasst == 2) {
                text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]} (Angepasst II): 0\n`)
            }
        } else if (licht == 1) {
            if (licht_angepasst == 0) {
                mod_at -= 4
                text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]}: -4\n`)
            } else if (licht_angepasst == 1) {
                text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]} (Angepasst I): 0\n`)
            } else if (licht_angepasst == 2) {
                text_at = text_at.concat(`${CONFIG.ILARIS.lcht_choice[licht]} (Angepasst II): 0\n`)
            }
        }

        // Wetter wttr und Bewegung bwng
        let wetter = Number(manoever.wttr.selected)
        let bewegung = Number(manoever.bwng.selected)
        let reflexschuss = manoever.rflx
        if (reflexschuss) {
            let reflex_change = ''
            if (wetter > 0 || bewegung > 0) {
                if (wetter > bewegung) {
                    wetter -= 1
                    reflex_change = 'wetter'
                } else {
                    bewegung -= 1
                    reflex_change = 'bewegung'
                }
            }
            const modWeatherMove = 4 * (wetter + bewegung)
            mod_at -= modWeatherMove
            if (wetter > 0 && reflex_change != 'wetter') {
                text_at = text_at.concat(
                    `${CONFIG.ILARIS.wttr_choice[wetter]}: -${modWeatherMove}\n`,
                )
            } else if (reflex_change == 'wetter') {
                text_at = text_at.concat(
                    `${CONFIG.ILARIS.wttr_choice[wetter]} (Reflexschuss): -${modWeatherMove}\n`,
                )
            }
            if (bewegung > 0 && reflex_change != 'bewegung') {
                text_at = text_at.concat(
                    `${CONFIG.ILARIS.bwng_choice[bewegung]}: -${modWeatherMove}\n`,
                )
            } else if (reflex_change == 'bewegung') {
                text_at = text_at.concat(
                    `${CONFIG.ILARIS.bwng_choice[bewegung]} (Reflexschuss): -${modWeatherMove}\n`,
                )
            }
        } else {
            if (wetter > 0) {
                const modWeather = 4 * wetter
                mod_at -= modWeather
                text_at = text_at.concat(`${CONFIG.ILARIS.wttr_choice[wetter]}: -${modWeather}\n`)
            }
            if (bewegung > 0) {
                const modMove = 4 * bewegung
                mod_at -= modMove
                text_at = text_at.concat(`${CONFIG.ILARIS.bwng_choice[bewegung]}: -${modMove}\n`)
            }
        }

        // Deckung dckg
        let deckung = Number(manoever.dckg.selected)
        if (deckung < 0) {
            const modDckg = 4 * deckung
            mod_at += modDckg
            text_at = text_at.concat(
                `${CONFIG.ILARIS.label['dckg']}: ${CONFIG.ILARIS.dckg_choice[deckung]}: ${modDckg}\n`,
            )
        }
        // Kampfgetümmel kgtl
        let kampfgetuemmel = Number(manoever.kgtl.selected)
        if (kampfgetuemmel == 1) {
            fumble_val += 1
            text_at = text_at.concat(
                `${CONFIG.ILARIS.label['kgtl']}: ${CONFIG.ILARIS.kgtl_choice[kampfgetuemmel]}\n`,
            )
        }
        if (kampfgetuemmel == 2) {
            fumble_val += 3
            text_at = text_at.concat(
                `${CONFIG.ILARIS.label['kgtl']}: ${CONFIG.ILARIS.kgtl_choice[kampfgetuemmel]}\n`,
            )
        }

        // Collect all modifications from all maneuvers
        const allModifications = []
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
        ] = handleModifications(allModifications, {
            mod_at,
            mod_vt,
            mod_dm,
            mod_energy: null,
            text_at,
            text_vt,
            text_dm,
            text_energy: null,
            trefferzone,
            schaden,
            nodmg,
            damageType,
            trueDamage,
            context: this,
        })

        // Apply common damage logic (zero damage, trefferzone, modifikator)
        const updated = await this.applyCommonDamageLogic({
            nodmg,
            mod_dm,
            schaden,
            text_dm,
            trefferzone,
            mod_at,
            mod_vt,
            text_at,
            text_vt,
            damageType,
            trueDamage,
        })

        mod_dm = updated.mod_dm
        schaden = updated.schaden
        text_dm = updated.text_dm
        trefferzone = updated.trefferzone
        mod_at = updated.mod_at
        mod_vt = updated.mod_vt
        text_at = updated.text_at
        text_vt = updated.text_vt
        damageType = updated.damageType
        trueDamage = updated.trueDamage

        this.mod_at = mod_at
        this.mod_vt = mod_vt
        this.mod_dm = mod_dm
        this.text_at = text_at
        this.text_vt = text_vt
        this.text_dm = text_dm
        this.schaden = schaden
        this.fumble_val = fumble_val
        this.damageType = damageType
        this.trueDamage = trueDamage
    }
}
