import { STATUS, diffCharacters, diffRuleSets } from '../diff.js'
import { validateManifest } from '../manifest.js'
import { DEFAULT_PARTS, MESSAGES } from '../texts.js'
import { LINK_NOTICES, buildActorView, buildGroupView, formatSummary } from '../view.js'
import { IDS, rawManifest } from './fixtures.js'

function plan(overrides = {}) {
    const manifest = validateManifest(rawManifest())
    return {
        folder: null,
        manifest,
        ruleSets: diffRuleSets(manifest, {}),
        rows: diffCharacters(manifest, {
            candidates: [{ actorId: 'c1', name: 'Alrik', grund: 'selbst' }],
        }),
        parts: { ...DEFAULT_PARTS },
        canUpload: true,
        ...overrides,
    }
}

describe('buildGroupView', () => {
    it('previews the group before an import', () => {
        const view = buildGroupView(plan())

        expect(view).toMatchObject({
            isImport: true,
            gruppe: 'Die Krokodile',
            folderName: 'Die Krokodile',
            contents: '2 Charaktere, 1 Kreatur, 1 Hausregelwerk',
            rowsLabel: 'Charaktere und Kreaturen',
            notice: LINK_NOTICES.gruppe,
            hasSelectable: true,
        })
        // The base rules stay with the system's compendiums: nothing to offer.
        expect(view.ruleSets).toEqual([{ label: 'Krokodil (Version 3)', status: 'neu' }])
        expect(view).not.toHaveProperty('offerBaseRules')
        expect(view.partsHint).toMatch(/Für Kreaturen gelten nur „Werte und Fähigkeiten“/)
        expect(view.notice).toMatch(/für alle Spielerinnen und Spieler dieser Welt sichtbar/)
        expect(view.notice).toMatch(/lesenden Zugriff/)
        expect(view.notice).toMatch(/widerrufen/)
    })

    it('does not count house-rule sets a group does not have', () => {
        const view = buildGroupView(plan({ ruleSets: [] }))

        expect(view.contents).toBe('2 Charaktere, 1 Kreatur')
    })

    it('shows every status with its label and preselects new and changed rows', () => {
        const view = buildGroupView(plan())

        expect(view.rows).toEqual([
            expect.objectContaining({
                key: IDS.test,
                statusLabel: 'neu',
                ordner: 'Helden / Magier',
                checked: true,
                selectable: true,
            }),
            expect.objectContaining({
                key: IDS.alrik,
                statusLabel: 'verknüpfen?',
                detail: 'vorhandener Akteur „Alrik“ mit eigenem Link',
                checked: false,
            }),
            expect.objectContaining({
                key: IDS.kreatur,
                statusLabel: 'neu',
                detail: 'Kreatur',
                ordner: 'Kreaturen',
                checked: true,
                selectable: true,
            }),
        ])
    })

    it('marks a changed creature and an adoptable creature as creatures', () => {
        const manifest = validateManifest(rawManifest())
        const link = { charakterId: IDS.kreatur, aktualisiertAm: null, ordner: 'Kreaturen' }
        const changed = buildGroupView(
            plan({
                rows: diffCharacters(manifest, {
                    linked: [{ actorId: 'k1', name: 'Sumpfkrokodil', link }],
                }),
            }),
        )
        const adoptable = buildGroupView(
            plan({
                rows: diffCharacters(manifest, {
                    candidates: [
                        { actorId: 'k1', name: 'Sumpfkrokodil', grund: 'ordner', art: 'kreatur' },
                    ],
                }),
            }),
        )

        expect(changed.rows[2]).toMatchObject({
            statusLabel: 'aktualisiert',
            detail: 'Kreatur · Kreatur geändert',
        })
        expect(adoptable.rows[2]).toMatchObject({
            statusLabel: 'verknüpfen?',
            detail: 'Kreatur · vorhandener Akteur „Sumpfkrokodil“ im Ordner',
        })
    })

    it('speaks of characters only when the group has no creature', () => {
        const raw = rawManifest()
        raw.charaktere = raw.charaktere.filter((entry) => entry.art !== 'kreatur')
        raw.charaktere.push({ id: IDS.fahrzeug, art: 'fahrzeug', name: 'Kutsche', ordner: '' })
        const manifest = validateManifest(raw)
        const view = buildGroupView(plan({ manifest, rows: diffCharacters(manifest) }))

        expect(view.contents).toBe('2 Charaktere, 1 Hausregelwerk')
        expect(view.rowsLabel).toBe('Charaktere')
        expect(view.partsHint).not.toMatch(/Kreaturen/)
        expect(view.rows[2]).toMatchObject({
            status: STATUS.NICHT_UNTERSTUETZT,
            statusLabel: 'nicht unterstützt',
            name: 'Kutsche',
            selectable: false,
        })
    })

    it('labels rule sets and omits the import-only fields on an update', () => {
        const manifest = validateManifest(rawManifest())
        const view = buildGroupView(
            plan({
                folder: { name: 'Runde' },
                ruleSets: diffRuleSets(manifest, {
                    [IDS.krokodilRef]: { version: 2 },
                    ilaris: { version: null },
                }),
            }),
        )

        expect(view.isImport).toBe(false)
        expect(view.notice).toBe('')
        expect(view.ruleSets).toContainEqual({
            label: 'Krokodil (Version 3)',
            status: 'Version 2 → 3',
        })
    })
})

