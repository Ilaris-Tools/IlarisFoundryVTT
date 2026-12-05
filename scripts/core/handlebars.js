import { formatDiceFormula } from './utilities.js'
import * as settings from '../settings/index.js'
const loadTemplates = foundry.applications.handlebars.loadTemplates

export const initializeHandlebars = () => {
    registerHandlebarsHelpers()
    preloadHandlebarsTemplates()
    registerHandlebarsPartials()
}

/**
 * Loads and registers the shared pre-effect editor partials. The load is
 * fire-and-forget like the regular template preload; registration completes
 * before any item sheet renders.
 */
/**
 * Loads and registers the shared pre-effect editor partials.
 * Foundry's loadTemplates registers a template as a Handlebars partial under
 * the given id when the object form { id: path } is used (see
 * foundry.applications.handlebars.getTemplate). Fire-and-forget like the
 * regular template preload; registration completes before any item sheet renders.
 */
function registerHandlebarsPartials() {
    loadTemplates({
        'effect-wirkung': 'systems/Ilaris/scripts/items/templates/partials/effect-wirkung.hbs',
        'pre-effect-card': 'systems/Ilaris/scripts/items/templates/partials/pre-effect-card.hbs',
        'zone-editor': 'systems/Ilaris/scripts/items/templates/partials/zone-editor.hbs',
        'llm-pre-effect-review':
            'systems/Ilaris/scripts/items/templates/partials/llm-pre-effect-review.hbs',
        'systems/Ilaris/scripts/items/templates/partials/item-effect-applications.hbs':
            'systems/Ilaris/scripts/items/templates/partials/item-effect-applications.hbs',
        'sephrasto-parts': 'systems/Ilaris/scripts/importer/sephrasto-web/templates/parts.hbs',
        'sephrasto-rows': 'systems/Ilaris/scripts/importer/sephrasto-web/templates/group-rows.hbs',
    })
}

function preloadHandlebarsTemplates() {
    const templatePaths = [
        'systems/Ilaris/scripts/actors/templates/held/tabs/attribute.hbs',
        'systems/Ilaris/scripts/actors/templates/held/tabs/fertigkeiten.hbs',
        'systems/Ilaris/scripts/actors/templates/held/tabs/kampf.hbs',
        'systems/Ilaris/scripts/actors/templates/held/tabs/inventar.hbs',
        'systems/Ilaris/scripts/actors/templates/held/tabs/uebernatuerlich.hbs',
        'systems/Ilaris/scripts/actors/templates/held/tabs/notes.hbs',
        'systems/Ilaris/scripts/actors/templates/held/tabs/effekte.hbs',

        'systems/Ilaris/scripts/actors/templates/held/tabs/inventory/carrying.hbs',
        'systems/Ilaris/scripts/actors/templates/held/tabs/inventory/finances.hbs',
        'systems/Ilaris/scripts/actors/templates/held/tabs/inventory/handcart.hbs',
        'systems/Ilaris/scripts/actors/templates/held/tabs/inventory/supporting.hbs',

        'systems/Ilaris/scripts/items/templates/base_item_layout.hbs',

        'systems/Ilaris/scripts/core/templates/helpers/select_attribut.hbs',
        'systems/Ilaris/scripts/core/templates/helpers/select_fertigkeitsgruppe.hbs',
        'systems/Ilaris/scripts/core/templates/helpers/select_vorteilsgruppe.hbs',
        'systems/Ilaris/scripts/core/templates/helpers/select_trefferzone.hbs',
        'systems/Ilaris/scripts/effects/templates/effects-section.hbs',
        'systems/Ilaris/scripts/dice/templates/dreid20.hbs',
        'systems/Ilaris/scripts/skills/templates/chat/probenchat_profan.hbs',
    ]
    return loadTemplates(templatePaths)
}

