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
            offerBaseRules: true,
            notice: LINK_NOTICES.gruppe,
        })
        expect(view.notice).toMatch(/für alle Spielerinnen und Spieler dieser Welt sichtbar/)
        expect(view.notice).toMatch(/lesenden Zugriff/)
        expect(view.notice).toMatch(/widerrufen/)
    })

    it('does not count house-rule sets a group does not have', () => {
        const view = buildGroupView(plan({ ruleSets: [{ basis: true, name: 'Ilaris' }] }))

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
                status: STATUS.KREATUR,
                statusLabel: 'Kreatur (nicht unterstützt)',
                selectable: false,
            }),
        ])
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
        expect(view.offerBaseRules).toBe(false)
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
        kreaturen: [],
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
            kreaturen: ['Sumpfkrokodil'],
            fehler: [{ name: 'Alrik', message: 'Link ungültig oder widerrufen.' }],
            hinweise: [MESSAGES.derivedValues],
        })

        expect(view.sections).toEqual([
            { label: 'Regelwerke', items: ['Krokodil (Version 3): importiert'] },
            { label: 'Neu angelegt', items: ['Test'] },
            { label: 'Nicht in den Kompendien gefunden', items: ['Test: Tiergeist, Zauberer I'] },
            { label: 'Pre-Effekte vom Ilaris-Standard übernommen', items: ['Test: Ignifaxius'] },
            { label: 'Bilder', items: ['2 hochgeladen'] },
            { label: 'Kreaturen (noch nicht unterstützt)', items: ['Sumpfkrokodil'] },
        ])
        expect(view.errors).toEqual(['Alrik: Link ungültig oder widerrufen.'])
        expect(view.notes).toEqual([MESSAGES.derivedValues])
        expect(view.empty).toBe(false)
    })
})
