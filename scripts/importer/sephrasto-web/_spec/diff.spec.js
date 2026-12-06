import {
    RULE_STATUS,
    STATUS,
    changeReasons,
    diffCharacters,
    diffRuleSets,
    hasPendingChange,
    neededRuleSets,
} from '../diff.js'
import { BASE_RULES_KEY, validateManifest } from '../manifest.js'
import { IDS, MANIFEST_URL, rawManifest } from './fixtures.js'

const manifest = () => validateManifest(rawManifest())

/** The link a group sync stores for the fixture character "Test". */
function testLink(overrides = {}) {
    return {
        quelle: 'gruppe',
        manifestUrl: MANIFEST_URL,
        charakterId: IDS.test,
        aktualisiertAm: '2026-11-30T18:00:00+00:00',
        regelwerk: { ref: IDS.krokodilRef, version: 3 },
        portraitEtag: '"portrait-1"',
        tokenEtag: '"token-1"',
        ordner: 'Helden/Magier',
        ...overrides,
    }
}

const statusOf = (rows, id) => rows.find((row) => row.key === id)?.status

describe('diffCharacters', () => {
    it('lists unknown characters as neu and preselects them', () => {
        const rows = diffCharacters(manifest())

        expect(statusOf(rows, IDS.test)).toBe(STATUS.NEU)
        expect(statusOf(rows, IDS.alrik)).toBe(STATUS.NEU)
        expect(rows.filter((row) => row.selected).map((row) => row.key)).toEqual([
            IDS.test,
            IDS.alrik,
            IDS.kreatur,
        ])
    })

    it('lists a character with matching markers as unverändert', () => {
        const rows = diffCharacters(manifest(), {
            linked: [{ actorId: 'a1', name: 'Test', link: testLink() }],
        })

        const row = rows.find((entry) => entry.key === IDS.test)
        expect(row.status).toBe(STATUS.UNVERAENDERT)
        expect(row.actorId).toBe('a1')
        expect(row.selected).toBe(false)
    })

    it.each([
        ['werte', { aktualisiertAm: '2026-11-01T00:00:00+00:00' }],
        ['werte', { aktualisiertAm: null }],
        ['regelwerk', { regelwerk: { ref: IDS.krokodilRef, version: 2 } }],
        ['portrait', { portraitEtag: '"portrait-0"' }],
        ['token', { tokenEtag: null }],
        ['ordner', { ordner: '' }],
        ['ordner', { ordner: 'Helden' }],
    ])('lists a character as aktualisiert when %s differs', (reason, overrides) => {
        const rows = diffCharacters(manifest(), {
            linked: [{ actorId: 'a1', name: 'Test', link: testLink(overrides) }],
        })

        const row = rows.find((entry) => entry.key === IDS.test)
        expect(row.status).toBe(STATUS.AKTUALISIERT)
        expect(row.gruende).toEqual([reason])
        expect(row.selected).toBe(true)
    })

    it('offers a same-named candidate as verknüpfen? without preselecting it', () => {
        const rows = diffCharacters(manifest(), {
            candidates: [{ actorId: 'c1', name: ' alrik ', grund: 'selbst' }],
        })

        const row = rows.find((entry) => entry.key === IDS.alrik)
        expect(row.status).toBe(STATUS.VERKNUEPFEN)
        expect(row.actorId).toBe('c1')
        expect(row.grund).toBe('selbst')
        expect(row.selected).toBe(false)
        expect(statusOf(rows, IDS.test)).toBe(STATUS.NEU)
    })

    it('prefers the character id over a name match', () => {
        const rows = diffCharacters(manifest(), {
            linked: [{ actorId: 'a1', name: 'Umbenannt', link: testLink() }],
            candidates: [{ actorId: 'c1', name: 'Test', grund: 'ordner' }],
        })

        expect(rows.find((entry) => entry.key === IDS.test).actorId).toBe('a1')
    })

    it('reports a linked actor that left the group and never selects it', () => {
        const rows = diffCharacters(manifest(), {
            linked: [
                { actorId: 'gone', name: 'Ehemalig', link: testLink({ charakterId: 'other-id' }) },
            ],
        })

        const row = rows.find((entry) => entry.actorId === 'gone')
        expect(row.status).toBe(STATUS.ENTFERNT)
        expect(row.selectable).toBe(false)
        expect(row.selected).toBe(false)
    })

    it('lists a creature like a character', () => {
        const row = diffCharacters(manifest()).find((entry) => entry.key === IDS.kreatur)

        expect(row).toMatchObject({ status: STATUS.NEU, selectable: true, selected: true })
        expect(row.charakter.art).toBe('kreatur')
    })

    it('detects a changed creature without a rule-set reason', () => {
        const link = {
            quelle: 'gruppe',
            manifestUrl: MANIFEST_URL,
            charakterId: IDS.kreatur,
            aktualisiertAm: '2026-11-28T12:00:00+00:00',
            regelwerk: { ref: null, version: null },
            portraitEtag: null,
            tokenEtag: null,
            ordner: 'Kreaturen',
        }
        const rowFor = (overrides) =>
            diffCharacters(manifest(), {
                linked: [{ actorId: 'k1', name: 'Sumpfkrokodil', link: { ...link, ...overrides } }],
            }).find((entry) => entry.key === IDS.kreatur)

        expect(rowFor({})).toMatchObject({ status: STATUS.UNVERAENDERT, gruende: [] })
        expect(rowFor({ aktualisiertAm: '2026-11-01T00:00:00+00:00' })).toMatchObject({
            status: STATUS.AKTUALISIERT,
            gruende: ['werte'],
        })
    })

    it('offers an actor for adoption only when it is of the same kind', () => {
        const rows = diffCharacters(manifest(), {
            candidates: [
                { actorId: 'h1', name: 'Sumpfkrokodil', grund: 'ordner', art: 'charakter' },
                { actorId: 'k1', name: 'Alrik', grund: 'ordner', art: 'kreatur' },
            ],
        })

        expect(statusOf(rows, IDS.kreatur)).toBe(STATUS.NEU)
        expect(statusOf(rows, IDS.alrik)).toBe(STATUS.NEU)

        const matching = diffCharacters(manifest(), {
            candidates: [{ actorId: 'k1', name: 'sumpfkrokodil', grund: 'ordner', art: 'kreatur' }],
        })
        expect(matching.find((entry) => entry.key === IDS.kreatur)).toMatchObject({
            status: STATUS.VERKNUEPFEN,
            actorId: 'k1',
            selected: false,
        })
    })

    it('lists entries that are not supported, not selectable', () => {
        const raw = rawManifest()
        raw.charaktere.push({ id: IDS.fahrzeug, art: 'fahrzeug', name: 'Kutsche', ordner: '' })

        const row = diffCharacters(validateManifest(raw)).find(
            (entry) => entry.key === IDS.fahrzeug,
        )

        expect(row).toMatchObject({
            status: STATUS.NICHT_UNTERSTUETZT,
            actorName: 'Kutsche',
            selectable: false,
            selected: false,
        })
    })
})

