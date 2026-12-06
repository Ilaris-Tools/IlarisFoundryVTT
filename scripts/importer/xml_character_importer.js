import {
    IlarisGameSettingNames,
    ConfigureGameSettingsCategories,
} from './../settings/configure-game-settings.model.js'
import { XmlCharacterImportDialogs } from './xml-character-import-dialogs.js'
import { currentRegistry, scopePackIds } from './sephrasto-web/rule-scope.js'
import {
    COMPENDIUM_SUPERNATURAL_FIELDS,
    XML_SUPERNATURAL_FIELDS,
} from '../items/supernatural-field-policy.js'
import { WeaponConverter } from './xml_rule_importer/converters/weapon-converter.js'
import { createHeldActorSystemDefaults } from './../actors/model-data/shared.js'

const LEGACY_TO_CANONICAL_ITEM_TYPE_MAP = {
    freiestalent: 'freiesTalent',
    freie_fertigkeit: 'freieFertigkeit',
    uebernatuerliche_fertigkeit: 'uebernatuerlicheFertigkeit',
    'abgeleiteter-wert': 'abgeleiteterWert',
}

const CANONICAL_TO_LEGACY_ITEM_TYPE_MAP = {
    freiesTalent: ['freiestalent'],
    freieFertigkeit: ['freie_fertigkeit'],
    uebernatuerlicheFertigkeit: ['uebernatuerliche_fertigkeit'],
    abgeleiteterWert: ['abgeleiteter-wert'],
}

/** Item types that carry Pre-Effekte and may inherit them from the system packs. */
const PRE_EFFECT_ITEM_TYPES = ['zauber', 'liturgie', 'anrufung']

/** Automation a spell gets from the compendium, never from a Sephrasto file. */
const AUTOMATION_FIELDS = COMPENDIUM_SUPERNATURAL_FIELDS.filter(
    (field) => !XML_SUPERNATURAL_FIELDS.includes(field),
)

/** Whether a value is what the data model holds when nobody set it. */
function isUnset(value) {
    if (value === undefined || value === null || value === false) return true
    if (Array.isArray(value)) return value.length === 0
    if (typeof value === 'object') {
        const keys = Object.keys(value)
        return keys.length === 0 || (keys.length === 1 && value.enabled === false)
    }
    return false
}

/** System packs whose Pre-Effekte a same-named house-rule item inherits. */
export const SYSTEM_PRE_EFFECT_PACKS = [
    'Ilaris.zauberspruche-und-rituale',
    'Ilaris.liturgien-und-mirakel',
    'Ilaris.zaubertricks-advanced',
]

/** Item types a sync replaces from the XML (everything that costs EP). */
const RULE_ITEM_TYPES = [
    'fertigkeit',
    'talent',
    'freieFertigkeit',
    'uebernatuerlicheFertigkeit',
    'zauber',
    'liturgie',
    'anrufung',
    'vorteil',
    'manoever',
    // Note: eigenheit is NOT included here - they are preserved and only replaced on exact duplicates
]

/** Item types the "Ausrüstung" part replaces from the XML. */
const EQUIPMENT_ITEM_TYPES = ['nahkampfwaffe', 'fernkampfwaffe', 'ruestung']

/** Play state an equipment replacement carries over to the same-named new item. */
const EQUIPMENT_STATE_FIELDS = ['hauptwaffe', 'nebenwaffe', 'aktiv', 'aufbewahrungs_ort']

/** Energies a held actor tracks in `system.abgeleitete`, keyed by their XML name. */
// `maximum` is derived by the system: bought, minus bound, plus what the
// effects of Vorteile such as Zauberer or Geweiht grant. It is never stored.
const ENERGY_FIELDS = {
    AsP: { purchased: 'asp_zugekauft', bound: 'gasp', current: 'asp_stern', maximum: 'asp' },
    KaP: { purchased: 'kap_zugekauft', bound: 'gkap', current: 'kap_stern', maximum: 'kap' },
    GuP: { purchased: 'gup_zugekauft', bound: 'ggup', current: 'gup_stern', maximum: 'gup' },
}

/**
 * Which parts of a character an update may touch.
 * `MANUAL_SYNC_PARTS` is what the manual "Sync Character with XML" has always done.
 */
export const NO_SYNC_PARTS = Object.freeze({
    werte: false,
    ausruestung: false,
    notizen: false,
    eigenheiten: false,
})
export const MANUAL_SYNC_PARTS = Object.freeze({ ...NO_SYNC_PARTS, werte: true, eigenheiten: true })

function createEmptyReport() {
    return { missing: [], inheritedPreEffects: [] }
}

/**
 * XML Character Importer for Ilaris System
 * Imports character data from external character creation tool XML files
 */
export class XmlCharacterImporter {
    constructor() {
        this.xmlParser = new DOMParser()
        this.weaponConverter = new WeaponConverter()
        /** Pack ids searched before the packs configured in the world settings. */
        this.packOrder = []
        /** What the last core run could not resolve or had to inherit. */
        this.report = createEmptyReport()
        this._packEntryCache = new Map()
    }

    expandItemTypeAliases(itemType) {
        const requestedTypes = Array.isArray(itemType) ? itemType : [itemType]
        const expandedTypes = new Set()

        for (const type of requestedTypes) {
            expandedTypes.add(type)

            const canonicalType = LEGACY_TO_CANONICAL_ITEM_TYPE_MAP[type] || type
            expandedTypes.add(canonicalType)

            const legacyAliases = CANONICAL_TO_LEGACY_ITEM_TYPE_MAP[canonicalType] || []
            for (const alias of legacyAliases) {
                expandedTypes.add(alias)
            }
        }

        return [...expandedTypes]
    }

    /**
     * Show a full-screen loading overlay with a spinner and message.
     * Removes any existing overlay first to avoid duplicates.
     * @param {string} message - Message displayed below the spinner
     */
    static _showProgress(message) {
        XmlCharacterImporter._hideProgress()
        const overlay = document.createElement('div')
        overlay.id = 'ilaris-import-progress'
        overlay.innerHTML = `
            <div class="ilaris-import-progress-content">
                <i class="fas fa-spinner fa-spin"></i>
                <span>${message}</span>
            </div>
        `
        document.body.appendChild(overlay)
    }

    /** Remove the loading overlay if present. */
    static _hideProgress() {
        document.getElementById('ilaris-import-progress')?.remove()
    }

