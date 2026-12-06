/**
 * Change detection for a sephrasto.de group: compares a validated manifest
 * with what the world recorded on its linked actors and in the rule-set
 * registry. Pure functions over plain data.
 */
import { ART, ruleSetKey } from './manifest.js'

export const STATUS = Object.freeze({
    NEU: 'neu',
    AKTUALISIERT: 'aktualisiert',
    UNVERAENDERT: 'unveraendert',
    VERKNUEPFEN: 'verknuepfen',
    ENTFERNT: 'entfernt',
    NICHT_UNTERSTUETZT: 'nicht-unterstuetzt',
})

export const STATUS_LABELS = Object.freeze({
    [STATUS.NEU]: 'neu',
    [STATUS.AKTUALISIERT]: 'aktualisiert',
    [STATUS.UNVERAENDERT]: 'unverändert',
    [STATUS.VERKNUEPFEN]: 'verknüpfen?',
    [STATUS.ENTFERNT]: 'nicht mehr in der Gruppe',
    [STATUS.NICHT_UNTERSTUETZT]: 'nicht unterstützt',
})

export const REASON_LABELS = Object.freeze({
    werte: 'Charakter geändert',
    regelwerk: 'Regelwerk geändert',
    portrait: 'Portrait geändert',
    token: 'Token geändert',
    ordner: 'Ordner geändert',
    auswahl: 'Auswahl geändert',
})

/** The label of a change reason; a creature is not called a character. */
export function reasonLabel(reason, art = ART.CHARAKTER) {
    return reason === 'werte' && art === ART.KREATUR ? 'Kreatur geändert' : REASON_LABELS[reason]
}

export const RULE_STATUS = Object.freeze({
    NEU: 'neu',
    VERSION: 'version',
    UNVOLLSTAENDIG: 'unvollstaendig',
    AKTUELL: 'aktuell',
})

/**
 * The house-rule sets a manifest asks for, one per `ref`. The world keeps one
 * set of compendiums per rule set, so when a group mixes versions of one rule
 * set the highest version is the one to import.
 *
 * The base rules (`ref: null`) are not among them: the system's own
 * compendiums are the base rules, with automation a copy converted from
 * Sephrasto's database does not have.
 * @param {Object} manifest - Validated manifest
 * @returns {Object[]} `{key, ref, version, name, url}` per rule set
 */
export function neededRuleSets(manifest) {
    const byKey = new Map()
    for (const entry of manifest.regelwerke) {
        if (!entry.url || entry.ref === null) continue
        const key = ruleSetKey(entry.ref)
        const known = byKey.get(key)
        if (!known || (entry.version ?? 0) > (known.version ?? 0)) {
            byKey.set(key, { ...entry, key })
        }
    }
    return [...byKey.values()]
}

/**
 * Status of every rule set against the registry of imported rule sets.
 * @param {Object} manifest - Validated manifest
 * @param {Object} registry - `{ [key]: { version, name, packIds, unvollstaendig } }`
 * @returns {Object[]} Needed rule sets with `status` and `alteVersion`
 */
export function diffRuleSets(manifest, registry = {}) {
    return neededRuleSets(manifest).map((ruleSet) => {
        const known = registryEntry(registry, ruleSet.key)
        const sameVersion = (known?.version ?? 0) === (ruleSet.version ?? 0)
        let status = RULE_STATUS.AKTUELL
        // An entry without a version only keeps the name of an import that failed.
        if (!known || (known.version ?? null) === null) {
            status = RULE_STATUS.NEU
        }
        // The world keeps one set of compendiums per rule set. A group that is
        // behind must not take them back to its older version, not even to
        // repair them: that is left to a group that has the newer version.
        else if ((known.version ?? 0) < (ruleSet.version ?? 0)) status = RULE_STATUS.VERSION
        else if (known.unvollstaendig && sameVersion) status = RULE_STATUS.UNVOLLSTAENDIG
        return {
            ...ruleSet,
            status,
            alteVersion: known?.version ?? null,
            // Recorded as incomplete and left alone by this manifest.
            unvollstaendig: status === RULE_STATUS.AKTUELL && !!known?.unvollstaendig,
        }
    })
}

/** An entry of the rule-set registry, read by own key only. */
export function registryEntry(registry, key) {
    return registry && Object.hasOwn(registry, key) ? registry[key] : undefined
}

/**
 * Why a linked character differs from the manifest.
 * @param {Object} charakter - Manifest character
 * @param {Object} link - The actor's `flags.ilaris.sephrasto`
 * @param {Object} [options]
 * @param {boolean} [options.folders] - Also report a changed folder. Moving a
 *   member inside a collection does not touch its `aktualisiert_am`, so the
 *   folder is compared on its own. Only the group update moves actors.
 * @returns {string[]} Any of `werte`, `regelwerk`, `portrait`, `token`, `ordner`,
 *   `auswahl`
 */
export function changeReasons(charakter, link, { folders = false } = {}) {
    const reasons = []
    // A character whose own selection leaves images out is not behind when an
    // image changes: nobody is going to take that image over.
    const images = link.auswahl?.bilder !== false
    // A cleared marker (manual XML sync) differs from every timestamp.
    if ((link.aktualisiertAm ?? null) !== (charakter.aktualisiertAm ?? null)) reasons.push('werte')
    if (
        (link.regelwerk?.ref ?? null) !== charakter.regelwerk.ref ||
        (link.regelwerk?.version ?? null) !== charakter.regelwerk.version
    ) {
        reasons.push('regelwerk')
    }
    if (images && (link.portraitEtag ?? null) !== (charakter.portraitEtag ?? null)) {
        reasons.push('portrait')
    }
    if (images && (link.tokenEtag ?? null) !== (charakter.tokenEtag ?? null)) reasons.push('token')
    if (folders && (link.ordner ?? '') !== (charakter.ordner ?? '')) reasons.push('ordner')
    // The selection takes over more than at the last run: nothing changed on
    // sephrasto.de, and still there is something to fetch.
    if (link.ausstehend) reasons.push('auswahl')
    return reasons
}

