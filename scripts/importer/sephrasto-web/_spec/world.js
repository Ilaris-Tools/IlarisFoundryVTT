/**
 * An in-memory Foundry world for the sync suites: actors, folders, settings,
 * a routed `fetch` and an upload target. Built on the importer's test helpers.
 */
import { XmlCharacterImporter } from '../../xml_character_importer.js'
import {
    createActor,
    createCharacterData,
    installFoundryGlobals,
} from '../../_spec/importer-test-helpers.js'
import { IDS, MANIFEST_URL, fixtureText, rawManifest } from './fixtures.js'

export const XML_LINK = 'https://sephrasto.de/api/links/einzeltoken'

/** Character XML as far as the stubbed parser reads it. */
export const characterXml = (name, extra = '') =>
    `<Charakter><Name>${name}</Name>${extra}</Charakter>`

function response({ status = 200, headers = {}, body = '' }) {
    const lower = Object.fromEntries(
        Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
    )
    return {
        status,
        ok: status >= 200 && status < 300,
        headers: { get: (name) => lower[name.toLowerCase()] ?? null },
        json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
        text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
        blob: async () => ({ size: 38, body }),
    }
}

/**
 * Install the world. Returns handles to inspect what a run did.
 * @param {Object} [options]
 * @param {Object} [options.user] - Overrides for `game.user`
 * @param {Object} [options.settings] - Initial world settings
 * @param {Object[]} [options.packs] - Compendium packs
 * @param {Object} [options.manifest] - Raw manifest served at `MANIFEST_URL`
 */