    /**
     * Parse XML character file and create a new actor
     * @param {string} xmlContent - The XML content as a string
     * @param {string} fileName - The name of the uploaded file (for character name fallback)
     * @returns {Promise<Actor>} The created actor
     */
    async importCharacterFromXml(xmlContent, fileName = 'Imported Character') {
        try {
            const xmlDoc = this.xmlParser.parseFromString(xmlContent, 'text/xml')
            const characterData = this.parseCharacterXml(xmlDoc)

            // Analyse phase: search compendiums for every item — can take ~30s
            XmlCharacterImporter._showProgress('Analysiere Charakterdaten\u2026')
            let importAnalysis
            try {
                importAnalysis = await this.analyzeImportData(characterData)
            } finally {
                XmlCharacterImporter._hideProgress()
            }

            const confirmed = await XmlCharacterImportDialogs.showImportConfirmationDialog(
                characterData,
                fileName,
                importAnalysis,
            )
            if (!confirmed) {
                ui.notifications.info('Charakter-Import vom Benutzer abgebrochen.')
                return null
            }

            // Import phase: create actor and add all items
            XmlCharacterImporter._showProgress('Importiere Charakter\u2026')
            try {
                const { actor } = await this.createActorFromCharacterData(characterData, {
                    fileName,
                })
                ui.notifications.info(`Character "${actor.name}" imported successfully!`)
                return actor
            } finally {
                XmlCharacterImporter._hideProgress()
            }
        } catch (error) {
            XmlCharacterImporter._hideProgress()
            console.error('Error importing character from XML:', error)
            ui.notifications.error(`Error importing character: ${error.message}`)
            throw error
        }
    }

    /**
     * Update an existing actor with XML data
     * @param {Actor} actor - The existing actor to update
     * @param {string} xmlContent - The XML content as a string
     * @param {string} fileName - The name of the XML file being imported
     * @returns {Promise<Actor>} The updated actor
     */
    async updateActorFromXml(actor, xmlContent, fileName = 'XML file') {
        try {
            const xmlDoc = this.xmlParser.parseFromString(xmlContent, 'text/xml')
            const characterData = this.parseCharacterXml(xmlDoc)

            // Show confirmation dialog with details of what will be changed
            const confirmed = await XmlCharacterImportDialogs.showSyncConfirmationDialog(
                actor,
                characterData,
                fileName,
            )
            if (!confirmed) {
                ui.notifications.info('Charakter-Synchronisation vom Benutzer abgebrochen.')
                return actor
            }

            // Attributes, energies and every rule-derived item; inventory and notes stay.
            await this.applyCharacterDataToActor(actor, characterData, {
                parts: MANUAL_SYNC_PARTS,
            })
            await this._markManualSync(actor)

            ui.notifications.info(`Charakter "${actor.name}" erfolgreich synchronisiert!`)
            return actor
        } catch (error) {
            console.error('Error syncing character from XML:', error)
            ui.notifications.error(`Error syncing character: ${error.message}`)
            throw error
        }
    }

    /**
     * Parse character XML text into character data.
     * @param {string} xmlContent - The XML content as a string
     * @returns {Object} Character data object
     * @throws {Error} When the text is not a Sephrasto character
     */
    parseCharacterXmlString(xmlContent) {
        const xmlDoc = this.xmlParser.parseFromString(xmlContent, 'text/xml')
        if (xmlDoc.querySelector('parsererror') || !xmlDoc.querySelector('Charakter')) {
            throw new Error('Die Datei ist kein Sephrasto-Charakter.')
        }
        return this.parseCharacterXml(xmlDoc)
    }

    /**
     * Create an actor from parsed character data without showing any dialog.
     * @param {Object} characterData - Parsed character data
     * @param {Object} [options]
     * @param {string} [options.fileName] - Fallback for the actor name
     * @param {string|null} [options.folderId] - Actor folder to create the actor in
     * @param {string[]} [options.packOrder] - Pack ids searched before the configured packs
     * @param {Object|null} [options.flags] - Flags stored on the new actor
     * @param {boolean} [options.markAsImported] - Flag created items as XML imported
     * @returns {Promise<{actor: Actor, report: Object}>}
     */
    async createActorFromCharacterData(
        characterData,
        {
            fileName = 'Imported Character',
            folderId = null,
            packOrder = [],
            flags = null,
            markAsImported = false,
        } = {},
    ) {
        this.packOrder = packOrder
        this.report = createEmptyReport()
        const actorData = await this.createActorDataFromXml(characterData, fileName)
        if (folderId) actorData.folder = folderId
        if (flags) actorData.flags = flags
        const actor = await Actor.create(actorData)
        await this.addItemsToActor(actor, characterData, markAsImported)
        // A new character starts with full energy.
        await this.alignCurrentEnergies(actor, { fill: true })
        return { actor, report: this.report }
    }

    /**
     * Apply parsed character data to an existing actor without showing any dialog.
     * Play state (wounds, exhaustion, current Schicksalspunkte and current energy)
     * is never written; a current energy above its new maximum is lowered to it.
     * @param {Actor} actor - The actor to update
     * @param {Object} characterData - Parsed character data
     * @param {Object} [options]
     * @param {Object} [options.parts] - Which parts to touch, see `NO_SYNC_PARTS`
     * @param {string[]} [options.packOrder] - Pack ids searched before the configured packs
     * @returns {Promise<Object>} Report with `missing` and `inheritedPreEffects`
     */
    async applyCharacterDataToActor(
        actor,
        characterData,
        { parts = MANUAL_SYNC_PARTS, packOrder = [] } = {},
    ) {
        this.packOrder = packOrder
        this.report = createEmptyReport()
        const selected = { ...NO_SYNC_PARTS, ...parts }

        if (selected.werte) {
            const updates = await this.createActorUpdatesFromXml(characterData)
            await actor.update(updates)
            await this.syncAllCharacterItems(actor, characterData)
            await this.alignCurrentEnergies(actor)
        }
        if (selected.notizen && characterData.notes) {
            await actor.update({ 'system.notes': characterData.notes })
        }
        if (selected.eigenheiten) {
            await this.syncEigenheiten(actor, characterData, true)
        }
        if (selected.ausruestung) {
            await this.syncEquipment(actor, characterData)
        }
        return this.report
    }

