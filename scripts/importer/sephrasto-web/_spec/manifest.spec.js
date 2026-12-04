import {
    BASE_RULES_KEY,
    SephrastoSyncError,
    normalizeManifestUrl,
    normalizeXmlUrl,
    ruleSetKey,
    validateManifest,
} from '../manifest.js'
import { IDS, MANIFEST_URL, rawManifest } from './fixtures.js'

function codeOf(action) {
    try {
        action()
    } catch (error) {
        expect(error).toBeInstanceOf(SephrastoSyncError)
        return error.code
    }
    return null
}

describe('validateManifest', () => {
    it('accepts schema 5 and normalises characters and rule sets', () => {
        const manifest = validateManifest(rawManifest())

        expect(manifest.gruppe).toBe('Die Krokodile')
        expect(manifest.charaktere.map((entry) => entry.name)).toEqual([
            'Test',
            'Alrik',
            'Sumpfkrokodil',
        ])
        expect(manifest.charaktere[0]).toMatchObject({
            id: IDS.test,
            ordner: 'Helden/Magier',
            aktualisiertAm: '2026-11-30T18:00:00+00:00',
            regelwerk: { ref: IDS.krokodilRef, version: 3, name: 'Krokodil' },
            portraitEtag: '"portrait-1"',
        })
        expect(manifest.charaktere[1].regelwerk).toEqual({
            ref: null,
            version: null,
            name: 'Ilaris',
        })
        expect(manifest.regelwerke).toHaveLength(2)
    })

    it.each([4, 6, undefined, '5'])('rejects schema version %p', (version) => {
        const raw = rawManifest()
        raw.schema_version = version

        expect(codeOf(() => validateManifest(raw))).toBe('schema')
    })

    it('asks to update the system or the link for an unsupported schema', () => {
        const raw = rawManifest()
        raw.schema_version = 6

        expect(() => validateManifest(raw)).toThrow(/aktualisiere das Ilaris-System/)
    })

    it('rejects a character whose rule set is not listed', () => {
        const raw = rawManifest()
        raw.charaktere[0].regelwerk.version = 4

        expect(codeOf(() => validateManifest(raw))).toBe('invalid-manifest')
    })

    it('accepts base rules without a rule-set entry', () => {
        const raw = rawManifest()
        raw.regelwerke = raw.regelwerke.filter((entry) => entry.ref !== null)

        expect(validateManifest(raw).charaktere).toHaveLength(3)
    })

    it('lists a creature with its file address, without a rule set', () => {
        const raw = rawManifest()
        raw.charaktere[2].portrait_url = 'https://sephrasto.de/api/sammlungs-link/t/k/portrait.webp'
        raw.charaktere[2].portrait_etag = '"k-1"'

        const manifest = validateManifest(raw)

        expect(manifest.charaktere[2]).toEqual({
            id: IDS.kreatur,
            art: 'kreatur',
            name: 'Sumpfkrokodil',
            ordner: 'Kreaturen',
            aktualisiertAm: '2026-11-28T12:00:00+00:00',
            regelwerk: { ref: null, version: null, name: '' },
            xmlUrl: null,
            jsonUrl: `https://sephrasto.de/api/sammlungs-link/testtoken/charaktere/${IDS.kreatur}.kreatur.json`,
            portraitUrl: 'https://sephrasto.de/api/sammlungs-link/t/k/portrait.webp',
            tokenUrl: null,
            portraitEtag: '"k-1"',
            tokenEtag: null,
        })
        expect(manifest.charaktere[0]).toMatchObject({ art: 'charakter', jsonUrl: null })
        expect(manifest.nichtUnterstuetzt).toEqual([])
    })

    it('lists an unknown kind and a creature without a file as not supported', () => {
        const raw = rawManifest()
        raw.charaktere[2].json_url = null
        raw.charaktere.push({ id: IDS.fahrzeug, art: 'fahrzeug', name: 'Kutsche', ordner: 'Tross' })

        const manifest = validateManifest(raw)

        expect(manifest.charaktere.map((entry) => entry.name)).toEqual(['Test', 'Alrik'])
        expect(manifest.nichtUnterstuetzt).toEqual([
            { id: IDS.kreatur, name: 'Sumpfkrokodil', ordner: 'Kreaturen', art: 'kreatur' },
            { id: IDS.fahrzeug, name: 'Kutsche', ordner: 'Tross', art: 'fahrzeug' },
        ])
    })

    it('rejects a character without an XML address', () => {
        const raw = rawManifest()
        raw.charaktere[0].xml_url = null

        expect(codeOf(() => validateManifest(raw))).toBe('invalid-manifest')
    })

    it('rejects duplicate ids and non-objects', () => {
        const raw = rawManifest()
        raw.charaktere[1].id = raw.charaktere[0].id

        expect(codeOf(() => validateManifest(raw))).toBe('invalid-manifest')
        expect(codeOf(() => validateManifest('<html>'))).toBe('invalid-manifest')
        expect(codeOf(() => validateManifest(null))).toBe('invalid-manifest')
    })
})