function sameName(a, b) {
    return (
        String(a ?? '')
            .trim()
            .toLowerCase() ===
        String(b ?? '')
            .trim()
            .toLowerCase()
    )
}

/**
 * Status per character and creature of a group.
 * @param {Object} manifest - Validated manifest
 * @param {Object} world
 * @param {Object[]} world.linked - Actors linked to this group: `{actorId, name, link}`
 * @param {Object[]} world.candidates - Actors that may be adopted by name:
 *   `{actorId, name, grund, art}` with `grund` `ordner` (unlinked actor in the
 *   group's folders) or `selbst` (individually linked actor anywhere in the
 *   world) and `art` `charakter` (default) or `kreatur`
 * @returns {Object[]} Rows `{key, status, charakter, actorId, actorName, gruende,
 *   grund, auswahl, selectable, selected}` in manifest order, then removed actors, then
 *   entries that are not supported. A character has one row per actor that is
 *   linked to it.
 */
export function diffCharacters(manifest, { linked = [], candidates = [] } = {}) {
    const rows = []
    // A duplicated actor carries the link of its original: several actors can
    // be linked to one character, and each of them gets its row.
    const linkedById = new Map()
    for (const entry of linked) {
        const id = entry.link.charakterId
        if (!linkedById.has(id)) linkedById.set(id, [])
        linkedById.get(id).push(entry)
    }
    const freeCandidates = [...candidates]
    const manifestIds = new Set(manifest.charaktere.map((charakter) => charakter.id))

    for (const charakter of manifest.charaktere) {
        const row = {
            key: charakter.id,
            charakter,
            actorId: null,
            actorName: null,
            gruende: [],
            auswahl: null,
        }
        const knownActors = linkedById.get(charakter.id) ?? []
        knownActors.forEach((known, position) => {
            const gruende = changeReasons(charakter, known.link, { folders: true })
            const changed = gruende.length > 0
            rows.push({
                ...row,
                key: position === 0 ? charakter.id : `${charakter.id}:${known.actorId}`,
                status: changed ? STATUS.AKTUALISIERT : STATUS.UNVERAENDERT,
                actorId: known.actorId,
                actorName: known.name,
                gruende,
                // The actor's own choice of parts, as stored; `null` follows the group.
                auswahl:
                    known.link.auswahl && typeof known.link.auswahl === 'object'
                        ? known.link.auswahl
                        : null,
                selectable: true,
                selected: changed,
            })
        })
        if (knownActors.length > 0) continue
        // A hero is never adopted for a creature of the same name, or the reverse.
        const position = freeCandidates.findIndex(
            (entry) =>
                sameName(entry.name, charakter.name) &&
                (entry.art ?? ART.CHARAKTER) === (charakter.art ?? ART.CHARAKTER),
        )
        if (position >= 0) {
            // A name match is a guess: the game master has to confirm it.
            const [candidate] = freeCandidates.splice(position, 1)
            rows.push({
                ...row,
                status: STATUS.VERKNUEPFEN,
                actorId: candidate.actorId,
                actorName: candidate.name,
                grund: candidate.grund,
                selectable: true,
                selected: false,
            })
            continue
        }
        rows.push({ ...row, status: STATUS.NEU, selectable: true, selected: true })
    }

    for (const entry of linked) {
        if (manifestIds.has(entry.link.charakterId)) continue
        rows.push({
            key: `entfernt-${entry.actorId}`,
            status: STATUS.ENTFERNT,
            charakter: null,
            actorId: entry.actorId,
            actorName: entry.name,
            gruende: [],
            selectable: false,
            selected: false,
        })
    }

    for (const entry of manifest.nichtUnterstuetzt) {
        rows.push({
            key: entry.id,
            status: STATUS.NICHT_UNTERSTUETZT,
            charakter: null,
            actorId: null,
            actorName: entry.name,
            gruende: [],
            selectable: false,
            selected: false,
        })
    }
    return rows
}

/**
 * Whether the stored manifest ETag must not be sent. A manual XML sync clears
 * a character's change marker, and a widened selection marks the character as
 * waiting; the manifest itself did not change then, so a conditional request
 * would wrongly answer "nothing changed".
 * @param {Object[]} linked - `{link}` of the group's actors
 * @returns {boolean}
 */
export function hasPendingChange(linked) {
    return linked.some(
        (entry) => (entry.link.aktualisiertAm ?? null) === null || !!entry.link.ausstehend,
    )
}

/**
 * Whether a group still has something to do after a run: an entry that was
 * left out, an adoption that waits for its confirmation, or a change that the
 * chosen parts did not apply. Removed and unsupported entries do not count:
 * no run can do anything about them.
 * @param {Object[]} rows - From `diffCharacters`, taken after the run
 * @returns {boolean}
 */
export function hasOpenRows(rows) {
    const open = [STATUS.NEU, STATUS.VERKNUEPFEN, STATUS.AKTUALISIERT]
    return rows.some((row) => open.includes(row.status))
}