    /**
     * Bring current AsP, KaP and GuP in line with their maximum, once the
     * actor has its Vorteile: the maximum is only known after the system has
     * applied their effects. Current energy is play state, so an update only
     * lowers a value that exceeds the new maximum.
     * @param {Actor} actor
     * @param {Object} [options]
     * @param {boolean} [options.fill] - Set the current value to the maximum (new character)
     */
    async alignCurrentEnergies(actor, { fill = false } = {}) {
        const derived = actor.system?.abgeleitete ?? {}
        const stored = actor._source?.system?.abgeleitete ?? derived
        const updates = {}
        for (const fields of Object.values(ENERGY_FIELDS)) {
            const maximum = Number(derived[fields.maximum])
            if (!Number.isFinite(maximum)) continue
            const limit = Math.max(0, maximum)
            const current = Number(stored[fields.current])
            const lower = Number.isFinite(current) && current > limit
            if (lower || (fill && current !== limit)) {
                updates[`system.abgeleitete.${fields.current}`] = limit
            }
        }
        if (Object.keys(updates).length > 0) await actor.update(updates)
    }

    /**
     * A manual XML sync makes a group-linked actor differ from what the last
     * group sync recorded. Clearing the stored change marker makes the next
     * group update list the character as changed and re-apply it.
     * @param {Actor} actor
     */
    async _markManualSync(actor) {
        const link = actor.flags?.ilaris?.sephrasto
        if (link?.quelle === 'gruppe' && link.aktualisiertAm) {
            await actor.update({ 'flags.ilaris.sephrasto.aktualisiertAm': null })
        }
    }

    /**
     * Parse the XML document and extract character data
     * @param {Document} xmlDoc - Parsed XML document
     * @returns {Object} Character data object
     */
    parseCharacterXml(xmlDoc) {
        const characterData = {
            name: '',
            attributes: {},
            skills: [],
            supernaturalSkills: [],
            talents: [],
            supernaturalTalents: [], // Add supernatural talents (zauber/liturgie)
            advantages: [],
            weapons: [],
            armors: [], // Add armors (Rüstungen)
            energies: {},
            experience: { total: 0, spent: 0 },
            description: {},
            eigenheiten: [], // Character quirks/traits
            notes: '',
            freeSkills: [], // Free skills (Freie Fertigkeiten)
        }

        // Extract basic character info
        const description = xmlDoc.querySelector('Beschreibung')
        if (description) {
            characterData.name = this.getTextContent(description, 'Name') || 'Unnamed Character'
            characterData.description.spezies = this.getTextContent(description, 'Spezies')
            characterData.description.status = this.getTextContent(description, 'Status')
            characterData.description.heimat = this.getTextContent(description, 'Heimat')
            characterData.description.kurzbeschreibung = this.getTextContent(
                description,
                'Kurzbeschreibung',
            )
            characterData.description.finanzen = this.getTextContent(description, 'Finanzen')

            // Extract eigenheiten (character quirks/traits)
            const eigenheitenNodes = description.querySelectorAll('Eigenheiten > Eigenheit')
            eigenheitenNodes.forEach((eigenheitNode) => {
                const eigenheitText = eigenheitNode.textContent.trim()
                if (eigenheitText) {
                    let name, text

                    // Check if the eigenheit has a name (contains ":")
                    const colonIndex = eigenheitText.indexOf(':')
                    if (colonIndex > 0) {
                        name = eigenheitText.substring(0, colonIndex).trim()
                        text = eigenheitText.substring(colonIndex + 1).trim()
                    } else {
                        // No colon, use first word as name and full text as content
                        const firstWord = eigenheitText.split(/\s+/)[0]
                        name = firstWord
                        text = eigenheitText
                    }

                    if (name && text) {
                        characterData.eigenheiten.push({ name, text })
                    }
                }
            })
        }

        // Extract attributes
        const attributeNodes = xmlDoc.querySelectorAll('Attribute > Attribut')
        attributeNodes.forEach((attr) => {
            const name = attr.getAttribute('name')
            const value = parseInt(attr.getAttribute('wert')) || 0
            if (name) {
                characterData.attributes[name] = value
            }
        })

        // Extract energies (AsP, KaP, etc.)
        const energyNodes = xmlDoc.querySelectorAll('Energien > Energie')
        energyNodes.forEach((energy) => {
            const name = energy.getAttribute('name')
            const value = parseInt(energy.getAttribute('wert')) || 0
            const bound = parseInt(energy.getAttribute('gebunden')) || 0
            if (name) {
                characterData.energies[name] = { value, bound }
            }
        })

        // Extract skills
        const skillNodes = xmlDoc.querySelectorAll('Fertigkeiten > Fertigkeit')
        skillNodes.forEach((skill) => {
            const name = skill.getAttribute('name')
            const value = parseInt(skill.getAttribute('wert')) || 0
            if (name) {
                characterData.skills.push({ name, value })
            }
        })

        // Extract free skills (Freie Fertigkeiten)
        const freeSkillNodes = xmlDoc.querySelectorAll('FreieFertigkeiten > FreieFertigkeit')
        freeSkillNodes.forEach((freeSkill) => {
            const name = freeSkill.getAttribute('name')
            const value = parseInt(freeSkill.getAttribute('wert')) || 0
            if (name) {
                characterData.freeSkills.push({ name, value })
            }
        })

        // Extract talents - determine type during XML parsing
        const talentNodes = xmlDoc.querySelectorAll('Talente > Talent')
        talentNodes.forEach((talent) => {
            const name = talent.getAttribute('name')
            if (name) {
                // Add to both arrays for now - we'll determine type during processing
                characterData.talents.push({ name })
                characterData.supernaturalTalents.push({ name })
            }
        })

        // Filter supernatural skills - only include those with positive values
        // The required skills will be determined when we match supernatural talents
        const supernaturalSkillNodes = xmlDoc.querySelectorAll(
            'ÜbernatürlicheFertigkeiten > ÜbernatürlicheFertigkeit',
        )
        supernaturalSkillNodes.forEach((skill) => {
            const name = skill.getAttribute('name')
            const value = parseInt(skill.getAttribute('wert')) || 0

            if (name && value > 0) {
                characterData.supernaturalSkills.push({ name, value })
            }
        })

        // Extract advantages
        const advantageNodes = xmlDoc.querySelectorAll('Vorteile > Vorteil')
        advantageNodes.forEach((advantage) => {
            const name = advantage.getAttribute('name')
            if (name) {
                characterData.advantages.push({ name })
            }
        })

        // Extract weapons - store XML elements for later conversion
        const weaponNodes = xmlDoc.querySelectorAll('Objekte > Waffen > Waffe')
        weaponNodes.forEach((weaponElement) => {
            const name = weaponElement.getAttribute('name')
            if (name && name.trim()) {
                // Store the element itself for conversion by WeaponConverter
                characterData.weapons.push(weaponElement)
            }
        })

        // Extract armors
        const armorNodes = xmlDoc.querySelectorAll('Objekte > Rüstungen > Rüstung')
        armorNodes.forEach((armor) => {
            const name = armor.getAttribute('name')
            if (name && name.trim()) {
                // Parse RS values from slash-separated format: "3/3/3/3/3/3"
                // Format: beine/larm/rarm/bauch/brust/kopf
                const rsString = armor.getAttribute('rs') || '0/0/0/0/0/0'
                const rsValues = rsString.split('/').map((val) => parseInt(val.trim()) || 0)

                // Ensure we have exactly 6 values, pad with zeros if necessary
                while (rsValues.length < 6) {
                    rsValues.push(0)
                }

                const armorData = {
                    name,
                    rs_beine: rsValues[0],
                    rs_larm: rsValues[1],
                    rs_rarm: rsValues[2],
                    rs_bauch: rsValues[3],
                    rs_brust: rsValues[4],
                    rs_kopf: rsValues[5],
                    be: parseInt(armor.getAttribute('be')) || 0,
                }
                characterData.armors.push(armorData)
            }
        })

        // Extract experience
        const experienceNode = xmlDoc.querySelector('Erfahrung')
        if (experienceNode) {
            characterData.experience.total =
                parseInt(this.getTextContent(experienceNode, 'Gesamt')) || 0
            characterData.experience.spent =
                parseInt(this.getTextContent(experienceNode, 'Ausgegeben')) || 0
        }

        // Extract notes
        const notesNode = xmlDoc.querySelector('Notiz')
        if (notesNode) {
            characterData.notes = notesNode.textContent || ''
        }

        console.debug('Parsed character data:', characterData)
        return characterData
    }