describe('changeReasons', () => {
    it('reports a folder change only when asked, so an owner is not told about it', () => {
        const [charakter] = manifest().charaktere
        const link = testLink({ ordner: 'Anderswo' })

        expect(changeReasons(charakter, link)).toEqual([])
        expect(changeReasons(charakter, link, { folders: true })).toEqual(['ordner'])
    })

    it('treats a link without a stored folder as the top level', () => {
        const [charakter] = manifest().charaktere

        expect(
            changeReasons({ ...charakter, ordner: '' }, testLink({ ordner: undefined }), {
                folders: true,
            }),
        ).toEqual([])
    })

    it('names every marker that differs', () => {
        const [charakter] = manifest().charaktere

        expect(changeReasons(charakter, testLink())).toEqual([])
        expect(
            changeReasons(
                charakter,
                testLink({ aktualisiertAm: null, portraitEtag: null, tokenEtag: 'x' }),
            ),
        ).toEqual(['werte', 'portrait', 'token'])
    })
})

describe('rule sets', () => {
    it('lists an unknown rule set as neu', () => {
        const rules = diffRuleSets(manifest(), {})

        expect(rules.find((rule) => rule.ref === IDS.krokodilRef)).toMatchObject({
            status: RULE_STATUS.NEU,
            version: 3,
            name: 'Krokodil',
        })
    })

    it('leaves the base rules to the compendiums of the system', () => {
        const rules = diffRuleSets(manifest(), {})

        expect(rules.map((rule) => rule.ref)).toEqual([IDS.krokodilRef])
        expect(rules.some((rule) => rule.key === BASE_RULES_KEY)).toBe(false)
    })

    it('lists a version bump with the old version', () => {
        const rules = diffRuleSets(manifest(), { [IDS.krokodilRef]: { version: 2 } })

        expect(rules.find((rule) => rule.ref === IDS.krokodilRef)).toMatchObject({
            status: RULE_STATUS.VERSION,
            alteVersion: 2,
        })
    })

    it('lists the recorded version as aktuell', () => {
        const rules = diffRuleSets(manifest(), { [IDS.krokodilRef]: { version: 3 } })

        expect(rules.find((rule) => rule.ref === IDS.krokodilRef).status).toBe(RULE_STATUS.AKTUELL)
    })

    it('asks for the highest version when a group mixes versions of one rule set', () => {
        const raw = rawManifest()
        raw.regelwerke.push({
            ...raw.regelwerke[1],
            version: 4,
            url: 'https://sephrasto.de/v4.xml',
        })

        const needed = neededRuleSets(validateManifest(raw))

        expect(needed.filter((rule) => rule.ref === IDS.krokodilRef)).toEqual([
            expect.objectContaining({ version: 4, url: 'https://sephrasto.de/v4.xml' }),
        ])
    })

    it('marks the actors of a bumped rule set as aktualisiert', () => {
        const raw = rawManifest()
        raw.regelwerke[1].version = 4
        raw.charaktere[0].regelwerk.version = 4

        const rows = diffCharacters(validateManifest(raw), {
            linked: [{ actorId: 'a1', name: 'Test', link: testLink() }],
        })

        const row = rows.find((entry) => entry.key === IDS.test)
        expect(row.status).toBe(STATUS.AKTUALISIERT)
        expect(row.gruende).toEqual(['regelwerk'])
    })
})

