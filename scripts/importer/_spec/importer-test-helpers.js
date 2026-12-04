/**
 * Shared stubs for importer unit tests. The importer talks to Foundry through
 * `game`, `ui`, `Actor` and compendium packs; these helpers build minimal
 * stand-ins so the dialog-free cores can run under Jest's node environment.
 */

/** A compendium item as returned by `pack.getDocument`. */
export function createPackItem(pack, data) {
    return {
        ...data,
        _id: data._id,
        pack: pack.collection,
        toObject: () => JSON.parse(JSON.stringify(data)),
    }
}

/** A compendium pack with an index and lazy documents. */
export function createPack(collection, items = [], { readable = true } = {}) {
    const pack = {
        collection,
        documentName: 'Item',
        metadata: { id: collection, label: collection, name: collection.split('.').pop() },
        index: new Map(),
        getIndexCalls: 0,
        testUserPermission: jest.fn(() => readable),
    }
    const documents = new Map()
    items.forEach((item, position) => {
        const data = { _id: `${collection}-${position}`, system: {}, ...item }
        pack.index.set(data._id, { _id: data._id, name: data.name, type: data.type })
        documents.set(data._id, createPackItem(pack, data))
    })
    pack.getIndex = jest.fn(async () => {
        pack.getIndexCalls += 1
        return pack.index
    })
    pack.getDocument = jest.fn(async (id) => documents.get(id) ?? null)
    return pack
}

/** Install `game`, `ui` and `DOMParser` globals for one test. */
export function installFoundryGlobals({ packs = [], settings = {}, user = {} } = {}) {
    const packMap = new Map(packs.map((pack) => [pack.collection, pack]))
    const settingValues = { ...settings }
    global.DOMParser = class {
        parseFromString() {
            return {}
        }
    }
    global.ui = {
        notifications: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
    }
    global.game = {
        packs: {
            get: (id) => packMap.get(id),
            [Symbol.iterator]: () => packMap.values(),
        },
        settings: {
            get: jest.fn((scope, key) => settingValues[key] ?? '[]'),
            set: jest.fn(async (scope, key, value) => {
                settingValues[key] = value
                return value
            }),
        },
        user: { isGM: true, can: jest.fn(() => true), ...user },
        system: { id: 'Ilaris' },
    }
    return { settingValues, packMap }
}

/** An in-memory actor that records updates and embedded item changes. */
export function createActor({ name = 'Testheld', system = {}, items = [], flags = {} } = {}) {
    let nextId = 1
    const actor = {
        id: 'actor-1',
        name,
        type: 'held',
        isOwner: true,
        flags: JSON.parse(JSON.stringify(flags)),
        system: JSON.parse(JSON.stringify(system)),
        updates: [],
        items: [],
    }
    actor._source = { system: actor.system }
    // Like the system's data preparation: an energy maximum is what was bought,
    // minus what is bound, plus what the effects of the actor's items grant.
    const prepare = () => {
        const derived = (actor.system.abgeleitete ??= {})
        for (const [maximum, purchased, bound] of ENERGY_MAXIMA) {
            const granted = actor.items
                .flatMap((item) => item.effects ?? [])
                .flatMap((effect) => effect.changes ?? [])
                .filter((change) => change.key === `system.abgeleitete.${maximum}`)
                .reduce((sum, change) => sum + Number(change.value), 0)
            derived[maximum] =
                (Number(derived[purchased]) || 0) - (Number(derived[bound]) || 0) + granted
        }
    }
    const addItem = (data) => {
        const item = { id: `item-${nextId++}`, ...JSON.parse(JSON.stringify(data)) }
        item.system ??= {}
        actor.items.push(item)
        return item
    }
    items.forEach(addItem)
    prepare()
    actor.update = jest.fn(async (changes) => {
        actor.updates.push(JSON.parse(JSON.stringify(changes)))
        applyChanges(actor, changes)
        prepare()
        return actor
    })
    actor.createEmbeddedDocuments = jest.fn(async (type, list) => {
        const created = list.map(addItem)
        prepare()
        return created
    })
    actor.deleteEmbeddedDocuments = jest.fn(async (type, ids) => {
        actor.items = actor.items.filter((item) => !ids.includes(item.id))
        prepare()
        return ids
    })
    return actor
}

const ENERGY_MAXIMA = [
    ['asp', 'asp_zugekauft', 'gasp'],
    ['kap', 'kap_zugekauft', 'gkap'],
    ['gup', 'gup_zugekauft', 'ggup'],
]

/** Deep-merge an update payload into a target, supporting dotted keys. */
export function applyChanges(target, changes) {
    for (const [key, value] of Object.entries(changes)) {
        if (key.includes('.')) {
            const parts = key.split('.')
            let cursor = target
            for (const part of parts.slice(0, -1)) {
                cursor[part] ??= {}
                cursor = cursor[part]
            }
            assign(cursor, parts[parts.length - 1], value)
        } else {
            assign(target, key, value)
        }
    }
}

function assign(target, key, value) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
        target[key] ??= {}
        applyChanges(target[key], value)
    } else {
        target[key] = value
    }
}

/** Parsed character data as `parseCharacterXml` produces it. */
export function createCharacterData(overrides = {}) {
    return {
        name: 'Alrik',
        attributes: { CH: 2, FF: 3, GE: 4, IN: 5, KK: 6, KL: 7, KO: 8, MU: 9 },
        skills: [],
        supernaturalSkills: [],
        talents: [],
        supernaturalTalents: [],
        advantages: [],
        weapons: [],
        armors: [],
        energies: {},
        experience: { total: 0, spent: 0 },
        description: {},
        eigenheiten: [],
        notes: '',
        freeSkills: [],
        ...overrides,
    }
}
