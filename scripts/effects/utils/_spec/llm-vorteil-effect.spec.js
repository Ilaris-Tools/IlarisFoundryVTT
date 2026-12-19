import {
    buildVorteilEffectPrompt,
    parseVorteilEffectProposal,
    createVorteilEffectReview,
    selectedVorteilEffects,
} from '../llm-vorteil-effect.js'

const catalog = {
    fertigkeit: [{ value: 'Gesellschaft', label: 'Gesellschaft' }],
    talent: [{ value: 'Überreden', label: 'Überreden' }],
    situation: [{ value: 'sozialesDuell', label: 'Rededuell' }],
}

const proposal = (effects) =>
    JSON.stringify({
        rules: [{ source: 'Rededuell', status: 'automated', explanation: '+2 beim Überreden' }],
        effects,
    })

const effect = {
    name: 'Vorausschauend I',
    target: 'probe',
    value: '2',
    selector: { talent: ['Überreden'], situation: ['Rededuell'] },
}

describe('Vorteil AI proposals', () => {
    it('uses the configured catalogue and resolves labels to stable identifiers', () => {
        const result = parseVorteilEffectProposal(proposal([effect]), catalog)
        expect(result.effects[0]).toMatchObject({
            transfer: true,
            system: {
                ilarisSource: 'ordinary',
                ilarisModifiers: [
                    {
                        target: 'probe',
                        value: '2',
                        selector: { talent: ['Überreden'], situation: ['sozialesDuell'] },
                    },
                ],
            },
        })
        expect(
            buildVorteilEffectPrompt({ name: 'Test', system: { text: 'Regel' } }, catalog, 'model')
                .messages[0].content,
        ).toContain('sozialesDuell')
    })

    it('reports unresolved and unsupported effects as manual while retaining safe proposals', () => {
        const result = parseVorteilEffectProposal(
            proposal([
                effect,
                { ...effect, name: 'Unklar', selector: { situation: ['unbekannt'] } },
                { ...effect, name: 'Unsicher', target: 'gs' },
            ]),
            catalog,
        )
        expect(result.effects).toHaveLength(1)
        expect(result.rules.filter((rule) => rule.status === 'manual')).toHaveLength(3)
        expect(result.rules[0].explanation).toContain('Zuordnung und Vollständigkeit')
    })

    it('rejects malformed responses', () => {
        expect(() => parseVorteilEffectProposal('not json', catalog)).toThrow()
        expect(() => parseVorteilEffectProposal('{"effects":[]}', catalog)).toThrow()
    })

    it('does not claim automation when the response contains no effects', () => {
        const result = parseVorteilEffectProposal(proposal([]), catalog)
        expect(result.effects).toEqual([])
        expect(result.rules[0]).toMatchObject({
            status: 'manual',
            explanation: expect.stringContaining('kein übernehmbarer Effekt'),
        })
    })

    it('accepts selected effects without replacing existing effects and detects stale reviews and duplicates', () => {
        const item = { id: 'one', name: 'Vorteil', system: { text: 'Regel' }, effects: [] }
        const result = parseVorteilEffectProposal(proposal([effect]), catalog)
        const review = createVorteilEffectReview(result, item)
        expect(selectedVorteilEffects(review, item, ['0'])).toEqual(result.effects)
        expect(selectedVorteilEffects(review, item, [])).toEqual([])
        expect(() => selectedVorteilEffects(review, item, ['invalid'])).toThrow()
        item.system.text = 'Geändert'
        expect(() => selectedVorteilEffects(review, item, ['0'])).toThrow()
        item.system.text = 'Regel'
        item.effects.push(result.effects[0])
        const fresh = createVorteilEffectReview(result, item)
        expect(() => selectedVorteilEffects(fresh, item, ['0'])).toThrow(/bereits vorhanden/)
    })
})
