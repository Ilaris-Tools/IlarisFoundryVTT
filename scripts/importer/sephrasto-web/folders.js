/**
 * Folder mirroring for a sephrasto.de group. The path and move decisions are
 * pure; `ensureFolderChain` talks to Foundry.
 */

/** Separator used when path segments have to share one folder. */
export const JOINED_SEGMENT_SEPARATOR = ' / '

/**
 * Split a manifest `ordner` into its folder names.
 * @param {string} ordner - "/"-separated path, empty for the group's root
 * @returns {string[]}
 */
export function splitOrdner(ordner) {
    return String(ordner ?? '')
        .split('/')
        .map((segment) => segment.trim())
        .filter(Boolean)
}

/**
 * Fit a path below the root folder into the folder depth Foundry allows.
 * Segments that no longer fit are joined into the deepest allowed folder.
 * @param {string} ordner - Manifest path
 * @param {Object} options
 * @param {number} options.availableDepth - Folder levels left below the root folder
 * @returns {{segments: string[], capped: boolean}}
 */
export function planFolderPath(ordner, { availableDepth }) {
    const segments = splitOrdner(ordner)
    const depth = Math.max(0, availableDepth)
    if (segments.length <= depth) return { segments, capped: false }
    if (depth === 0) return { segments: [], capped: true }
    return {
        segments: [
            ...segments.slice(0, depth - 1),
            segments.slice(depth - 1).join(JOINED_SEGMENT_SEPARATOR),
        ],
        capped: true,
    }
}

/**
 * Whether an update moves an actor to the folder its `ordner` now names.
 * The sync only moves what it placed itself: an actor a game master moved by
 * hand stays where it is.
 * @param {Object} state
 * @param {string} state.ordner - Path in the manifest
 * @param {string|null} state.storedOrdner - Path at the last sync
 * @param {string|null} state.currentFolderId - Where the actor is now
 * @param {string|null} state.placedFolderId - Where the last sync put it
 * @returns {'stay'|'move'|'skip'} `skip` means the path changed but the actor was moved by hand
 */
export function decideMove({ ordner, storedOrdner, currentFolderId, placedFolderId }) {
    if ((ordner ?? '') === (storedOrdner ?? '')) return 'stay'
    return (currentFolderId ?? null) === (placedFolderId ?? null) ? 'move' : 'skip'
}

/**
 * Find or create the folder chain for a path below the root folder.
 * Existing folders are reused by name; nothing is ever deleted or renamed.
 * @param {Folder} rootFolder - The group's root actor folder
 * @param {string[]} segments - Folder names below the root
 * @returns {Promise<Folder>} The deepest folder of the chain
 */
export async function ensureFolderChain(rootFolder, segments) {
    let parent = rootFolder
    for (const name of segments) {
        const existing = game.folders.find(
            (folder) =>
                folder.type === 'Actor' && folder.folder?.id === parent.id && folder.name === name,
        )
        parent = existing ?? (await Folder.create({ name, type: 'Actor', folder: parent.id }))
    }
    return parent
}

/**
 * All folders of a tree, the root included.
 * @param {Folder} rootFolder
 * @returns {Folder[]}
 */
export function folderTree(rootFolder) {
    const tree = [rootFolder]
    for (let position = 0; position < tree.length; position++) {
        const parentId = tree[position].id
        for (const folder of game.folders) {
            if (folder.type === 'Actor' && folder.folder?.id === parentId) tree.push(folder)
        }
    }
    return tree
}