describe('normalizeManifestUrl', () => {
    it('keeps a manifest address and reads the older link prefix as the current one', () => {
        expect(normalizeManifestUrl(` ${MANIFEST_URL} `)).toBe(MANIFEST_URL)
        const legacy = 'https://sephrasto.de/api/gruppen-link/abc/manifest.json'
        expect(normalizeManifestUrl(legacy)).toBe(
            'https://sephrasto.de/api/sammlungs-link/abc/manifest.json',
        )
    })

    it('completes the link itself to its manifest address', () => {
        expect(normalizeManifestUrl('https://sephrasto.de/api/sammlungs-link/testtoken')).toBe(
            MANIFEST_URL,
        )
        expect(normalizeManifestUrl('https://sephrasto.de/api/gruppen-link/abc/')).toBe(
            'https://sephrasto.de/api/sammlungs-link/abc/manifest.json',
        )
    })

    it('rejects text that is no web address', () => {
        expect(codeOf(() => normalizeManifestUrl('sephrasto'))).toBe('invalid-link')
        expect(codeOf(() => normalizeManifestUrl('javascript:alert(1)'))).toBe('invalid-link')
        expect(codeOf(() => normalizeManifestUrl(''))).toBe('invalid-link')
    })
})

describe('normalizeXmlUrl', () => {
    it('accepts a character download link', () => {
        expect(normalizeXmlUrl('https://sephrasto.de/api/links/abc')).toBe(
            'https://sephrasto.de/api/links/abc',
        )
    })

    it('rejects a group sync link', () => {
        expect(codeOf(() => normalizeXmlUrl(MANIFEST_URL))).toBe('invalid-link')
    })
})

describe('ruleSetKey', () => {
    it('maps the base rules to a fixed key', () => {
        expect(ruleSetKey(null)).toBe(BASE_RULES_KEY)
        expect(ruleSetKey(IDS.krokodilRef)).toBe(IDS.krokodilRef)
    })
})

describe('validateManifest: what a manifest may point at', () => {
    const ORIGIN = 'https://sephrasto.de'

    it('keeps the address of the house-rule file of a rule set', () => {
        const manifest = validateManifest(rawManifest(), { origin: ORIGIN })

        expect(manifest.regelwerke[0].hausregelnUrl).toBeNull()
        expect(manifest.regelwerke[1].hausregelnUrl).toBe(
            `https://sephrasto.de/api/sammlungs-link/testtoken/regeln/${IDS.krokodilRef}/3/hausregeln.xml`,
        )
    })

    it.each([
        ['xml_url', (raw) => raw.charaktere[0]],
        ['portrait_url', (raw) => raw.charaktere[0]],
        ['token_url', (raw) => raw.charaktere[0]],
        ['json_url', (raw) => raw.charaktere[2]],
        ['url', (raw) => raw.regelwerke[1]],
        ['hausregeln_url', (raw) => raw.regelwerke[1]],
    ])('rejects a %s on another server than the manifest', (field, entryOf) => {
        const raw = rawManifest()
        entryOf(raw)[field] = 'https://example.org/datei'

        expect(codeOf(() => validateManifest(raw, { origin: ORIGIN }))).toBe('invalid-manifest')
    })

    it.each(['../../welt', 'a/b', '__proto__', 'x'.repeat(80), 7])(
        'rejects the entry id %p',
        (id) => {
            const raw = rawManifest()
            raw.charaktere[0].id = id

            expect(codeOf(() => validateManifest(raw))).toBe('invalid-manifest')
        },
    )

    it.each(['ilaris', '__proto__', 'constructor', 'kein uuid'])(
        'rejects the rule-set ref %p',
        (ref) => {
            const raw = rawManifest()
            raw.regelwerke[1].ref = ref
            raw.charaktere[0].regelwerk.ref = ref

            expect(codeOf(() => validateManifest(raw))).toBe('invalid-manifest')
        },
    )

    it.each([
        ['aktualisiert_am', 20261130],
        ['portrait_etag', { a: 1 }],
        ['token_etag', 5],
    ])('rejects %s that is neither text nor empty', (field, value) => {
        const raw = rawManifest()
        raw.charaktere[0][field] = value

        expect(codeOf(() => validateManifest(raw))).toBe('invalid-manifest')
    })
})

describe('normalizeManifestUrl: older link form', () => {
    it('reads a gruppen-link as the sammlungs-link it is', () => {
        expect(normalizeManifestUrl('https://sephrasto.de/api/gruppen-link/testtoken')).toBe(
            MANIFEST_URL,
        )
        expect(
            normalizeManifestUrl('https://sephrasto.de/api/gruppen-link/testtoken/manifest.json'),
        ).toBe(MANIFEST_URL)
    })
})
