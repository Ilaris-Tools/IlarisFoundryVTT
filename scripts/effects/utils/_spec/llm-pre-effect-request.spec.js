import { requestPreEffectProposal } from '../llm-pre-effect-request.js'

describe('requestPreEffectProposal', () => {
    const base = {
        item: { id: 'item-1' },
        apiUrl: 'https://llm.example.test/chat',
        apiKey: 'secret-key',
        requestBody: { model: 'test-model', messages: [{ role: 'user', content: 'test' }] },
        parseProposal: (content) => ({ content }),
        createReview: (proposal, item) => ({ proposal, itemId: item.id }),
    }

    afterEach(() => jest.restoreAllMocks())

    it('sends an OpenAI-compatible request and returns its Item-bound review', async () => {
        const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
            ok: true,
            text: async () => JSON.stringify({ choices: [{ message: { content: 'validated' } }] }),
        })
        await expect(requestPreEffectProposal(base)).resolves.toEqual({
            proposal: { content: 'validated' },
            review: { proposal: { content: 'validated' }, itemId: 'item-1' },
        })
        expect(fetchSpy).toHaveBeenCalledWith(
            base.apiUrl,
            expect.objectContaining({
                method: 'POST',
                headers: expect.objectContaining({ Authorization: 'Bearer secret-key' }),
                body: JSON.stringify({ model: 'test-model', messages: base.requestBody.messages }),
            }),
        )
    })

    it('sanitizes credentials from request failures and bounds oversized responses', async () => {
        jest.spyOn(global, 'fetch').mockRejectedValue(new Error('failed with secret-key'))
        await expect(requestPreEffectProposal(base)).rejects.toThrow('failed with [geschützt]')
        jest.restoreAllMocks()
        jest.spyOn(global, 'fetch').mockResolvedValue({
            ok: true,
            text: async () => 'x'.repeat(200_001),
        })
        await expect(requestPreEffectProposal(base)).rejects.toThrow('zu lang')
    })

    it('rejects a proposal if the Item changes while the provider is responding', async () => {
        const item = { id: 'item-1', name: 'Binden', system: { text: 'Alter Regeltext' } }
        let resolveResponse
        jest.spyOn(global, 'fetch').mockImplementation(
            () => new Promise((resolve) => (resolveResponse = resolve)),
        )
        const createReview = jest.fn(base.createReview)
        const pending = requestPreEffectProposal({ ...base, item, createReview })
        item.system.text = 'Neuer Regeltext'
        resolveResponse({
            ok: true,
            text: async () => JSON.stringify({ choices: [{ message: { content: 'valid' } }] }),
        })

        await expect(pending).rejects.toThrow('während der KI-Anfrage geändert')
        expect(createReview).not.toHaveBeenCalled()
        expect(item.system.text).toBe('Neuer Regeltext')
    })
})
