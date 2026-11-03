import { readFileSync } from 'node:fs'
import {
    PRE_EFFECT_AUTHORING_PATTERNS,
    PRE_EFFECT_KNOWLEDGE_VERSION,
    selectPreEffectPatterns,
} from '../pre-effect-authoring-knowledge.js'
import { parsePreEffectProposal } from '../llm-pre-effect-proposal.js'
import { buildPreEffectPrompt } from '../llm-prompt-builder.js'

describe('shared authoring knowledge', () => {
    const options = {
        itemType: 'zauber',
        skillCatalog: [{ fertigkeit: 'Wahrnehmung', talente: ['Wachsamkeit'] }],
        systemKeys: ['system.gesundheit.wunden'],
        damageTypes: [{ value: 'PROFAN' }],
    }
    it('keeps the skill linked to the canonical browser module', () => {
        const skill = readFileSync('.codex/skills/ilaris-pre-effect-authoring/SKILL.md', 'utf8')
        expect(skill).toContain('../../../scripts/effects/utils/pre-effect-authoring-knowledge.js')
        const workflow = readFileSync('.github/workflows/build-packs.yml', 'utf8')
        expect(workflow).toMatch(/\n\s+scripts\s*\n/)
    })
    it('has unique IDs and explicit applicability', () => {
        expect(PRE_EFFECT_KNOWLEDGE_VERSION).toBeGreaterThan(0)
        expect(new Set(PRE_EFFECT_AUTHORING_PATTERNS.map((p) => p.id)).size).toBe(
            PRE_EFFECT_AUTHORING_PATTERNS.length,
        )
        for (const pattern of PRE_EFFECT_AUTHORING_PATTERNS) {
            expect(pattern.applicability.length).toBeGreaterThan(0)
            expect(
                pattern.applicability.every((mode) =>
                    ['spell', 'liturgy', 'maneuver'].includes(mode),
                ),
            ).toBe(true)
        }
    })
    it('keeps supported examples valid and unsupported examples manual', () => {
        for (const pattern of PRE_EFFECT_AUTHORING_PATTERNS) {
            if (pattern.supported)
                expect(
                    parsePreEffectProposal(JSON.stringify(pattern.supported), options).applicable,
                ).toBe(true)
            expect(
                parsePreEffectProposal(JSON.stringify(pattern.unsupported), options).applicable,
            ).toBe(false)
        }
    })
    it('keeps independent damage outside resistance and classifies the separate outcome', () => {
        const pattern = PRE_EFFECT_AUTHORING_PATTERNS.find(
            (entry) => entry.id === 'instant-damage-resistance',
        )
        const proposal = parsePreEffectProposal(JSON.stringify(pattern.supported), options)
        expect(proposal.classification).toBe('bounded-partial')
        expect(proposal.ruleAssessment.some((entry) => entry.status === 'manual')).toBe(true)
        expect(
            proposal.updates.preEffects.some((effect) => effect.instant && effect.changes?.length),
        ).toBe(true)
        expect(
            proposal.updates.preEffects.every((effect) => !effect.instant || !effect.avoidTest),
        ).toBe(true)
        expect(proposal.updates.preEffects[1].avoidTest).toMatchObject({
            fertigkeit: 'Wahrnehmung',
            talent: 'Wachsamkeit',
        })
        expect(proposal.updates.preEffects[1].resistanceOutcomes.success.ilarisModifiers).toEqual([
            { phase: 'roll', target: 'at', value: '+2' },
        ])
    })
    it('selects relevant bounded patterns and excludes other modes in the prompt', () => {
        const source = { text: 'Feuer verursacht Schaden und eine eigene Widerstandsprobe.' }
        const selected = selectPreEffectPatterns('spell', source)
        expect(selected.map((p) => p.id)).toEqual(
            expect.arrayContaining(['instant-damage-resistance', 'damage-type-side-effect']),
        )
        expect(selectPreEffectPatterns('spell', source, 99).length).toBeLessThanOrEqual(4)
        expect(
            selectPreEffectPatterns('maneuver', { text: 'Manöver Angriff' }).map((p) => p.id),
        ).toContain('maneuver-direction')
        const prompt = buildPreEffectPrompt(source, 'Test', [], [], 'model').messages[0].content
        expect(prompt).toContain('[instant-damage-resistance]')
        expect(prompt).toContain('[damage-type-side-effect]')
        expect(prompt).not.toContain('[maneuver-direction]')
    })
})
