import { PACK_DEFINITIONS } from '../constants.js'
import { CompendiumCreator } from './compendium-creator.js'
import {
    SUPERNATURAL_TYPES,
    XML_SUPERNATURAL_FIELDS,
    preserveAutomationText,
} from '../../../items/supernatural-field-policy.js'

/**
 * Compendium Updater utility for updating existing Foundry compendium packs
 */
export class CompendiumUpdater {
    /**
     * Properties that should not be updated (Foundry-only, not from XML)
     * These are properties that users can manually modify in Foundry
     * @returns {string[]} Array of property names
     */
    static get FOUNDRY_ONLY_PROPERTIES() {
        return [
            'foundryScript',
            'input',
            'modifications',
            '_id',
            '_stats',
            'folder',
            'sort',
            'ownership',
            'flags',
            'img',
            'preEffects',
        ]
    }

    /**
     * Foundry-only properties that live in `system`. A Vorteil whose effects are
     * regenerated from its Sephrasto script takes these from the XML again.
     * @returns {string[]} Array of property names
     */
    static get SYSTEM_FOUNDRY_ONLY_PROPERTIES() {
        return ['foundryScript', 'input', 'modifications', 'preEffects']
    }

    /**
     * Mark item data as created or updated by the rule importer. Only marked
     * items are deleted when a later XML no longer contains them.
     * @param {Object} itemData - Item data to mark (not mutated)
     * @returns {Object} Item data with `flags.ilaris.ruleImport`
     */
    static withRuleImportFlag(itemData) {
        const flags = itemData.flags ?? {}
        return {
            ...itemData,
            flags: { ...flags, ilaris: { ...(flags.ilaris ?? {}), ruleImport: true } },
        }
    }

    /**
     * Whether a Vorteil's script-derived data is regenerated from the XML.
     * Kampfstile (Kategorie 3, 5, 7) keep their hand-maintained Foundry script.
     * @param {Object} xmlItem - Item data from XML
     * @returns {boolean}
     */
    static isScriptedVorteil(xmlItem) {
        return (
            xmlItem.type === 'vorteil' &&
            !!xmlItem.system?.sephrastoScript &&
            !this.isKampfstil(xmlItem)
        )
    }

    /**
     * Whether a Vorteil is a Kampfstil (Kategorie 3, 5, 7)
     * @param {Object} xmlItem - Item data from XML
     * @returns {boolean}
     */
    static isKampfstil(xmlItem) {
        const kategorie = Number(xmlItem.system?.kategorie ?? xmlItem.system?.gruppe)
        return [3, 5, 7].includes(kategorie)
    }

    /**
     * Effects of an item that an earlier import generated from a Vorteil script
     * @param {Object} item - Existing item document
     * @returns {Object[]} Effects
     */
    static scriptEffects(item) {
        return (item.effects ?? []).filter(
            (effect) => effect.flags?.ilaris?.sourceType === 'vorteil',
        )
    }

    /**
     * Pack names the rule importer creates for an XML file, by pack key
     * @param {string} xmlFileName - Name of the XML file (without extension)
     * @returns {Map<string, string>} Map of pack name to pack key
     */
    static getExpectedPackNames(xmlFileName) {
        const sanitizedFileName = CompendiumCreator.sanitizePackId(xmlFileName)
        return new Map(
            PACK_DEFINITIONS.map((packDef) => [
                `${sanitizedFileName}-${CompendiumCreator.sanitizePackId(packDef.key)}`,
                packDef.key,
            ]),
        )
    }

    /**
     * Find compendium packs that match the XML filename
     * @param {string} xmlFileName - Name of the XML file (without extension)
     * @returns {Array} Array of matching compendium packs
     */
    static findMatchingPacks(xmlFileName) {
        const expectedNames = this.getExpectedPackNames(xmlFileName)
        const matchingPacks = []

        for (const pack of game.packs) {
            // Exact names only: "haus" must not match the packs of "haus-erweitert"
            if (expectedNames.has(pack.metadata.name)) {
                matchingPacks.push(pack)
            }
        }

        return matchingPacks
    }

    /**
     * Collection ids of the packs that belong to an XML file, by pack key
     * @param {string} xmlFileName - Name of the XML file (without extension)
     * @returns {Object<string, string>} Map of pack key to collection id
     */
    static getPackIds(xmlFileName) {
        const expectedNames = this.getExpectedPackNames(xmlFileName)
        const packIds = {}

        for (const pack of game.packs) {
            const packKey = expectedNames.get(pack.metadata.name)
            if (packKey) packIds[packKey] = pack.collection
        }

        return packIds
    }

    /**
     * Get the pack key from pack name
     * @param {string} packName - The pack metadata name
     * @param {string} xmlFileName - The XML filename to remove from pack name
     * @returns {string|null} The pack key or null if not found
     */
    static getPackKeyFromName(packName, xmlFileName) {
        // Exact match: 'xmlFileName-talente' must not match 'xmlFileName-uebernatuerlichetalente'
        return this.getExpectedPackNames(xmlFileName).get(packName) ?? null
    }

