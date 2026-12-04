/** Compare only the fields explicitly declared by a canonical E2E fixture. */
export function assertCanonicalSubset(label, actual, expected) {
    const differences = []

    function inspect(actualValue, expectedValue, path) {
        if (
            expectedValue !== null &&
            typeof expectedValue === 'object' &&
            !Array.isArray(expectedValue)
        ) {
            for (const [key, value] of Object.entries(expectedValue)) {
                inspect(actualValue?.[key], value, path ? `${path}.${key}` : key)
            }
            return
        }
        if (JSON.stringify(actualValue) !== JSON.stringify(expectedValue)) {
            differences.push(
                `${path}: expected ${JSON.stringify(expectedValue)}, received ${JSON.stringify(actualValue)}`,
            )
        }
    }

    inspect(actual, expected, '')
    if (differences.length) {
        throw new Error(`E2E baseline drift for ${label}: ${differences.join('; ')}`)
    }
}

/** Only documents marked by this suite and this exact flag namespace are owned. */
export function getOwnedDocumentIds(documents, namespace, flag) {
    return Array.from(documents ?? [])
        .filter((document) => document?.flags?.[namespace]?.[flag] === true)
        .map((document) => document.id)
        .filter(Boolean)
}

/** Run all restorations even if one fails; never hide failed cleanup. */
export async function runE2ECleanups(cleanups) {
    const failures = []
    for (const cleanup of cleanups) {
        try {
            await cleanup.run()
        } catch (error) {
            failures.push(new Error(`${cleanup.name}: ${error?.message ?? String(error)}`))
        }
    }
    if (failures.length) {
        throw new AggregateError(
            failures,
            `E2E cleanup failed: ${failures.map((error) => error.message).join('; ')}`,
        )
    }
}
