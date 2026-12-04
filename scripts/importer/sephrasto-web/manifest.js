/**
 * Validation and normalisation of the sephrasto.de sync-link manifest.
 * Pure functions over plain data: no Foundry globals are used here.
 *
 * Server contract: `backend/app/sync_export.py` in ArneStrehlow/sephrasto-web.
 */

/** The only manifest format this system understands. */
export const SUPPORTED_SCHEMA_VERSION = 5

/** Kinds of manifest entries the sync imports. */
export const ART = Object.freeze({ CHARAKTER: 'charakter', KREATUR: 'kreatur' })

/** Key of the Ilaris base rules (`ref: null`) in the rule-set registry. */
export const BASE_RULES_KEY = 'ilaris'

/** An error whose message is ready to be shown to the user (German). */
export class SephrastoSyncError extends Error {
    /**
     * @param {string} code - Machine-readable reason
     * @param {string} message - German message for the user
     * @param {Object} [details] - Extra data such as `retryAfter`
     */
    constructor(code, message, details = {}) {
        super(message)
        this.name = 'SephrastoSyncError'
        this.code = code
        Object.assign(this, details)
    }
}

function parseHttpUrl(input) {
    try {
        const url = new URL(String(input ?? '').trim())
        return url.protocol === 'https:' || url.protocol === 'http:' ? url : null
    } catch {
        return null
    }
}

/**
 * Turn what a game master pasted into the manifest address. The link shown on
 * sephrasto.de is the zip address; its manifest lives one segment below it.
 * @param {string} input - Pasted link
 * @returns {string} Manifest address
 * @throws {SephrastoSyncError} `invalid-link`
 */
export function normalizeManifestUrl(input) {
    const url = parseHttpUrl(input)
    if (!url) {
        throw new SephrastoSyncError(
            'invalid-link',
            'Das ist keine gültige Adresse. Bitte füge den Sync-Link von sephrasto.de ein.',
        )
    }
    // The server answers the older `gruppen-link` form with the same handlers.
    // One group has one address here, whichever form was pasted.
    url.pathname = url.pathname.replace('/gruppen-link/', '/sammlungs-link/')
    if (/\/sammlungs-link\/[^/]+\/?$/.test(url.pathname)) {
        url.pathname = `${url.pathname.replace(/\/$/, '')}/manifest.json`
    }
    url.hash = ''
    return url.toString()
}

/**
 * Check a pasted link to a single character's XML download.
 * @param {string} input - Pasted link
 * @returns {string} Normalised address
 * @throws {SephrastoSyncError} `invalid-link`
 */
export function normalizeXmlUrl(input) {
    const url = parseHttpUrl(input)
    if (!url) {
        throw new SephrastoSyncError(
            'invalid-link',
            'Das ist keine gültige Adresse. Bitte füge den XML-Download-Link deines Charakters von sephrasto.de ein.',
        )
    }
    if (/\/(sammlungs|gruppen)-link\//.test(url.pathname)) {
        throw new SephrastoSyncError(
            'invalid-link',
            'Das ist der Sync-Link einer Gruppe. Einen einzelnen Charakter verknüpfst du mit seinem XML-Download-Link; eine Gruppe importiert die SL.',
        )
    }
    url.hash = ''
    return url.toString()
}

/** Registry key of a rule set: its `ref`, or the base-rules key for `null`. */
export function ruleSetKey(ref) {
    return ref ?? BASE_RULES_KEY
}

function invalid(message) {
    return new SephrastoSyncError('invalid-manifest', `Das Manifest ist fehlerhaft: ${message}`)
}

/** Ids and rule-set refs are UUIDs on sephrasto.de; nothing else is accepted. */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

const isUuid = (value) => typeof value === 'string' && UUID.test(value)

/** A change marker or ETag: text, or nothing. */
function optionalText(value, what) {
    if (value === null || value === undefined) return null
    if (typeof value !== 'string') throw invalid(`${what} ist ungültig.`)
    return value
}

/**
 * Checks of the addresses a manifest names. A manifest may only point at the
 * server it came from: a link that someone pasted must not make the client
 * fetch files from anywhere else.
 * @param {string|null} origin - Origin of the manifest address, if known
 */
function urlChecks(origin) {
    const valid = (value) => {
        const url = parseHttpUrl(value)
        return !!url && (!origin || url.origin === origin)
    }
    const optional = (value, what) => {
        if (value === null || value === undefined) return null
        if (typeof value !== 'string' || !valid(value)) {
            throw invalid(
                `${what} ist keine gültige Adresse des Servers, von dem das Manifest stammt.`,
            )
        }
        return value
    }
    return { valid: (value) => typeof value === 'string' && valid(value), optional }
}

/**
 * Validate a parsed manifest and reduce it to what the sync needs.
 * Nothing in the world is written before this passed.
 * @param {*} raw - Parsed JSON
 * @param {Object} [options]
 * @param {string} [options.origin] - Origin of the manifest address. When
 *   given, every address in the manifest must have the same origin.
 * @returns {{gruppe: string, exportiertAm: string|null, regelwerke: Object[],
 *   charaktere: Object[], nichtUnterstuetzt: Object[]}} `charaktere` holds
 *   characters (`art` `charakter`, with `xmlUrl`) and creatures (`art`
 *   `kreatur`, with `jsonUrl`); `nichtUnterstuetzt` everything else
 * @throws {SephrastoSyncError} `schema` or `invalid-manifest`
 */
