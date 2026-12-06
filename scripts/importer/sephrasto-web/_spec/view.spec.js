import { STATUS, diffCharacters, diffRuleSets } from '../diff.js'
import { validateManifest } from '../manifest.js'
import { DEFAULT_PARTS, MESSAGES } from '../texts.js'
import {
    LINK_NOTICES,
    buildActorView,
    buildGroupView,
    buildSelectionView,
    describeParts,
    formatSummary,
} from '../view.js'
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

    // Only a group that names the newer version repairs it.
    it('says so when the world holds a newer version of a rule set that is incomplete', () => {
        const manifest = validateManifest(rawManifest())
        const view = buildGroupView(
            plan({
                ruleSets: diffRuleSets(manifest, {
                    [IDS.krokodilRef]: { version: 5, name: 'Krokodil', unvollstaendig: true },
                }),
            }),
        )

        expect(view.ruleSets).toContainEqual({
            label: 'Krokodil (Version 3)',
            status: 'Version 5 vorhanden, aber unvollständig; eine Gruppe mit Version 5 importiert sie erneut',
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
            sub: {
                key: 'bilderErzwingen',
                label: 'auch wenn das Bild in Foundry geändert wurde',
                tooltip: expect.stringMatching(/von Hand gewählt/),
                checked: false,
                disabled: true,
            },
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

describe('selection per character', () => {
    const OWN = {
        werte: false,
        ausruestung: true,
        notizen: false,
        bilder: true,
        bilderErzwingen: true,
    }
    const linkedPlan = (auswahl) => {
        const manifest = validateManifest(rawManifest())
        const link = (id) => ({
            charakterId: id,
            aktualisiertAm: '2026-11-30T18:00:00+00:00',
            regelwerk: { ref: IDS.krokodilRef, version: 3 },
            portraitEtag: '"portrait-1"',
            tokenEtag: '"token-1"',
            ordner: 'Helden/Magier',
        })
        return plan({
            folder: { name: 'Runde' },
            rows: diffCharacters(manifest, {
                linked: [
                    { actorId: 'a1', name: 'Test', link: { ...link(IDS.test), auswahl } },
                    { actorId: 'a2', name: 'Alrik', link: link(IDS.alrik) },
                ],
            }),
        })
    }

    it('names the parts of a selection', () => {
        expect(describeParts(DEFAULT_PARTS)).toBe('Werte und Fähigkeiten, Portrait und Token')
        expect(describeParts(OWN)).toBe(
            'Ausrüstung, Portrait und Token (auch wenn das Bild in Foundry geändert wurde)',
        )
        expect(describeParts({ ...OWN, notizen: true }, ['werte', 'bilder'])).toBe(
            'Portrait und Token (auch wenn das Bild in Foundry geändert wurde)',
        )
        expect(describeParts({})).toBe('nichts')
    })

    it('marks each linked row as following the group or its own selection', () => {
        const view = buildGroupView(linkedPlan(OWN))
        const [test, alrik, kreatur] = view.rows

        expect(test.auswahl).toEqual({
            actorId: 'a1',
            own: true,
            label: 'Eigene Auswahl',
            tooltip:
                'Eigene Auswahl: Ausrüstung, Portrait und Token (auch wenn das Bild in Foundry geändert wurde). Klicken zum Ändern.',
        })
        expect(alrik.auswahl).toEqual({
            actorId: 'a2',
            own: false,
            label: 'Standard der Gruppe',
            tooltip: 'Standard der Gruppe. Klicken, um eine eigene Auswahl festzulegen.',
        })
        // A row without an actor has nothing to set.
        expect(kreatur.auswahl).toBeNull()
        expect(view.hasSelections).toBe(true)
        expect(view.partsLegend).toBe('Was wird übernommen? (Standard der Gruppe)')
        expect(view.partsHint).toMatch(/eigener Auswahl/)
    })

    it('offers no selection column before a group is imported', () => {
        const view = buildGroupView(plan())

        expect(view.hasSelections).toBe(false)
        expect(view.rows.every((row) => row.auswahl === null)).toBe(true)
    })

    it('offers the forced image option below the image part', () => {
        const view = buildGroupView(linkedPlan(null))
        const bilder = view.parts.find((part) => part.key === 'bilder')

        expect(view.parts.map((part) => part.key)).toEqual([
            'werte',
            'ausruestung',
            'notizen',
            'bilder',
        ])
        expect(bilder.sub).toMatchObject({
            key: 'bilderErzwingen',
            checked: false,
            disabled: false,
        })
        expect(
            buildGroupView({ ...linkedPlan(null), parts: OWN }).parts.find(
                (part) => part.key === 'bilder',
            ).sub.checked,
        ).toBe(true)
        // Without the image part there is nothing to force.
        expect(
            buildGroupView({
                ...linkedPlan(null),
                parts: { ...OWN, bilder: false },
            }).parts.find((part) => part.key === 'bilder').sub,
        ).toMatchObject({ checked: false, disabled: true })
    })

    it('lets the owner remember the selection for the character', () => {
        const base = { art: 'gruppe', actor: { name: 'Test' }, gruende: [], canUpload: true }

        const standard = buildActorView({
            ...base,
            parts: { ...DEFAULT_PARTS },
            eigeneAuswahl: null,
        })
        const own = buildActorView({ ...base, parts: OWN, eigeneAuswahl: OWN })

        expect(standard.merken).toEqual({
            checked: false,
            label: 'Für diesen Charakter merken',
            hint: 'Ohne Haken gilt für diesen Charakter der Standard der Gruppe.',
        })
        expect(own.merken.checked).toBe(true)
        expect(
            buildActorView({
                ...base,
                charakter: { art: 'kreatur' },
                parts: { ...DEFAULT_PARTS },
                eigeneAuswahl: null,
            }).merken,
        ).toMatchObject({
            label: 'Für diese Kreatur merken',
            hint: 'Ohne Haken gilt für diese Kreatur der Standard der Gruppe.',
        })
        expect(
            buildActorView({
                art: 'selbst',
                actor: { name: 'Test' },
                parts: { werte: true, ausruestung: false, notizen: false },
                eigeneAuswahl: null,
            }).merken.hint,
        ).toBe('Ohne Haken gilt beim nächsten Mal wieder die Vorgabe.')
    })

    it('describes the dialog that sets the selection of one actor', () => {
        const standard = { ...DEFAULT_PARTS }

        const view = buildSelectionView({ name: 'Test', type: 'held' }, { standard, own: null })
        const own = buildSelectionView({ name: 'Test', type: 'held' }, { standard, own: OWN })
        const creature = buildSelectionView(
            { name: 'Sumpfkrokodil', type: 'kreatur' },
            { standard, own: null },
        )

        expect(view).toMatchObject({
            name: 'Test',
            own: false,
            ownLabel: 'Eigene Auswahl für diesen Charakter',
            standardText: 'Standard der Gruppe: Werte und Fähigkeiten, Portrait und Token.',
        })
        // Without a selection of its own the boxes show the group default.
        expect(view.parts.filter((part) => part.checked).map((part) => part.key)).toEqual([
            'werte',
            'bilder',
        ])
        expect(own.own).toBe(true)
        expect(own.parts.filter((part) => part.checked).map((part) => part.key)).toEqual([
            'ausruestung',
            'bilder',
        ])
        expect(creature.ownLabel).toBe('Eigene Auswahl für diese Kreatur')
        expect(creature.parts.map((part) => part.key)).toEqual(['werte', 'bilder'])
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
            {
                label: 'Automatisierung (Pre-Effekte und mehr) vom Ilaris-Standard übernommen',
                items: ['Test: Ignifaxius'],
            },
            { label: 'Bilder', items: ['2 hochgeladen'] },
            { label: 'Nicht unterstützt', items: ['Kutsche'] },
        ])
        expect(view.errors).toEqual(['Alrik: Link ungültig oder widerrufen.'])
        expect(view.notes).toEqual([MESSAGES.derivedValues])
        expect(view.empty).toBe(false)
    })
})
