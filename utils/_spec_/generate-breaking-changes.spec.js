import fs from 'fs'
import os from 'os'
import path from 'path'

const release = ({
    importRequired = 'Ja',
    tutorials = true,
    body = 'Ein Hinweis.',
} = {}) => `# Changelog

## v14

### v14.0

#### Breaking Changes

Import erforderlich: ${importRequired}
${tutorials ? 'Tutorials: @UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzimport000001]{Charakter-Import}' : ''}
${body}
`

describe('generate-breaking-changes release parser', () => {
    let parseReleaseMetadata
    let writeBetaTutorialMetadata

    beforeAll(async () => {
        ;({ parseReleaseMetadata } = await import('../changelog-parser.js'))
        ;({ writeBetaTutorialMetadata } = await import('../release-tutorial-metadata.js'))
    })

    it('parses the major release, import status, and existing tutorial reference', () => {
        const metadata = parseReleaseMetadata(release(), '14.0.0')

        expect(metadata).toMatchObject({
            version: '14.0',
            majorVersion: '14',
            hasBreakingChanges: true,
            importRequired: true,
        })
        expect(metadata.tutorials).toHaveLength(1)
        expect(metadata.markdown).toContain(
            'Charaktere müssen nach diesem Update neu importiert werden.',
        )
    })

    it('ships valid Foundry IDs for both v14 import tutorial links and their pages', () => {
        const source = 'comp_packs/kurzuebersichten/_source'
        const journals = [
            'Charakter_Import_Quick_Reference_charimport001.json',
            'Hausregel_Import_Quick_Reference_hausregel001.json',
        ].map((file) => JSON.parse(fs.readFileSync(path.join(source, file), 'utf8')))
        const { tutorials } = parseReleaseMetadata(
            fs.readFileSync('CHANGELOG.md', 'utf8'),
            '14.0.0',
        )
        const generated = JSON.parse(
            fs.readFileSync('scripts/changelog/templates/release-metadata-major-14.json', 'utf8'),
        )

        expect(generated.tutorials).toEqual(tutorials)
        expect(tutorials).toHaveLength(2)
        for (const [index, journal] of journals.entries()) {
            expect(journal._id).toMatch(/^[a-zA-Z0-9]{16}$/)
            expect(tutorials[index]).toContain(`JournalEntry.${journal._id}]`)
            for (const page of journal.pages) {
                expect(page._id).toMatch(/^[a-zA-Z0-9]{16}$/)
                expect(fs.existsSync(path.join(source, 'templates', `${page._id}.html`))).toBe(true)
            }
        }
    })

    it('does not add the re-import disclaimer when import is not required', () => {
        const metadata = parseReleaseMetadata(release({ importRequired: 'Nein' }), '14.0.0')

        expect(metadata.importRequired).toBe(false)
        expect(metadata.markdown).not.toContain('neu importiert werden')
        expect(metadata.markdown).toContain('Ein Hinweis.')
    })

    it('rejects a missing major heading', () => {
        expect(() => parseReleaseMetadata('### v14.0\n', '14.0.0')).toThrow(
            'Missing major changelog heading',
        )
    })

    it('rejects a missing release heading', () => {
        expect(() => parseReleaseMetadata('## v14\n', '14.0.0')).toThrow(
            'Missing release changelog heading',
        )
    })

    it('rejects a breaking section without an explicit import marker', () => {
        expect(() =>
            parseReleaseMetadata(
                '## v14\n### v14.0\n#### Breaking Changes\nTutorials: @UUID[x]{Tutorial}\n',
                '14.0.0',
            ),
        ).toThrow('Import erforderlich')
    })

    it('rejects a major release without an existing tutorial reference', () => {
        expect(() => parseReleaseMetadata(release({ tutorials: false }), '14.0.0')).toThrow(
            'must reference at least one existing tutorial',
        )
    })

    it('extracts the v14.2 beta tutorial independently of the current release section', () => {
        const changelog = `## v14\n\n### v14.2\n#### Breaking Changes\nImport erforderlich: Nein\nHinweis.\n<!-- Beta-Tutorial: @UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzpreffect0001]{Übersicht: Zauber, Liturgien & Pre-Effects} -->\n\n### v14.1\n#### Breaking Change\nImport erforderlich: Nein\n\nHinweis.`
        const metadata = parseReleaseMetadata(changelog, '14.1.0')

        expect(metadata.markdown).toContain('Hinweis.')
        expect(metadata.markdown).not.toContain('Beta-Tutorial')
        expect(metadata.betaTutorial).toEqual({
            introducedIn: '14.2.0',
            tutorial:
                '@UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzpreffect0001]{Übersicht: Zauber, Liturgien & Pre-Effects}',
        })

        const v142Metadata = parseReleaseMetadata(changelog, '14.2.0')
        expect(v142Metadata.markdown).toContain('Hinweis.')
        expect(v142Metadata.markdown).toContain(
            '@UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzpreffect0001]',
        )
        expect(v142Metadata.markdown.indexOf('Ein Hinweis.')).toBeLessThan(
            v142Metadata.markdown.indexOf('@UUID['),
        )
    })

    it('returns no beta tutorial when the historical release declaration is absent', () => {
        expect(parseReleaseMetadata(release(), '14.0.0').betaTutorial).toBeNull()
    })

    it('retains the beta tutorial metadata for a later release without breaking changes', () => {
        const changelog = `## v14\n\n### v14.3\n\n- Weitere Verbesserung.\n\n### v14.2\n<!-- Beta-Tutorial: @UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzpreffect0001]{Übersicht} -->`
        const metadata = parseReleaseMetadata(changelog, '14.3.0')

        expect(metadata.hasBreakingChanges).toBe(false)
        expect(metadata.betaTutorial).toEqual({
            introducedIn: '14.2.0',
            tutorial:
                '@UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzpreffect0001]{Übersicht}',
        })
    })

    it('writes durable beta tutorial metadata with the release contract shape', () => {
        const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilaris-beta-metadata-'))
        const outputPath = path.join(outputDir, 'release-tutorial-pre-effect-beta.json')
        const betaTutorial = {
            introducedIn: '14.2.0',
            tutorial:
                '@UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzpreffect0001]{Übersicht: Zauber, Liturgien & Pre-Effects}',
        }

        expect(writeBetaTutorialMetadata(betaTutorial, outputPath)).toBe(outputPath)
        expect(JSON.parse(fs.readFileSync(outputPath, 'utf-8'))).toEqual(betaTutorial)
        fs.rmSync(outputDir, { recursive: true, force: true })
    })
})