describe('a selection of the character', () => {
    const charakter = () => manifest().charaktere[0]

    it('hides image changes while the selection leaves images out', () => {
        const changed = { ...charakter(), portraitEtag: '"portrait-2"', tokenEtag: '"token-2"' }

        expect(changeReasons(changed, testLink())).toEqual(['portrait', 'token'])
        expect(changeReasons(changed, testLink({ auswahl: { bilder: false } }))).toEqual([])
        expect(changeReasons(changed, testLink({ auswahl: { bilder: true } }))).toEqual([
            'portrait',
            'token',
        ])
        // A selection made under an individual link says nothing about images.
        expect(changeReasons(changed, testLink({ auswahl: { werte: false } }))).toEqual([
            'portrait',
            'token',
        ])
    })

    it('reports a selection that waits to be applied', () => {
        expect(changeReasons(charakter(), testLink({ ausstehend: true }))).toEqual(['auswahl'])
        expect(hasPendingChange([{ link: testLink({ ausstehend: true }) }])).toBe(true)
    })

    it('carries the selection of a linked actor in its row', () => {
        const auswahl = { werte: false, bilder: true }
        const rows = diffCharacters(manifest(), {
            linked: [{ actorId: 'a1', name: 'Test', link: testLink({ auswahl }) }],
        })

        expect(rows.find((row) => row.key === IDS.test).auswahl).toEqual(auswahl)
        expect(rows.find((row) => row.key === IDS.alrik).auswahl ?? null).toBeNull()
    })
})

describe('hasPendingChange', () => {
    it('is true once a manual sync cleared a change marker', () => {
        expect(hasPendingChange([{ link: testLink() }])).toBe(false)
        expect(hasPendingChange([{ link: testLink({ aktualisiertAm: null }) }])).toBe(true)
    })
})

describe('diffRuleSets with a registry that is ahead or incomplete', () => {
    const statusOfRule = (registry) =>
        diffRuleSets(manifest(), registry).find((rule) => rule.ref === IDS.krokodilRef).status

    it('keeps a newer version the world already has', () => {
        expect(statusOfRule({ [IDS.krokodilRef]: { version: 5 } })).toBe(RULE_STATUS.AKTUELL)
    })

    it('imports a rule set again that is marked as incomplete', () => {
        expect(statusOfRule({ [IDS.krokodilRef]: { version: 3, unvollstaendig: true } })).toBe(
            RULE_STATUS.UNVOLLSTAENDIG,
        )
    })

    it('does not repair an incomplete rule set with an older version', () => {
        expect(statusOfRule({ [IDS.krokodilRef]: { version: 5, unvollstaendig: true } })).toBe(
            RULE_STATUS.AKTUELL,
        )
    })

    it('takes a rule set whose first import failed for a new one', () => {
        const registry = { [IDS.krokodilRef]: { version: null, unvollstaendig: true } }

        expect(statusOfRule(registry)).toBe(RULE_STATUS.NEU)
    })

    it('reads the registry by own keys only', () => {
        const raw = rawManifest()
        raw.regelwerke[1].ref = IDS.krokodilRef
        const registry = Object.create({ [IDS.krokodilRef]: { version: 3 } })

        expect(statusOfRule(registry)).toBe(RULE_STATUS.NEU)
    })
})

describe('diffCharacters with a duplicated actor', () => {
    it('lists every actor that is linked to the same character', () => {
        const rows = diffCharacters(manifest(), {
            linked: [
                { actorId: 'a1', name: 'Test', link: testLink() },
                { actorId: 'a2', name: 'Test (Kopie)', link: testLink({ aktualisiertAm: null }) },
            ],
        })

        const forTest = rows.filter((row) => row.charakter?.id === IDS.test)
        expect(forTest.map((row) => [row.key, row.actorId, row.status])).toEqual([
            [IDS.test, 'a1', STATUS.UNVERAENDERT],
            [`${IDS.test}:a2`, 'a2', STATUS.AKTUALISIERT],
        ])
    })
})