    /**
     * Helper method to get text content from XML elements
     * @param {Element} parent - Parent element
     * @param {string} tagName - Tag name to search for
     * @returns {string} Text content or empty string
     */
    getTextContent(parent, tagName) {
        const element = parent.querySelector(tagName)
        return element ? element.textContent.trim() : ''
    }

    /**
     * Create Foundry actor data from parsed XML character data.
     * All schema fields from HeldActorDataModel (model-data/held.js) are provided
     * explicitly with their defaults. Actor.create() only persists what is passed —
     * TypeDataModel defaults are in-memory only and are not written to the database.
     * @param {Object} characterData - Parsed character data
     * @param {string} fileName - Fallback name
     * @returns {Object} Actor data for Foundry
     */
    async createActorDataFromXml(characterData, fileName) {
        // Start from schema-aligned defaults (see shared.js) and apply XML overrides.
        const system = createHeldActorSystemDefaults()

        // notes from XML
        system.notes = characterData.notes || ''

        // Attributes: wert from XML, pw/kampfPw stay at 0
        for (const key of ['CH', 'FF', 'GE', 'IN', 'KK', 'KL', 'KO', 'MU']) {
            system.attribute[key].wert = characterData.attributes[key] || 0
        }

        // AsP / KaP / GuP: held actors track these via abgeleitete, not the energien schema.
        // The current value is set once the actor has its Vorteile, see `alignCurrentEnergies`.
        for (const [xmlName, fields] of Object.entries(ENERGY_FIELDS)) {
            const energy = characterData.energies[xmlName]
            system.abgeleitete[fields.purchased] = energy?.value ?? 0
            system.abgeleitete[fields.bound] = energy?.bound ?? 0
        }

        return {
            name: characterData.name || fileName.replace(/\.[^/.]+$/, ''),
            type: 'held',
            system,
        }
    }

    /**
     * Create update data for an existing actor from XML character data.
     * Follows the same model-data conventions as createActorDataFromXml:
     * only XML-sourced fields are passed; pw/kampfPw are left to the system.
     * Energy abgeleitete fields are explicitly reset to 0 so that removing
     * AsP/KaP from the XML correctly clears the actor (actor.update() deep-merges,
     * so fields not listed here would otherwise be left unchanged).
     * @param {Object} characterData - Parsed character data
     * @returns {Object} Update data for Foundry
     */
    async createActorUpdatesFromXml(characterData) {
        // Explicitly reset XML-sourced energy fields to 0 before applying XML values,
        // so a character who lost magic ends up with 0 — not their old value.
        const system = {
            attribute: {},
            abgeleitete: {},
            // notes intentionally omitted — preserve manual entries on sync
        }

        // Attributes: only wert from XML — pw and kampfPw are computed, not imported.
        for (const key of ['CH', 'FF', 'GE', 'IN', 'KK', 'KL', 'KO', 'MU']) {
            system.attribute[key] = { wert: characterData.attributes[key] || 0 }
        }

        // AsP / KaP / GuP: held actors track these via abgeleitete, not the energien schema.
        // Only the maximum's inputs are written. The current value (`*_stern`) is play
        // state; `alignCurrentEnergies` lowers it once the new maximum is known.
        for (const [xmlName, fields] of Object.entries(ENERGY_FIELDS)) {
            const energy = characterData.energies[xmlName]
            system.abgeleitete[fields.purchased] = energy?.value ?? 0
            system.abgeleitete[fields.bound] = energy?.bound ?? 0
        }

        const updates = { name: characterData.name, system }
        console.debug('Actor update data:', updates)
        return updates
    }

    /**
     * Sync all character items with XML data (removes character items, preserves inventory)
     * @param {Actor} actor - The actor to update
     * @param {Object} characterData - Parsed character data
     */
    async syncAllCharacterItems(actor, characterData) {
        // Resolve the new items first, so a failing compendium lookup cannot leave
        // the actor without its old items.
        const itemsToCreate = await this.buildRuleItems(characterData, true)

        // Remove every rule-derived item; inventory, equipment and Eigenheiten stay.
        const itemsToDelete = actor.items
            .filter((item) => RULE_ITEM_TYPES.includes(item.type))
            .map((item) => item.id)

        console.debug(
            `Sync: Removing ${itemsToDelete.length} character items, preserving ${
                actor.items.length - itemsToDelete.length
            } other items`,
        )

        if (itemsToDelete.length > 0) {
            await actor.deleteEmbeddedDocuments('Item', itemsToDelete)
        }
        if (itemsToCreate.length > 0) {
            await actor.createEmbeddedDocuments('Item', itemsToCreate)
        }
    }