export function validateManifest(raw, { origin = null } = {}) {
    const urls = urlChecks(origin)
    const optionalUrl = urls.optional
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new SephrastoSyncError(
            'invalid-manifest',
            'Die Adresse liefert kein Manifest. Bitte füge den Sync-Link einer Gruppe von sephrasto.de ein.',
        )
    }
    if (raw.schema_version !== SUPPORTED_SCHEMA_VERSION) {
        throw new SephrastoSyncError(
            'schema',
            `Der Link liefert das Manifest-Format ${raw.schema_version ?? 'unbekannt'}, dieses System versteht nur Format ${SUPPORTED_SCHEMA_VERSION}. Bitte aktualisiere das Ilaris-System bzw. erzeuge den Link auf sephrasto.de neu.`,
        )
    }
    if (!Array.isArray(raw.charaktere)) throw invalid('Die Charakterliste fehlt.')
    if (raw.regelwerke !== undefined && !Array.isArray(raw.regelwerke)) {
        throw invalid('Die Regelwerksliste ist ungültig.')
    }

    const regelwerke = (raw.regelwerke ?? []).map((entry) => {
        if (!entry || typeof entry !== 'object') throw invalid('Ein Regelwerk ist ungültig.')
        const ref = entry.ref ?? null
        if (ref !== null && (!isUuid(ref) || !Number.isInteger(entry.version))) {
            throw invalid('Ein Regelwerk hat keine gültige Kennung oder Version.')
        }
        return {
            ref,
            version: ref === null ? null : entry.version,
            name: String(entry.name ?? (ref === null ? 'Ilaris' : 'Hausregeln')),
            // The complete database, and for house rules the file that holds
            // only what they add or change.
            url: optionalUrl(entry.url, 'Die Adresse eines Regelwerks'),
            hausregelnUrl:
                ref === null
                    ? null
                    : optionalUrl(entry.hausregeln_url, 'Die Adresse einer Hausregeldatei'),
        }
    })
    const findRuleSet = (ref, version) =>
        regelwerke.find((entry) => entry.ref === ref && entry.version === version)

    const charaktere = []
    const nichtUnterstuetzt = []
    const seen = new Set()
    for (const entry of raw.charaktere) {
        if (!entry || typeof entry !== 'object' || !isUuid(entry.id)) {
            throw invalid('Ein Eintrag hat keine gültige Kennung.')
        }
        if (seen.has(entry.id)) throw invalid(`Die Kennung ${entry.id} kommt doppelt vor.`)
        seen.add(entry.id)
        const name = String(entry.name ?? '').trim() || 'Unbenannt'
        const ordner = typeof entry.ordner === 'string' ? entry.ordner : ''

        const art = String(entry.art ?? ART.CHARAKTER)
        const images = {
            portraitUrl: optionalUrl(entry.portrait_url, `Das Portrait von „${name}“`),
            tokenUrl: optionalUrl(entry.token_url, `Das Token von „${name}“`),
            portraitEtag: optionalText(entry.portrait_etag, `Das Portrait von „${name}“`),
            tokenEtag: optionalText(entry.token_etag, `Das Token von „${name}“`),
        }
        const aktualisiertAm = optionalText(
            entry.aktualisiert_am,
            `Der Änderungsstand von „${name}“`,
        )

        if (art === ART.KREATUR && entry.json_url) {
            if (!urls.valid(entry.json_url)) {
                throw invalid(`Die Adresse der Kreaturendatei von „${name}“ ist ungültig.`)
            }
            // A creature file carries rule keys only: no rule set travels along.
            charaktere.push({
                id: entry.id,
                art,
                name,
                ordner,
                aktualisiertAm,
                regelwerk: { ref: null, version: null, name: '' },
                xmlUrl: null,
                jsonUrl: entry.json_url,
                ...images,
            })
            continue
        }
        // An unknown kind, or a creature without a file, is listed, never imported.
        if (art !== ART.CHARAKTER) {
            nichtUnterstuetzt.push({ id: entry.id, name, ordner, art })
            continue
        }

        if (!urls.valid(entry.xml_url)) {
            throw invalid(`Für „${name}“ fehlt eine gültige Adresse der Charakterdatei.`)
        }
        const ref = entry.regelwerk?.ref ?? null
        const version = ref === null ? null : entry.regelwerk?.version
        if (!entry.regelwerk || typeof entry.regelwerk !== 'object') {
            throw invalid(`Für „${name}“ fehlt das Regelwerk.`)
        }
        const ruleSet = findRuleSet(ref, version)
        if (ref !== null && !ruleSet?.url) {
            throw invalid(
                `Das Regelwerk „${entry.regelwerk.name ?? ref}“ von „${name}“ ist im Manifest nicht aufgeführt.`,
            )
        }
        charaktere.push({
            id: entry.id,
            art,
            name,
            ordner,
            aktualisiertAm,
            regelwerk: {
                ref,
                version,
                name: String(ruleSet?.name ?? entry.regelwerk.name ?? 'Ilaris'),
            },
            xmlUrl: entry.xml_url,
            jsonUrl: null,
            ...images,
        })
    }

    return {
        gruppe: String(raw.gruppe ?? '').trim() || 'Sephrasto',
        exportiertAm: raw.exportiert_am ?? null,
        regelwerke,
        charaktere,
        nichtUnterstuetzt,
    }
}
