/** Known baseline diagnostics observed before any UI changes in the dedicated v14 world. */
export function classifyUIRuntimeDiagnostics(diagnostics: string[]) {
    const accepted: string[] = []
    const unexpected: string[] = []
    for (const diagnostic of diagnostics) {
        const missingTestProperty = diagnostic === 'Waffeneigenschaft "Test" not found - skipping'
        const numericModeCompatibility =
            diagnostic.includes(
                'You are accessing the numeric #mode of an ActiveEffect change. Use the string #type instead.',
            ) &&
            /\/systems\/Ilaris\/scripts\/effects\/pre-effects\/item-target-effects\.js:20[45]:\d+/.test(
                diagnostic,
            )
        if (missingTestProperty || numericModeCompatibility) accepted.push(diagnostic)
        else unexpected.push(diagnostic)
    }
    return { accepted, unexpected }
}
