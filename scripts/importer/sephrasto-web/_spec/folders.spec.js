import {
    decideMove,
    ensureFolderChain,
    folderTree,
    planFolderPath,
    splitOrdner,
} from '../folders.js'

describe('planFolderPath', () => {
    it('turns a path into a folder chain', () => {
        expect(splitOrdner(' Helden / Magier /')).toEqual(['Helden', 'Magier'])
        expect(planFolderPath('Helden/Magier', { availableDepth: 3 })).toEqual({
            segments: ['Helden', 'Magier'],
            capped: false,
        })
    })

    it('keeps the root for an empty path', () => {
        expect(planFolderPath('', { availableDepth: 3 })).toEqual({ segments: [], capped: false })
        expect(planFolderPath('/', { availableDepth: 3 })).toEqual({ segments: [], capped: false })
    })

    it('joins the segments that exceed the allowed depth into the deepest folder', () => {
        expect(planFolderPath('A/B/C/D/E', { availableDepth: 3 })).toEqual({
            segments: ['A', 'B', 'C / D / E'],
            capped: true,
        })
        expect(planFolderPath('A/B', { availableDepth: 1 })).toEqual({
            segments: ['A / B'],
            capped: true,
        })
    })

    it('keeps everything in the root when no level is left', () => {
        expect(planFolderPath('A/B', { availableDepth: 0 })).toEqual({ segments: [], capped: true })
    })
})

describe('decideMove', () => {
    const base = { ordner: 'Neu', storedOrdner: 'Alt', currentFolderId: 'f1', placedFolderId: 'f1' }

    it('does not move while the path is unchanged', () => {
        expect(decideMove({ ...base, ordner: 'Alt', currentFolderId: 'elsewhere' })).toBe('stay')
    })

    it('moves an actor that still sits where the sync put it', () => {
        expect(decideMove(base)).toBe('move')
    })

    it('skips an actor that was moved by hand', () => {
        expect(decideMove({ ...base, currentFolderId: 'f2' })).toBe('skip')
    })
})

describe('folders in Foundry', () => {
    let folders

    const makeFolder = (id, name, parentId = null) => ({
        id,
        name,
        type: 'Actor',
        folder: parentId ? { id: parentId } : null,
        delete: jest.fn(),
    })

    beforeEach(() => {
        folders = [makeFolder('root', 'Gruppe'), makeFolder('helden', 'Helden', 'root')]
        global.game = { folders }
        global.Folder = {
            create: jest.fn(async (data) => {
                const folder = makeFolder(`new-${folders.length}`, data.name, data.folder)
                folders.push(folder)
                return folder
            }),
        }
    })

    afterEach(() => {
        delete global.game
        delete global.Folder
    })

    it('reuses existing folders and creates only the missing ones', async () => {
        const folder = await ensureFolderChain(folders[0], ['Helden', 'Magier'])

        expect(Folder.create).toHaveBeenCalledTimes(1)
        expect(Folder.create).toHaveBeenCalledWith({
            name: 'Magier',
            type: 'Actor',
            folder: 'helden',
        })
        expect(folder.name).toBe('Magier')
    })

    it('returns the root for an empty chain and never deletes a folder', async () => {
        expect(await ensureFolderChain(folders[0], [])).toBe(folders[0])
        await ensureFolderChain(folders[0], ['Helden'])

        expect(Folder.create).not.toHaveBeenCalled()
        folders.forEach((folder) => expect(folder.delete).not.toHaveBeenCalled())
    })

    it('lists the whole tree below the root', async () => {
        await ensureFolderChain(folders[0], ['Helden', 'Magier'])
        folders.push(makeFolder('other', 'Andere Gruppe'))

        expect(folderTree(folders[0]).map((folder) => folder.name)).toEqual([
            'Gruppe',
            'Helden',
            'Magier',
        ])
    })
})
