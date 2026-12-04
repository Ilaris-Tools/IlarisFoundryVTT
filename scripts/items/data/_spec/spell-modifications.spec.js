import { jest } from '@jest/globals'
import {
    normalizeSpellModifications,
    resolveSpellModificationContext,
} from '../spell-modifications.js'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const item = (system) => ({ system })

describe('structured spell modifications', () => {
    test('offers either Tlalucs form or the unmodified form, never both forms', () => {
        const spell = JSON.parse(
            readFileSync(
                join(
                    process.cwd(),
                    'comp_packs/zauberspruche-und-rituale/_source/Tlalucs_Odem_Pestgestank_AxZ1uUWFUlGIECDS.json',
                ),
                'utf8',
            ),
        )
        const source = item(spell.system)
        expect(resolveSpellModificationContext(source, []).valid).toBe(true)
        expect(resolveSpellModificationContext(source, ['miasmasphaero']).valid).toBe(true)
        expect(resolveSpellModificationContext(source, ['miasmafaxius']).valid).toBe(true)
        expect(
            resolveSpellModificationContext(source, ['miasmasphaero', 'miasmafaxius']).valid,
        ).toBe(false)
    })
    const baseSystem = {
        schwierigkeit: '12',
        kosten: '4 AsP',
        ziel: 'Zone',
        reichweite: '8 Schritt',
        wirkungsdauer: '16 Initiativphasen',
        preEffects: [{ id: 'base' }],
    }

    test('normalizes malformed fields and defaults omitted mode to inherit', () => {
        expect(normalizeSpellModifications({ spellModifications: { bad: true } })).toEqual({
            groups: [],
            modifications: [],
        })

        const normalized = normalizeSpellModifications({
            spellModificationGroups: [{ id: 'form', label: 'Form', required: true }],
            spellModifications: [{ id: 'faxius', name: 'Miasmafaxius', group: 'form' }],
        })
        expect(normalized.modifications[0]).toMatchObject({ id: 'faxius', effectMode: 'inherit' })
    })

    test('accepts a default form only when it belongs to its configured group', () => {
        const valid = normalizeSpellModifications({
            spellModificationGroups: [
                { id: 'attribute', label: 'Attribut', required: true, defaultFormId: 'mu' },
            ],
            spellModifications: [
                { id: 'mu', name: 'MU', group: 'attribute' },
                { id: 'kl', name: 'KL', group: 'attribute' },
            ],
        })
        expect(valid.groups[0]).toMatchObject({
            id: 'attribute',
            required: true,
            defaultFormId: 'mu',
        })

        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
        try {
            const invalid = normalizeSpellModifications({
                spellModificationGroups: [{ id: 'attribute', required: true, defaultFormId: 'mu' }],
                spellModifications: [{ id: 'mu', group: 'other' }],
            })
            expect(invalid.groups[0]).not.toHaveProperty('defaultFormId')
            expect(warn).toHaveBeenCalledWith(
                expect.stringContaining(
                    'defaultFormId "mu" because it does not belong to group "attribute"',
                ),
            )
        } finally {
            warn.mockRestore()
        }
    })

    test('requires exactly one member of a required group', () => {
        const source = item({
            ...baseSystem,
            spellModificationGroups: [{ id: 'attribute', required: true }],
            spellModifications: [
                { id: 'ff', name: 'FF', group: 'attribute' },
                { id: 'ge', name: 'GE', group: 'attribute' },
            ],
        })

        expect(resolveSpellModificationContext(source, []).valid).toBe(false)
        expect(resolveSpellModificationContext(source, ['ff', 'ge']).valid).toBe(false)
        expect(resolveSpellModificationContext(source, ['ff']).valid).toBe(true)
    })

    test('composes profile overrides and all effect modes deterministically', () => {
        const source = item({
            ...baseSystem,
            spellModifications: [
                {
                    id: 'inherit',
                    profile: {
                        difficulty: -4,
                        cost: { mode: 'set', value: 8 },
                        target: 'Einzelperson',
                    },
                },
                { id: 'extend', effectMode: 'extend', preEffects: [{ id: 'extra' }] },
                { id: 'replace', effectMode: 'replace', preEffects: [{ id: 'replacement' }] },
            ],
        })

        const inherited = resolveSpellModificationContext(source, ['inherit'])
        expect(inherited.profile).toMatchObject({ difficulty: 8, cost: 8, target: 'Einzelperson' })
        expect(inherited.preEffects).toEqual([{ id: 'base' }])

        expect(resolveSpellModificationContext(source, ['extend']).preEffects).toEqual([
            { id: 'base' },
            { id: 'extra' },
        ])
        expect(resolveSpellModificationContext(source, ['replace']).preEffects).toEqual([
            { id: 'replacement' },
        ])
    })

    test('keeps the aimed hit-zone choice scoped to the selected form', () => {
        const source = item({
            ...baseSystem,
            spellModifications: [
                {
                    id: 'gezielter-strahl',
                    name: 'Gezielter Strahl',
                    profile: { difficulty: -4, aimedHitZone: { enabled: true } },
                    preEffects: [],
                },
            ],
        })

        expect(resolveSpellModificationContext(source, []).profile).toMatchObject({
            difficulty: 12,
            aimedHitZone: { enabled: false },
        })
        expect(resolveSpellModificationContext(source, ['gezielter-strahl']).profile).toMatchObject(
            {
                difficulty: 8,
                aimedHitZone: { enabled: true },
            },
        )
    })

    test('rejects unknown ids and conflicting independent set overrides', () => {
        const source = item({
            ...baseSystem,
            spellModifications: [
                { id: 'eight', profile: { cost: { mode: 'set', value: 8 } } },
                { id: 'sixteen', profile: { cost: { mode: 'set', value: 16 } } },
            ],
        })
        expect(resolveSpellModificationContext(source, ['unknown']).valid).toBe(false)
        expect(resolveSpellModificationContext(source, ['eight', 'sixteen']).valid).toBe(false)
    })

    test('keeps optional forms independent and leaves legacy-only Items untouched', () => {
        const source = item({
            ...baseSystem,
            modifikationen: 'Alte Textmodifikation (-4)',
            spellModificationGroups: [{ id: 'required', required: true }],
            spellModifications: [
                { id: 'required-form', group: 'required' },
                { id: 'optional-form', profile: { difficulty: -2 } },
            ],
        })

        expect(
            resolveSpellModificationContext(source, ['required-form', 'optional-form']),
        ).toMatchObject({
            valid: true,
            profile: { difficulty: 10 },
        })
        expect(resolveSpellModificationContext(item(baseSystem), [])).toMatchObject({
            valid: true,
            selectedForms: [],
            preEffects: [{ id: 'base' }],
        })
    })

    test('resolves a selected form zone over the optional base zone', () => {
        const source = item({
            ...baseSystem,
            zone: {
                shape: 'cone',
                distance: 8,
                angle: 45,
                placement: { anchor: 'caster', pivot: 'tip' },
            },
            spellModifications: [
                {
                    id: 'miasmasphaero',
                    zone: {
                        shape: 'circle',
                        distance: 8,
                        placement: { anchor: 'caster', pivot: 'center' },
                    },
                },
            ],
        })

        expect(resolveSpellModificationContext(source, ['miasmasphaero']).zone).toMatchObject({
            shape: 'circle',
            distance: 8,
            placement: { anchor: 'caster', pivot: 'center' },
        })
        expect(resolveSpellModificationContext(item(baseSystem), []).zone).toBeNull()
    })

    test('lets a form opt out of inherited zone automation', () => {
        const source = item({
            ...baseSystem,
            zone: { shape: 'circle', distance: 8, placement: { anchor: 'caster' } },
            spellModifications: [{ id: 'faxius', zone: false }],
        })
        expect(resolveSpellModificationContext(source, ['faxius']).zone).toBeNull()
    })

    test('inherits an Aeolitus-style Zone while a form switches its duration source and triggers', () => {
        const source = item({
            ...baseSystem,
            zone: {
                shape: 'cone',
                distance: 16,
                angle: 45,
                placement: { anchor: 'caster', range: 0, pivot: 'tip' },
                lifecycle: 'instant',
            },
            spellModifications: [
                {
                    id: 'langer-atem',
                    profile: { difficulty: -8, cost: { mode: 'set', value: 8 } },
                    zone: {
                        lifecycle: 'persistent',
                        duration: { source: 'casterAttribute', attribute: 'KO' },
                        trigger: { triggerOnCreate: true, onEnter: true, onRoundStart: true },
                    },
                },
            ],
        })

        expect(resolveSpellModificationContext(source, ['langer-atem'])).toMatchObject({
            profile: { difficulty: 4, cost: 8 },
            zone: {
                shape: 'cone',
                distance: 16,
                placement: { anchor: 'caster', pivot: 'tip' },
                lifecycle: 'persistent',
                duration: { source: 'casterAttribute', attribute: 'KO', remaining: 0 },
                trigger: { triggerOnCreate: true, onEnter: true, onRoundStart: true },
            },
        })
    })

    test('requires one explicit anti-magic form and accepts any one of its four choices', () => {
        const source = item({
            ...baseSystem,
            spellModificationGroups: [{ id: 'antiMagicForm', required: true }],
            spellModifications: [
                {
                    id: 'gegenzauber',
                    group: 'antiMagicForm',
                    effectMode: 'replace',
                    profile: { cost: { mode: 'set', value: 4 } },
                },
                {
                    id: 'magie-unterdruecken',
                    group: 'antiMagicForm',
                    effectMode: 'replace',
                    profile: { cost: { mode: 'set', value: 8 } },
                },
                {
                    id: 'zauber-aufheben',
                    group: 'antiMagicForm',
                    effectMode: 'replace',
                    profile: { permanentCost: 'Halbe Basiskosten des Zielzaubers' },
                },
                {
                    id: 'wesenheit-bannen',
                    group: 'antiMagicForm',
                    effectMode: 'replace',
                    profile: { permanentCost: 'Halbe Basiskosten der Beschwörung' },
                },
            ],
        })

        expect(resolveSpellModificationContext(source, []).valid).toBe(false)
        expect(resolveSpellModificationContext(source, ['zauber-aufheben'])).toMatchObject({
            valid: true,
            selectedForms: [expect.objectContaining({ effectMode: 'replace' })],
            profile: { permanentCost: 'Halbe Basiskosten des Zielzaubers' },
        })
    })

    test('does not create anti-magic forms for obsolete preset-only source data', () => {
        const source = item({ ...baseSystem, spellModificationPreset: 'antiMagic' })

        expect(normalizeSpellModifications(source.system)).toEqual({
            groups: [],
            modifications: [],
        })
        expect(resolveSpellModificationContext(source, [])).toMatchObject({
            valid: true,
            selectedForms: [],
        })
    })

    test('retains explicit target Magieresistenz through base and selected profiles', () => {
        const source = item({
            ...baseSystem,
            magicResistance: { enabled: true },
            spellModifications: [
                { id: 'manual', profile: { magicResistance: { enabled: false } } },
            ],
        })

        expect(resolveSpellModificationContext(source, []).profile.magicResistance).toEqual({
            enabled: true,
        })
        expect(resolveSpellModificationContext(source, ['manual']).profile.magicResistance).toEqual(
            { enabled: false },
        )
        expect(
            normalizeSpellModifications({
                spellModifications: [
                    {
                        id: 'invalid',
                        profile: { magicResistance: { enabled: 'ja' } },
                    },
                ],
            }).modifications[0].profile.magicResistance,
        ).toEqual({ enabled: false })
    })

    test('retains the explicit ballistic profile through base and selected spell forms', () => {
        const source = item({
            ...baseSystem,
            ballistic: { enabled: true },
            spellModifications: [{ id: 'ordinary', profile: { ballistic: { enabled: false } } }],
        })

        expect(resolveSpellModificationContext(source, []).profile.ballistic).toEqual({
            enabled: true,
        })
        expect(resolveSpellModificationContext(source, ['ordinary']).profile.ballistic).toEqual({
            enabled: false,
        })
        expect(
            normalizeSpellModifications({
                spellModifications: [{ id: 'invalid', profile: { ballistic: { enabled: 'ja' } } }],
            }).modifications[0].profile.ballistic,
        ).toEqual({ enabled: false })
    })
})