    /**
     * Add or replace Eigenheiten from the XML. Only exact duplicates (same name
     * and text) are replaced; other existing Eigenheiten stay.
     * @param {Actor} actor - The actor to update
     * @param {Object} characterData - Parsed character data
     * @param {boolean} markAsImported - Whether to flag items as XML imported
     */
    async syncEigenheiten(actor, characterData, markAsImported = false) {
        const { itemsToCreate, eigenheitenToDelete } = this.buildEigenheitItems(
            actor,
            characterData,
            markAsImported,
        )
        if (eigenheitenToDelete.length > 0) {
            await actor.deleteEmbeddedDocuments('Item', eigenheitenToDelete)
        }
        if (itemsToCreate.length > 0) {
            await actor.createEmbeddedDocuments('Item', itemsToCreate)
        }
    }

    /**
     * Replace weapons and armour with those from the XML. Replaced are items an
     * earlier import flagged and items named like an incoming one; anything else
     * (manually added equipment, every `gegenstand`) stays. A replaced item hands
     * its equipped state to the same-named new item.
     * @param {Actor} actor - The actor to update
     * @param {Object} characterData - Parsed character data
     */
    async syncEquipment(actor, characterData) {
        const itemsToCreate = await this.buildEquipmentItems(characterData, true)
        const incoming = new Set(itemsToCreate.map((item) => `${item.type}:${item.name}`))
        const replaced = actor.items.filter(
            (item) =>
                EQUIPMENT_ITEM_TYPES.includes(item.type) &&
                (item.flags?.ilaris?.xmlImported || incoming.has(`${item.type}:${item.name}`)),
        )

        for (const itemData of itemsToCreate) {
            const previous = replaced.find(
                (item) => item.type === itemData.type && item.name === itemData.name,
            )
            if (!previous) continue
            for (const field of EQUIPMENT_STATE_FIELDS) {
                if (previous.system?.[field] !== undefined) {
                    itemData.system[field] = previous.system[field]
                }
            }
        }

        if (replaced.length > 0) {
            await actor.deleteEmbeddedDocuments(
                'Item',
                replaced.map((item) => item.id),
            )
        }
        if (itemsToCreate.length > 0) {
            await actor.createEmbeddedDocuments('Item', itemsToCreate)
        }
    }

    /**
     * Add items (skills, talents, advantages) to the actor
     * @param {Actor} actor - The created actor
     * @param {Object} characterData - Parsed character data
     * @param {boolean} markAsImported - Whether to flag items as XML imported
     * @param {boolean} skipInventoryItems - Whether to skip weapons and armor (for sync operations)
     */
    async addItemsToActor(
        actor,
        characterData,
        markAsImported = false,
        skipInventoryItems = false,
    ) {
        const itemsToCreate = await this.buildRuleItems(characterData, markAsImported)
        if (!skipInventoryItems) {
            itemsToCreate.push(...(await this.buildEquipmentItems(characterData, markAsImported)))
        }
        const eigenheiten = this.buildEigenheitItems(actor, characterData, markAsImported)
        itemsToCreate.push(...eigenheiten.itemsToCreate)

        // Delete duplicate eigenheiten before creating new ones
        if (eigenheiten.eigenheitenToDelete.length > 0) {
            await actor.deleteEmbeddedDocuments('Item', eigenheiten.eigenheitenToDelete)
            console.debug(`Deleted ${eigenheiten.eigenheitenToDelete.length} duplicate eigenheiten`)
        }

        // Create all items at once
        if (itemsToCreate.length > 0) {
            await actor.createEmbeddedDocuments('Item', itemsToCreate)
        }
    }

    /**
     * Build every rule-derived item (skills, talents, spells, advantages) of a character.
     * @param {Object} characterData - Parsed character data
     * @param {boolean} markAsImported - Whether to flag items as XML imported
     * @returns {Promise<Object[]>} Item data ready for `createEmbeddedDocuments`
     */
    async buildRuleItems(characterData, markAsImported = false) {
        const itemsToCreate = []
        const flagItem = (data) => {
            if (markAsImported) data.flags = { ilaris: { xmlImported: true } }
        }

        // Process skills
        for (const skill of characterData.skills) {
            const foundSkill = await this.findItemInCompendium(skill.name, 'fertigkeit')
            if (foundSkill) {
                const skillData = foundSkill.toObject()
                skillData.system.fw = skill.value
                skillData.system.basis = 0 // Reset basis value from XML
                flagItem(skillData)
                itemsToCreate.push(skillData)
            } else {
                // Try to create a custom skill if not found
                console.warn(`Skill not found in compendium: ${skill.name}, creating custom skill`)
                this.report.missing.push({ name: skill.name, type: 'fertigkeit' })
                const customSkill = {
                    name: skill.name,
                    type: 'fertigkeit',
                    system: {
                        fw: skill.value,
                        basis: 0,
                        pw: 0,
                        attribut_0: 'CH',
                        attribut_1: 'CH',
                        attribut_2: 'CH',
                        gruppe: -1,
                        text: 'Imported from XML',
                    },
                }
                flagItem(customSkill)
                itemsToCreate.push(customSkill)
            }
        }

        // Process free skills (Freie Fertigkeiten)
        // These do not exist in compendiums, so we always create them directly
        for (const freeSkill of characterData.freeSkills) {
            const freeSkillData = {
                name: freeSkill.name,
                type: 'freieFertigkeit',
                system: {
                    stufe: freeSkill.value,
                    gruppe: '1',
                },
            }
            flagItem(freeSkillData)
            itemsToCreate.push(freeSkillData)
        }

        // First pass: Process supernatural talents (zauber and liturgie) and collect required supernatural skills
        const requiredSupernaturalSkills = new Set()
        const processedTalents = new Set()

        for (const supernaturalTalent of characterData.supernaturalTalents) {
            // Check if this talent is a supernatural talent (zauber, liturgie or anrufung)
            const foundSpell = await this.findItemInCompendium(supernaturalTalent.name, [
                'zauber',
                'liturgie',
                'anrufung',
            ])
            if (foundSpell) {
                const talentData = foundSpell.toObject()
                await this.inheritPreEffects(talentData, foundSpell.pack)
                flagItem(talentData)
                itemsToCreate.push(talentData)
                processedTalents.add(supernaturalTalent.name)

                // Extract required supernatural skills from the talent's fertigkeiten property
                if (talentData.system && talentData.system.fertigkeiten) {
                    const skillNames = talentData.system.fertigkeiten
                        .split(',')
                        .map((name) => name.trim())
                    skillNames.forEach((skillName) => {
                        if (skillName) {
                            requiredSupernaturalSkills.add(skillName)
                        }
                    })
                }
            }
        }

        // Second pass: Process regular talents (but skip those already processed as supernatural talents)
        for (const talent of characterData.talents) {
            if (processedTalents.has(talent.name)) {
                continue // Skip talents already processed as supernatural talents
            }

            const foundTalent = await this.findItemInCompendium(talent.name, 'talent')
            if (foundTalent) {
                const talentData = foundTalent.toObject()
                flagItem(talentData)
                itemsToCreate.push(talentData)
            } else {
                console.warn(`Talent not found in compendium: ${talent.name}`)
                this.report.missing.push({ name: talent.name, type: 'talent' })
            }
        }

        // Process advantages
        for (const advantage of characterData.advantages) {
            const foundAdvantage = await this.findItemInCompendium(advantage.name, 'vorteil')
            if (foundAdvantage) {
                const advantageData = foundAdvantage.toObject()
                flagItem(advantageData)
                itemsToCreate.push(advantageData)
            } else {
                console.warn(`Advantage not found in compendium: ${advantage.name}`)
                this.report.missing.push({ name: advantage.name, type: 'vorteil' })
            }
        }

        // Process supernatural skills (Übernatürliche Fertigkeiten) - only those required by supernatural talents
        for (const supernaturalSkill of characterData.supernaturalSkills) {
            // Only include supernatural skills that are required by supernatural talents
            if (!requiredSupernaturalSkills.has(supernaturalSkill.name)) {
                console.debug(
                    `Skipping supernatural skill ${supernaturalSkill.name} - not required by any supernatural talent`,
                )
                continue
            }

            const foundSkill = await this.findItemInCompendium(
                supernaturalSkill.name,
                'uebernatuerlicheFertigkeit',
            )
            if (foundSkill) {
                const skillData = foundSkill.toObject()
                skillData.system.fw = supernaturalSkill.value
                skillData.system.basis = 0 // Reset basis value from XML
                flagItem(skillData)
                itemsToCreate.push(skillData)
            } else {
                // Try to create a custom supernatural skill if not found
                console.warn(
                    `Supernatural skill not found in compendium: ${supernaturalSkill.name}, creating custom skill`,
                )
                this.report.missing.push({
                    name: supernaturalSkill.name,
                    type: 'uebernatuerlicheFertigkeit',
                })
                const customSkill = {
                    name: supernaturalSkill.name,
                    type: 'uebernatuerlicheFertigkeit',
                    system: {
                        fw: supernaturalSkill.value,
                        basis: 0,
                        pw: 0,
                        attribut_0: 'CH',
                        attribut_1: 'CH',
                        attribut_2: 'CH',
                        gruppe: -1,
                        text: 'Imported from XML',
                        voraussetzung: '',
                    },
                }
                flagItem(customSkill)
                itemsToCreate.push(customSkill)
            }
        }

        return itemsToCreate
    }