function registerHandlebarsHelpers() {
    Handlebars.registerHelper('concat', function (...args) {
        args.pop() // drop the options object
        return args.join('')
    })

    Handlebars.registerHelper('hasItems', function (value) {
        if (Array.isArray(value)) return value.length > 0
        return Boolean(value && typeof value === 'object' && Object.keys(value).length > 0)
    })

    Handlebars.registerHelper('AttributeFertigkeit', function (attrArray) {
        const fertAttr = attrArray[0].concat('/', attrArray[1], '/', attrArray[2])
        return fertAttr
    })

    Handlebars.registerHelper('some', function (array, prop) {
        return array.some((item) => {
            if (prop === 'checked') return item.value
            return item.value && item.value !== '0'
        })
    })

    Handlebars.registerHelper('AttributeFertigkeit_from_data', function (attrArray) {
        // console.log(attrArray);
        const fertAttr = attrArray.attribut_0.concat(
            '/',
            attrArray.attribut_1,
            '/',
            attrArray.attribut_2,
        )
        return fertAttr
    })

    Handlebars.registerHelper('ProfanFertigkeitList', function (talente) {
        let fertigkeit_list = ''
        // console.log(talente);
        for (let [i, tal] of talente.entries()) {
            if (i == 0) {
                fertigkeit_list = tal.name
                // fertigkeit_list = tal.data.label;
            } else {
                fertigkeit_list = fertigkeit_list.concat(', ', tal.name)
                // fertigkeit_list = fertigkeit_list.concat(", ", tal.data.label);
            }
        }
        return fertigkeit_list
    })

    Handlebars.registerHelper('arrayToString', function (my_array, sep) {
        let my_list = ''
        for (let [i, part] of my_array.entries()) {
            if (i == 0) {
                // fertigkeit_list = tal.name;
                my_list = part
            } else {
                // fertigkeit_list = fertigkeit_list.concat(", ", tal.name);
                my_list = my_list.concat(sep, part)
            }
        }
        return my_list
    })

    Handlebars.registerHelper('waffeneigenschaften_string', function (waffe) {
        let my_list = ''
        // console.log(waffe);
        for (const [eig, val] of Object.entries(waffe.system.eigenschaften)) {
            // console.log(eig);
            if (val == true) {
                if (my_list.length == 0) {
                    my_list = CONFIG.ILARIS.label[eig]
                } else {
                    my_list = my_list.concat(', ', CONFIG.ILARIS.label[eig])
                }
            }
        }
        return my_list
    })

    Handlebars.registerHelper('waffe_ist_fernkampf', function (waffe) {
        return waffe.system.typ == 'Fern'
    })

    Handlebars.registerHelper('ist_nicht_leer', function (object) {
        return Object.keys(object).length > 0
    })

    Handlebars.registerHelper('translate_formula', function (formula) {
        if (formula) {
            return formula.replace(/[Ww]/g, 'd')
        }
        return null
    })

    // extract a number from a string like '16 Schritt'
    // Handlebars.registerHelper('get_number_from_string', function (string) {
    //     if (string) {
    //         return string.match(/\d+/)[0];
    //     }
    //     return null;
    // });

    Handlebars.registerHelper('get_label', function (eig) {
        // console.log(eig);
        return CONFIG.ILARIS.label[eig]
    })
    Handlebars.registerHelper('get_stat_short', function (eig) {
        // console.log(eig);
        if (CONFIG.ILARIS.stat_desc[eig]) {
            return CONFIG.ILARIS.stat_desc[eig].short
        } else {
            return eig
        }
    })
    Handlebars.registerHelper('ifIn', function (word, list) {
        return list.indexOf(word) > -1
    })

    Handlebars.registerHelper('ifEq', function (arg1, arg2) {
        return arg1 == arg2
    })

    Handlebars.registerHelper('isFiniteValue', function (arg1) {
        return Number.isFinite(arg1)
    })

    Handlebars.registerHelper('contains', function (arg1, arg2) {
        return arg1.includes(arg2)
    })

    //if arg1 greater then arg2
    Handlebars.registerHelper('ifGt', function (arg1, arg2) {
        if (Number.isInteger(+arg1) && Number.isInteger(+arg2)) {
            return arg1 > arg2
        }
    })

    Handlebars.registerHelper('sum', function (arg1, arg2) {
        return arg1 + arg2
    })

    Handlebars.registerHelper('isCaster', function (actor) {
        return (
            (actor.system.energien.asp.max ?? 0) +
                (actor.system.energien.gup.max ?? 0) +
                (actor.system.energien.kap.max ?? 0) >
            0
        )
    })

    Handlebars.registerHelper('modColor', function (arg1) {
        if (arg1 > 0) {
            return 'darkgreen'
        } else if (arg1 < 0) {
            return 'darkred'
        } else {
            return 'black'
        }
    })

    Handlebars.registerHelper('nonzero', function (arg1) {
        if (arg1 != 0) {
            return true
        } else {
            return false
        }
    })

    // Handlebars.registerHelper("get_kampfstile", function(data) {
    //     let kampfstile = ["ohne"];
    //     console.log(data);
    //     if (data.find(x => x.name.includes("Beidhändiger Kampf"))) kampfstile.push("bhk");
    //     if (data.find(x => x.name.includes("Kraftvoller Kampf"))) kampfstile.push("kvk");
    //     if (data.find(x => x.name.includes("Parierwaffenkampf"))) kampfstile.push("pwk");
    //     if (data.find(x => x.name.includes("Reiterkampf"))) kampfstile.push("rtk");
    //     if (data.find(x => x.name.includes("Schildkampf"))) kampfstile.push("shk");
    //     if (data.find(x => x.name.includes("Schneller Kampf"))) kampfstile.push("snk");
    //     console.log(kampfstile);
    //     return kampfstile;
    // });

    // Handlebars.registerHelper("TalentList", function (fertigkeit) {
    //     // console.log(attrArray);
    //     let talentlist = [];
    //     const fertAttr = attrArray.attribut_0.concat("/", attrArray.attribut_1, "/", attrArray.attribut_2);
    //     return fertAttr;
    // });

    // Handlebars.registerHelper("AlleMagieFertigkeiten", function (ev) {
    //     console.log("In AlleMagieFertigkeiten Handlebar");
    //     console.log(ev);
    //     console.log(ev.data.root.data.fertigkeit_array);
    //     // console.log(ev.data.root.Actor());
    //     // console.log(ev.data.root.item.Actor());
    //     // console.log(ev.data.root.entity.Actor());
    //     // console.log(ev.data.root.data.Actor());
    //     // console.log(ev.data.Actor());
    //     return ev.data.root.data.fertigkeit_array;
    // });

    Handlebars.registerHelper('aktivTalentView', function (fertigkeitObject) {
        const talentList = fertigkeitObject.talente
        let talentString = ''
        // for (const talent of Object.entries(talentList)) {
        for (const talent of Object.values(talentList)) {
            // if (talent[1].aktiv == true) {
            if (talent.aktiv == true) {
                if (talentString != '') {
                    talentString = talentString.concat(', ')
                }
                // talentString = talentString.concat(talent[1].label);
                talentString = talentString.concat(talent.label)
            }
        }
        return talentString
    })

    Handlebars.registerHelper('multMinusOne', function (numb) {
        return -1 * numb
    })

    Handlebars.registerHelper('range', function (start, end) {
        let result = []
        for (let i = start; i < end; i++) {
            result.push(i)
        }
        return result
    })

    Handlebars.registerHelper('add', function (a, b) {
        return a + b
    })

    /**
     * Check if a skill name is present in avoidTestSkillOptions groups.
     * Used by pre-effects.hbs to detect orphaned values.
     */
    Handlebars.registerHelper('isSkillInOptions', function (skillName, optionGroups) {
        if (!skillName || !optionGroups) return false
        for (const group of optionGroups) {
            if (group.skills?.some((s) => s.name === skillName)) return true
        }
        return false
    })

    /**
     * Check whether a talent is available for a selected profane skill.
     * Used by pre-effects.hbs to detect orphaned talent values.
     */
    Handlebars.registerHelper('isTalentInOptions', function (talentName, skillName, optionGroups) {
        if (!talentName || !skillName || !optionGroups) return false
        for (const group of optionGroups) {
            if (
                group.talents?.some(
                    (talent) => talent.name === talentName && talent.fertigkeit === skillName,
                )
            ) {
                return true
            }
        }
        return false
    })

    /**
     * Check if an attribute key is present in avoidTestAttributeOptions.
     * Used by pre-effects.hbs to detect orphaned values.
     */
    Handlebars.registerHelper('isAttrInOptions', function (attrKey, options) {
        if (!attrKey || !options) return false
        return options.some((opt) => opt.value === attrKey)
    })

    Handlebars.registerHelper('getButtonState', (index, wunden, erschoepfung) => {
        if (index < wunden) return 1
        if (index < wunden + erschoepfung) return 2
        return 0
    })

    /**
     * Handlebars helper to colorize probe values, highlighting positive values in green and negative values in red.
     * @param {string} probe - The probe string (e.g., "AT -2" or "AT -X, TP +X" or "PA +2, AT +2" or "AT -2-BE" or "TP +GS")
     * @returns {string} HTML string with colorized values
     */
    Handlebars.registerHelper('colorizeProbe', function (probe) {
        return probe.replace(/([+-][^\s,)]+)/g, (match) => {
            const color = match.startsWith('+') ? 'color: #006400;' : 'color: #8B0000;' // Dark green and dark red
            return `<span style="${color}">${match}</span>`
        })
    })

    /**
     * Get the correct probe display for a maneuver, accounting for special cases like Ruhige Hand
     * @param {Object} manoever - The maneuver object
     * @param {Object} item - The weapon item
     * @returns {string} The correct probe text to display
     */
    Handlebars.registerHelper('getManoeverProbe', function (manoever, item) {
        let probeText = manoever.system.probe

        // Special case for "Zielen" with "Ruhige Hand"
        if (manoever.name === 'Zielen' && item?.system?.manoever?.fm_zlen?.ruhige_hand) {
            // Replace +2 with +4 for Ruhige Hand
            probeText = probeText.replace(/FK \+2/, 'FK +4')
        }

        return probeText
    })

    /**
     * Handlebars helper to access game settings from templates
     * @param {string} settingKey - The setting key to retrieve
     * @returns {*} The setting value
     */
    Handlebars.registerHelper('gameSetting', function (settingKey) {
        return game.settings.get('Ilaris', settingKey)
    })

    /**
     * Handlebars helper to sort an object alphabetically by its keys
     * @param {Object} object - The object to sort
     * @returns {Array} Array of [key, value] pairs sorted alphabetically by key
     */
    Handlebars.registerHelper('sortAlphabetically', function (object) {
        if (!object || typeof object !== 'object') {
            return []
        }

        return Object.entries(object).sort(([keyA], [keyB]) => {
            return keyA.localeCompare(keyB)
        })
    })

    /**
     * Handlebars helper to check if an array includes a value
     * @param {Array} array - The array to check
     * @param {*} value - The value to look for
     * @returns {boolean} True if the array includes the value
     */
    Handlebars.registerHelper('includes', function (array, value) {
        if (!Array.isArray(array)) {
            return false
        }
        return array.includes(value)
    })

    /**
     * Handlebars helper to format Foundry dice notation into user-friendly German display
     * @param {string} diceFormula - The Foundry dice formula (e.g., "3d20dl1dh1", "2d20dl1", "1d20")
     * @returns {string} User-friendly German display (e.g., "3W20 (Median)", "2W20 (Schip)", "1W20")
     *
     * Conversion rules:
     * - 3d20dl1dh1 → 3W20 (Median) - drop lowest and highest = median
     * - 2d20dl1 → 2W20 (Schip) - drop lowest with 2 dice = schip
     * - 3d20dl2 → 3W20 (Schip) - drop 2 lowest with 3 dice = schip
     * - 4d20dl2dh1 → 4W20 (Median, Schip) - median + schip combined
     * - 1d20 → 1W20 - simple single die
     */
    Handlebars.registerHelper('formatDiceFormula', function (diceFormula) {
        return formatDiceFormula(diceFormula)
    })

    Handlebars.registerHelper('formatCritFumble', function (isCrit, isFumble) {
        const highlightFumbleCrits = game.settings.get(
            settings.ConfigureGameSettingsCategories.Ilaris,
            settings.IlarisGameSettingNames.realFumbleCrits,
        )
        const renameTriumphWithCrit = game.settings.get(
            settings.ConfigureGameSettingsCategories.Ilaris,
            settings.IlarisGameSettingNames.renameTriumphWithCrit,
        )

        var textResult = ''

        var config = isCrit
            ? {
                  style: highlightFumbleCrits
                      ? 'color:#18520b; font-size: larger;'
                      : 'color:#18520b;',
                  text: renameTriumphWithCrit ? 'Crit' : 'Triumph',
                  type: highlightFumbleCrits ? 'h2' : 'h3',
              }
            : isFumble
              ? {
                    style: highlightFumbleCrits
                        ? 'color:#aa0200; font-size: larger;'
                        : 'color:#aa0200;',
                    text: 'Patzer',
                    type: highlightFumbleCrits ? 'h2' : 'h3',
                }
              : {}

        if (isCrit || isFumble)
            textResult = `<${config.type}><strong style="${config.style}">${config.text}</strong></${config.type}>`

        return new Handlebars.SafeString(textResult)
    })
}
