const MAX_RESPONSE_LENGTH = 200_000

function sanitizeMessage(message, apiKey) {
    return String(message || 'Unbekannter Fehler.')
        .replaceAll(apiKey || '\u0000', '[geschützt]')
        .replace(/Bearer\s+\S+/gi, 'Bearer [geschützt]')
        .slice(0, 250)
}

/** Send a mode-specific prompt and turn its validated proposal into a review snapshot. */
export async function requestPreEffectProposal({
    item,
    apiUrl,
    apiKey,
    requestBody,
    parseProposal,
    createReview,
    timeoutMs = 30_000,
}) {
    if (!apiUrl || !apiKey) throw new Error('LLM API URL oder Key ist nicht konfiguriert.')
    if (typeof parseProposal !== 'function' || typeof createReview !== 'function') {
        throw new Error('Ungültige Konfiguration für den KI-Vorschlag.')
    }
    const itemSource = JSON.stringify({ id: item.id, name: item.name, system: item.system })
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    let responseText
    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({ model: requestBody.model, messages: requestBody.messages }),
            signal: controller.signal,
        })
        if (!response.ok) throw new Error(`API-Fehler HTTP ${response.status}.`)
        responseText = await response.text()
    } catch (error) {
        const reason =
            error?.name === 'AbortError'
                ? 'Zeitüberschreitung nach 30 Sekunden.'
                : sanitizeMessage(error.message, apiKey)
        throw new Error(reason)
    } finally {
        clearTimeout(timeout)
    }
    if (responseText.length > MAX_RESPONSE_LENGTH) throw new Error('Die API-Antwort ist zu lang.')
    let responseBody
    try {
        responseBody = JSON.parse(responseText)
    } catch {
        throw new Error('Die API-Antwort ist kein gültiges JSON.')
    }
    const content = responseBody?.choices?.[0]?.message?.content
    if (typeof content !== 'string' || !content) throw new Error('Keine Antwort vom LLM erhalten.')
    let proposal
    try {
        proposal = parseProposal(content)
    } catch (error) {
        error.message = sanitizeMessage(error.message, apiKey)
        if (error.responseExcerpt)
            error.responseExcerpt = sanitizeMessage(error.responseExcerpt, apiKey).slice(0, 120)
        error.code ||= 'INVALID_PRE_EFFECT_PROPOSAL'
        throw error
    }
    if (JSON.stringify({ id: item.id, name: item.name, system: item.system }) !== itemSource) {
        throw new Error(
            'Das Item hat sich während der KI-Anfrage geändert; bitte erneut generieren.',
        )
    }
    return { proposal, review: createReview(proposal, item) }
}
