import { ManoeverConverter } from '../xml_rule_importer/converters/manoever-converter.js'
import { createManoeverDefaults } from '../../items/model-data/shared.js'

/**
 * Automation of the manoeuvres a house-rule set brings.
 *
 * A house-rule compendium holds what the house rules add or change. The rule
 * importer derives a manoeuvre's automation (input, modifications) from its
 * probe alone; the system's manoeuvres carry more (damage, Pre-Effekte, a
 * weapon selector). A house rule that only changes a manoeuvre's text would
 * otherwise take that away from the characters of its rule set. So after
 * each import:
 * - an entry whose probe is that of the same-named system manoeuvre gets the
 *   system's automation;
 * - any other entry gets what its probe says, also when a new version
 *   changed the probe (the updater keeps the automation of the old one);
 * - an entry whose automation a game master edited in Foundry, or that the
 *   rule import did not create, is left alone.
 * Which automation was written last is kept in `flags.ilaris.automatik`, so
 * that an edit in Foundry can be told apart.
 */

export const SYSTEM_MANOEVER_PACK = 'Ilaris.manover'

const toArray = (value) =>
    Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : []

/** The automation of an entry, in the form Foundry stores it. */
function automationOf(system = {}) {
    return {
        input: { ...createManoeverDefaults().input, ...(system.input ?? {}) },
        modifications: toArray(system.modifications),
        preEffects: toArray(system.preEffects),
    }
}

function fingerprint(automation) {
    const sorted = (value) =>
        Array.isArray(value)
            ? value.map(sorted)
            : value && typeof value === 'object'
              ? Object.fromEntries(
                    Object.keys(value)
                        .sort()
                        .map((key) => [key, sorted(value[key])]),
                )
              : value
    return JSON.stringify(sorted(automation))
}

function convertedAutomation(probe) {
    const { input, modifications } = new ManoeverConverter().parseProbe(probe)
    return automationOf({ input, modifications, preEffects: [] })
}

const probeParts = (probe) =>
    String(probe ?? '')
        .split(/\s+oder\s+|;\s*/i)
        .map((part) => part.trim())
        .filter(Boolean)

/**
 * The system manoeuvre an entry stands for unchanged: same name, same group,
 * and the house rules give the manoeuvre the probe of the system's (a
 * manoeuvre for attack or defence is split into one entry per group).
 */
function systemCounterpart(entry, entries, systemEntries) {
    const named = systemEntries.filter(
        (candidate) => candidate.type === 'manoever' && candidate.name === entry.name,
    )
    if (named.length !== 1) return null
    const [system] = named
    if ((system.system?.gruppe ?? 0) !== (entry.system?.gruppe ?? 0)) return null
    const houseProbes = entries
        .filter((other) => other.type === 'manoever' && other.name === entry.name)
        .flatMap((other) => probeParts(other.system?.probe))
    const systemProbes = probeParts(system.system?.probe)
    const same =
        houseProbes.length === systemProbes.length &&
        [...houseProbes].sort().join('|') === [...systemProbes].sort().join('|')
    return same ? system : null
}

/**
 * The updates that align the automation of a house-rule compendium.
 * @param {Object[]} entries - Documents of the house-rule manoeuvre compendium
 * @param {Object[]} systemEntries - Documents of the system's manoeuvre compendium
 * @returns {Object[]} Update data, one per entry that changes
 */
export function planManoeverAutomation(entries, systemEntries) {
    const updates = []
    for (const entry of entries) {
        if (entry.type !== 'manoever' || !entry.flags?.ilaris?.ruleImport) continue
        const current = automationOf(entry.system)
        const written = entry.flags?.ilaris?.automatik
        const untouched = written
            ? written.fingerprint === fingerprint(current)
            : fingerprint(current) === fingerprint(convertedAutomation(entry.system?.probe))
        if (!untouched) continue

        const system = systemCounterpart(entry, entries, systemEntries)
        const wanted = system
            ? automationOf(system.system)
            : convertedAutomation(entry.system?.probe)
        const mark = { probe: entry.system?.probe ?? '', fingerprint: fingerprint(wanted) }
        if (
            fingerprint(wanted) === fingerprint(current) &&
            written?.fingerprint === mark.fingerprint
        ) {
            continue
        }
        updates.push({
            _id: entry._id,
            system: foundry.utils.deepClone(wanted),
            flags: { ilaris: { automatik: mark } },
        })
    }
    return updates
}

/**
 * Align the automation of a house-rule manoeuvre compendium.
 * @param {string|undefined} packId - The rule set's manoeuvre compendium
 * @returns {Promise<number>} Number of entries changed
 */
export async function alignManoeverAutomation(packId) {
    const pack = packId ? game.packs.get(packId) : null
    if (!pack) return 0
    const systemPack = game.packs.get(SYSTEM_MANOEVER_PACK)
    const systemEntries = systemPack ? await systemPack.getDocuments() : []
    const updates = planManoeverAutomation(await pack.getDocuments(), systemEntries)
    if (updates.length > 0) {
        await pack.documentClass.updateDocuments(updates, { pack: pack.collection })
    }
    return updates.length
}
