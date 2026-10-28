import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

describe('generated in-game beta coverage', () => {
    it('contains one exact UUID per reviewed ledger entry and matching German labels', () => {
        const registry = JSON.parse(
            readFileSync(join(process.cwd(), 'assets/data/pre-effect-beta-coverage.json'), 'utf8'),
        )
        const entries = Object.entries(registry)
        expect(entries).toHaveLength(814)
        expect(new Set(entries.map(([uuid]) => uuid)).size).toBe(814)
        for (const [uuid, entry] of entries) {
            expect(uuid).toMatch(
                /^Compendium\.Ilaris\.(?:zauberspruche-und-rituale|liturgien-und-mirakel)\.Item\.[A-Za-z0-9]+$/,
            )
            expect(entry).toEqual({
                decision: expect.any(String),
                label: expect.any(String),
                description: expect.any(String),
            })
            expect(entry.label.length).toBeGreaterThan(0)
            expect(entry.description.length).toBeGreaterThan(0)
        }
        const changesDirectory = join(process.cwd(), 'openspec', 'changes')
        const changeName = 'author-feasible-spell-liturgy-pre-effects'
        const activeChange = join(changesDirectory, changeName)
        const archiveDirectory = join(changesDirectory, 'archive')
        const archivedChange = readdirSync(archiveDirectory)
            .filter((name) => name.endsWith(`-${changeName}`))
            .sort()
            .at(-1)
        const ledgerPath = existsSync(activeChange)
            ? join(activeChange, 'coverage-ledger.md')
            : join(archiveDirectory, archivedChange, 'coverage-ledger.md')
        const ledger = readFileSync(ledgerPath, 'utf8')
        const reviewed = ledger
            .split(/\r?\n/)
            .filter((line) => /^\|\s*(Spell|Liturgy)\s*\|/.test(line))
        expect(reviewed).toHaveLength(814)
        for (const line of reviewed) {
            const cells = line
                .split(/(?<!\\)\|/)
                .slice(1, -1)
                .map((cell) => cell.trim())
            const pack =
                cells[0] === 'Spell' ? 'zauberspruche-und-rituale' : 'liturgien-und-mirakel'
            const uuid = `Compendium.Ilaris.${pack}.Item.${cells[1]}`
            expect(registry[uuid]?.decision).toBe(cells[8])
        }
    })

    it('accepts only published outputs matching the reviewed source data', () => {
        const result = spawnSync(
            process.execPath,
            ['utils/generate-pre-effect-beta-coverage.mjs', '--check'],
            {
                cwd: process.cwd(),
                encoding: 'utf8',
            },
        )
        expect(result.status).toBe(0)
        expect(result.stdout).toContain('814 Einträge')
    })
})