describe('buildActorView', () => {
    const actor = { name: 'Test' }

    it('disables the image part with a hint without the upload permission', () => {
        const view = buildActorView({
            art: 'gruppe',
            actor,
            gruende: ['portrait'],
            canUpload: false,
            parts: { ...DEFAULT_PARTS, bilder: false },
        })

        expect(view.status).toBe('Auf sephrasto.de geändert: Portrait geändert.')
        expect(view.parts.find((part) => part.key === 'bilder')).toEqual({
            key: 'bilder',
            label: 'Portrait und Token',
            checked: false,
            disabled: true,
            hint: MESSAGES.noUploadPermission,
        })
    })

    it('offers a creature its two parts and names what is kept', () => {
        const view = buildActorView({
            art: 'gruppe',
            actor: { name: 'Sumpfkrokodil' },
            charakter: { art: 'kreatur' },
            gruende: ['werte', 'token'],
            canUpload: true,
            parts: { ...DEFAULT_PARTS },
        })

        expect(view.status).toBe('Auf sephrasto.de geändert: Kreatur geändert, Token geändert.')
        expect(view.parts.map((part) => part.key)).toEqual(['werte', 'bilder'])
        expect(view.hint).toMatch(/in Foundry hinzugefügte Einträge bleiben erhalten/)
    })

    it('offers no image part for an individual link', () => {
        const view = buildActorView({
            art: 'selbst',
            actor,
            parts: { werte: true, ausruestung: false, notizen: false },
        })

        expect(view.parts.map((part) => part.key)).toEqual(['werte', 'ausruestung', 'notizen'])
        expect(view.isGroup).toBe(false)
    })
})

describe('formatSummary', () => {
    const empty = {
        title: 'Titel',
        regelwerke: [],
        erstellt: [],
        aktualisiert: [],
        verknuepft: [],
        nichtGefunden: [],
        preEffekte: [],
        bilderHochgeladen: 0,
        bilderFremd: [],
        keineBildBerechtigung: false,
        ordnerGekuerzt: [],
        nichtVerschoben: [],
        entfernt: [],
        nichtUnterstuetzt: [],
        ausstehend: [],
        fehler: [],
        hinweise: [],
    }

    it('reports an empty run as such', () => {
        expect(formatSummary(empty)).toEqual({
            title: 'Titel',
            sections: [],
            notes: [],
            errors: [],
            empty: true,
        })
    })

    it('lists what was done, what was not, and the errors', () => {
        const view = formatSummary({
            ...empty,
            regelwerke: [{ name: 'Krokodil (Version 3)', status: 'importiert' }],
            erstellt: ['Test'],
            nichtGefunden: [{ name: 'Test', items: ['Tiergeist', 'Zauberer I'] }],
            preEffekte: [{ name: 'Test', items: ['Ignifaxius'] }],
            bilderHochgeladen: 2,
            nichtUnterstuetzt: ['Kutsche'],
            fehler: [{ name: 'Alrik', message: 'Link ungültig oder widerrufen.' }],
            hinweise: [MESSAGES.derivedValues],
        })

        expect(view.sections).toEqual([
            { label: 'Regelwerke', items: ['Krokodil (Version 3): importiert'] },
            { label: 'Neu angelegt', items: ['Test'] },
            { label: 'Nicht in den Kompendien gefunden', items: ['Test: Tiergeist, Zauberer I'] },
            { label: 'Pre-Effekte vom Ilaris-Standard übernommen', items: ['Test: Ignifaxius'] },
            { label: 'Bilder', items: ['2 hochgeladen'] },
            { label: 'Nicht unterstützt', items: ['Kutsche'] },
        ])
        expect(view.errors).toEqual(['Alrik: Link ungültig oder widerrufen.'])
        expect(view.notes).toEqual([MESSAGES.derivedValues])
        expect(view.empty).toBe(false)
    })
})
