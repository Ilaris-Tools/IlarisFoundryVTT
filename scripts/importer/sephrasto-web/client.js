/**
 * HTTP transport for the sephrasto.de sync link.
 *
 * Every request is a plain cross-origin GET without credentials. Nothing is
 * requested unless a user clicks a sync action: the system never loads
 * anything from sephrasto.de in the background.
 */
import { SephrastoSyncError, validateManifest } from './manifest.js'

/** How long a single request may take. */
export const REQUEST_TIMEOUT_MS = 30000

const NETWORK_MESSAGES = {
    manifest:
        'sephrasto.de ist nicht erreichbar, oder der Link ist nicht die Manifest-Adresse eines sephrasto.de-Sync-Links (…/sammlungs-link/…/manifest.json).',
    file: 'Die Datei konnte nicht von sephrasto.de geladen werden. Bitte prüfe deine Verbindung und versuche es erneut.',
}

function retryAfterSeconds(response) {
    const header = response.headers?.get?.('Retry-After')
    const seconds = Number.parseInt(header ?? '', 10)
    return Number.isFinite(seconds) && seconds > 0 ? seconds : null
}

/**
 * Send one GET request and map every failure to a German message.
 * @param {string} url - Address to fetch
 * @param {Object} [options]
 * @param {string|null} [options.etag] - Sent as `If-None-Match` when set
 * @param {'manifest'|'file'} [options.kind] - Chooses the network error text
 * @returns {Promise<Response>} A 2xx response, or the 304 response
 * @throws {SephrastoSyncError} `network`, `not-found`, `rate-limit` or `http`
 */
export async function request(url, { etag = null, kind = 'file' } = {}) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    let response
    try {
        response = await fetch(url, {
            method: 'GET',
            // The browser cache must not answer for the server: change detection
            // relies on the server's own ETag comparison.
            cache: 'no-store',
            credentials: 'omit',
            headers: etag ? { 'If-None-Match': etag } : {},
            signal: controller.signal,
        })
    } catch (error) {
        // No HTTP status: offline, DNS, CORS, or a timeout.
        throw new SephrastoSyncError('network', NETWORK_MESSAGES[kind] ?? NETWORK_MESSAGES.file)
    } finally {
        clearTimeout(timer)
    }

    if (response.status === 304 || response.ok) return response
    if (response.status === 404) {
        throw new SephrastoSyncError('not-found', 'Link ungültig oder widerrufen.')
    }
    if (response.status === 429) {
        const retryAfter = retryAfterSeconds(response)
        throw new SephrastoSyncError(
            'rate-limit',
            retryAfter
                ? `Zu viele Anfragen an sephrasto.de. Bitte warte ${retryAfter} Sekunden und versuche es erneut.`
                : 'Zu viele Anfragen an sephrasto.de. Bitte warte einen Moment und versuche es erneut.',
            { retryAfter },
        )
    }
    throw new SephrastoSyncError('http', `sephrasto.de antwortet mit Fehler ${response.status}.`, {
        status: response.status,
    })
}

/**
 * Fetch and validate the manifest of a sync link.
 * @param {string} url - Manifest address
 * @param {Object} [options]
 * @param {string|null} [options.etag] - ETag of the last applied manifest
 * @returns {Promise<{status: 'unchanged'}|{status: 'ok', manifest: Object, etag: string|null}>}
 */
export async function fetchManifest(url, { etag = null } = {}) {
    const response = await request(url, { etag, kind: 'manifest' })
    if (response.status === 304) return { status: 'unchanged' }

    let raw
    try {
        raw = await response.json()
    } catch {
        throw new SephrastoSyncError(
            'invalid-manifest',
            'Die Adresse liefert kein Manifest. Bitte füge den Sync-Link einer Gruppe von sephrasto.de ein.',
        )
    }
    return {
        status: 'ok',
        manifest: validateManifest(raw, { origin: new URL(url).origin }),
        etag: response.headers?.get?.('ETag') ?? null,
    }
}

/**
 * Fetch a text file such as a character or rule XML.
 * @param {string} url
 * @returns {Promise<{text: string, contentType: string}>}
 */
export async function fetchText(url) {
    const response = await request(url)
    return {
        text: await response.text(),
        contentType: response.headers?.get?.('Content-Type') ?? '',
    }
}

/**
 * Fetch a binary file such as a portrait.
 * @param {string} url
 * @returns {Promise<Blob>}
 */
export async function fetchBlob(url) {
    const response = await request(url)
    return response.blob()
}
