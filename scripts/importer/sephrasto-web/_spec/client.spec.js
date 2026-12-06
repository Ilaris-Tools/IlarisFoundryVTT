import { REQUEST_TIMEOUT_MS, fetchBlob, fetchManifest, fetchText, request } from '../client.js'
import { SephrastoSyncError } from '../manifest.js'
import { MANIFEST_URL, rawManifest } from './fixtures.js'

function response({ status = 200, headers = {}, json, text, blob } = {}) {
    const lower = Object.fromEntries(
        Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
    )
    return {
        status,
        ok: status >= 200 && status < 300,
        headers: { get: (name) => lower[name.toLowerCase()] ?? null },
        json: async () => {
            if (json === undefined) throw new SyntaxError('no json')
            return json
        },
        text: async () => text ?? '',
        blob: async () => blob ?? { size: 0 },
    }
}

async function failure(promise) {
    try {
        await promise
    } catch (error) {
        expect(error).toBeInstanceOf(SephrastoSyncError)
        return error
    }
    throw new Error('expected a SephrastoSyncError')
}

describe('sephrasto.de client', () => {
    afterEach(() => {
        delete global.fetch
    })

    it('returns the validated manifest and its ETag on 200', async () => {
        global.fetch = jest.fn(async () =>
            response({ json: rawManifest(), headers: { ETag: '"m1"' } }),
        )

        const result = await fetchManifest(MANIFEST_URL)

        expect(result.status).toBe('ok')
        expect(result.etag).toBe('"m1"')
        expect(result.manifest.gruppe).toBe('Die Krokodile')
        const [url, options] = fetch.mock.calls[0]
        expect(url).toBe(MANIFEST_URL)
        expect(options.headers).toEqual({})
        expect(options.cache).toBe('no-store')
        expect(options.credentials).toBe('omit')
    })

    it('sends the stored ETag as If-None-Match and reports 304 as unchanged', async () => {
        global.fetch = jest.fn(async () => response({ status: 304 }))

        const result = await fetchManifest(MANIFEST_URL, { etag: '"m1"' })

        expect(result).toEqual({ status: 'unchanged' })
        expect(fetch.mock.calls[0][1].headers).toEqual({ 'If-None-Match': '"m1"' })
    })

    it('maps 404 to an invalid or revoked link', async () => {
        global.fetch = jest.fn(async () => response({ status: 404 }))

        const error = await failure(fetchManifest(MANIFEST_URL))

        expect(error.code).toBe('not-found')
        expect(error.message).toBe('Link ungültig oder widerrufen.')
    })

    it('maps 429 to the waiting time from Retry-After', async () => {
        global.fetch = jest.fn(async () =>
            response({ status: 429, headers: { 'Retry-After': '42' } }),
        )

        const error = await failure(fetchManifest(MANIFEST_URL))

        expect(error.code).toBe('rate-limit')
        expect(error.retryAfter).toBe(42)
        expect(error.message).toContain('42 Sekunden')
    })

    it('maps 429 without Retry-After to a generic waiting message', async () => {
        global.fetch = jest.fn(async () => response({ status: 429 }))

        const error = await failure(fetchText('https://sephrasto.de/api/links/abc'))

        expect(error.code).toBe('rate-limit')
        expect(error.retryAfter).toBeNull()
    })

    it('maps a failed request to the manifest-address hint', async () => {
        global.fetch = jest.fn(async () => {
            throw new TypeError('Failed to fetch')
        })

        const error = await failure(fetchManifest(MANIFEST_URL))

        expect(error.code).toBe('network')
        expect(error.message).toContain('Manifest-Adresse eines sephrasto.de-Sync-Links')
    })

    it('maps other HTTP errors to their status', async () => {
        global.fetch = jest.fn(async () => response({ status: 500 }))

        const error = await failure(request(MANIFEST_URL))

        expect(error.code).toBe('http')
        expect(error.message).toContain('500')
    })

    it('rejects a 200 answer that is no JSON manifest', async () => {
        global.fetch = jest.fn(async () => response({ text: '<html></html>' }))

        const error = await failure(fetchManifest(MANIFEST_URL))

        expect(error.code).toBe('invalid-manifest')
    })

    it('returns text with its content type and blobs as they are', async () => {
        const blob = { size: 38 }
        global.fetch = jest.fn(async (url) =>
            url.endsWith('.webp')
                ? response({ blob })
                : response({
                      text: '<Charakter/>',
                      headers: { 'Content-Type': 'application/xml' },
                  }),
        )

        expect(await fetchText('https://sephrasto.de/api/links/abc')).toEqual({
            text: '<Charakter/>',
            contentType: 'application/xml',
        })
        expect(await fetchBlob('https://sephrasto.de/x/portrait.webp')).toBe(blob)
    })

    it('gives up when the file stops arriving', async () => {
        jest.useFakeTimers()
        try {
            global.fetch = jest.fn(async () => ({
                ...response({}),
                text: () => new Promise(() => {}),
            }))

            const pending = failure(fetchText('https://sephrasto.de/api/links/abc'))
            await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1)
            const error = await pending

            expect(error.code).toBe('network')
        } finally {
            jest.useRealTimers()
        }
    })

    it('does not take "not modified" for an answer to an unconditional request', async () => {
        global.fetch = jest.fn(async () => response({ status: 304 }))

        const error = await failure(fetchManifest(MANIFEST_URL))

        expect(error.code).toBe('http')
    })
})
