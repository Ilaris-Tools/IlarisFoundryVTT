/**
 * Tests for llm-prompt-builder.js
 */
import { buildPreEffectPrompt } from '../llm-prompt-builder.js'
import { parsePreEffectProposal } from '../llm-pre-effect-proposal.js'

const mockSpellData = {
    text: 'Eine Flammenlanze fügt dem Ziel 4W6 TP zu und verursacht Nachbrennen.',
    maechtig: 'Die TP steigen um 2W6.',
    wirkungsdauer: 'augenblicklich',
    ziel: 'Einzelwesen, Einzelobjekt',
    reichweite: '16 Schritt',
    fertigkeiten: 'Feuer',
    modifikationen: 'Gezielter Strahl (-4)',
    schwierigkeit: '12',
}

const mockDamageTypes = [
    { value: 'PROFAN', label: 'Profan (Wunden)', behavior: {} },
    { value: 'FEUER', label: 'Feuer', behavior: { elementalSideEffect: 'nachbrennen' } },
    {
        value: 'HEALING_WOUND',
        label: 'Heilung (Wunden)',
        behavior: { healing: true },
    },
    {
        value: 'HEALING_EXHAUSTION',
        label: 'Heilung (Erschöpfung)',
        behavior: { healing: true, targetsErschoepfung: true },
    },
]

const mockSystemKeys = [
    'system.gesundheit.wunden',
    'system.gesundheit.erschoepfung',
    'system.abgeleitete.gs',
]

const mockModel = 'gpt-4o'

