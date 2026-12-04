/**
 * Orchestration of the sephrasto.de sync: group import and update for game
 * masters, the update of one linked actor for its owner, and the individual
 * XML link of an existing actor.
 *
 * Every write happens in the acting user's own client and is checked by
 * Foundry against that user's permissions. No client asks another client to
 * write anything.
 */
import { XmlCharacterImporter } from '../xml_character_importer.js'
import { XMLRuleImporter } from '../xml_rule_importer/index.js'
import { CompendiumCreator } from '../xml_rule_importer/utils/compendium-creator.js'
import { CompendiumUpdater } from '../xml_rule_importer/utils/compendium-updater.js'
import {
    ConfigureGameSettingsCategories,
    IlarisGameSettingNames,
} from '../../settings/configure-game-settings.model.js'
import { fetchManifest, fetchText } from './client.js'
import {
    RULE_STATUS,
    STATUS,
    changeReasons,
    diffCharacters,
    diffRuleSets,
    hasOpenRows,
    hasPendingChange,
    registryEntry,
} from './diff.js'
import { decideMove, ensureFolderChain, folderTree, planFolderPath } from './folders.js'
import {
    IMAGE_DECISION,
    IMAGE_KINDS,
    decideImageUpdate,
    ensureImageDirectory,
    imagePath,
    uploadImage,
} from './images.js'
import {
    CREATURE_TYPE_ICONS,
    buildCreature,
    creatureCreateData,
    creatureUpdate,
    parseCreatureFile,
} from './kreatur.js'
import {
    ART,
    SephrastoSyncError,
    normalizeManifestUrl,
    normalizeXmlUrl,
    ruleSetKey,
} from './manifest.js'
import { DEFAULT_PARTS, MESSAGES } from './texts.js'

export { DEFAULT_PARTS, MESSAGES, PART_LABELS } from './texts.js'

/** Rule packs a character's items are resolved in, by rule-importer pack key. */
const RESOLUTION_PACK_KEYS = [
    'fertigkeiten',
    'uebernatuerlicheFertigkeiten',
    'talente',
    'uebernatuerlicheTalente',
    'vorteile',
    'waffen',
    'ruestungen',
]

/**
 * World settings a rule set's packs are added to. `abgeleiteteWerte` is left
 * out on purpose: adding it would change derived-value formulas for the world.
 */
const PACK_SETTING_BY_KEY = Object.freeze({
    fertigkeiten: IlarisGameSettingNames.fertigkeitenPacks,
    uebernatuerlicheFertigkeiten: IlarisGameSettingNames.fertigkeitenPacks,
    talente: IlarisGameSettingNames.talentePacks,
    uebernatuerlicheTalente: IlarisGameSettingNames.talentePacks,
    vorteile: IlarisGameSettingNames.vorteilePacks,
    waffen: IlarisGameSettingNames.waffenPacks,
    manoever: IlarisGameSettingNames.manoeverPacks,
    waffeneigenschaften: IlarisGameSettingNames.waffeneigenschaftenPacks,
})

const SETTINGS_SCOPE = ConfigureGameSettingsCategories.Ilaris

// ---------------------------------------------------------------------------
// Stored state
// ---------------------------------------------------------------------------

/**
 * The sephrasto.de link stored on a folder or actor.
 * Flags are read by path: the system id is `Ilaris`, the flag scope `ilaris`.
 * @param {Folder|Actor} document
 * @returns {Object|null}
 */
export function getLink(document) {
    const link = document?.flags?.ilaris?.sephrasto
    return link && typeof link === 'object' && (link.quelle || link.manifestUrl) ? link : null
}

export function isGroupFolder(folder) {
    return folder?.type === 'Actor' && !!folder.flags?.ilaris?.sephrasto?.manifestUrl
}

export function isGroupLinked(actor) {
    return getLink(actor)?.quelle === 'gruppe'
}

export function isIndividuallyLinked(actor) {
    return getLink(actor)?.quelle === 'selbst'
}

/** An owner may link an unlinked character; one actor has at most one link. */
export function canLink(actor) {
    return !!actor?.isOwner && actor.type === 'held' && !getLink(actor)
}

/** An owner may update a linked character, or a creature of a group. */
export function canUpdate(actor) {
    if (!actor?.isOwner || !getLink(actor)) return false
    return actor.type === 'held' || (actor.type === 'kreatur' && isGroupLinked(actor))
}

/** Owners remove their own link; a group link is removed by the game master. */
export function canUnlink(actor) {
    if (!actor?.isOwner) return false
    return isIndividuallyLinked(actor) || (isGroupLinked(actor) && !!game.user.isGM)
}

/** The root folder of an already imported group. */
export function findGroupFolder(manifestUrl) {
    return (
        game.folders.find(
            (folder) => isGroupFolder(folder) && getLink(folder).manifestUrl === manifestUrl,
        ) ?? null
    )
}

/** The rule-set registry as the world stores it. */
function storedRegistry() {
    const registry = game.settings.get(SETTINGS_SCOPE, IlarisGameSettingNames.sephrastoRegelwerke)
    return registry && typeof registry === 'object' ? { ...registry } : {}
}

/**
 * The rule-set registry as it holds now: a rule set that lost one of its
 * compendiums counts as incomplete, like one whose import left entries out.
 */