export function installWorld({ user = {}, settings = {}, packs = [], manifest } = {}) {
    const events = []
    const { settingValues, packMap } = installFoundryGlobals({
        packs,
        settings: { sephrastoRegelwerke: {}, ...settings },
        user,
    })
    const originalSet = game.settings.set
    game.settings.set = jest.fn(async (scope, key, value) => {
        events.push(`setting:${key}`)
        return originalSet(scope, key, value)
    })

    const actors = []
    const folders = []
    let nextId = 1

    const makeActor = (data = {}) => {
        const actor = createActor({
            name: data.name,
            system: data.system ?? {},
            flags: data.flags ?? {},
            items: data.items ?? [],
        })
        actor.id = data.id ?? `actor-${nextId++}`
        actor.type = data.type ?? 'held'
        actor.isOwner = data.isOwner ?? true
        actor.img = data.img ?? 'icons/svg/mystery-man.svg'
        actor.prototypeToken = {
            name: data.name,
            texture: {
                src:
                    data.tokenImg ??
                    data.prototypeToken?.texture?.src ??
                    'icons/svg/mystery-man.svg',
            },
        }
        const folderId = typeof data.folder === 'string' ? data.folder : data.folder?.id
        actor.folder = folderId ? { id: folderId } : null
        const update = actor.update
        actor.update = jest.fn(async (changes) => {
            await update(changes)
            if (typeof actor.folder === 'string') actor.folder = { id: actor.folder }
            return actor
        })
        actors.push(actor)
        return actor
    }

    const makeFolder = (data = {}) => {
        const parent = data.folder ? folders.find((entry) => entry.id === data.folder) : null
        const folder = {
            id: data.id ?? `folder-${nextId++}`,
            name: data.name,
            type: data.type ?? 'Actor',
            folder: parent ? { id: parent.id } : null,
            depth: parent ? parent.depth + 1 : 1,
            flags: JSON.parse(JSON.stringify(data.flags ?? {})),
            delete: jest.fn(),
        }
        folder.update = jest.fn(async (changes) => {
            for (const [key, value] of Object.entries(changes)) {
                const parts = key.split('.')
                let cursor = folder
                for (const part of parts.slice(0, -1)) cursor = cursor[part] ??= {}
                const last = parts[parts.length - 1]
                cursor[last] =
                    value && typeof value === 'object'
                        ? { ...(cursor[last] ?? {}), ...value }
                        : value
            }
            return folder
        })
        folders.push(folder)
        return folder
    }

    actors.get = (id) => actors.find((actor) => actor.id === id)
    folders.get = (id) => folders.find((folder) => folder.id === id)
    game.actors = actors
    game.folders = folders
    game.world = { id: 'welt' }
    global.CONST = { FOLDER_MAX_DEPTH: 4 }
    global.Actor = {
        create: jest.fn(async (data) => {
            events.push(`actor:${data.name}`)
            return makeActor(data)
        }),
    }
    global.Folder = { create: jest.fn(async (data) => makeFolder(data)) }
    global.File = class {
        constructor(parts, name, options) {
            Object.assign(this, { parts, name, type: options?.type })
        }
    }
    const filePicker = {
        upload: jest.fn(async (source, directory, file) => ({ path: `${directory}/${file.name}` })),
        createDirectory: jest.fn(async () => ({})),
    }
    global.foundry.applications = { apps: { FilePicker: { implementation: filePicker } } }

    // The node test environment has no DOMParser: read the name out of the text.
    const parse = jest
        .spyOn(XmlCharacterImporter.prototype, 'parseCharacterXmlString')
        .mockImplementation((text) => {
            if (!text.includes('<Charakter'))
                throw new Error('Die Datei ist kein Sephrasto-Charakter.')
            const notes = /<Notiz>(.*?)<\/Notiz>/.exec(text)?.[1] ?? ''
            const mu = Number(/<MU>(\d+)<\/MU>/.exec(text)?.[1] ?? 9)
            const data = createCharacterData({
                name: /<Name>(.*?)<\/Name>/.exec(text)?.[1] ?? 'Unbenannt',
                notes,
                advantages: [...text.matchAll(/<Vorteil name="([^"]+)"\/>/g)].map(([, name]) => ({
                    name,
                })),
            })
            data.attributes.MU = mu
            return data
        })

    const served = manifest ?? rawManifest()
    const routes = new Map()
    const serve = (url, definition) => routes.set(url, definition)
    serve(MANIFEST_URL, { body: served, headers: { ETag: '"manifest-1"' } })
    for (const entry of served.charaktere) {
        if (entry.xml_url) serve(entry.xml_url, { body: characterXml(entry.name) })
        if (entry.json_url)
            serve(entry.json_url, { body: fixtureText('sumpfkrokodil.kreatur.json') })
        if (entry.portrait_url) serve(entry.portrait_url, { body: 'portrait' })
        if (entry.token_url) serve(entry.token_url, { body: 'token' })
    }
    for (const entry of served.regelwerke ?? []) {
        if (entry.url) serve(entry.url, { body: '<Datenbank/>' })
        if (entry.hausregeln_url) serve(entry.hausregeln_url, { body: '<Datenbank/>' })
    }
    serve(XML_LINK, {
        body: characterXml('Alrik'),
        headers: { 'Content-Type': 'application/xml' },
    })
    global.fetch = jest.fn(async (url, options = {}) => {
        const route = routes.get(url)
        if (!route) return response({ status: 404 })
        const definition = typeof route === 'function' ? route(options) : route
        const etag = definition.headers?.ETag
        if (etag && options.headers?.['If-None-Match'] === etag) return response({ status: 304 })
        return response(definition)
    })

    return {
        events,
        settingValues,
        packMap,
        actors,
        folders,
        makeActor,
        makeFolder,
        filePicker,
        serve,
        parse,
        fetchedUrls: () => fetch.mock.calls.map(([url]) => url),
    }
}

export function uninstallWorld() {
    jest.restoreAllMocks()
    for (const name of ['game', 'ui', 'CONST', 'Actor', 'Folder', 'File', 'fetch', 'DOMParser']) {
        delete global[name]
    }
    delete global.foundry.applications
}

/** The result `XMLRuleImporter.updateAndSyncPacks` reports for the fixture rule set. */
export const KROKODIL_PACK_IDS = Object.freeze({
    talente: 'world.krokodil-talente',
    uebernatuerlicheTalente: 'world.krokodil-uebernatuerlichetalente',
    vorteile: 'world.krokodil-vorteile',
    abgeleiteteWerte: 'world.krokodil-abgeleitetewerte',
})

export { IDS, MANIFEST_URL, rawManifest }
