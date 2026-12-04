import { assertCanonicalSubset } from './isolation.js'

export const E2E_BASELINE = {
    revision: 'r1',
    world: {
        id: 'ilaris-e2e-world-v14363-r1',
        name: 'ilaris-e2e-world-v14363-r1',
        systemId: 'Ilaris',
    },
    users: {
        gm: 'e2e-gm',
        player: 'e2e-player',
    },
    actors: {
        allCapabilities: 'HatAlles',
        hero: 'Testlauf-Held',
        npc: 'Testlauf-Npc',
    },
    weapons: {
        shortSword: 'Kurzschwert',
        customAnderthalbhander: 'CustomAnderthalbhänder',
    },
    spells: {
        ignifaxius: 'Ignifaxius',
        ignifaxiusFlammenstrahl: 'Ignifaxius Flammenstrahl',
        daemonenbann: 'Dämonenbann',
        axxeleratus: 'Axxeleratus',
    },
    ownership: {
        actor: 'Testlauf-Held',
        user: 'e2e-player',
    },
    compendiums: {
        creatureLabel: 'kreatur',
        spellLabel: 'zauberspruch',
    },
    mutableActorFields: {
        allCapabilities: {
            system: {
                gesundheit: { wunden: 0, erschoepfung: 0 },
                furcht: { furchtstufe: 0 },
                modifikatoren: { manuellermod: 0 },
                abgeleitete: { asp_stern: 0, kap_stern: 0 },
            },
            activeEffectIds: [],
            globalermod: 0,
            itemCount: 555,
            itemIdSha256: 'e9af63b33747f1635d5abf3d8f4dc5b6cfcc46b45753df8473a734ca2ec69305',
        },
        hero: {
            system: {
                gesundheit: { wunden: 0, erschoepfung: 0 },
                furcht: { furchtstufe: 0 },
                modifikatoren: { manuellermod: 0 },
                abgeleitete: { asp_stern: 16, kap_stern: 0 },
            },
            activeEffectIds: [
                '2Df9uUERGUqGVZiK',
                '2kGcq1spSGzp6F3L',
                '4cnqELmVv8moVXFl',
                '7L4XxJio09eLpKFK',
                'NzOODh0fDAhzDH58',
                'ODjnbhv0H6P413Qf',
                'QG7ZeQTRCucgkYOo',
                'u5qNDEwGmZQBzizM',
                'zLfXRcdHNkjl6UHO',
            ],
            itemCount: 85,
            itemIdSha256: 'c8b47926375d21ce1d13988b07eff6ae2d921bc0b6ec703f6f93f8eaec8f81c6',
        },
        npc: {
            system: {
                gesundheit: { wunden: 0, erschoepfung: 0 },
                furcht: { furchtstufe: 0 },
                modifikatoren: { manuellermod: 0 },
                abgeleitete: { asp_stern: 0, kap_stern: 0 },
            },
            activeEffectIds: [],
            itemCount: 27,
            itemIdSha256: '6709a1c033b68967487c13e85c46baa9c51187d83cdb6669ff8bfd7cb05dfca3',
        },
    },
    mutableSettings: {
        useTargetSelection: false,
        lepSystem: false,
        renameTriumphWithCrit: false,
    },
} as const

type BaselineActorKey = keyof typeof E2E_BASELINE.mutableActorFields