function getRegistry() {
    const registry = {}
    for (const [key, entry] of Object.entries(storedRegistry())) {
        if (!entry || typeof entry !== 'object') continue
        const packMissing = Object.values(entry.packIds ?? {}).some((id) => !game.packs.get(id))
        registry[key] = packMissing ? { ...entry, unvollstaendig: true } : entry
    }
    return registry
}

function readPackSetting(settingName) {
    try {
        const value = JSON.parse(game.settings.get(SETTINGS_SCOPE, settingName) || '[]')
        return Array.isArray(value) ? value : []
    } catch {
        return []
    }
}

/** The kind of manifest entry an actor type is imported from. */
const ART_BY_ACTOR_TYPE = Object.freeze({ held: ART.CHARAKTER, kreatur: ART.KREATUR })

const candidate = (actor) => ({
    actorId: actor.id,
    name: actor.name,
    art: ART_BY_ACTOR_TYPE[actor.type],
})

/** Actors linked to a group and actors a group may adopt by name. */
function collectWorldState(manifestUrl, folder) {
    const treeIds = new Set(folder ? folderTree(folder).map((entry) => entry.id) : [])
    const linked = []
    const candidates = []
    for (const actor of game.actors) {
        const link = getLink(actor)
        if (link?.quelle === 'gruppe') {
            if (link.manifestUrl === manifestUrl) {
                linked.push({ actorId: actor.id, name: actor.name, link })
            }
        } else if (!ART_BY_ACTOR_TYPE[actor.type]) {
            continue
        } else if (link?.quelle === 'selbst') {
            candidates.push({ ...candidate(actor), grund: 'selbst' })
        } else if (!link && treeIds.has(actor.folder?.id)) {
            candidates.push({ ...candidate(actor), grund: 'ordner' })
        }
    }
    return { linked, candidates }
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

/** Everything one run did and did not do; shown in exactly one dialog. */
export function createSummary(title) {
    return {
        title,
        regelwerke: [],
        erstellt: [],
        aktualisiert: [],
        verknuepft: [],
        nichtGefunden: [],
        preEffekte: [],
        bilderHochgeladen: 0,
        bilderFremd: [],
        keineBildBerechtigung: false,
        ordnerGekuerzt: [],
        nichtVerschoben: [],
        entfernt: [],
        nichtUnterstuetzt: [],
        ausstehend: [],
        fehler: [],
        hinweise: [],
    }
}

function addReport(summary, name, report) {
    if (report?.missing?.length) {
        summary.nichtGefunden.push({ name, items: report.missing.map((entry) => entry.name) })
    }
    if (report?.inheritedPreEffects?.length) {
        summary.preEffekte.push({ name, items: [...report.inheritedPreEffects] })
    }
}

function errorMessage(error) {
    return error instanceof SephrastoSyncError
        ? error.message
        : `Unerwarteter Fehler: ${error?.message ?? error}`
}

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

/** Clean a part selection from a dialog or a stored choice. */
export function normalizeParts(parts, defaults = DEFAULT_PARTS) {
    const result = {}
    for (const key of Object.keys(DEFAULT_PARTS)) {
        result[key] = typeof parts?.[key] === 'boolean' ? parts[key] : defaults[key]
    }
    return result
}

/**
 * Map the offered parts to the importer's parts. Eigenheiten belong to the
 * character's values, as in the manual XML sync.
 */
export function toImporterParts(parts) {
    return {
        werte: !!parts.werte,
        eigenheiten: !!parts.werte,
        ausruestung: !!parts.ausruestung,
        notizen: !!parts.notizen,
    }
}

// ---------------------------------------------------------------------------
// Rule sets
// ---------------------------------------------------------------------------

function resolutionPackIds(entry) {
    return RESOLUTION_PACK_KEYS.map((key) => entry?.packIds?.[key]).filter(Boolean)
}

function packOrderFor(ref, registry) {
    return resolutionPackIds(registryEntry(registry, ruleSetKey(ref)))
}

/**
 * File name a rule set is imported under. It decides the pack ids, so a rule
 * set keeps the name of its first import. A name that is taken gets a suffix
 * from the rule set's `ref`: by another rule set of the same name, or by
 * compendiums of a manual rule import, which must not be overwritten.
 */
function ruleSetFileName(ruleSet, registry) {
    const known = registryEntry(registry, ruleSet.key)
    if (known?.name) return known.name
    const takenByRuleSet = Object.entries(registry).some(
        ([key, entry]) =>
            key !== ruleSet.key &&
            CompendiumCreator.sanitizePackId(entry.name ?? '') ===
                CompendiumCreator.sanitizePackId(ruleSet.name),
    )
    const takenByPacks = Object.keys(CompendiumUpdater.getPackIds(ruleSet.name)).length > 0
    return takenByRuleSet || takenByPacks
        ? `${ruleSet.name} ${String(ruleSet.ref ?? 'basis').slice(0, 8)}`
        : ruleSet.name
}

/** Add a rule set's packs to the world's pack settings, each at most once. */
async function wirePackSettings(packIds) {
    const additions = new Map()
    for (const [key, settingName] of Object.entries(PACK_SETTING_BY_KEY)) {
        if (!packIds?.[key]) continue
        if (!additions.has(settingName)) additions.set(settingName, [])
        additions.get(settingName).push(packIds[key])
    }
    let changed = false
    for (const [settingName, ids] of additions) {
        const current = readPackSetting(settingName)
        const missing = ids.filter((id) => !current.includes(id))
        if (missing.length === 0) continue
        await game.settings.set(
            SETTINGS_SCOPE,
            settingName,
            JSON.stringify([...current, ...missing]),
        )
        changed = true
    }
    return changed
}

/** The packs of an import that the rule set did not have before, by pack key. */
function newPackIds(packIds, known) {
    const before = new Set(Object.values(known?.packIds ?? {}))
    return Object.fromEntries(Object.entries(packIds ?? {}).filter(([, id]) => !before.has(id)))
}

const names = (entries) => entries.map((entry) => entry.name).join(', ')

/**
 * Import every rule set whose `(ref, version)` the world does not have yet.
 *
 * For house rules the file with what they add or change is imported, not the
 * complete database: everything else stays with the system's compendiums.
 * @returns {Promise<{registry: Object, failed: Set<string>}>}
 */
async function syncRuleSets(ruleSets, { includeBaseRules, summary, onProgress }) {
    const registry = getRegistry()
    const failed = new Set()
    let settingsChanged = false

    for (const ruleSet of ruleSets) {
        if (ruleSet.basis && !includeBaseRules) continue
        if (ruleSet.status === RULE_STATUS.AKTUELL) continue
        const label = ruleSet.version
            ? `${ruleSet.name} (Version ${ruleSet.version})`
            : ruleSet.name
        onProgress?.(`Importiere Regelwerk ${label}…`)
        try {
            const { text } = await fetchText(ruleSet.hausregelnUrl ?? ruleSet.url)
            const known = registryEntry(registry, ruleSet.key)
            const fileName = ruleSetFileName(ruleSet, registry)
            const file = new File([text], `${fileName}.xml`, { type: 'text/xml' })
            // The name is kept before the first compendium exists. An import
            // that fails or is cut off is repeated into the same compendiums
            // instead of taking what it left behind for a manual rule import.
            if (!known) {
                await game.settings.set(
                    SETTINGS_SCOPE,
                    IlarisGameSettingNames.sephrastoRegelwerke,
                    {
                        ...storedRegistry(),
                        [ruleSet.key]: {
                            version: null,
                            name: fileName,
                            packIds: {},
                            unvollstaendig: true,
                        },
                    },
                )
            }
            const result = await new XMLRuleImporter().updateAndSyncPacks(file, { notify: false })
            if (!result.success) throw new Error(result.error)

            const details = result.results ?? {}
            const errors = details.errors ?? []
            // Without one of its compendiums the rule set is not there: it is
            // not recorded, and its characters wait for the next run.
            const packErrors = errors.filter((entry) => entry.type === 'pack')
            if (packErrors.length > 0) {
                throw new SephrastoSyncError(
                    'rules-incomplete',
                    `Diese Kompendien konnten nicht angelegt oder geschrieben werden: ${names(packErrors)}.`,
                )
            }
            // Single entries that failed do not hold the characters back, but
            // the rule set stays marked and is imported again next time.
            const entryErrors = errors.filter((entry) => entry.type !== 'folder')

            const entry = {
                version: ruleSet.version,
                name: fileName,
                packIds: result.packIds ?? {},
            }
            if (entryErrors.length > 0) entry.unvollstaendig = true
            registry[ruleSet.key] = entry
            await game.settings.set(SETTINGS_SCOPE, IlarisGameSettingNames.sephrastoRegelwerke, {
                ...storedRegistry(),
                [ruleSet.key]: entry,
            })
            // Only packs that are new to the rule set are added: a pack the
            // game master took out of a setting stays out.
            settingsChanged =
                (await wirePackSettings(newPackIds(result.packIds, known))) || settingsChanged

            summary.regelwerke.push({
                name: label,
                status: ruleSet.status === RULE_STATUS.NEU ? 'importiert' : 'aktualisiert',
            })
            if (details.kept?.length) {
                summary.hinweise.push(
                    `Im Regelwerk „${ruleSet.name}“ fehlen Einträge in der neuen Fassung, die nicht aus dem Regelimport stammen. Sie wurden behalten: ${names(details.kept)}.`,
                )
            }
            if (entryErrors.length > 0) {
                summary.fehler.push({
                    name: label,
                    message: `${entryErrors.length} Einträge des Regelwerks konnten nicht übernommen werden: ${names(entryErrors)}. Das Regelwerk wird beim nächsten Aktualisieren erneut importiert.`,
                })
            }
        } catch (error) {
            failed.add(ruleSet.key)
            summary.regelwerke.push({ name: label, status: 'fehler' })
            summary.fehler.push({ name: label, message: errorMessage(error) })
        }
    }

    if (summary.regelwerke.some((entry) => entry.status !== 'fehler')) {
        summary.hinweise.push(MESSAGES.derivedValues)
    }
    if (settingsChanged) summary.hinweise.push(MESSAGES.reload)
    return { registry, failed }
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

function currentImage(actor, kind) {
    return kind === 'portrait' ? actor.img : actor.prototypeToken?.texture?.src
}

const IMAGE_FIELDS = { portrait: 'img', token: 'prototypeToken.texture.src' }

/**
 * Apply the image rule to one actor.
 * @returns {Promise<{portraitEtag: string|null, tokenEtag: string|null}>} The ETags
 *   to record: the manifest's for a handled image, the previous one for an image
 *   that still has to be uploaded by someone else.
 */
async function syncImages(actor, charakter, previous, { enabled, canUpload, summary, run }) {
    const etags = {}
    const updates = {}
    for (const kind of IMAGE_KINDS) {
        const etag = charakter[`${kind}Etag`] ?? null
        const storedEtag = previous?.[`${kind}Etag`] ?? null
        etags[kind] = storedEtag
        const decision = decideImageUpdate({
            url: charakter[`${kind}Url`],
            etag,
            storedEtag,
            current: currentImage(actor, kind),
            ownPath: imagePath(game.world.id, charakter.id, kind),
            canUpload,
            // A creature starts with the icon of its type, whichever that is.
            placeholders: actor.type === 'kreatur' ? CREATURE_TYPE_ICONS : [],
        })

        if (decision === IMAGE_DECISION.NO_PERMISSION) {
            summary.keineBildBerechtigung = true
            continue
        }
        if (!enabled) continue
        if (decision === IMAGE_DECISION.MISSING || decision === IMAGE_DECISION.UNCHANGED) {
            etags[kind] = etag
        } else if (decision === IMAGE_DECISION.FOREIGN) {
            etags[kind] = etag
            if (etag !== storedEtag && !summary.bilderFremd.includes(actor.name)) {
                summary.bilderFremd.push(actor.name)
            }
        } else if (decision === IMAGE_DECISION.UPLOAD) {
            try {
                run.imageDirectory ??= ensureImageDirectory(game.world.id, {
                    canCreate: !!game.user.isGM,
                })
                await run.imageDirectory
                updates[IMAGE_FIELDS[kind]] = await uploadImage({
                    url: charakter[`${kind}Url`],
                    worldId: game.world.id,
                    charakterId: charakter.id,
                    kind,
                    etag,
                })
                etags[kind] = etag
                summary.bilderHochgeladen += 1
            } catch (error) {
                summary.fehler.push({
                    name: actor.name,
                    message: `Bild (${kind === 'portrait' ? 'Portrait' : 'Token'}): ${errorMessage(error)}`,
                })
            }
        }
    }
    if (Object.keys(updates).length > 0) await actor.update(updates)
    return { portraitEtag: etags.portrait, tokenEtag: etags.token }
}

// ---------------------------------------------------------------------------
// Group import and update (game master)
// ---------------------------------------------------------------------------

/**
 * @param {Object} options
 * @param {string} [options.previousManifestUrl] - The link the group's folder
 *   and actors still carry, when the group comes under a new one
 */
function buildGroupPlan({ folder, manifestUrl, manifest, etag, previousManifestUrl = null }) {
    const { linked, candidates } = collectWorldState(previousManifestUrl ?? manifestUrl, folder)
    return {
        status: 'ok',
        folder,
        manifestUrl,
        previousManifestUrl,
        ersetzterLink: !!previousManifestUrl,
        manifest,
        etag,
        ruleSets: diffRuleSets(manifest, getRegistry()),
        rows: diffCharacters(manifest, { linked, candidates }),
        parts: normalizeParts(folder ? getLink(folder).updateAuswahl : null),
        canUpload: !!game.user.can('FILES_UPLOAD'),
    }
}

function requireGameMaster() {
    if (!game.user.isGM) throw new SephrastoSyncError('forbidden', MESSAGES.gmOnly)
}

/**
 * Fetch and validate the manifest behind a pasted link. Writes nothing.
 * @param {string} linkInput - What the game master pasted
 * @returns {Promise<Object>} A plan, or `{status: 'exists', folder}` when the
 *   group was imported before
 */
export async function prepareGroupImport(linkInput) {
    requireGameMaster()
    const manifestUrl = normalizeManifestUrl(linkInput)
    const folder = findGroupFolder(manifestUrl)
    if (folder) return { status: 'exists', folder }
    const result = await fetchManifest(manifestUrl)
    const replaced = findGroupUnderOtherLink(result.manifest, manifestUrl)
    if (replaced) {
        return buildGroupPlan({
            folder: replaced,
            manifestUrl,
            previousManifestUrl: getLink(replaced).manifestUrl,
            ...result,
        })
    }
    return buildGroupPlan({ folder: null, manifestUrl, ...result })
}

function originOf(address) {
    try {
        return new URL(address).origin
    } catch {
        return null
    }
}

/**
 * The folder of a group that was imported under another link. A sync link can
 * be revoked and created again; the group behind it stays the same. It is
 * recognised by its name together with a character the folder's group already
 * holds, so that a second import does not create everything twice.
 */
function findGroupUnderOtherLink(manifest, manifestUrl) {
    const ids = new Set(manifest.charaktere.map((charakter) => charakter.id))
    const origin = new URL(manifestUrl).origin
    return (
        game.folders.find((folder) => {
            if (!isGroupFolder(folder)) return false
            const link = getLink(folder)
            if (link.gruppe !== manifest.gruppe) return false
            // A new link of the same group is on the same server. Name and
            // character ids are readable by every player of the world, so
            // they alone must not move a group to another server.
            if (originOf(link.manifestUrl) !== origin) return false
            return collectWorldState(link.manifestUrl, folder).linked.some((entry) =>
                ids.has(entry.link.charakterId),
            )
        }) ?? null
    )
}

/**
 * Revalidate the manifest of an imported group and diff it. Writes nothing.
 * @param {Folder} folder - The group's root folder
 * @param {Object} [options]
 * @param {boolean} [options.force] - Fetch the manifest even if it is unchanged
 * @returns {Promise<Object>} A plan, or `{status: 'unchanged'}` on 304
 */
export async function prepareGroupUpdate(folder, { force = false } = {}) {
    requireGameMaster()
    const link = getLink(folder)
    if (!link?.manifestUrl) {
        throw new SephrastoSyncError(
            'not-linked',
            'Dieser Ordner ist nicht mit sephrasto.de verknüpft.',
        )
    }
    const { linked } = collectWorldState(link.manifestUrl, folder)
    // A rule set that has to be imported again is not a change of the manifest.
    const registry = getRegistry()
    // The base rules are imported only on request and never hold a group up.
    const rulesPending = linked.some((entry) => {
        const ref = entry.link.regelwerk?.ref ?? null
        return ref !== null && registryEntry(registry, ruleSetKey(ref))?.unvollstaendig
    })
    const etag =
        force || rulesPending || hasPendingChange(linked) ? null : (link.manifestEtag ?? null)
    const result = await fetchManifest(link.manifestUrl, { etag })
    if (result.status === 'unchanged') return { status: 'unchanged', folder }
    return buildGroupPlan({ folder, manifestUrl: link.manifestUrl, ...result })
}

function groupLink({ plan, charakter, previous, wertePart, images, ordnerId }) {
    return {
        quelle: 'gruppe',
        manifestUrl: plan.manifestUrl,
        charakterId: charakter.id,
        // The change markers follow the values: a run without "Werte und
        // Fähigkeiten" leaves the character listed as changed.
        aktualisiertAm: wertePart ? charakter.aktualisiertAm : (previous?.aktualisiertAm ?? null),
        regelwerk: wertePart
            ? { ref: charakter.regelwerk.ref, version: charakter.regelwerk.version }
            : (previous?.regelwerk ?? null),
        portraitEtag: images.portraitEtag,
        tokenEtag: images.tokenEtag,
        ordner: charakter.ordner,
        ordnerId,
        // An adopted actor loses its individual link.
        xmlUrl: null,
    }
}

async function resolveTargetFolder(folder, charakter, summary) {
    const availableDepth = CONST.FOLDER_MAX_DEPTH - (folder.depth ?? 1)
    const plan = planFolderPath(charakter.ordner, { availableDepth })
    if (plan.capped && !summary.ordnerGekuerzt.includes(charakter.ordner)) {
        summary.ordnerGekuerzt.push(charakter.ordner)
    }
    return ensureFolderChain(folder, plan.segments)
}

// ---------------------------------------------------------------------------
// Sources: a character's XML, a creature's file
// ---------------------------------------------------------------------------

/**
 * A character fetched from its XML: how to create an actor from it and how to
 * apply it to an existing one.
 */
async function characterSource(charakter, { registry, parts, summary }) {
    const { text } = await fetchText(charakter.xmlUrl)
    const importer = new XmlCharacterImporter()
    const characterData = importer.parseCharacterXmlString(text)
    const packOrder = packOrderFor(charakter.regelwerk.ref, registry)
    return {
        async create(folderId, flags) {
            const { actor, report } = await importer.createActorFromCharacterData(characterData, {
                fileName: charakter.name,
                folderId,
                packOrder,
                flags,
                markAsImported: true,
            })
            addReport(summary, actor.name, report)
            return actor
        },
        async apply(actor) {
            if (actor.type !== 'held') {
                throw new SephrastoSyncError(
                    'wrong-type',
                    'Der verknüpfte Akteur ist kein Charakter.',
                )
            }
            const report = await importer.applyCharacterDataToActor(actor, characterData, {
                parts: toImporterParts(parts),
                packOrder,
            })
            addReport(summary, actor.name, report)
        },
    }
}

/**
 * Compendium entries for a creature's rule references, from the packs the
 * world configured for each kind. Entries are returned as plain data.
 */
function creatureLookup(importer = new XmlCharacterImporter()) {
    const types = {
        vorteil: 'vorteil',
        manoever: 'manoever',
        waffeneigenschaft: 'waffeneigenschaft',
        uebernatuerlicheFertigkeit: 'uebernatuerlicheFertigkeit',
        spruch: ['zauber', 'liturgie', 'anrufung'],
        talent: ['talent', 'fertigkeit'],
    }
    return async (kind, name) => {
        if (!types[kind]) return null
        const item = await importer.findItemInCompendium(name, types[kind], [])
        return item ? item.toObject() : null
    }
}

async function fetchCreature(jsonUrl) {
    const { text } = await fetchText(jsonUrl)
    let raw
    try {
        raw = JSON.parse(text)
    } catch {
        throw new SephrastoSyncError(
            'invalid-creature',
            'Die Kreaturendatei ist fehlerhaft: Sie ist kein JSON.',
        )
    }
    return parseCreatureFile(raw)
}

/**
 * A creature fetched from its file. The file is validated and mapped before
 * anything is written. Creatures have one part: "Werte und Fähigkeiten".
 */
async function creatureSource(charakter, { parts, summary, run }) {
    const kreatur = await fetchCreature(charakter.jsonUrl)
    run.creatureLookup ??= creatureLookup()
    const built = await buildCreature(kreatur, run.creatureLookup)
    const report = (actor) => {
        if (built.missing.length === 0) return
        summary.nichtGefunden.push({ name: actor.name, items: [...built.missing] })
    }
    return {
        async create(folderId, flags) {
            const actor = await Actor.create({
                ...creatureCreateData(built),
                folder: folderId,
                flags,
            })
            if (!actor) {
                throw new SephrastoSyncError(
                    'not-created',
                    'Die Kreatur konnte nicht angelegt werden.',
                )
            }
            report(actor)
            return actor
        },
        async apply(actor) {
            if (actor.type !== 'kreatur') {
                throw new SephrastoSyncError(
                    'wrong-type',
                    'Der verknüpfte Akteur ist keine Kreatur.',
                )
            }
            if (!parts.werte) return
            // Play state (wounds, exhaustion, current energy) and items added
            // in Foundry are not part of the update.
            const { changes, deleteIds, items } = creatureUpdate(actor, built)
            await actor.update(changes)
            // The sheet lists items in the order they were created, and Foundry
            // does not keep the order of a batch: one request per item.
            for (const item of items) await actor.createEmbeddedDocuments('Item', [item])
            // The old items go last: a run that breaks off leaves the creature
            // with too many items, never without its attacks. The next run
            // removes everything an import created and starts over.
            if (deleteIds.length > 0) await actor.deleteEmbeddedDocuments('Item', deleteIds)
            report(actor)
        },
    }
}

function sourceFor(charakter, context) {
    return charakter.art === ART.KREATUR
        ? creatureSource(charakter, context)
        : characterSource(charakter, context)
}

async function syncGroupCharacter(row, context) {
    const { plan, folder, parts, summary, run } = context
    const charakter = row.charakter
    const source = await sourceFor(charakter, context)
    const imageOptions = { canUpload: plan.canUpload, summary, run }

    if (row.status === STATUS.NEU) {
        const target = await resolveTargetFolder(folder, charakter, summary)
        // The link is stored at creation, without change markers: a run that
        // fails afterwards finds this actor by its character id instead of
        // creating it twice, and lists it as changed until a run completes.
        const initialLink = groupLink({
            plan,
            charakter,
            wertePart: false,
            images: { portraitEtag: null, tokenEtag: null },
            ordnerId: target.id,
        })
        const actor = await source.create(target.id, { ilaris: { sephrasto: initialLink } })
        // A new actor is created completely: the parts are a choice for
        // actors that exist already.
        const images = await syncImages(actor, charakter, null, {
            ...imageOptions,
            enabled: true,
        })
        await actor.update({
            'flags.ilaris.sephrasto': groupLink({
                plan,
                charakter,
                wertePart: true,
                images,
                ordnerId: target.id,
            }),
        })
        summary.erstellt.push(actor.name)
        return
    }

    const actor = game.actors.get(row.actorId)
    if (!actor) throw new Error('Der Akteur existiert nicht mehr.')
    const previous = row.status === STATUS.VERKNUEPFEN ? null : getLink(actor)
    await source.apply(actor)

    let ordnerId = previous?.ordnerId ?? null
    const move =
        row.status === STATUS.VERKNUEPFEN
            ? 'move'
            : decideMove({
                  ordner: charakter.ordner,
                  storedOrdner: previous?.ordner,
                  currentFolderId: actor.folder?.id ?? null,
                  placedFolderId: previous?.ordnerId ?? null,
              })
    if (move === 'move') {
        const target = await resolveTargetFolder(folder, charakter, summary)
        if ((actor.folder?.id ?? null) !== target.id) await actor.update({ folder: target.id })
        ordnerId = target.id
    } else if (move === 'skip') {
        summary.nichtVerschoben.push(actor.name)
    }

    const images = await syncImages(actor, charakter, previous, {
        ...imageOptions,
        enabled: parts.bilder,
    })
    await actor.update({
        'flags.ilaris.sephrasto': groupLink({
            plan,
            charakter,
            previous,
            wertePart: parts.werte,
            images,
            ordnerId,
        }),
    })
    ;(row.status === STATUS.VERKNUEPFEN ? summary.verknuepft : summary.aktualisiert).push(
        actor.name,
    )
}

/**
 * Run a group import or update: rule sets, then pack settings, then characters
 * and creatures.
 * @param {Object} plan - From `prepareGroupImport` or `prepareGroupUpdate`
 * @param {Object} choice
 * @param {string[]} choice.selectedKeys - Keys of the rows to create or update
 * @param {Object} [choice.parts] - Parts to apply to existing actors
 * @param {string} [choice.folderName] - Name of the new root folder (import only)
 * @param {boolean} [choice.includeBaseRules] - Also import the Ilaris base rules
 * @param {Function} [choice.onProgress] - Receives a German progress text
 * @returns {Promise<Object>} Summary
 */
export async function applyGroupPlan(
    plan,
    { selectedKeys = [], parts, folderName, includeBaseRules = false, onProgress } = {},
) {
    requireGameMaster()
    const { manifest } = plan
    const isImport = !plan.folder
    const chosenParts = normalizeParts(parts, plan.parts)
    const summary = createSummary(
        isImport
            ? `Gruppe „${manifest.gruppe}“ importiert`
            : `Gruppe „${manifest.gruppe}“ aktualisiert`,
    )

    const folder =
        plan.folder ??
        (await Folder.create({
            name: String(folderName ?? '').trim() || manifest.gruppe,
            type: 'Actor',
            flags: {
                ilaris: {
                    sephrasto: {
                        manifestUrl: plan.manifestUrl,
                        gruppe: manifest.gruppe,
                        manifestEtag: null,
                        letzterSync: null,
                        updateAuswahl: chosenParts,
                    },
                },
            },
        }))

    if (plan.ersetzterLink) {
        // Folder and actors move to the new link before anything is fetched: a
        // run that is cut off later must not leave them on different links.
        // Every actor of the group moves, also those this run does not touch:
        // otherwise the next update would list them as new.
        const { linked } = collectWorldState(plan.previousManifestUrl, folder)
        await folder.update({
            'flags.ilaris.sephrasto': {
                ...getLink(folder),
                manifestUrl: plan.manifestUrl,
                manifestEtag: null,
            },
        })
        for (const entry of linked) {
            await game.actors
                .get(entry.actorId)
                ?.update({ 'flags.ilaris.sephrasto.manifestUrl': plan.manifestUrl })
        }
        summary.hinweise.push(MESSAGES.linkReplaced)
    }

    // Fixed order: rule sets, pack settings (inside syncRuleSets), characters.
    const { registry, failed } = await syncRuleSets(plan.ruleSets, {
        includeBaseRules,
        summary,
        onProgress,
    })

    const selected = new Set(selectedKeys)
    const run = {}
    // Leave the image folder behind even when this run uploads nothing: an
    // owner who is not a game master cannot create it later.
    run.imageDirectory = ensureImageDirectory(game.world.id)
    await run.imageDirectory
    for (const row of plan.rows) {
        const name = row.charakter?.name ?? row.actorName
        if (row.status === STATUS.ENTFERNT) {
            summary.entfernt.push(name)
            continue
        }
        if (row.status === STATUS.NICHT_UNTERSTUETZT) {
            summary.nichtUnterstuetzt.push(name)
            continue
        }
        if (!selected.has(row.key)) {
            if (row.status !== STATUS.UNVERAENDERT) summary.ausstehend.push(name)
            continue
        }
        // A creature brings no rule set: it never waits for one.
        const ruleKey = ruleSetKey(row.charakter.regelwerk.ref)
        if (row.charakter.art !== ART.KREATUR && failed.has(ruleKey)) {
            summary.ausstehend.push(name)
            summary.fehler.push({
                name,
                message: `Das Regelwerk „${row.charakter.regelwerk.name}“ konnte nicht importiert werden.`,
            })
            continue
        }
        onProgress?.(`Synchronisiere ${name}…`)
        try {
            await syncGroupCharacter(row, {
                plan,
                folder,
                parts: chosenParts,
                registry,
                summary,
                run,
            })
        } catch (error) {
            summary.ausstehend.push(name)
            summary.fehler.push({ name, message: errorMessage(error) })
        }
    }

    // The manifest's ETag is stored only when nothing is left to do: no failed
    // step, no entry that was left out, no change the chosen parts skipped.
    // Otherwise the next update would answer "nothing changed" while it is not.
    const rowsAfter = diffCharacters(manifest, collectWorldState(plan.manifestUrl, folder))
    const complete =
        summary.fehler.length === 0 && !summary.keineBildBerechtigung && !hasOpenRows(rowsAfter)
    await folder.update({
        'flags.ilaris.sephrasto': {
            manifestUrl: plan.manifestUrl,
            gruppe: manifest.gruppe,
            manifestEtag: complete ? (plan.etag ?? null) : null,
            letzterSync: new Date().toISOString(),
            updateAuswahl: chosenParts,
        },
    })
    summary.folderId = folder.id
    return summary
}

// ---------------------------------------------------------------------------
// Update of one linked actor (owner)
// ---------------------------------------------------------------------------

/**
 * A group character can only be applied against the rules it was built with.
 * Only a game master can import them, so everyone else is stopped here.
 */
function assertRulesAvailable(charakter) {
    if (charakter.regelwerk.ref === null) return
    const known = registryEntry(getRegistry(), ruleSetKey(charakter.regelwerk.ref))
    const askFor = game.user.isGM
        ? 'Aktualisiere zuerst die Gruppe über ihren Ordner.'
        : 'Bitte deine SL, die Gruppe zu aktualisieren.'
    if (!known || (known.version ?? 0) < (charakter.regelwerk.version ?? 0)) {
        throw new SephrastoSyncError(
            'rules-missing',
            `Das Regelwerk „${charakter.regelwerk.name}“ (Version ${charakter.regelwerk.version}) ist in dieser Welt noch nicht vorhanden. ${askFor}`,
        )
    }
    for (const packId of resolutionPackIds(known)) {
        const pack = game.packs.get(packId)
        if (!pack) {
            throw new SephrastoSyncError(
                'rules-missing',
                `Dem Regelwerk „${charakter.regelwerk.name}“ fehlt in dieser Welt ein Kompendium. ${askFor}`,
            )
        }
        if (!pack.testUserPermission(game.user, 'OBSERVER')) {
            throw new SephrastoSyncError(
                'pack-unreadable',
                `Das Kompendium „${pack.metadata?.label ?? packId}“ des Regelwerks „${charakter.regelwerk.name}“ ist für dich nicht lesbar. Bitte deine SL, es freizugeben.`,
            )
        }
    }
}

function requireUpdatable(actor) {
    if (!canUpdate(actor)) {
        throw new SephrastoSyncError(
            'forbidden',
            'Du kannst nur eigene, mit sephrasto.de verknüpfte Charaktere und Kreaturen aktualisieren.',
        )
    }
}

/**
 * Look up what an update of one actor would do. Writes nothing.
 * @param {Actor} actor - A linked actor the user owns
 * @returns {Promise<Object>} Plan with `art` `gruppe` or `selbst`
 */
export async function prepareActorUpdate(actor) {
    requireUpdatable(actor)
    const link = getLink(actor)
    if (link.quelle === 'selbst') {
        // An individual link is the manual XML sync with the file fetched from
        // the link: no change detection, no images, no rule sets.
        return {
            art: 'selbst',
            actor,
            parts: { werte: true, ausruestung: false, notizen: false },
        }
    }

    // An owner can write the flags of an actor, but not those of a folder: the
    // address is only used when a group folder of the world carries it too.
    if (!findGroupFolder(link.manifestUrl)) {
        throw new SephrastoSyncError('not-linked', MESSAGES.groupGone)
    }
    const { manifest } = await fetchManifest(link.manifestUrl)
    const charakter = manifest.charaktere.find((entry) => entry.id === link.charakterId)
    if (!charakter || ART_BY_ACTOR_TYPE[actor.type] !== charakter.art) {
        throw new SephrastoSyncError(
            'removed',
            actor.type === 'kreatur' ? MESSAGES.removedCreature : MESSAGES.removed,
        )
    }
    if (charakter.art !== ART.KREATUR) assertRulesAvailable(charakter)

    const canUpload = !!game.user.can('FILES_UPLOAD')
    const gruende = changeReasons(charakter, link)
    return {
        art: 'gruppe',
        actor,
        charakter,
        gruende,
        canUpload,
        parts: { ...DEFAULT_PARTS, bilder: canUpload },
    }
}

/**
 * Apply an owner's update.
 * @param {Object} plan - From `prepareActorUpdate`
 * @param {Object} [choice]
 * @param {Object} [choice.parts] - Parts to apply
 * @returns {Promise<Object>} Summary
 */
export async function applyActorUpdate(plan, { parts } = {}) {
    const { actor } = plan
    requireUpdatable(actor)
    const link = getLink(actor)
    const summary = createSummary(`„${actor.name}“ aktualisiert`)
    const importer = new XmlCharacterImporter()

    if (plan.art === 'selbst') {
        const chosen = normalizeParts({ ...parts, bilder: false }, { ...plan.parts, bilder: false })
        const characterData = await fetchCharacter(link.xmlUrl, importer)
        const report = await importer.applyCharacterDataToActor(actor, characterData, {
            parts: toImporterParts(chosen),
        })
        addReport(summary, actor.name, report)
        summary.aktualisiert.push(actor.name)
        return summary
    }

    const { charakter } = plan
    const chosen = normalizeParts(parts, plan.parts)
    if (!plan.canUpload) chosen.bilder = false
    const source = await sourceFor(charakter, {
        registry: getRegistry(),
        parts: chosen,
        summary,
        run: {},
    })
    await source.apply(actor)

    const images = await syncImages(actor, charakter, link, {
        enabled: chosen.bilder,
        canUpload: plan.canUpload,
        summary,
        run: {},
    })
    await actor.update({
        'flags.ilaris.sephrasto': {
            aktualisiertAm: chosen.werte ? charakter.aktualisiertAm : (link.aktualisiertAm ?? null),
            regelwerk: chosen.werte
                ? { ref: charakter.regelwerk.ref, version: charakter.regelwerk.version }
                : (link.regelwerk ?? null),
            ...images,
        },
    })
    summary.aktualisiert.push(actor.name)
    if (summary.keineBildBerechtigung) summary.hinweise.push(MESSAGES.noUploadPermission)
    return summary
}

// ---------------------------------------------------------------------------
// Individual XML link
// ---------------------------------------------------------------------------

async function fetchCharacter(xmlUrl, importer = new XmlCharacterImporter()) {
    const { text, contentType } = await fetchText(xmlUrl)
    if (/pdf/i.test(contentType) || text.trimStart().startsWith('%PDF')) {
        throw new SephrastoSyncError('pdf-link', MESSAGES.pdfLink)
    }
    try {
        return importer.parseCharacterXmlString(text)
    } catch {
        throw new SephrastoSyncError('no-character', MESSAGES.noCharacter)
    }
}

/**
 * Check a pasted XML download link by fetching it once. Writes nothing.
 * @param {string} linkInput
 * @returns {Promise<{xmlUrl: string, name: string}>}
 */
export async function validateXmlLink(linkInput) {
    const xmlUrl = normalizeXmlUrl(linkInput)
    const characterData = await fetchCharacter(xmlUrl)
    return { xmlUrl, name: characterData.name ?? '' }
}

/**
 * Link an existing actor to a character's XML download link.
 * No actor is created, so `ACTOR_CREATE` is not needed.
 * @param {Actor} actor - An unlinked character the user owns
 * @param {string} xmlUrl - A validated XML download link
 */
export async function linkActor(actor, xmlUrl) {
    if (!canLink(actor)) {
        throw new SephrastoSyncError(
            'forbidden',
            'Nur eigene, noch nicht verknüpfte Charaktere können verknüpft werden.',
        )
    }
    await actor.update({ 'flags.ilaris.sephrasto': { quelle: 'selbst', xmlUrl } })
}

/**
 * Remove the link of an actor. The actor's other data stays as it is.
 * @param {Actor} actor
 */
export async function unlinkActor(actor) {
    if (!canUnlink(actor)) {
        throw new SephrastoSyncError('forbidden', 'Diese Verknüpfung kannst du nicht lösen.')
    }
    await actor.update({ 'flags.ilaris.sephrasto': null })
}
