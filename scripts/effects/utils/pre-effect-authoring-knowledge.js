/** Shared versioned authoring guidance; example catalog values are illustrative. */
export const PRE_EFFECT_KNOWLEDGE_VERSION = 2
const proposal = (effect) => ({
    classification: 'complete',
    ruleAssessment: [
        {
            source: 'Beispielregel',
            status: 'automated',
            explanation: 'Unterstützte Wirkung.',
            updateFields: ['preEffects'],
        },
    ],
    updates: { preEffects: [effect] },
})
const manual = {
    classification: 'needs-runtime',
    ruleAssessment: [
        {
            source: 'Nicht unterstützte Folge',
            status: 'manual',
            explanation: 'Benötigt Laufzeitunterstützung.',
            updateFields: [],
        },
    ],
    updates: {},
}
export const PRE_EFFECT_AUTHORING_PATTERNS = [
    {
        id: 'instant-damage-resistance',
        applicability: ['spell', 'liturgy'],
        cues: ['schaden', 'tp', 'widerstand', 'resistenz'],
        guidance:
            'Sofortigen Schaden und die Folgen einer ausdrücklich eigenständigen Widerstandsprobe getrennt beurteilen und niemals avoidTest an den unabhängigen Schaden binden; Magieresistenz als Schwierigkeit ist keine eigene Probe.',
        shape: 'instant changes für Schaden; eigener Pre-Effect mit avoidTest und resistanceOutcomes für unterstützte Folgen',
        manualBoundary: 'Nicht unterstützte Zweige wie PA ausdrücklich manuell festhalten.',
        supported: {
            classification: 'bounded-partial',
            ruleAssessment: [
                {
                    source: 'Sofortiger Schaden',
                    status: 'automated',
                    explanation: 'Schaden unabhängig anwenden.',
                    updateFields: ['preEffects'],
                },
                {
                    source: 'Eigenständige Widerstandsprobe: Erfolg +2 AT',
                    status: 'automated',
                    explanation: 'Unterstützte Erfolgsfolge getrennt vom Schaden.',
                    updateFields: ['preEffects'],
                },
                {
                    source: 'Misserfolg -4 PA',
                    status: 'manual',
                    explanation: 'PA besitzt keinen unterstützten Zielpfad.',
                    updateFields: [],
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
                                damageType: 'PROFAN',
                            },
                        ],
                    },
                    {
                        baseDuration: 1,
                        avoidTest: {
                            enabled: true,
                            fertigkeit: 'Wahrnehmung',
                            talent: 'Wachsamkeit',
                            resistDifficulty: 16,
                        },
                        resistanceOutcomes: {
                            success: {
                                enabled: true,
                                ilarisModifiers: [{ phase: 'roll', target: 'at', value: '+2' }],
                            },
                        },
                    },
                ],
            },
        },
        unsupported: manual,
    },
    {
        id: 'damage-type-side-effect',
        applicability: ['spell', 'liturgy'],
        cues: ['feuer', 'nachbrennen', 'schadenstyp', 'säure', 'kälte'],
        guidance:
            'Ein durch den Schadenstyp ausgelöster Nebeneffekt ist keine zusätzliche Widerstandsprobe; Schadenstypen stammen aus dem dynamischen Katalog.',
        shape: 'instant changes mit angebotenem damageType',
        manualBoundary: 'Zusätzliche nicht unterstützte Folgen manuell beschreiben.',
        supported: proposal({
            instant: true,
            changes: [
                {
                    key: 'system.gesundheit.wunden',
                    type: 'add',
                    value: '2W6',
                    damageType: 'PROFAN',
                },
            ],
        }),
        unsupported: manual,
    },
    {
        id: 'skill-talent-pair',
        applicability: ['spell', 'liturgy'],
        cues: ['fertigkeit', 'talent', 'probe'],
        guidance:
            'Bei einer eigenständigen Widerstandsprobe fertigkeit und talent in avoidTest als passendes Paar aus dem dynamischen Katalog angeben. Modifier-Selectoren filtern dagegen Boni und sind keine Widerstandsprobe.',
        shape: 'avoidTest.fertigkeit und avoidTest.talent für Widerstand; selector nur für Modifikatoren',
        manualBoundary: 'Unbekannte oder mehrdeutige Namen nicht erfinden.',
        unsupported: manual,
    },
    {
        id: 'outcome-branches',
        applicability: ['spell', 'liturgy'],
        cues: ['gelingt', 'misslingt', 'erfolg', 'abgeschwächt'],
        guidance:
            'Ergebniszweige einzeln prüfen; nur unterstützte abgeschwächte Werte modellieren.',
        shape: 'diminishedValue an unterstützter Änderung',
        manualBoundary: 'Komplexe alternative Folgen bleiben manuell.',
        supported: proposal({
            ilarisModifiers: [{ phase: 'roll', target: 'at', value: '+2', diminishedValue: '+1' }],
        }),
        unsupported: manual,
    },
    {
        id: 'actor-item-target',
        applicability: ['spell', 'liturgy'],
        cues: ['waffe', 'rüstung', 'gegenstand', 'objekt'],
        guidance:
            'Actor- und Item-Ziele unterscheiden; Item-Änderungen benötigen erlaubten Item-Typ und Item-Pfad.',
        shape: 'itemTarget mit types und changes',
        manualBoundary: 'Nicht angebotene Gegenstandsfolgen bleiben manuell.',
        supported: proposal({
            itemTarget: {
                enabled: true,
                types: ['nahkampfwaffe'],
                changes: [{ key: 'system.haerte', type: 'add', value: '+1' }],
            },
        }),
        unsupported: manual,
    },
    {
        id: 'maneuver-direction',
        applicability: ['maneuver'],
        cues: ['manöver', 'angriff', 'verteidigung', 'ziel'],
        guidance:
            'Auslöser, Aktivierung und Richtung zwischen ausführender Figur und Ziel getrennt aus dem Regeltext ableiten.',
        shape: 'Nur nach dem aktuellen Manöververtrag',
        manualBoundary: 'Ohne unterstützten Manöververtrag keine Automatisierung behaupten.',
        unsupported: manual,
    },
    {
        id: 'manual-remainder',
        applicability: ['spell', 'liturgy', 'maneuver'],
        cues: ['beschwörung', 'intervall', 'verbrauch'],
        guidance:
            'Unterstützte Teilwirkung und konkrete manuelle Restregel getrennt bewerten; reine Erzählung nicht als Mechanik ausgeben.',
        shape: 'bounded-partial oder needs-runtime',
        manualBoundary:
            'Nicht unterstützte Mechanik benötigt manuelle Durchführung oder Laufzeitarbeit.',
        unsupported: manual,
    },
]
/** Select a bounded set without turning guidance into validation. */
export function selectPreEffectPatterns(mode, source, limit = 4) {
    const text = Object.values(source || {})
        .filter((value) => typeof value === 'string')
        .join(' ')
        .toLocaleLowerCase()
    return PRE_EFFECT_AUTHORING_PATTERNS.filter((pattern) => pattern.applicability.includes(mode))
        .map((pattern, index) => ({
            pattern,
            index,
            score: pattern.cues.filter((cue) => text.includes(cue)).length,
        }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .slice(0, Math.max(0, Math.min(limit, 4)))
        .map(({ pattern }) => pattern)
}