    /**
     * Build the weapons and armour of a character from the XML.
     * @param {Object} characterData - Parsed character data
     * @param {boolean} markAsImported - Whether to flag items as XML imported
     * @returns {Promise<Object[]>} Item data ready for `createEmbeddedDocuments`
     */
    async buildEquipmentItems(characterData, markAsImported = false) {
        const itemsToCreate = []
        const flagItem = (data) => {
            if (markAsImported) data.flags = { ilaris: { xmlImported: true } }
        }

        // Weapons are converted from the XML; fertigkeit and talent come from the compendium.
        {
            for (const weaponElement of characterData.weapons) {
                // Use WeaponConverter to convert XML element to Foundry item
                const weaponData = this.weaponConverter.convertWaffe(weaponElement)
                const weaponBaseName = weaponElement.getAttribute('id')

                const compendiumWeapon = await this.findItemInCompendium(weaponBaseName, [
                    'nahkampfwaffe',
                    'fernkampfwaffe',
                ])

                if (compendiumWeapon) {
                    weaponData.system.fertigkeit = compendiumWeapon.system.fertigkeit
                    weaponData.system.talent = compendiumWeapon.system.talent
                }
                flagItem(weaponData)
                itemsToCreate.push(weaponData)
            }
        }

        // Armors are created directly from XML data, not looked up in compendium
        {
            for (const armor of characterData.armors) {
                if (armor.name) {
                    // Calculate sum of all body part RS values
                    const sumRs =
                        armor.rs_beine +
                        armor.rs_larm +
                        armor.rs_rarm +
                        armor.rs_bauch +
                        armor.rs_brust +
                        armor.rs_kopf

                    // Calculate average RS (sum divided by 6, rounded up)
                    const averageRs = Math.ceil(sumRs / 6)

                    // Create armor item directly from XML data
                    const armorData = {
                        name: armor.name,
                        type: 'ruestung',
                        system: {
                            haerte: 0,
                            beschaedigung: 0,
                            aufbewahrungs_ort: 'mitführend',
                            bewahrt_auf: [],
                            gewicht_summe: 0,
                            gewicht: 0,
                            preis: 0,
                            rs: averageRs,
                            be: armor.be || 0,
                            rs_beine: armor.rs_beine,
                            rs_larm: armor.rs_larm,
                            rs_rarm: armor.rs_rarm,
                            rs_bauch: armor.rs_bauch,
                            rs_brust: armor.rs_brust,
                            rs_kopf: armor.rs_kopf,
                            aktiv: false,
                            text: '',
                        },
                    }

                    flagItem(armorData)

                    itemsToCreate.push(armorData)
                    console.debug(`Created armor from XML: ${armor.name}`)
                }
            }
        }

        return itemsToCreate
    }

    /**
     * Build the Eigenheiten of a character with duplicate detection.
     * @param {Actor} actor - The actor whose existing Eigenheiten are compared
     * @param {Object} characterData - Parsed character data
     * @param {boolean} markAsImported - Whether to flag items as XML imported
     * @returns {{itemsToCreate: Object[], eigenheitenToDelete: string[]}}
     */
    buildEigenheitItems(actor, characterData, markAsImported = false) {
        const itemsToCreate = []
        const eigenheitenToDelete = []

        for (const eigenheit of characterData.eigenheiten) {
            // Normalize text for comparison (remove newlines, extra spaces)
            const normalizedImportText = eigenheit.text.replace(/\s+/g, ' ').trim()

            // Check for existing eigenheiten with same name and text
            const existingEigenheit = actor.items.find(
                (item) =>
                    item.type === 'eigenheit' &&
                    item.name === eigenheit.name &&
                    item.system.text &&
                    item.system.text.replace(/\s+/g, ' ').trim() === normalizedImportText,
            )

            if (existingEigenheit) {
                // Mark existing eigenheit for deletion (will be replaced)
                eigenheitenToDelete.push(existingEigenheit.id)
                console.debug(
                    `Found duplicate eigenheit "${eigenheit.name}", will replace existing one`,
                )
            }

            // Create new eigenheit item
            const eigenheitData = {
                name: eigenheit.name,
                type: 'eigenheit',
                system: {
                    text: eigenheit.text,
                },
            }

            if (markAsImported) eigenheitData.flags = { ilaris: { xmlImported: true } }

            itemsToCreate.push(eigenheitData)
        }

        return { itemsToCreate, eigenheitenToDelete }
    }