    /**
     * Merge XML data with existing item, preserving Foundry-only properties
     * @param {Object} existingItem - Existing item from compendium (can be null for new items)
     * @param {Object} xmlItem - New item data from XML
     * @param {Object} [options]
     * @param {boolean} [options.replaceSystem=false] - Take the Foundry-only `system`
     *   properties from the XML instead of the existing item
     * @param {boolean} [options.regenerateEffects] - Take the effects from the XML.
     *   Defaults to whether the XML item is a Vorteil with a script.
     * @returns {Object} Merged item data
     */
    static mergeItemData(
        existingItem,
        xmlItem,
        {
            replaceSystem = false,
            regenerateEffects = xmlItem.type === 'vorteil' && !!xmlItem.system?.sephrastoScript,
        } = {},
    ) {
        if (existingItem && SUPERNATURAL_TYPES.has(xmlItem.type)) {
            const system = {}
            for (const field of XML_SUPERNATURAL_FIELDS) {
                if (xmlItem.system?.[field] === undefined) continue
                system[field] =
                    field === 'text'
                        ? preserveAutomationText(xmlItem.system.text, existingItem.system?.text)
                        : xmlItem.system[field]
            }
            // A partial Item.update leaves all Foundry-authored fields and effects intact.
            return {
                _id: existingItem._id,
                system,
                flags: { ilaris: { ruleImport: true } },
            }
        }

        const merged = { ...xmlItem, system: { ...(xmlItem.system ?? {}) } }

        if (existingItem) {
            // Preserve Foundry-only properties from existing item
            for (const prop of this.FOUNDRY_ONLY_PROPERTIES) {
                if (existingItem[prop] !== undefined) {
                    merged[prop] = existingItem[prop]
                }

                // Also check in system data
                const keepSystemValue =
                    !replaceSystem || !this.SYSTEM_FOUNDRY_ONLY_PROPERTIES.includes(prop)
                if (
                    keepSystemValue &&
                    existingItem.system &&
                    existingItem.system[prop] !== undefined
                ) {
                    merged.system[prop] = existingItem.system[prop]
                }
            }

            // Script effects are regenerated from the XML; without them the
            // existing effects stay
            if (regenerateEffects) {
                merged.effects = xmlItem.effects || []
            } else if (existingItem.effects) {
                merged.effects = existingItem.effects
            }

            // Preserve the _id for updating
            merged._id = existingItem._id
        } else {
            // For new items, remove internal properties that shouldn't be in creation data
            delete merged._id
            delete merged._key
            delete merged._stats
        }

        return this.withRuleImportFlag(merged)
    }

