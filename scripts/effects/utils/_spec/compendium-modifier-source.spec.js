import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

function findLocalStacking(value, path = '') {
    if (!value || typeof value !== 'object') return []
    if (Array.isArray(value)) {
        return value.flatMap((entry, index) => findLocalStacking(entry, `${path}[${index}]`))
    }
    return Object.entries(value).flatMap(([key, entry]) => {
        const childPath = path ? `${path}.${key}` : key
        if (key === 'ilarisModifiers' && Array.isArray(entry)) {
            return entry.flatMap((modifier, index) =>
                Object.hasOwn(modifier, 'stacking')
                    ? [`${childPath}[${index}].stacking`]
                    : findLocalStacking(modifier, `${childPath}[${index}]`),
            )
        }
        return findLocalStacking(entry, childPath)
    })
}

describe('compendium semantic modifier sources', () => {
    it('contains no local stacking field in any shipped Item or nested Pre-Effect', () => {
        const packs = join(process.cwd(), 'comp_packs')
        const stale = []
        for (const pack of readdirSync(packs, { withFileTypes: true })) {
            if (!pack.isDirectory()) continue
            const source = join(packs, pack.name, '_source')
            let files
            try {
                files = readdirSync(source).filter((name) => name.endsWith('.json'))
            } catch {
                continue
            }
            for (const file of files) {
                const document = JSON.parse(readFileSync(join(source, file), 'utf8'))
                stale.push(
                    ...findLocalStacking(document).map((path) => `${pack.name}/${file}: ${path}`),
                )
            }
        }
        expect(stale).toEqual([])
    })
})