    /**
     * Find an item in the compendiums by name and type.
     * Searches the given pack order first (a linked character's own rule set),
     * then the compendiums configured in the world settings for the item type.
     * Within that order the first pack that has the item wins; an exact name
     * match beats a case-insensitive one.
     * @param {string} itemName - Name of the item to find
     * @param {string|Array} itemType - Type(s) of the item
     * @param {string[]} [packOrder] - Pack ids searched before the configured packs
     * @returns {Promise<Item|null>} Found item or null
     */
    async findItemInCompendium(itemName, itemType, packOrder = this.packOrder) {
        const typesToSearch = this.expandItemTypeAliases(itemType)

        // Map item types to their corresponding pack settings
        const typeToSettingMap = {
            fertigkeit: IlarisGameSettingNames.fertigkeitenPacks,
            talent: IlarisGameSettingNames.talentePacks,
            zauber: IlarisGameSettingNames.talentePacks, // Supernatural talents use talentePacks
            liturgie: IlarisGameSettingNames.talentePacks, // Liturgies also use talentePacks
            anrufung: IlarisGameSettingNames.talentePacks,
            vorteil: IlarisGameSettingNames.vorteilePacks,
            uebernatuerlicheFertigkeit: IlarisGameSettingNames.fertigkeitenPacks,
            nahkampfwaffe: IlarisGameSettingNames.waffenPacks,
            fernkampfwaffe: IlarisGameSettingNames.waffenPacks,
            // Creature attacks and traits refer to these by name
            manoever: IlarisGameSettingNames.manoeverPacks,
            waffeneigenschaft: IlarisGameSettingNames.waffeneigenschaftenPacks,
        }

        // An entry without a name (a weapon without `id` in a very old file) resolves to nothing.
        if (typeof itemName !== 'string' || !itemName) return null

        // The character's own rule set first, then the configured compendiums.
        // Among those, the compendiums of house rules a group import brought
        // come last, wherever the settings list them: they only answer for a
        // name no other compendium knows, so that a character outside such a
        // group resolves as it did before the house rules arrived.
        const configuredPackIds = []
        for (const type of typesToSearch) {
            const canonicalType = LEGACY_TO_CANONICAL_ITEM_TYPE_MAP[type] || type
            const settingName = typeToSettingMap[canonicalType]
            if (settingName) {
                try {
                    const packsJson = game.settings.get(
                        ConfigureGameSettingsCategories.Ilaris,
                        settingName,
                    )
                    configuredPackIds.push(...JSON.parse(packsJson))
                } catch (error) {
                    console.warn(`Error loading setting ${settingName}:`, error)
                }
            }
        }

        const { shared, own, foreign } = scopePackIds(configuredPackIds, currentRegistry())
        const packIds = [...new Set([...(packOrder ?? []), ...shared, ...own, ...foreign])]
        if (packIds.length === 0) {
            console.warn(`No compendiums configured for item types: ${typesToSearch.join(', ')}`)
            return null
        }

        return this._findInPacks(packIds, itemName, typesToSearch)
    }

    /**
     * Look an item up by name and type in the given packs, in order.
     * @param {string[]} packIds - Pack ids in search order
     * @param {string} itemName - Name of the item to find
     * @param {string[]} types - Accepted item types
     * @returns {Promise<Item|null>} Found item or null
     */
    async _findInPacks(packIds, itemName, types) {
        const lowerName = itemName.toLowerCase()
        for (const packId of packIds) {
            const entries = await this._getPackEntries(packId)
            if (!entries) continue

            const candidates = entries.get(lowerName)?.filter((entry) => types.includes(entry.type))
            if (!candidates?.length) continue

            // Exact match first, then case-insensitive
            const entry =
                candidates.find((candidate) => candidate.name === itemName) ?? candidates[0]
            try {
                const item = await game.packs.get(packId).getDocument(entry._id)
                if (item) {
                    console.debug(`Found item "${itemName}" in compendium "${packId}"`)
                    return item
                }
            } catch (error) {
                console.warn(`Error loading "${itemName}" from compendium ${packId}:`, error)
            }
        }
        return null
    }

    /**
     * Index entries of one pack grouped by lower-cased name, loaded once per importer.
     * @param {string} packId - Pack id
     * @returns {Promise<Map<string, Object[]>|null>} Null for a missing, empty or non-Item pack
     */
    async _getPackEntries(packId) {
        if (this._packEntryCache.has(packId)) return this._packEntryCache.get(packId)

        let entries = null
        const pack = game.packs.get(packId)
        if (!pack) {
            console.warn(`Configured compendium not found: ${packId}`)
        } else if (pack.documentName === 'Item') {
            try {
                await pack.getIndex()
                entries = new Map()
                for (const indexEntry of pack.index.values()) {
                    const key = indexEntry.name.toLowerCase()
                    if (!entries.has(key)) entries.set(key, [])
                    entries.get(key).push(indexEntry)
                }
                if (entries.size === 0) entries = null
            } catch (error) {
                console.warn(`Could not load compendium ${packId}:`, error)
            }
        }
        this._packEntryCache.set(packId, entries)
        return entries
    }