    /**
     * Update existing compendiums with new XML data
     * @param {Object} importedData - Object containing arrays of imported items by type
     * @param {string} xmlFileName - Name of the XML file (without extension)
     * @param {Object} [options]
     * @param {boolean} [options.notify=true] - Show notifications; a caller that
     *   reports the result itself turns them off
     * @returns {Promise<Object>} Results object with updated, created, deleted and kept
     *   items. `kept` lists items that are missing from the XML but were not created by
     *   the rule importer and therefore stay in the pack.
     */
    static async updateCompendiumPacks(importedData, xmlFileName, { notify = true } = {}) {
        const results = {
            updated: [],
            created: [],
            deleted: [],
            kept: [],
            errors: [],
        }

        // Find all matching compendium packs
        const matchingPacks = this.findMatchingPacks(xmlFileName)

        if (matchingPacks.length === 0) {
            // No matching packs found, treat as new import
            if (notify) {
                ui.notifications.warn(
                    `Keine Kompendien für "${xmlFileName}" gefunden. Erstelle neue Kompendien...`,
                )
            }
            const packResults = await CompendiumCreator.createCompendiumPacks(
                importedData,
                xmlFileName,
            )
            return {
                updated: [],
                created: packResults.createdPacks,
                deleted: [],
                kept: [],
                errors: packResults.errors,
            }
        }

        // Process each matching pack
        for (const pack of matchingPacks) {
            try {
                const packKey = this.getPackKeyFromName(pack.metadata.name, xmlFileName)

                if (!packKey || !importedData[packKey]) {
                    continue
                }

                const xmlItems = importedData[packKey]

                // Load all existing items from the pack
                await pack.getDocuments()
                const existingItems = pack.index.contents

                // Create a map of existing items by name
                const existingItemsMap = new Map()
                for (const item of existingItems) {
                    existingItemsMap.set(item.name, item)
                }

                // Create a map of XML items by name
                const xmlItemsMap = new Map()
                for (const item of xmlItems) {
                    xmlItemsMap.set(item.name, item)
                }

                // Update or create items
                for (const [name, xmlItem] of xmlItemsMap) {
                    try {
                        const existingItem = existingItemsMap.get(name)

                        if (existingItem) {
                            const fullExistingItem = await pack.getDocument(existingItem._id)

                            // A Vorteil with script takes its script-derived data from the
                            // XML again, but stays the same document: its id, image, folder,
                            // flags and ownership survive, and so do references to it. The
                            // same holds for a Vorteil that had a script and lost it: what
                            // the old script produced must not outlive the script.
                            const oldScriptEffects = this.scriptEffects(fullExistingItem)
                            const isVorteil = xmlItem.type === 'vorteil'
                            const regenerateEffects =
                                isVorteil &&
                                (!!xmlItem.system?.sephrastoScript || oldScriptEffects.length > 0)
                            const mergedData = this.mergeItemData(fullExistingItem, xmlItem, {
                                replaceSystem:
                                    this.isScriptedVorteil(xmlItem) ||
                                    (isVorteil &&
                                        oldScriptEffects.length > 0 &&
                                        !this.isKampfstil(xmlItem)),
                                regenerateEffects,
                            })

                            // Handle effects separately to avoid duplication
                            const newEffects = mergedData.effects ?? []
                            delete mergedData.effects // Remove from update data

                            // Update the item first
                            await fullExistingItem.update(mergedData)

                            if (regenerateEffects) {
                                if (oldScriptEffects.length > 0) {
                                    await fullExistingItem.deleteEmbeddedDocuments(
                                        'ActiveEffect',
                                        oldScriptEffects.map((e) => e.id),
                                    )
                                }
                                if (newEffects.length > 0) {
                                    await fullExistingItem.createEmbeddedDocuments(
                                        'ActiveEffect',
                                        newEffects,
                                    )
                                }
                            }

                            results.updated.push({
                                name: name,
                                pack: pack.metadata.label,
                                type: packKey,
                            })
                        } else {
                            // Create new item
                            const itemData = this.mergeItemData(null, xmlItem)
                            // Foundry reports an invalid document and returns
                            // nothing instead of throwing.
                            const createdItem = await Item.create(itemData, {
                                pack: pack.collection,
                            })
                            if (!createdItem) throw new Error(CompendiumCreator.REJECTED)

                            results.created.push({
                                name: name,
                                pack: pack.metadata.label,
                                type: packKey,
                            })
                        }
                    } catch (error) {
                        console.error(`Error processing item "${name}":`, error)
                        results.errors.push({
                            type: 'item',
                            name: name,
                            error: error.message,
                        })
                    }
                }

                // Delete items that are no longer in XML, but only those the rule
                // importer created; items a GM added to the pack by hand are kept.
                for (const [name, existingItem] of existingItemsMap) {
                    if (!xmlItemsMap.has(name)) {
                        try {
                            const fullItem = await pack.getDocument(existingItem._id)
                            if (!fullItem.flags?.ilaris?.ruleImport) {
                                results.kept.push({
                                    name: name,
                                    pack: pack.metadata.label,
                                    type: packKey,
                                })
                                continue
                            }
                            await fullItem.delete()

                            results.deleted.push({
                                name: name,
                                pack: pack.metadata.label,
                                type: packKey,
                            })
                        } catch (error) {
                            console.error(`Error deleting item "${name}":`, error)
                            results.errors.push({
                                type: 'delete',
                                name: name,
                                error: error.message,
                            })
                        }
                    }
                }
            } catch (error) {
                console.error(`Error processing pack ${pack.metadata.label}:`, error)
                results.errors.push({
                    type: 'pack',
                    name: pack.metadata.label,
                    error: error.message,
                })
            }
        }

        // An entry type the rule set did not have before gets its pack now,
        // next to the others. Without this its entries would be dropped.
        const existingKeys = new Set(
            matchingPacks.map((pack) => this.getPackKeyFromName(pack.metadata.name, xmlFileName)),
        )
        const folderId = matchingPacks.find((pack) => pack.folder)?.folder?.id
        for (const packDef of PACK_DEFINITIONS) {
            const items = importedData[packDef.key]
            if (existingKeys.has(packDef.key) || !items?.length) continue
            try {
                const created = await CompendiumCreator.createPack(
                    packDef,
                    items,
                    xmlFileName,
                    folderId,
                )
                const rejected = [...created.rejected]
                for (const item of items) {
                    const index = rejected.indexOf(item.name)
                    if (index !== -1) {
                        rejected.splice(index, 1)
                        results.errors.push({
                            type: 'item',
                            name: item.name,
                            error: CompendiumCreator.REJECTED,
                        })
                        continue
                    }
                    results.created.push({
                        name: item.name,
                        pack: created.label,
                        type: packDef.key,
                    })
                }
            } catch (error) {
                console.error(`Error creating pack for ${packDef.label}:`, error)
                results.errors.push({ type: 'pack', name: packDef.label, error: error.message })
            }
        }

        return results
    }
}