/** Restore declared E2E world-setting defaults after an interrupted case. */
export async function restoreE2EBaselineSettings(
    page: import('@playwright/test').Page,
): Promise<void> {
    const unrestored = await page.evaluate(async (baseline) => {
        if (game.world?.id !== baseline.world.id) return []
        const failures: string[] = []

        for (const [settingName, expectedValue] of Object.entries(baseline.mutableSettings)) {
            try {
                if (game.settings.get(baseline.world.systemId, settingName) !== expectedValue) {
                    await game.settings.set(baseline.world.systemId, settingName, expectedValue)
                }
                if (game.settings.get(baseline.world.systemId, settingName) !== expectedValue) {
                    failures.push(
                        `${baseline.world.systemId}.${settingName}=${String(expectedValue)}`,
                    )
                }
            } catch {
                failures.push(`${baseline.world.systemId}.${settingName}=${String(expectedValue)}`)
            }
        }
        return failures
    }, E2E_BASELINE)

    if (unrestored.length > 0) {
        throw new Error(
            `Unable to restore E2E baseline setting defaults: ${unrestored.join(', ')}. ` +
                'Join as a GM or reset the published baseline world.',
        )
    }
}

export async function assertE2EBaseline(
    page: import('@playwright/test').Page,
    {
        includeSettings = true,
        actorKeys = ['allCapabilities', 'hero', 'npc'],
    }: { includeSettings?: boolean; actorKeys?: BaselineActorKey[] } = {},
): Promise<void> {
    const state = await page.evaluate(async (baseline) => {
        const missingDependencies: string[] = []

        if (game.world?.id !== baseline.world.id)
            missingDependencies.push(`world:${baseline.world.id}`)
        if (game.system?.id !== baseline.world.systemId) {
            missingDependencies.push(`system:${baseline.world.systemId}`)
        }

        for (const userName of Object.values(baseline.users)) {
            if (!game.users?.getName(userName)) missingDependencies.push(`user:${userName}`)
        }
        for (const actorName of Object.values(baseline.actors)) {
            if (!game.actors?.getName(actorName)) missingDependencies.push(`actor:${actorName}`)
        }

        const player = game.users?.getName(baseline.ownership.user)
        const ownedActor = game.actors?.getName(baseline.ownership.actor)
        if (
            !ownedActor ||
            !player ||
            !ownedActor.testUserPermission(player, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER)
        ) {
            missingDependencies.push(`owner:${baseline.ownership.user}:${baseline.ownership.actor}`)
        }

        if (!canvas?.scene && !game.scenes?.active) missingDependencies.push('scene:active')

        const actorState = async (name: string) => {
            const actor = game.actors?.getName(name)
            if (!actor) return null
            const itemIds = actor.items.map((item: any) => item.id).sort()
            const hash = await crypto.subtle.digest(
                'SHA-256',
                new TextEncoder().encode(itemIds.join('\n')),
            )
            return actor
                ? {
                      system: actor.toObject().system,
                      activeEffectIds: actor.effects.map((effect: any) => effect.id).sort(),
                      globalermod: actor.system?.abgeleitete?.globalermod,
                      itemCount: itemIds.length,
                      itemIdSha256: Array.from(new Uint8Array(hash))
                          .map((byte) => byte.toString(16).padStart(2, '0'))
                          .join(''),
                  }
                : null
        }
        return {
            missing: missingDependencies,
            actors: {
                allCapabilities: await actorState(baseline.actors.allCapabilities),
                hero: await actorState(baseline.actors.hero),
                npc: await actorState(baseline.actors.npc),
            },
            settings: {
                useTargetSelection: game.settings.get('Ilaris', 'useTargetSelection'),
                lepSystem: game.settings.get('Ilaris', 'lepSystem'),
                renameTriumphWithCrit: game.settings.get('Ilaris', 'renameTriumphWithCrit'),
            },
        }
    }, E2E_BASELINE)

    if (state.missing.length > 0) {
        throw new Error(
            `E2E baseline ${E2E_BASELINE.revision} is incomplete: ${state.missing.join(', ')}. ` +
                'Use the published baseline archive or an isolated server with the same baseline.',
        )
    }
    for (const key of actorKeys)
        assertCanonicalSubset(
            E2E_BASELINE.actors[key],
            state.actors[key],
            E2E_BASELINE.mutableActorFields[key],
        )
    if (includeSettings)
        assertCanonicalSubset('Ilaris settings', state.settings, E2E_BASELINE.mutableSettings)
}
