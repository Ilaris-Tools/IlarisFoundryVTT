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

function statusError(response) {
    if (response.status === 404) {
        return new SephrastoSyncError('not-found', 'Link ungültig oder widerrufen.')
    }
    if (response.status === 429) {
        const retryAfter = retryAfterSeconds(response)
        return new SephrastoSyncError(
            'rate-limit',
            retryAfter
                ? `Zu viele Anfragen an sephrasto.de. Bitte warte ${retryAfter} Sekunden und versuche es erneut.`
                : 'Zu viele Anfragen an sephrasto.de. Bitte warte einen Moment und versuche es erneut.',
            { retryAfter },
        )
    }
    return new SephrastoSyncError('http', `sephrasto.de antwortet mit Fehler ${response.status}.`, {
        status: response.status,
    })
}

/**
 * Send one GET request, read its body and map every failure to a German
 * message. The time limit covers the body: a file that stops arriving ends
 * the request like one that never answers.
 * @returns {Promise<{response: Response, body: *}>} `body` is what `read`
 *   returned; null without `read` and for a 304
 */
async function send(url, { etag = null, kind = 'file', read = null } = {}) {
    const controller = new AbortController()
    let timer
    const timedOut = new Promise((resolve, reject) => {
        timer = setTimeout(() => {
            controller.abort()
            reject(new Error('timeout'))
        }, REQUEST_TIMEOUT_MS)
    })
    timedOut.catch(() => {})
    // No HTTP status: offline, DNS, CORS, a timeout, or a body that broke off.
    const network = () =>
        new SephrastoSyncError('network', NETWORK_MESSAGES[kind] ?? NETWORK_MESSAGES.file)
    try {
        let response
        try {
            response = await Promise.race([
                fetch(url, {
                    method: 'GET',
                    // The browser cache must not answer for the server: change
                    // detection relies on the server's own ETag comparison.
                    cache: 'no-store',
                    credentials: 'omit',
                    headers: etag ? { 'If-None-Match': etag } : {},
                    signal: controller.signal,
                }),
                timedOut,
            ])
        } catch {
            throw network()
        }
        if (response.status === 304) {
            // Only a conditional request can be answered with "not modified".
            if (!etag) throw statusError(response)
            return { response, body: null }
        }
        if (!response.ok) throw statusError(response)
        if (!read) return { response, body: null }
        try {
            return { response, body: await Promise.race([read(response), timedOut]) }
        } catch (error) {
            // Content that cannot be parsed is the caller's to report.
            if (error instanceof SyntaxError) throw error
            throw network()
        }
    } finally {
        clearTimeout(timer)
    }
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
    return (await send(url, { etag, kind })).response
}

/**
 * Fetch and validate the manifest of a sync link.
 * @param {string} url - Manifest address
 * @param {Object} [options]
 * @param {string|null} [options.etag] - ETag of the last applied manifest
 * @returns {Promise<{status: 'unchanged'}|{status: 'ok', manifest: Object, etag: string|null}>}
 */
export async function fetchManifest(url, { etag = null } = {}) {
    let answer
    try {
        answer = await send(url, { etag, kind: 'manifest', read: (response) => response.json() })
    } catch (error) {
        if (!(error instanceof SyntaxError)) throw error
        throw new SephrastoSyncError(
            'invalid-manifest',
            'Die Adresse liefert kein Manifest. Bitte füge den Sync-Link einer Gruppe von sephrasto.de ein.',
        )
    }
    const { response, body } = answer
    if (response.status === 304) return { status: 'unchanged' }
    return {
        status: 'ok',
        manifest: validateManifest(body, { origin: new URL(url).origin }),
        etag: response.headers?.get?.('ETag') ?? null,
    }
}

/**
 * Fetch a text file such as a character or rule XML.
 * @param {string} url
 * @returns {Promise<{text: string, contentType: string}>}
 */
export async function fetchText(url) {
    const { response, body } = await send(url, { read: (answer) => answer.text() })
    return {
        text: body,
        contentType: response.headers?.get?.('Content-Type') ?? '',
    }
}

/**
 * Fetch a binary file such as a portrait.
 * @param {string} url
 * @returns {Promise<Blob>}
 */
export async function fetchBlob(url) {
    return (await send(url, { read: (answer) => answer.blob() })).body
}
