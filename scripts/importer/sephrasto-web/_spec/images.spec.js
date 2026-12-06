import {
    IMAGE_DECISION,
    decideImageUpdate,
    ensureImageDirectory,
    imagePath,
    isOwnImage,
    isPlaceholderImage,
    uploadImage,
    versionedImagePath,
} from '../images.js'

const ownPath = imagePath('welt', 'char-1', 'portrait')

const state = (overrides = {}) => ({
    url: 'https://sephrasto.de/api/sammlungs-link/t/charaktere/char-1/portrait.webp',
    etag: '"e2"',
    storedEtag: '"e1"',
    current: `${ownPath}?v=e1`,
    ownPath,
    canUpload: true,
    ...overrides,
})

describe('decideImageUpdate', () => {
    it('uploads a changed image over the sync’s own upload', () => {
        expect(decideImageUpdate(state())).toBe(IMAGE_DECISION.UPLOAD)
    })

    it.each(['', null, 'icons/svg/mystery-man.svg'])(
        'uploads when the actor has no image yet (%p)',
        (current) => {
            expect(decideImageUpdate(state({ current, storedEtag: null }))).toBe(
                IMAGE_DECISION.UPLOAD,
            )
        },
    )

    it('keeps an image someone chose in Foundry', () => {
        expect(decideImageUpdate(state({ current: 'worlds/welt/eigenes-bild.png' }))).toBe(
            IMAGE_DECISION.FOREIGN,
        )
    })

    it('never clears an image when the manifest names none', () => {
        expect(decideImageUpdate(state({ url: null, etag: null }))).toBe(IMAGE_DECISION.MISSING)
    })

    it('uploads again when the actor lost its image although the ETag is known', () => {
        expect(
            decideImageUpdate(
                state({
                    storedEtag: '"e2"',
                    current: 'systems/Ilaris/assets/images/token/kreaturentypen/humanoid.png',
                }),
            ),
        ).toBe(IMAGE_DECISION.UPLOAD)
        expect(decideImageUpdate(state({ storedEtag: '"e2"', current: '' }))).toBe(
            IMAGE_DECISION.UPLOAD,
        )
    })

    it('skips an unchanged ETag', () => {
        expect(decideImageUpdate(state({ storedEtag: '"e2"' }))).toBe(IMAGE_DECISION.UNCHANGED)
    })

    it('reports a missing upload permission instead of uploading', () => {
        expect(decideImageUpdate(state({ canUpload: false }))).toBe(IMAGE_DECISION.NO_PERMISSION)
    })
})