describe('buildPreEffectPrompt', () => {
    it('returns correct structure with model and messages', () => {
        const result = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        expect(result).toHaveProperty('model', 'gpt-4o')
        expect(result).toHaveProperty('messages')
        expect(result.messages).toHaveLength(2)
        expect(result.messages[0]).toHaveProperty('role', 'system')
        expect(result.messages[1]).toHaveProperty('role', 'user')
    })

    it('system message contains JSON schema', () => {
        const result = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        const systemMsg = result.messages[0].content
        expect(systemMsg).toContain('baseDuration')
        expect(systemMsg).toContain('instant')
        expect(systemMsg).toContain('changes')
        expect(systemMsg).toContain('ilarisModifiers')
        expect(systemMsg).toContain('avoidTest')
        expect(systemMsg).toContain('amplifiedByMaechtigeMagie')
        expect(systemMsg).not.toContain('"stacking"')
        expect(systemMsg).toContain('Welteinstellung')
        expect(systemMsg).toContain('Hauptattribute')
    })

    it('limits resistance examples to configured skill-talent pairs', () => {
        const catalog = [
            { fertigkeit: 'Wahrnehmung', talente: ['Wachsamkeit'] },
            { fertigkeit: 'Willenskraft', talente: ['Einschüchtern'] },
        ]
        const prompt = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
            catalog,
        )
        expect(prompt.messages[0].content).toContain('Wahrnehmung: Wachsamkeit')
        expect(prompt.messages[0].content).toContain('Willenskraft: Einschüchtern')
        expect(prompt.messages[0].content).toContain('resistanceOutcomes')
        expect(prompt.messages[0].content).toContain('dürfen nicht zu VT umgedeutet werden')
    })

    it('explains that resistance pairs stay manual when configured packs are empty', () => {
        const prompt = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
            [],
        )
        expect(prompt.messages[0].content).toContain(
            'Kein konfiguriertes Paar verfügbar; Widerstandsproben mit Fertigkeit/Talent manuell einstufen.',
        )
    })

    it('omits an independent resistance when none exists and explains inherited fire effects', () => {
        const result = buildPreEffectPrompt(
            { ...mockSpellData, ballistic: { enabled: true } },
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        expect(result.messages[0].content).not.toContain('"enabled": false,            // Nur true')
        expect(result.messages[0].content).toContain('avoidTest vollständig weglassen')
        expect(result.messages[0].content).toContain('nachbrennen')
        expect(result.messages[1].content).toContain('"enabled":true')
    })

    it('keeps the prompt response example compatible with the proposal validator', () => {
        const result = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )
        const prompt = result.messages[0].content
        expect(prompt).toContain('avoidTest vollständig weglassen')
        expect(prompt).not.toMatch(/"avoidTest"\s*:\s*\{[^}]*"enabled"\s*:\s*false/s)

        const exampleResponse = {
            classification: 'complete',
            ruleAssessment: [
                {
                    source: 'Ignifaxius verursacht Feuerschaden',
                    status: 'automated',
                    explanation: 'Sofortiger Schaden wird abgebildet.',
                    updateFields: ['preEffects'],
                },
            ],
            updates: {
                preEffects: [
                    {
                        instant: true,
                        changes: [
                            {
                                key: 'system.gesundheit.wunden',
                                type: 'add',
                                value: '4W6',
                                damageType: 'FEUER',
                            },
                        ],
                    },
                ],
            },
        }
        expect(
            parsePreEffectProposal(JSON.stringify(exampleResponse), {
                systemKeys: mockSystemKeys,
                damageTypes: mockDamageTypes,
                itemType: 'zauber',
            }).applicable,
        ).toBe(true)
    })

    it('rejects a generated local stacking value', () => {
        const response = {
            classification: 'complete',
            ruleAssessment: [
                {
                    source: 'Bonus auf AT',
                    status: 'automated',
                    explanation: 'Ilaris-Modifikator',
                    updateFields: ['preEffects'],
                },
            ],
            updates: {
                preEffects: [
                    {
                        ilarisModifiers: [
                            {
                                phase: 'roll',
                                target: 'at',
                                value: '+2',
                                stacking: 'add',
                            },
                        ],
                    },
                ],
            },
        }
        expect(() =>
            parsePreEffectProposal(JSON.stringify(response), { itemType: 'zauber' }),
        ).toThrow(/stacking/)
    })

    it('describes Ignifaxius side effects and preserves existing ballistic context', () => {
        const result = buildPreEffectPrompt(
            { ...mockSpellData, ballistic: { enabled: true, range: 16 } },
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        expect(result.messages[0].content).toContain('Nebeneffekt nachbrennen über Schadenstyp')
        expect(result.messages[0].content).toContain('keine erneute Änderung vorschlagen')
        expect(result.messages[1].content).toContain('"enabled":true')
        expect(result.messages[1].content).toContain('"range":16')
        expect(result.messages[1].content).not.toContain('"ballistic":null')
    })

    it('describes opt-in ballistic updates and the narrow aimed-strike profile', () => {
        const result = buildPreEffectPrompt(
            { ...mockSpellData, text: 'Ballistischer Zauber. Gezielter Strahl (-4).' },
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )
        expect(result.messages[0].content).toContain('updates.ballistic')
        expect(result.messages[0].content).toContain('aimedHitZone')
        expect(result.messages[0].content).toContain(
            'Trefferzonenfolgen, Rüstung/Deckung und Flugbahn bleiben manuell',
        )
        expect(result.messages[0].content).toContain('probeKind')
    })

    it('system message lists all damage types', () => {
        const result = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        const systemMsg = result.messages[0].content
        expect(systemMsg).toContain('PROFAN')
        expect(systemMsg).toContain('Profan (Wunden)')
        expect(systemMsg).toContain('FEUER')
        expect(systemMsg).toContain('Feuer')
        expect(systemMsg).toContain('HEALING_WOUND')
        expect(systemMsg).toContain('HEALING_EXHAUSTION')
    })

    it('documents positive healing values and the healing damage types', () => {
        const result = buildPreEffectPrompt(
            mockSpellData,
            'Balsam Salabunde',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        const systemMsg = result.messages[0].content
        expect(systemMsg).toContain('damageType `HEALING_WOUND` oder `HEALING_EXHAUSTION`')
        expect(systemMsg).toContain('value positiv')
    })

    it('system message lists all system keys', () => {
        const result = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        const systemMsg = result.messages[0].content
        expect(systemMsg).toContain('system.gesundheit.wunden')
        expect(systemMsg).toContain('system.gesundheit.erschoepfung')
        expect(systemMsg).toContain('system.abgeleitete.gs')
    })

    it('user message contains spell name', () => {
        const result = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        const userMsg = result.messages[1].content
        expect(userMsg).toContain('Ignifaxius')
    })

    it('user message contains spell text and metadata', () => {
        const result = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        const userMsg = result.messages[1].content
        expect(userMsg).toContain('4W6 TP')
        expect(userMsg).toContain('Die TP steigen um 2W6')
        expect(userMsg).toContain('augenblicklich')
        expect(userMsg).toContain('Einzelwesen, Einzelobjekt')
        expect(userMsg).toContain('16 Schritt')
        expect(userMsg).toContain('Feuer')
        expect(userMsg).toContain('Gezielter Strahl')
        expect(userMsg).toContain('12')
    })

    it('handles empty damage types gracefully', () => {
        const result = buildPreEffectPrompt(mockSpellData, 'Test', [], mockSystemKeys, mockModel)

        expect(result.messages[0].content).toContain('Schadenstypen')
        expect(result.messages[0].content).not.toContain('undefined')
    })

    it('handles empty system keys gracefully', () => {
        const result = buildPreEffectPrompt(mockSpellData, 'Test', mockDamageTypes, [], mockModel)

        expect(result.messages[0].content).toContain('Key-Pfade')
        expect(result.messages[0].content).not.toContain('undefined')
    })

    it('handles missing spell fields gracefully', () => {
        const result = buildPreEffectPrompt(
            { text: 'Only text' },
            'Minimal',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )

        const userMsg = result.messages[1].content
        expect(userMsg).toContain('Minimal')
        expect(userMsg).toContain('Only text')
        expect(userMsg).not.toContain('undefined')
    })

    it('requests a reviewed proposal and uses Initiativephasen rather than rounds', () => {
        const result = buildPreEffectPrompt(
            mockSpellData,
            'Ignifaxius',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )
        const systemMsg = result.messages[0].content
        expect(systemMsg).toContain('ruleAssessment')
        expect(systemMsg).toContain('updates')
        expect(systemMsg).toContain('bounded-partial')
        expect(systemMsg).toContain('16 Initiativephasen')
        expect(systemMsg).not.toContain('Dauer in Runden')
    })

    it('provides current authoring context without treating existing data as rule text', () => {
        const result = buildPreEffectPrompt(
            {
                ...mockSpellData,
                preEffects: [{ marker: { enabled: true } }],
                zone: { shape: 'circle', distance: 4 },
                spellModifications: [{ id: 'a', name: 'Form A', preEffects: [] }],
            },
            'Test',
            mockDamageTypes,
            mockSystemKeys,
            mockModel,
        )
        const userMsg = result.messages[1].content
        expect(userMsg).toContain('Quellregeltext')
        expect(userMsg).toContain('Bestehende Automatisierung')
        expect(userMsg).toContain('spellModifications')
        expect(userMsg).toContain('"shape":"circle"')
        expect(result.messages[0].content).toContain('itemTarget')
    })
})
