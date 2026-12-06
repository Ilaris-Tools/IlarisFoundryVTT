import { PACK_DEFINITIONS } from '../constants.js'

/**
 * Compendium Creator utility for creating Foundry compendium packs
 */
export class CompendiumCreator {
    /**
     * Sanitize a string to be valid for Foundry pack IDs
     * Only allows alphanumeric characters, hyphens, and underscores
     * @param {string} str - String to sanitize
     * @returns {string} Sanitized string safe for pack IDs
     */
    static sanitizePackId(str) {
        return str
            .toLowerCase()
            .normalize('NFD') // Decompose umlauts and accents
            .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
            .replace(/ä/g, 'ae')
            .replace(/ö/g, 'oe')
            .replace(/ü/g, 'ue')
            .replace(/ß/g, 'ss')
            .replace(/[^a-z0-9\-_]/g, '-') // Replace invalid chars with hyphen
            .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
            .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
    }

    /**
     * The class that creates world compendiums. Foundry 14 keeps it in a
     * namespace; the global of the same name is deprecated.
     * @returns {Object} CompendiumCollection
     */
    static get compendiumCollection() {
        return (
            globalThis.foundry?.documents?.collections?.CompendiumCollection ??
            globalThis.CompendiumCollection
        )
    }

    /**
     * Item data as the rule importer stores it in a pack: without internal
     * keys and marked as owned by the rule importer (see CompendiumUpdater).
     * @param {Object} item - Item data from the XML
     * @returns {Object} Creation data
     */
    static toPackItemData(item) {
        const { _key, _stats, _id, ...itemData } = item
        const flags = itemData.flags ?? {}
        return {
            ...itemData,
            flags: { ...flags, ilaris: { ...(flags.ilaris ?? {}), ruleImport: true } },
        }
    }

    /**
     * Create one compendium pack of a rule set and fill it
     * @param {Object} packDef - Entry of PACK_DEFINITIONS
     * @param {Object[]} items - Item data for the pack
     * @param {string} xmlFileName - Name of the XML file (without extension)
     * @param {string} [folderId] - Compendium folder the pack goes into
     * @returns {Promise<Object>} `{key, packId, label, itemCount}`
     */
    static async createPack(packDef, items, xmlFileName, folderId) {
        const label = `${xmlFileName} - ${packDef.label}`
        const name = `${this.sanitizePackId(xmlFileName)}-${this.sanitizePackId(packDef.key)}`

        const pack = await this.compendiumCollection.createCompendium({
            name,
            label,
            type: packDef.type,
            folder: folderId,
            package: 'world',
            system: game.system.id,
        })

        // Foundry 14 does not place a new pack in the folder named at creation.
        if (folderId && typeof pack.setFolder === 'function') {
            try {
                await pack.setFolder(folderId)
            } catch (error) {
                console.warn(`Ilaris | Kompendium ${label} nicht in den Ordner verschoben:`, error)
            }
        }

        const itemsToCreate = items.map((item) => this.toPackItemData(item))
        const created = await Item.createDocuments(itemsToCreate, { pack: pack.collection })
        const rejected = this.rejectedNames(itemsToCreate, created)

        return {
            key: packDef.key,
            packId: pack.collection,
            label,
            itemCount: itemsToCreate.length - rejected.length,
            rejected,
        }
    }

    /** Message for an entry Foundry did not create. */
    static get REJECTED() {
        return 'Foundry hat den Eintrag abgelehnt (Details in der Konsole).'
    }

    /**
     * Names of the entries Foundry did not create. It reports an invalid
     * document and goes on, so the call returns fewer documents than asked for
     * instead of throwing. Names are compared trimmed, as Foundry stores them.
     * @param {Object[]} requested - Item data handed to Foundry
     * @param {Object[]|undefined} created - What the call returned
     * @returns {string[]}
     */
    static rejectedNames(requested, created) {
        if (!Array.isArray(created)) return []
        const stored = (name) => (typeof name === 'string' ? name.trim() : name)
        const remaining = created.map((doc) => stored(doc?.name))
        const rejected = []
        for (const item of requested) {
            const index = remaining.indexOf(stored(item.name))
            if (index === -1) rejected.push(item.name)
            else remaining.splice(index, 1)
        }
        return rejected
    }

    /**
     * Create compendium packs from imported data. Entry types without items get
     * no pack, and a rule set without any entry gets no folder either.
     * @param {Object} importedData - Object containing arrays of imported items by type
     * @param {string} xmlFileName - Name of the XML file (without extension) for folder/pack naming
     * @returns {Promise<Object>} Results object with createdPacks, errors, and folderName
     */
    static async createCompendiumPacks(importedData, xmlFileName) {
        const results = {
            folderName: xmlFileName,
            createdPacks: [],
            errors: [],
        }

        const filledPacks = PACK_DEFINITIONS.filter(
            (packDef) => importedData[packDef.key]?.length > 0,
        )
        if (filledPacks.length === 0) return results

        // First, create a folder for this XML import
        let folder = null
        try {
            folder = await Folder.create({
                name: xmlFileName,
                type: 'Compendium',
                color: '#4169E1', // Royal blue color
            })
        } catch (error) {
            console.error(`❌ Error creating folder ${xmlFileName}:`, error)
            results.errors.push({ type: 'folder', name: xmlFileName, error: error.message })
        }

        for (const packDef of filledPacks) {
            try {
                const { rejected, ...created } = await this.createPack(
                    packDef,
                    importedData[packDef.key],
                    xmlFileName,
                    folder?.id,
                )
                results.createdPacks.push(created)
                for (const name of rejected) {
                    results.errors.push({ type: 'item', name, error: this.REJECTED })
                }
            } catch (error) {
                console.error(`❌ Error creating pack for ${packDef.label}:`, error)
                results.errors.push({
                    type: 'pack',
                    name: packDef.label,
                    error: error.message,
                })
            }
        }

        return results
    }
}
