import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

const activeChangeDirectory = join(
    process.cwd(),
    'openspec',
    'changes',
    'author-feasible-spell-liturgy-pre-effects',
)
const archiveDirectory = join(process.cwd(), 'openspec', 'changes', 'archive')
const archivedChange = readdirSync(archiveDirectory)
    .filter((name) => name.endsWith('-author-feasible-spell-liturgy-pre-effects'))
    .sort()
    .at(-1)
const changeDirectory = existsSync(activeChangeDirectory)
    ? activeChangeDirectory
    : join(archiveDirectory, archivedChange)
const sourceDirectories = {
    Spell: join(process.cwd(), 'comp_packs', 'zauberspruche-und-rituale', '_source'),
    Liturgy: join(process.cwd(), 'comp_packs', 'liturgien-und-mirakel', '_source'),
}

function sourceItems(directory) {
    return readdirSync(directory)
        .filter((filename) => filename.endsWith('.json'))
        .map((filename) => JSON.parse(readFileSync(join(directory, filename), 'utf8')))
}

function ledgerRows() {
    return readFileSync(join(changeDirectory, 'coverage-ledger.md'), 'utf8')
        .split(/\r?\n/)
        .filter((line) => /^\|\s*(?:Spell|Liturgy)\s*\|/.test(line))
        .map((line) => {
            const cells = line
                .split(/(?<!\\)\|/)
                .slice(1, -1)
                .map((cell) => cell.trim())
            if (cells.length !== 13) throw new Error(`Malformed coverage row: ${line}`)
            const [
                pack,
                id,
                name,
                auditClass,
                proposedTreatment,
                batch,
                sourceFile,
                rationale,
                reviewedDecision,
                supportedEffect,
                sourceState,
                manualRemainder,
                evidence,
            ] = cells
            return {
                pack,
                id,
                name,
                auditClass,
                proposedTreatment,
                batch,
                sourceFile: sourceFile.replace(/^`|`$/g, ''),
                rationale,
                reviewedDecision,
                supportedEffect,
                sourceState,
                manualRemainder,
                evidence,
            }
        })
}

describe('spell and liturgy beta coverage', () => {
    const rows = ledgerRows()
    const sourceByKey = new Map(
        Object.entries(sourceDirectories).flatMap(([pack, directory]) =>
            sourceItems(directory).map((item) => [`${pack}:${item._id}`, item]),
        ),
    )

    it('accounts for every non-Zaubertrick source exactly once by pack and ID', () => {
        const rowKeys = rows.map((row) => `${row.pack}:${row.id}`)
        expect(rows).toHaveLength(814)
        expect(new Set(rowKeys).size).toBe(rows.length)
        expect(new Set(rowKeys)).toEqual(new Set(sourceByKey.keys()))

        for (const row of rows) {
            const source = sourceByKey.get(`${row.pack}:${row.id}`)
            expect(source?.name).toBe(row.name)
            expect(readFileSync(join(process.cwd(), row.sourceFile), 'utf8')).toContain(
                `"_id": "${row.id}"`,
            )
        }
    })

    it('leaves every source requiring new runtime logic outside this pass', () => {
        const excluded = rows.filter((row) => row.proposedTreatment === 'excluded-runtime')
        const baselineHashes = JSON.parse(
            readFileSync(join(changeDirectory, 'excluded-source-hashes.json'), 'utf8'),
        )
        expect(excluded).toHaveLength(75)
        expect(Object.keys(baselineHashes)).toHaveLength(75)
        for (const row of excluded) {
            const source = sourceByKey.get(`${row.pack}:${row.id}`)
            expect(source.system.preEffects ?? []).toEqual([])
            expect(source.system.zone ?? null).toBeNull()
            expect(row.batch).toBe('—')
            expect(row.reviewedDecision).toBe('excluded')
            const sourceHash = createHash('sha256')
                .update(readFileSync(join(process.cwd(), row.sourceFile)))
                .digest('hex')
            expect(sourceHash).toBe(baselineHashes[`${row.pack}:${row.id}`])
        }
    })

    it('records reviewed behavior and evidence for each in-scope source', () => {
        const inScope = rows.filter((row) => row.proposedTreatment !== 'excluded-runtime')
        expect(inScope).toHaveLength(739)
        for (const row of inScope) {
            expect(row.reviewedDecision).not.toBe('—')
            expect(row.supportedEffect).not.toBe('—')
            expect(row.sourceState).not.toBe('—')
            expect(row.manualRemainder).not.toBe('—')
            expect(row.evidence).not.toBe('—')
        }
    })

    it('shows an exact manual boundary on every partially implemented Item', () => {
        const partials = rows.filter((row) => row.reviewedDecision === 'bounded-partial')
        for (const row of partials) {
            const source = sourceByKey.get(`${row.pack}:${row.id}`)
            const note = source.system.text?.split('Automatisierung:') ?? []
            expect(note).toHaveLength(2)
            expect(note[1].trim().length).toBeGreaterThan(20)
            expect(row.manualRemainder.length).toBeGreaterThan(20)
        }
    })
})