    /**
     * Give a spell, liturgy or invocation from a house-rule compendium the
     * automation of the same-named item in the system packs, field by field
     * where it has none of its own: Pre-Effekte, magic resistance, ballistic
     * attack, concentration, zone and spell modifications. The rule importer
     * creates none of these, so a house rule that changes a spell's text would
     * otherwise take its automation away. Text and values stay those of the
     * resolved item; a field a game master filled in in the house-rule
     * compendium is kept.
     * @param {Object} itemData - Item data about to be created on an actor
     * @param {string|null} sourcePackId - Pack the item was resolved from
     * @returns {Promise<boolean>} Whether anything was inherited
     */
    async inheritPreEffects(itemData, sourcePackId = null) {
        if (!PRE_EFFECT_ITEM_TYPES.includes(itemData.type)) return false
        if (SYSTEM_PRE_EFFECT_PACKS.includes(sourcePackId)) return false

        itemData.system ??= {}
        const missing = AUTOMATION_FIELDS.filter((field) => isUnset(itemData.system[field]))
        if (missing.length === 0) return false

        const systemItem = await this._findInPacks(SYSTEM_PRE_EFFECT_PACKS, itemData.name, [
            itemData.type,
        ])
        const system = systemItem?.toObject().system
        if (!system) return false
        const inherited = missing.filter((field) => !isUnset(system[field]))
        if (inherited.length === 0) return false

        for (const field of inherited) {
            itemData.system[field] = foundry.utils.deepClone(system[field])
        }
        this.report.inheritedPreEffects.push(itemData.name)
        return true
    }

    /**
     * Get configured compendium packs for display
     * @returns {Object} Pack information organized by category
     */
    getConfiguredPacks() {
        const packInfo = {
            skills: [],
            talents: [],
            advantages: [],
        }

        try {
            // Get skills/supernatural skills packs
            const fertigkeitenPacksJson = game.settings.get(
                ConfigureGameSettingsCategories.Ilaris,
                IlarisGameSettingNames.fertigkeitenPacks,
            )
            const fertigkeitenPacks = JSON.parse(fertigkeitenPacksJson)
            fertigkeitenPacks.forEach((packId) => {
                const pack = game.packs.get(packId)
                if (pack) {
                    packInfo.skills.push(pack.metadata.label)
                }
            })

            // Get talents packs
            const talentePacksJson = game.settings.get(
                ConfigureGameSettingsCategories.Ilaris,
                IlarisGameSettingNames.talentePacks,
            )
            const talentePacks = JSON.parse(talentePacksJson)
            talentePacks.forEach((packId) => {
                const pack = game.packs.get(packId)
                if (pack) {
                    packInfo.talents.push(pack.metadata.label)
                }
            })

            // Get advantages packs
            const vorteilePacksJson = game.settings.get(
                ConfigureGameSettingsCategories.Ilaris,
                IlarisGameSettingNames.vorteilePacks,
            )
            const vorteilePacks = JSON.parse(vorteilePacksJson)
            vorteilePacks.forEach((packId) => {
                const pack = game.packs.get(packId)
                if (pack) {
                    packInfo.advantages.push(pack.metadata.label)
                }
            })
        } catch (error) {
            console.warn('Error loading pack information:', error)
        }

        return packInfo
    }

    /**
     * Analyze what items will be found vs missing in compendiums
     * @param {Object} characterData - The parsed character data from XML
     * @returns {Promise<Object>} Analysis of what will be found vs missing
     */
    async analyzeImportData(characterData) {
        const analysis = {
            skills: { found: [], missing: [] },
            talents: { found: [], missing: [], total: 0 },
            advantages: { found: [], missing: [] },
            supernaturalSkills: { found: [], missing: [], total: 0 },
            weapons: { found: [], missing: [] },
            armors: { found: [], missing: [] }, // Armors are always created from XML, not looked up
            freeSkills: { total: 0 }, // Free skills are always created directly
            configuredPacks: this.getConfiguredPacks(), // Add pack information
        }

        // Analyze skills
        for (const skill of characterData.skills) {
            const found = await this.findItemInCompendium(skill.name, 'fertigkeit')
            if (found) {
                analysis.skills.found.push(skill.name)
            } else {
                analysis.skills.missing.push(skill.name)
            }
        }

        // Analyze talents (both regular and supernatural)
        const processedTalentNames = new Set()

        // Check supernatural talents first
        for (const supernaturalTalent of characterData.supernaturalTalents) {
            if (!processedTalentNames.has(supernaturalTalent.name)) {
                const found = await this.findItemInCompendium(supernaturalTalent.name, [
                    'zauber',
                    'liturgie',
                    'anrufung',
                ])
                if (found) {
                    analysis.talents.found.push(supernaturalTalent.name)
                    processedTalentNames.add(supernaturalTalent.name)
                }
            }
        }

        // Check regular talents (skip those already processed as supernatural)
        for (const talent of characterData.talents) {
            if (!processedTalentNames.has(talent.name)) {
                const found = await this.findItemInCompendium(talent.name, 'talent')
                if (found) {
                    analysis.talents.found.push(talent.name)
                } else {
                    analysis.talents.missing.push(talent.name)
                }
                processedTalentNames.add(talent.name)
            }
        }

        analysis.talents.total = processedTalentNames.size

        // Analyze advantages
        for (const advantage of characterData.advantages) {
            const found = await this.findItemInCompendium(advantage.name, 'vorteil')
            if (found) {
                analysis.advantages.found.push(advantage.name)
            } else {
                analysis.advantages.missing.push(advantage.name)
            }
        }

        // Analyze supernatural skills (only those with positive values)
        const supernaturalSkillsWithValues = characterData.supernaturalSkills.filter(
            (skill) => skill.value > 0,
        )
        analysis.supernaturalSkills.total = supernaturalSkillsWithValues.length

        for (const supernaturalSkill of supernaturalSkillsWithValues) {
            const found = await this.findItemInCompendium(
                supernaturalSkill.name,
                'uebernatuerlicheFertigkeit',
            )
            if (found) {
                analysis.supernaturalSkills.found.push(supernaturalSkill.name)
            } else {
                analysis.supernaturalSkills.missing.push(supernaturalSkill.name)
            }
        }

        for (const weaponElement of characterData.weapons) {
            const weaponName = weaponElement.getAttribute('name')
            // Weapons are now always created from XML using WeaponConverter
            // No compendium lookup needed
            analysis.weapons.found.push(weaponName)
        }

        // Analyze armors - armors are always created directly from XML, not looked up in compendium
        // So all armors are considered "found" (will be created)
        for (const armor of characterData.armors) {
            analysis.armors.found.push(armor.name)
        }
        // Count free skills (these are always created directly, no compendium lookup needed)
        analysis.freeSkills.total = characterData.freeSkills.length

        return analysis
    }

    /**
     * Show file upload dialog for XML import
     */
    static async showImportDialog() {
        return await XmlCharacterImportDialogs.showImportDialog()
    }

    /**
     * Show file upload dialog for XML sync with existing actor
     * @param {Actor} actor - The actor to sync
     */
    static async showSyncDialog(actor) {
        return await XmlCharacterImportDialogs.showSyncDialog(actor)
    }
}
