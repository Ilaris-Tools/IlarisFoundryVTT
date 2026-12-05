/**
 * Portrait and token images of a sephrasto.de group.
 *
 * Images are copied into the world when a user clicks a sync action and are
 * then served by Foundry. An actor or token image never points at
 * sephrasto.de, so playing a world causes no traffic there.
 */
import { fetchBlob } from './client.js'

/** Image kinds a manifest can name. */
export const IMAGE_KINDS = Object.freeze(['portrait', 'token'])

/**
 * Images that count as "no image yet": Foundry's placeholder and the pictures
 * `IlarisActor.createDocuments` gives every new `held` or `kreatur` actor.
 */
const PLACEHOLDER_IMAGES = [
    'icons/svg/mystery-man.svg',
    'systems/Ilaris/assets/images/token/kreaturentypen/humanoid.png',
    'systems/Ilaris/assets/images/token/kreaturentypen/tier.png',
]

export const IMAGE_DECISION = Object.freeze({
    UPLOAD: 'upload',
    MISSING: 'skip-missing',
    UNCHANGED: 'skip-unchanged',
    FOREIGN: 'skip-foreign',
    NO_PERMISSION: 'no-permission',
})

/** Directory inside the world that holds the uploaded images. */
export function imageDirectory(worldId) {
    return `worlds/${worldId}/sephrasto`
}

/**
 * Stable path of one character image. A re-upload overwrites the same file.
 * @param {string} worldId
 * @param {string} charakterId
 * @param {'portrait'|'token'} kind
 * @returns {string}
 */
export function imagePath(worldId, charakterId, kind) {
    return `${imageDirectory(worldId)}/${charakterId}-${kind}.webp`
}

function withoutQuery(path) {
    return String(path ?? '').split('?')[0]
}

/**
 * Whether an image field is empty or still a placeholder.
 * @param {string|null} current - The actor's image
 * @param {string[]} [placeholders] - Further images that count as placeholders
 *   for this actor: on a creature, every creature-type icon
 */
export function isPlaceholderImage(current, placeholders = []) {
    const path = withoutQuery(current)
    return !path || PLACEHOLDER_IMAGES.includes(path) || placeholders.includes(path)
}

/** Whether an image field points at the sync's own upload. */
export function isOwnImage(current, ownPath) {
    return withoutQuery(current) === ownPath
}

/**
 * The image address with a cache-busting query, so clients reload a replaced file.
 * @param {string} path - Uploaded path
 * @param {string|null} etag - ETag from the manifest
 * @returns {string}
 */
export function versionedImagePath(path, etag) {
    const version = String(etag ?? '')
        .replace(/^W\//, '')
        .replace(/[^A-Za-z0-9_-]/g, '')
    return version ? `${path}?v=${version}` : path
}

/**
 * Decide what happens to one image of one character.
 * @param {Object} state
 * @param {string|null} state.url - Address in the manifest, `null` when there is no image
 * @param {string|null} state.etag - ETag in the manifest
 * @param {string|null} state.storedEtag - ETag recorded at the last upload
 * @param {string|null} state.current - The actor's current image
 * @param {string} state.ownPath - Path the sync uploads this image to
 * @param {boolean} state.canUpload - Whether the user holds `FILES_UPLOAD`
 * @param {string[]} [state.placeholders] - Further images that count as "no image yet"
 * @param {boolean} [state.force] - Also replace an image that was chosen in Foundry
 * @returns {string} One of `IMAGE_DECISION`
 */
export function decideImageUpdate({
    url,
    etag,
    storedEtag,
    current,
    ownPath,
    canUpload,
    placeholders = [],
    force = false,
}) {
    // A missing image never clears what the actor has.
    if (!url) return IMAGE_DECISION.MISSING
    // An image someone chose in Foundry is theirs to keep, unless the
    // selection asks for the image of sephrasto.de in any case.
    if (!force && !isPlaceholderImage(current, placeholders) && !isOwnImage(current, ownPath)) {
        return IMAGE_DECISION.FOREIGN
    }
    // A known ETag only says "already uploaded" while the actor still shows
    // that upload. An actor without an image takes the image again.
    if (isOwnImage(current, ownPath) && (etag ?? null) === (storedEtag ?? null)) {
        return IMAGE_DECISION.UNCHANGED
    }
    return canUpload ? IMAGE_DECISION.UPLOAD : IMAGE_DECISION.NO_PERMISSION
}

function filePicker() {
    const FilePicker = foundry.applications.apps.FilePicker
    return FilePicker.implementation ?? FilePicker
}

/**
 * Create the upload directory. The Foundry server lets only an Assistant GM
 * or above create a folder, whatever the user's file permissions are; every
 * other user uploads into the folder a game master's group run left behind.
 * A failure here never ends a run: the folder may exist already, and an
 * upload into a missing folder reports its own error.
 * @param {string} worldId
 * @param {Object} [options]
 * @param {boolean} [options.canCreate] - Whether the user may create folders
 */
export async function ensureImageDirectory(worldId, { canCreate = true } = {}) {
    if (!canCreate) return
    try {
        await filePicker().createDirectory('data', imageDirectory(worldId))
    } catch (error) {
        console.debug('Ilaris | sephrasto.de image folder not created:', error?.message ?? error)
    }
}

/**
 * Download one image and upload it into the world.
 * @param {Object} options
 * @param {string} options.url - Address in the manifest
 * @param {string} options.worldId
 * @param {string} options.charakterId
 * @param {'portrait'|'token'} options.kind
 * @param {string|null} options.etag - ETag from the manifest
 * @returns {Promise<string>} The image address to store on the actor
 */
export async function uploadImage({ url, worldId, charakterId, kind, etag }) {
    const blob = await fetchBlob(url)
    const path = imagePath(worldId, charakterId, kind)
    const fileName = path.split('/').pop()
    const file = new File([blob], fileName, { type: 'image/webp' })
    const result = await filePicker().upload(
        'data',
        imageDirectory(worldId),
        file,
        {},
        {
            notify: false,
        },
    )
    if (!result?.path) throw new Error('Das Bild konnte nicht hochgeladen werden.')
    return versionedImagePath(path, etag)
}