describe('image paths', () => {
    it('uses a stable path per character below the world', () => {
        expect(ownPath).toBe('worlds/welt/sephrasto/char-1-portrait.webp')
        expect(imagePath('welt', 'char-1', 'token')).toBe('worlds/welt/sephrasto/char-1-token.webp')
    })

    it('recognises own uploads regardless of the cache-busting query', () => {
        expect(isOwnImage(`${ownPath}?v=abc`, ownPath)).toBe(true)
        expect(isOwnImage('worlds/welt/sephrasto/char-2-portrait.webp', ownPath)).toBe(false)
        expect(isPlaceholderImage('icons/svg/mystery-man.svg')).toBe(true)
        expect(isPlaceholderImage(ownPath)).toBe(false)
    })

    it('treats the images the system gives a new actor as "no image yet"', () => {
        expect(
            isPlaceholderImage('systems/Ilaris/assets/images/token/kreaturentypen/humanoid.png'),
        ).toBe(true)
        expect(
            isPlaceholderImage('systems/Ilaris/assets/images/token/kreaturentypen/tier.png'),
        ).toBe(true)
        // Another picture from the same folder was chosen by someone.
        expect(
            isPlaceholderImage('systems/Ilaris/assets/images/token/kreaturentypen/untot.png'),
        ).toBe(false)
    })

    it('counts further images as "no image yet" when the caller names them', () => {
        // On a creature every creature-type icon is a placeholder.
        const untot = 'systems/Ilaris/assets/images/token/kreaturentypen/untot.png'

        expect(isPlaceholderImage(untot, [untot])).toBe(true)
        expect(decideImageUpdate(state({ current: untot, storedEtag: null }))).toBe(
            IMAGE_DECISION.FOREIGN,
        )
        expect(
            decideImageUpdate(state({ current: untot, storedEtag: null, placeholders: [untot] })),
        ).toBe(IMAGE_DECISION.UPLOAD)
    })

    it('replaces an image chosen in Foundry only when it is forced', () => {
        const chosen = state({ current: 'worlds/welt/eigenes.png', etag: '"e1"' })

        expect(decideImageUpdate(chosen)).toBe(IMAGE_DECISION.FOREIGN)
        expect(decideImageUpdate({ ...chosen, force: true })).toBe(IMAGE_DECISION.UPLOAD)
        expect(decideImageUpdate({ ...chosen, force: true, canUpload: false })).toBe(
            IMAGE_DECISION.NO_PERMISSION,
        )
        // Forcing never uploads what is there already, and never clears an image.
        expect(decideImageUpdate(state({ etag: '"e1"', force: true }))).toBe(
            IMAGE_DECISION.UNCHANGED,
        )
        expect(decideImageUpdate({ ...chosen, url: null, force: true })).toBe(
            IMAGE_DECISION.MISSING,
        )
    })

    it('adds the ETag as a cache-busting query', () => {
        expect(versionedImagePath(ownPath, 'W/"ab-12"')).toBe(`${ownPath}?v=ab-12`)
        expect(versionedImagePath(ownPath, null)).toBe(ownPath)
    })
})

describe('upload', () => {
    let filePicker

    beforeEach(() => {
        filePicker = {
            upload: jest.fn(async (source, directory, file) => ({
                path: `${directory}/${file.name}`,
            })),
            createDirectory: jest.fn(async () => ({})),
        }
        global.foundry.applications = { apps: { FilePicker: { implementation: filePicker } } }
        global.File = class {
            constructor(parts, name, options) {
                Object.assign(this, { parts, name, type: options?.type })
            }
        }
        global.fetch = jest.fn(async () => ({
            status: 200,
            ok: true,
            headers: { get: () => null },
            blob: async () => ({ size: 38 }),
        }))
    })

    afterEach(() => {
        delete global.foundry.applications
        delete global.File
        delete global.fetch
    })

    it('copies the image into the world and returns a world address', async () => {
        const path = await uploadImage({
            url: 'https://sephrasto.de/api/sammlungs-link/t/charaktere/char-1/portrait.webp',
            worldId: 'welt',
            charakterId: 'char-1',
            kind: 'portrait',
            etag: '"e2"',
        })

        expect(path).toBe('worlds/welt/sephrasto/char-1-portrait.webp?v=e2')
        expect(path).not.toContain('sephrasto.de')
        const [source, directory, file, body, options] = filePicker.upload.mock.calls[0]
        expect(source).toBe('data')
        expect(directory).toBe('worlds/welt/sephrasto')
        expect(file.name).toBe('char-1-portrait.webp')
        expect(body).toEqual({})
        expect(options).toEqual({ notify: false })
    })

    it('treats an existing upload directory as fine', async () => {
        filePicker.createDirectory.mockRejectedValueOnce(new Error('EEXIST: file already exists'))

        await expect(ensureImageDirectory('welt')).resolves.toBeUndefined()
        expect(filePicker.createDirectory).toHaveBeenCalledWith('data', 'worlds/welt/sephrasto')
    })

    it('leaves the directory alone for a user who may not create folders', async () => {
        await expect(ensureImageDirectory('welt', { canCreate: false })).resolves.toBeUndefined()
        expect(filePicker.createDirectory).not.toHaveBeenCalled()
    })

    it('never fails a run over the directory: the upload reports its own error', async () => {
        filePicker.createDirectory.mockRejectedValueOnce(
            new Error('You may not create directories in this location'),
        )

        await expect(ensureImageDirectory('welt')).resolves.toBeUndefined()
    })
})
