import { expect, test } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    openActorSheet,
    openSpellDialog,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'

const ACTOR_NAME = 'HatAlles'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'
const CASTER_ASP_STERN_BASELINE = 38
const KRAEHENRUF_FIXTURE_NAME = 'E2E Krähenruf (Fixture)'
const KRAEHENRUF_FIXTURE_FLAG = 'e2eKraehenrufFixture'

test.describe('E2E-035 · creature summoning', () => {
    let createdTokenIds: string[] = []
    let createdItemIds: string[] = []
    let createdEffectIds: string[] = []
    let createdCombatIds: string[] = []
    let createdActorIds: string[] = []
    let actorSnapshot: ActorDefaultSnapshot
    let creaturePacksSetting:
        | import('../../shared/fixtures/foundry').FoundrySettingSnapshot
        | undefined
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(() => {
        session?.close()
    })

    test.beforeEach(async () => {
        const page = session!.page
        createdTokenIds = []
        createdItemIds = []
        createdEffectIds = []
        createdCombatIds = []
        createdActorIds = []
        creaturePacksSetting = undefined
        await assertE2EBaseline(page)
        actorSnapshot = await captureActorDefaultSnapshot(page, ACTOR_NAME)
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page)
        await clearChatLog(page)
        await page.evaluate(
            async ({ actorName, energy }) => {
                const actor = game.actors?.getName(actorName)
                if (!actor) throw new Error('HatAlles-Fixture fehlt.')
                await actor.update({ 'system.abgeleitete.asp_stern': energy })
            },
            { actorName: ACTOR_NAME, energy: CASTER_ASP_STERN_BASELINE },
        )
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            {
                name: 'summoning documents',
                run: () =>
                    page.evaluate(
                        async ({
                            actorName,
                            tokenIds,
                            itemIds,
                            effectIds,
                            combatIds,
                            actorIds,
                        }) => {
                            const scene = canvas.scene
                            const existingTokenIds = tokenIds.filter((id: string) =>
                                scene?.tokens?.get(id),
                            )
                            if (scene && existingTokenIds.length)
                                await scene.deleteEmbeddedDocuments('Token', existingTokenIds)
                            const actor = game.actors?.getName(actorName)
                            const existingEffectIds = effectIds.filter((id: string) =>
                                actor?.effects?.get(id),
                            )
                            if (actor && existingEffectIds.length)
                                await actor.deleteEmbeddedDocuments(
                                    'ActiveEffect',
                                    existingEffectIds,
                                )
                            const existingItemIds = itemIds.filter((id: string) =>
                                actor?.items?.get(id),
                            )
                            if (actor && existingItemIds.length)
                                await actor.deleteEmbeddedDocuments('Item', existingItemIds)
                            const existingCombatIds = combatIds.filter((id: string) =>
                                game.combats?.get(id),
                            )
                            if (existingCombatIds.length)
                                await Combat.deleteDocuments(existingCombatIds)
                            const existingActorIds = actorIds.filter((id: string) =>
                                game.actors?.get(id),
                            )
                            if (existingActorIds.length)
                                await Actor.deleteDocuments(existingActorIds)
                        },
                        {
                            actorName: ACTOR_NAME,
                            tokenIds: createdTokenIds,
                            itemIds: createdItemIds,
                            effectIds: createdEffectIds,
                            combatIds: createdCombatIds,
                            actorIds: createdActorIds,
                        },
                    ),
            },
            {
                name: 'creature pack setting',
                run: () =>
                    creaturePacksSetting
                        ? restoreFoundrySetting(page, creaturePacksSetting)
                        : Promise.resolve(),
            },
            {
                name: 'caster Actor and Items',
                run: () => restoreActorFromDefaultSnapshot(page, actorSnapshot),
            },
            { name: 'dice source', run: () => restoreDiceRandomUniform(page) },
            { name: 'chat', run: () => clearChatLog(page) },
            { name: 'canonical actor state', run: () => assertE2EBaseline(page) },
        ])
    })

    test('Skelettarius creates one adjacent unlinked creature token from the configured pack', async () => {
        const page = session!.page
        creaturePacksSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'kreaturenPacks',
            '["Ilaris.kreaturen"]',
        )

        const result = await page.evaluate(async (actorName) => {
            const actor = game.actors?.getName(actorName) as any
            const scene = canvas.scene as any
            const spellPack = game.packs?.get('Ilaris.zauberspruche-und-rituale') as any
            const creaturePack = game.packs?.get('Ilaris.kreaturen') as any
            const spellSource = (await spellPack?.getDocuments())?.find(
                (item: any) => item.name === 'Skelettarius Totenherr',
            )
            const creatureSource = (await creaturePack?.getDocuments())?.find(
                (entry: any) => entry.type === 'kreatur' && entry.system.kreaturentyp === 'untot',
            )
            if (!actor || !scene || !spellSource || !creatureSource)
                throw new Error('E2E-Beschwörungsfixture fehlt.')

            const [casterToken] = await scene.createEmbeddedDocuments('Token', [
                {
                    name: actor.name,
                    actorId: actor.id,
                    actorLink: true,
                    x: 100,
                    y: 100,
                    width: 1,
                    height: 1,
                },
            ])
            await canvas.ready
            canvas.tokens.get(casterToken.id)?.control()

            const tokenIdsBefore = new Set(scene.tokens.map((token: any) => token.id))
            const itemIdsBefore = new Set(actor.items.map((item: any) => item.id))
            const [spell] = await actor.createEmbeddedDocuments('Item', [spellSource.toObject()])
            const preEffect = spell.system.preEffects[0]
            const { getCreatureSourceOptions } =
                await import('/systems/Ilaris/scripts/effects/pre-effects/summoned-creatures.js')
            const selectedCreature = (await getCreatureSourceOptions(['untot'])).find(
                (option: any) =>
                    option.uuid === creatureSource.uuid || option.name === creatureSource.name,
            )
            if (!selectedCreature) throw new Error('Skelettarius-Auswahl fehlt im Kreaturenpicker.')
            preEffect.summonCreature.selectedCreatureUuid = selectedCreature.uuid

            const processor =
                await import('/systems/Ilaris/scripts/effects/pre-effects/pre-effects-processor.js')
            await processor.applyPreEffects(
                { success: true },
                {
                    item: spell,
                    actor,
                    speaker: {},
                    selectedActors: [{ actorId: actor.id }],
                    maneuverDurationBonus: 0,
                    maechtigeMagieQs: 0,
                },
                {},
                { preEffects: [preEffect] },
            )

            const createdTokens = scene.tokens.filter((token: any) => !tokenIdsBefore.has(token.id))
            return {
                tokenIds: [casterToken.id, ...createdTokens.map((token: any) => token.id)],
                itemIds: actor.items
                    .filter((item: any) => !itemIdsBefore.has(item.id))
                    .map((item: any) => item.id),
                summoned: createdTokens.map((token: any) => ({
                    actorLink: token.actorLink,
                    sourceUuid: token.flags?.ilaris?.summonCreature?.sourceUuid,
                    x: token.x,
                    y: token.y,
                })),
                selectedCreatureUuid: selectedCreature.uuid,
                sourceCreatureUuid: creatureSource.uuid,
            }
        }, ACTOR_NAME)
        createdTokenIds.push(...result.tokenIds)
        createdItemIds.push(...result.itemIds)

        expect(result.summoned).toEqual([
            expect.objectContaining({
                actorLink: false,
                sourceUuid: expect.stringContaining('Compendium.Ilaris.kreaturen.Actor.'),
            }),
        ])
        expect(result.selectedCreatureUuid).toBe(result.sourceCreatureUuid)
    })

    for (const { spellName, creatureType } of [
        { spellName: 'Stein wandle!', creatureType: 'golem' },
        { spellName: 'Chimaeroform Hybridgestalt', creatureType: 'chimaere' },
    ]) {
        test(`packed ${spellName} shows an empty ${creatureType} picker and creates no token`, async ({}, testInfo) => {
            const page = session!.page
            const pageErrors: string[] = []
            const consoleDiagnostics: {
                phase: string
                type: string
                text: string
                url: string
            }[] = []
            let diagnosticPhase = 'setup'
            const onPageError = (error: Error) => pageErrors.push(error.message)
            const onConsole = (message: any) => {
                if (['error', 'warning'].includes(message.type())) {
                    consoleDiagnostics.push({
                        phase: diagnosticPhase,
                        type: message.type(),
                        text: message.text(),
                        url: message.location().url,
                    })
                }
            }
            page.on('pageerror', onPageError)
            page.on('console', onConsole)

            let fixture:
                | {
                      spellId: string
                      casterTokenId: string
                      tokenIdsBefore: string[]
                      actorIdsBefore: string[]
                  }
                | undefined
            try {
                creaturePacksSetting = await setFoundrySettingForTest(
                    page,
                    'Ilaris',
                    'kreaturenPacks',
                    '["Ilaris.kreaturen"]',
                )
                fixture = await page.evaluate(
                    async ({ actorName, packId, sourceName, allowedType }) => {
                        const actor = game.actors?.getName(actorName) as any
                        const scene = canvas.scene as any
                        const spellPack = game.packs?.get(packId) as any
                        const creaturePack = game.packs?.get('Ilaris.kreaturen') as any
                        const source = (await spellPack?.getDocuments())?.find(
                            (entry: any) => entry.name === sourceName,
                        ) as any
                        const matchingCreatures = (await creaturePack?.getDocuments())?.filter(
                            (entry: any) =>
                                entry.type === 'kreatur' &&
                                entry.system.kreaturentyp === allowedType,
                        ) as any[] | undefined
                        if (!actor || !scene || !source || !matchingCreatures)
                            throw new Error(`Beschwörungsfixture für ${sourceName} fehlt.`)
                        if (matchingCreatures.length)
                            throw new Error(
                                `Das Standardkompendium enthält bereits ${allowedType}.`,
                            )
                        if (
                            source.system.preEffects?.length !== 1 ||
                            source.system.preEffects[0].summonCreature?.enabled !== true ||
                            source.system.preEffects[0].summonCreature?.kreaturentypen?.join(
                                ',',
                            ) !== allowedType
                        ) {
                            throw new Error(
                                `Gepacktes ${sourceName} hat kein ${allowedType}-Profil.`,
                            )
                        }

                        const [casterToken] = await scene.createEmbeddedDocuments('Token', [
                            {
                                name: `E2E ${sourceName} Caster`,
                                actorId: actor.id,
                                actorLink: true,
                                x: canvas.dimensions.sceneX + canvas.grid.size * 20,
                                y: canvas.dimensions.sceneY + canvas.grid.size * 20,
                                flags: { ilaris: { e2eEmptySummonPicker: true } },
                            },
                        ])
                        const spellData = source.toObject()
                        delete spellData._id
                        spellData.name = `E2E ${sourceName}`
                        const [spell] = await actor.createEmbeddedDocuments('Item', [spellData])
                        return {
                            spellId: spell.id,
                            casterTokenId: casterToken.id,
                            tokenIdsBefore: scene.tokens.map((token: any) => token.id),
                            actorIdsBefore: game.actors.map((entry: any) => entry.id),
                        }
                    },
                    {
                        actorName: ACTOR_NAME,
                        packId: SPELL_PACK,
                        sourceName: spellName,
                        allowedType: creatureType,
                    },
                )
                createdTokenIds.push(fixture.casterTokenId)
                createdItemIds.push(fixture.spellId)

                await page.waitForFunction(
                    (tokenId) => Boolean(canvas.tokens?.get(tokenId)),
                    fixture.casterTokenId,
                )
                await page.evaluate(
                    (tokenId) => canvas.tokens?.get(tokenId)?.control(),
                    fixture.casterTokenId,
                )
                diagnosticPhase = 'caster sheet'
                const actorWindow = await openActorSheet(page, ACTOR_NAME)
                diagnosticPhase = 'spell dialog'
                await openSpellDialog(actorWindow, `E2E ${spellName}`)
                const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
                await expect(spellDialog).toBeVisible()
                const typeSelector = spellDialog.locator('.summon-creature-type')
                const sourceSelector = spellDialog.locator('.summon-creature-source')
                await expect(typeSelector).toBeVisible()
                await expect(sourceSelector).toBeVisible()
                await expect(typeSelector).toHaveValue(creatureType)
                await expect(typeSelector.locator('option')).toHaveCount(1)
                await expect(sourceSelector.locator('option')).toHaveCount(0)
                await expect(
                    spellDialog.locator('.summon-creature-selector .notification.warning'),
                ).toHaveText('Keine passende Kreatur im ausgewählten Kompendium.')
                await page.screenshot({
                    path: testInfo.outputPath(`${creatureType}-empty-summon-picker.png`),
                })

                const successButton = spellDialog.locator('.clickable-summary.energie-erfolg')
                await expect(successButton).toBeVisible()
                diagnosticPhase = 'cast'
                await successButton.click()
                await expect(page.locator('#notifications .notification.warning')).toContainText(
                    'Die ausgewählte Kreatur ist nicht in den konfigurierten Kreaturen-Kompendien verfügbar.',
                )
                const afterCast = await page.evaluate(() => ({
                    tokenIds: canvas.scene?.tokens.map((token: any) => token.id) ?? [],
                    actorIds: game.actors.map((actor: any) => actor.id),
                }))
                expect(afterCast.tokenIds.sort()).toEqual([...fixture.tokenIdsBefore].sort())
                expect(afterCast.actorIds.sort()).toEqual([...fixture.actorIdsBefore].sort())
                const invalidNumberInputs = await page.evaluate(() =>
                    Array.from(
                        document.querySelectorAll('input[type="number"][value="false"]'),
                    ).map((input) => ({
                        name: input.getAttribute('name'),
                        value: input.getAttribute('value'),
                    })),
                )
                const hasExistingFalseManeuverInputs =
                    invalidNumberInputs.length > 0 &&
                    invalidNumberInputs.every(
                        (input) =>
                            input.name === 'item.manoever..inputValue.value' &&
                            input.value === 'false',
                    )
                expect(pageErrors).toEqual([])
                expect(
                    consoleDiagnostics.filter((message) => {
                        const existingWeaponWarning =
                            message.type === 'warning' &&
                            message.text === 'Waffeneigenschaft "Test" not found - skipping' &&
                            ['setup', 'cast'].includes(message.phase) &&
                            message.url.includes('/systems/Ilaris/scripts/waffe/data/waffe.js')
                        const existingManeuverInputWarning =
                            message.type === 'warning' &&
                            message.text ===
                                'The specified value "false" cannot be parsed, or is out of range.' &&
                            message.phase === 'spell dialog' &&
                            message.url.includes('/scripts/foundry.mjs') &&
                            hasExistingFalseManeuverInputs
                        const expectedMissingCreatureWarning =
                            message.type === 'warning' &&
                            message.text.trim() ===
                                'Die ausgewählte Kreatur ist nicht in den konfigurierten Kreaturen-Kompendien verfügbar.' &&
                            message.phase === 'cast' &&
                            message.url.includes('/scripts/foundry.mjs')
                        return (
                            !existingWeaponWarning &&
                            !existingManeuverInputWarning &&
                            !expectedMissingCreatureWarning
                        )
                    }),
                    JSON.stringify({ consoleDiagnostics, invalidNumberInputs }),
                ).toEqual([])
            } finally {
                if (fixture) {
                    const created = await page.evaluate(
                        ({ tokenIdsBefore, actorIdsBefore }) => ({
                            tokenIds: (canvas.scene?.tokens ?? [])
                                .filter((token: any) => !tokenIdsBefore.includes(token.id))
                                .map((token: any) => token.id),
                            actorIds: game.actors
                                .filter((actor: any) => !actorIdsBefore.includes(actor.id))
                                .map((actor: any) => actor.id),
                        }),
                        fixture,
                    )
                    createdTokenIds.push(...created.tokenIds)
                    createdActorIds.push(...created.actorIds)
                }
                page.removeListener('pageerror', onPageError)
                page.removeListener('console', onConsole)
            }
        })
    }

    test('packed Herbeirufung des Feuers visibly summons the selected Feuerdschinn', async ({}, testInfo) => {
        const page = session!.page
        const pageErrors: string[] = []
        const consoleDiagnostics: {
            phase: string
            type: string
            text: string
            url: string
        }[] = []
        let diagnosticPhase = 'setup'
        const onPageError = (error: Error) => pageErrors.push(error.message)
        const onConsole = (message: any) => {
            if (['error', 'warning'].includes(message.type())) {
                consoleDiagnostics.push({
                    phase: diagnosticPhase,
                    type: message.type(),
                    text: message.text(),
                    url: message.location().url,
                })
            }
        }
        page.on('pageerror', onPageError)
        page.on('console', onConsole)

        let fixture:
            | {
                  casterTokenId: string
                  spellId: string
                  creatureUuid: string
                  creatureName: string
                  tokenIdsBefore: string[]
                  actorIdsBefore: string[]
              }
            | undefined
        try {
            creaturePacksSetting = await setFoundrySettingForTest(
                page,
                'Ilaris',
                'kreaturenPacks',
                '["Ilaris.kreaturen"]',
            )
            fixture = await page.evaluate(
                async ({ actorName, packId }) => {
                    const actor = game.actors?.getName(actorName) as any
                    const scene = canvas.scene as any
                    const spellPack = game.packs?.get(packId) as any
                    const creaturePack = game.packs?.get('Ilaris.kreaturen') as any
                    const source = (await spellPack?.getDocuments())?.find(
                        (entry: any) => entry.name === 'Herbeirufung des Feuers',
                    ) as any
                    const creature = (await creaturePack?.getDocuments())?.find(
                        (entry: any) =>
                            entry.name === 'Feuerdschinn' &&
                            entry.type === 'kreatur' &&
                            entry.system.kreaturentyp === 'elementar',
                    ) as any
                    if (!actor || !scene || !source || !creature)
                        throw new Error('Herbeirufung-, HatAlles- oder Feuerdschinn-Fixture fehlt.')
                    if (
                        source.system.preEffects?.length !== 1 ||
                        source.system.preEffects[0].summonCreature?.enabled !== true ||
                        source.system.preEffects[0].summonCreature?.kreaturentypen?.join(',') !==
                            'elementar'
                    ) {
                        throw new Error('Gepackte Herbeirufung besitzt kein Elementar-Profil.')
                    }

                    const tokenIdsBefore = scene.tokens.map((token: any) => token.id)
                    const actorIdsBefore = game.actors.map((entry: any) => entry.id)
                    const [casterToken] = await scene.createEmbeddedDocuments('Token', [
                        {
                            name: 'E2E Herbeirufung Caster',
                            actorId: actor.id,
                            actorLink: true,
                            x: canvas.dimensions.sceneX + canvas.grid.size * 20,
                            y: canvas.dimensions.sceneY + canvas.grid.size * 20,
                            flags: { ilaris: { e2eHerbeirufungCaster: true } },
                        },
                    ])
                    const spellData = source.toObject()
                    delete spellData._id
                    spellData.name = 'E2E Herbeirufung des Feuers'
                    spellData.flags ??= {}
                    spellData.flags.ilaris = {
                        ...(spellData.flags.ilaris || {}),
                        e2eHerbeirufungSpell: true,
                    }
                    const [spell] = await actor.createEmbeddedDocuments('Item', [spellData])
                    return {
                        casterTokenId: casterToken.id,
                        spellId: spell.id,
                        creatureUuid: creature.uuid,
                        creatureName: creature.name,
                        tokenIdsBefore,
                        actorIdsBefore,
                    }
                },
                { actorName: ACTOR_NAME, packId: SPELL_PACK },
            )
            createdTokenIds.push(fixture.casterTokenId)
            createdItemIds.push(fixture.spellId)

            await page.waitForFunction(
                (tokenId) => Boolean(canvas.tokens?.get(tokenId)),
                fixture.casterTokenId,
            )
            await page.evaluate(
                (tokenId) => canvas.tokens?.get(tokenId)?.control(),
                fixture.casterTokenId,
            )
            diagnosticPhase = 'caster sheet'
            const actorWindow = await openActorSheet(page, ACTOR_NAME)
            diagnosticPhase = 'spell dialog'
            await openSpellDialog(actorWindow, 'E2E Herbeirufung des Feuers')
            const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
            await expect(spellDialog).toBeVisible()
            const typeSelector = spellDialog.locator('.summon-creature-type')
            const sourceSelector = spellDialog.locator('.summon-creature-source')
            await expect(
                spellDialog.locator('.summon-creature-permissions + .summon-creature-selector'),
            ).toBeVisible()
            await expect(typeSelector).toBeVisible()
            await expect(sourceSelector).toBeVisible()
            await expect(typeSelector.locator('option[value="elementar"]')).toHaveCount(1)
            await typeSelector.selectOption('elementar')
            await expect(
                sourceSelector.locator(`option[value="${fixture.creatureUuid}"]`),
            ).toHaveCount(1)
            await sourceSelector.selectOption(fixture.creatureUuid)
            await expect(sourceSelector).toHaveValue(fixture.creatureUuid)
            await page.screenshot({ path: testInfo.outputPath('herbeirufung-feuer-picker.png') })

            await page.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.01
            })
            const chatBeforeCast = await page.evaluate(() => game.messages.contents.length)
            const rollButton = spellDialog.locator(
                '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
            )
            await expect(rollButton).toBeVisible()
            diagnosticPhase = 'cast'
            await rollButton.click()
            const castDelivered = await page
                .waitForFunction((count) => game.messages.contents.length > count, chatBeforeCast, {
                    timeout: 4000,
                })
                .then(() => true)
                .catch(() => false)
            if (!castDelivered) await rollButton.dispatchEvent('click')
            await page.waitForFunction(
                (count) =>
                    game.messages.contents
                        .slice(count)
                        .some((message: any) => message.content?.includes('Das Wirken ist dir')),
                chatBeforeCast,
                { timeout: 20000 },
            )
            const castMessages = await page.evaluate(
                (count) =>
                    game.messages.contents.slice(count).map((message: any) => ({
                        flavor: message.flavor ?? '',
                        content: message.content ?? '',
                    })),
                chatBeforeCast,
            )
            expect(
                castMessages.some((message) =>
                    message.content.includes('Das Wirken ist dir gelungen'),
                ),
                JSON.stringify(castMessages),
            ).toBe(true)

            const summoned = await page.waitForFunction(
                ({ before, sourceUuid }) => {
                    const token = Array.from(canvas.scene?.tokens ?? []).find(
                        (entry: any) =>
                            !before.includes(entry.id) &&
                            entry.flags?.ilaris?.summonCreature?.sourceUuid === sourceUuid,
                    ) as any
                    return token
                        ? {
                              id: token.id,
                              actorLink: token.actorLink,
                              sourceUuid: token.flags.ilaris.summonCreature.sourceUuid,
                              name: token.name,
                          }
                        : null
                },
                { before: fixture.tokenIdsBefore, sourceUuid: fixture.creatureUuid },
                { timeout: 20000 },
            )
            const summonedToken = await summoned.jsonValue<any>()
            createdTokenIds.push(summonedToken.id)
            expect(summonedToken).toMatchObject({
                actorLink: false,
                sourceUuid: fixture.creatureUuid,
                name: fixture.creatureName,
            })
            diagnosticPhase = 'summoned sheet'
            const creatureSheet = page
                .locator('form.application.sheet.ilaris.actor')
                .filter({ hasText: fixture.creatureName })
                .last()
            await expect(creatureSheet).toBeVisible()
            await page.screenshot({ path: testInfo.outputPath('herbeirufung-feuer-summoned.png') })
            const invalidNumberInputs = await page.evaluate(() =>
                Array.from(document.querySelectorAll('input[type="number"][value="false"]')).map(
                    (input) => ({
                        name: input.getAttribute('name'),
                        value: input.getAttribute('value'),
                    }),
                ),
            )
            const hasExistingFalseManeuverInputs =
                invalidNumberInputs.length > 0 &&
                invalidNumberInputs.every(
                    (input) =>
                        input.name === 'item.manoever..inputValue.value' && input.value === 'false',
                )
            // The canonical HatAlles weapon and its existing NUMBER maneuver inputs
            // emit these exact warnings while its sheet and this dialog render.
            const unexpectedDiagnostics = consoleDiagnostics.filter((message) => {
                const existingWeaponWarning =
                    message.type === 'warning' &&
                    message.text === 'Waffeneigenschaft "Test" not found - skipping' &&
                    ['setup', 'cast'].includes(message.phase) &&
                    message.url.includes('/systems/Ilaris/scripts/waffe/data/waffe.js')
                const existingManeuverInputWarning =
                    message.type === 'warning' &&
                    message.text ===
                        'The specified value "false" cannot be parsed, or is out of range.' &&
                    message.phase === 'spell dialog' &&
                    message.url.includes('/scripts/foundry.mjs') &&
                    hasExistingFalseManeuverInputs
                return !existingWeaponWarning && !existingManeuverInputWarning
            })
            expect(pageErrors).toEqual([])
            expect(
                unexpectedDiagnostics,
                JSON.stringify({ consoleDiagnostics, invalidNumberInputs }),
            ).toEqual([])
        } finally {
            if (fixture) {
                const created = await page.evaluate(
                    ({ tokenIdsBefore, actorIdsBefore, sourceUuid }) => ({
                        tokenIds: Array.from(canvas.scene?.tokens ?? [])
                            .filter(
                                (token: any) =>
                                    !tokenIdsBefore.includes(token.id) &&
                                    token.flags?.ilaris?.summonCreature?.sourceUuid === sourceUuid,
                            )
                            .map((token: any) => token.id),
                        actorIds: game.actors
                            .filter(
                                (actor: any) =>
                                    !actorIdsBefore.includes(actor.id) &&
                                    actor.flags?.ilaris?.summonCreatureBaseSourceUuid ===
                                        sourceUuid,
                            )
                            .map((actor: any) => actor.id),
                    }),
                    {
                        tokenIdsBefore: fixture.tokenIdsBefore,
                        actorIdsBefore: fixture.actorIdsBefore,
                        sourceUuid: fixture.creatureUuid,
                    },
                )
                createdTokenIds.push(
                    ...created.tokenIds.filter((id: string) => !createdTokenIds.includes(id)),
                )
                createdActorIds.push(
                    ...created.actorIds.filter((id: string) => !createdActorIds.includes(id)),
                )
            }
            page.removeListener('pageerror', onPageError)
            page.removeListener('console', onConsole)
        }
    })

    test('Krähenruf visibly summons a nearby amplified Krähenschwarm and expires only its token', async ({}, testInfo) => {
        const page = session!.page
        creaturePacksSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'kreaturenPacks',
            '["Ilaris.kreaturen"]',
        )

        // Fixture setup only: a controlled caster Token and an owned spell copy are
        // required so the following player action can run through the real sheet.
        const fixture = await page.evaluate(
            async ({ actorName, packId, fixtureName, fixtureFlag }) => {
                const actor = game.actors?.getName(actorName) as any
                const scene = canvas.scene as any
                const pack = game.packs?.get(packId)
                const source = (await pack?.getDocuments())?.find(
                    (entry: any) => entry.name === 'Krähenruf',
                ) as any
                if (!actor || !scene || !source)
                    throw new Error('Krähenruf-, HatAlles- oder Szenenfixture fehlt.')

                const originX = canvas.dimensions.sceneX + canvas.grid.size * 20
                const originY = canvas.dimensions.sceneY + canvas.grid.size * 20
                const [casterToken] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Krähenruf Caster',
                        actorId: actor.id,
                        actorLink: true,
                        x: originX,
                        y: originY,
                        flags: { ilaris: { e2eKraehenruf: true } },
                    },
                ])
                let spell = actor.items.find(
                    (item: any) => item.flags?.ilaris?.[fixtureFlag],
                ) as any
                const boundResourceCost = {
                    enabled: true,
                    resource: 'gasp',
                    amount: 2,
                }
                if (spell) {
                    await spell.update({
                        'system.preEffects.0': {
                            ...foundry.utils.deepClone(source.system.preEffects[0]),
                            summonCreature: {
                                ...foundry.utils.deepClone(
                                    source.system.preEffects[0].summonCreature,
                                ),
                                boundResourceCost,
                            },
                        },
                    })
                } else {
                    const spellData = source.toObject()
                    delete spellData._id
                    spellData.name = fixtureName
                    spellData.flags ??= {}
                    spellData.flags.ilaris = {
                        ...(spellData.flags.ilaris || {}),
                        [fixtureFlag]: true,
                    }
                    spellData.system.preEffects[0].summonCreature.boundResourceCost =
                        boundResourceCost
                    ;[spell] = await actor.createEmbeddedDocuments('Item', [spellData])
                }
                return {
                    casterTokenId: casterToken.id,
                    spellId: spell.id,
                    boundGasp: Number(actor.system.abgeleitete.gasp) || 0,
                }
            },
            {
                actorName: ACTOR_NAME,
                packId: SPELL_PACK,
                fixtureName: KRAEHENRUF_FIXTURE_NAME,
                fixtureFlag: KRAEHENRUF_FIXTURE_FLAG,
            },
        )
        createdTokenIds.push(fixture.casterTokenId)
        createdItemIds.push(fixture.spellId)

        await page.waitForFunction(
            (tokenId) => Boolean(canvas.tokens?.get(tokenId)),
            fixture.casterTokenId,
            { timeout: 15000 },
        )
        await page.evaluate(
            (tokenId) => canvas.tokens?.get(tokenId)?.control(),
            fixture.casterTokenId,
        )

        const actorWindow = await openActorSheet(page, ACTOR_NAME)
        await openSpellDialog(actorWindow, KRAEHENRUF_FIXTURE_NAME)
        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(spellDialog).toBeVisible()
        await expect(spellDialog).toContainText(KRAEHENRUF_FIXTURE_NAME)

        await spellDialog.locator('.maneuver-header').click()
        const powerfulMagic = spellDialog
            .locator('.maneuver-item')
            .filter({ hasText: 'Mächtige Magie' })
            .first()
        await expect(powerfulMagic).toBeVisible()
        const powerfulMagicInput = powerfulMagic.locator('input[type="number"]')
        await expect(powerfulMagicInput).toBeVisible()
        await powerfulMagicInput.fill('0')
        await powerfulMagicInput.press('ArrowUp')
        await powerfulMagicInput.press('ArrowUp')
        await powerfulMagicInput.press('Tab')
        await expect(powerfulMagicInput).toHaveValue('2')

        // A deterministic die result is test fixture setup; the cast itself remains
        // the visible dialog click below.
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        const rollButton = spellDialog.locator(
            '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
        )
        await expect(rollButton).toBeVisible()
        const chatBeforeCast = await page.evaluate(() => game.messages.contents.length)
        await rollButton.click()
        const castDelivered = await page
            .waitForFunction((count) => game.messages.contents.length > count, chatBeforeCast, {
                timeout: 4000,
            })
            .then(() => true)
            .catch(() => false)
        if (!castDelivered) {
            // AppV2 can drop the first real-browser click while a sheet rerender
            // settles. This is the established DOM-event fallback, used only
            // after the visible click above demonstrably did not reach Foundry.
            await rollButton.dispatchEvent('click')
        }
        await page.waitForFunction(
            (count) => game.messages.contents.length > count,
            chatBeforeCast,
            {
                timeout: 20000,
            },
        )
        const summoned = await page.waitForFunction(
            (casterTokenId) => {
                const token = Array.from(canvas.scene?.tokens ?? []).find(
                    (entry: any) =>
                        entry.flags?.ilaris?.summonCreature?.sourceUuid ===
                        'Compendium.Ilaris.kreaturen.Actor.Kraehenschwarm1',
                ) as any
                if (!token) return null
                const canvasToken = canvas.tokens?.get(token.id)
                const marker = game.actors
                    ?.getName('HatAlles')
                    ?.effects.find(
                        (effect: any) =>
                            effect.flags?.ilaris?.sourceType === 'summonCreatureMarker' &&
                            effect.flags?.ilaris?.summonedTokenId === token.id,
                    ) as any
                if (!marker) return null
                return {
                    tokenId: token.id,
                    markerId: marker.id,
                    actorLink: token.actorLink,
                    sourceUuid: token.flags?.ilaris?.summonCreature?.sourceUuid,
                    x: token.x,
                    y: token.y,
                    width: token.width,
                    height: token.height,
                    caster: canvas.scene?.tokens?.get(casterTokenId)
                        ? {
                              x: canvas.scene.tokens.get(casterTokenId).x,
                              y: canvas.scene.tokens.get(casterTokenId).y,
                              width: canvas.scene.tokens.get(casterTokenId).width,
                              height: canvas.scene.tokens.get(casterTokenId).height,
                          }
                        : null,
                    ws: canvasToken?.actor?.system?.kampfwerte?.ws,
                    attack: canvasToken?.actor?.items?.find((item: any) => item.type === 'angriff')
                        ?.system,
                    remaining: marker.system?.ilarisTiming?.remaining,
                    boundGasp:
                        Number(game.actors?.getName('HatAlles')?.system?.abgeleitete?.gasp) || 0,
                    boundResource: token.flags?.ilaris?.summonCreature?.boundResource,
                    overlapsOtherToken: Array.from(canvas.scene?.tokens ?? []).some(
                        (entry: any) =>
                            entry.id !== token.id &&
                            token.x < entry.x + entry.width * 100 &&
                            token.x + token.width * 100 > entry.x &&
                            token.y < entry.y + entry.height * 100 &&
                            token.y + token.height * 100 > entry.y,
                    ),
                }
            },
            fixture.casterTokenId,
            { timeout: 20000 },
        )
        const state = await summoned.jsonValue<any>()
        createdTokenIds.push(state.tokenId)
        createdEffectIds.push(state.markerId)

        expect(state).toMatchObject({
            actorLink: false,
            sourceUuid: 'Compendium.Ilaris.kreaturen.Actor.Kraehenschwarm1',
            ws: 5,
            attack: expect.objectContaining({ at: 12, tp: '2W6-2+2' }),
            remaining: 16,
            boundGasp: fixture.boundGasp + 2,
            boundResource: expect.objectContaining({ resource: 'gasp', amount: 2 }),
        })
        expect(
            Math.max(Math.abs(state.x - state.caster.x), Math.abs(state.y - state.caster.y)),
        ).toBeLessThanOrEqual(1200)
        expect(state.overlapsOtherToken).toBe(false)
        await expect(page.locator('.application.fertigkeit-dialog')).toHaveCount(0)
        await page.screenshot({ path: testInfo.outputPath('kraehenruf-summon.png') })

        // The owner-turn expiry transition is an unavoidable low-level timer edge:
        // use the production reducer and the following combat update path, then
        // inspect the resulting Scene and marker documents.
        const expiry = await page.evaluate(
            async ({ casterTokenId, summonedTokenId, markerId }) => {
                const actor = game.actors?.getName('HatAlles') as any
                const scene = canvas.scene as any
                const npc = game.actors?.getName('Testlauf-Npc') as any
                const marker = actor?.effects.get(markerId) as any
                if (!actor || !scene || !npc || !marker)
                    throw new Error('Krähenruf-Ablauffixture fehlt.')
                await marker.update({ 'system.ilarisTiming.remaining': 1 })
                const [npcToken] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Krähenruf Ablauf',
                        actorId: npc.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + canvas.grid.size * 24,
                        y: canvas.dimensions.sceneY + canvas.grid.size * 20,
                        flags: { ilaris: { e2eKraehenruf: true } },
                    },
                ])
                const [combat] = await Combat.createDocuments([
                    {
                        scene: scene.id,
                        combatants: [
                            { tokenId: casterTokenId, actorId: actor.id, initiative: 20 },
                            { tokenId: npcToken.id, actorId: npc.id, initiative: 10 },
                        ],
                        flags: { ilaris: { e2eKraehenruf: true } },
                    },
                ])
                return { npcTokenId: npcToken.id, combatId: combat.id, summonedTokenId, markerId }
            },
            {
                casterTokenId: fixture.casterTokenId,
                summonedTokenId: state.tokenId,
                markerId: state.markerId,
            },
        )
        createdTokenIds.push(expiry.npcTokenId)
        createdCombatIds.push(expiry.combatId)
        await closeOpenApplications(page)
        await page.locator('#sidebar-tabs [data-tab="combat"]').first().click()
        const combatControls = page.locator('#sidebar .combat-controls').last()
        const startCombat = combatControls.locator('button[data-action="startCombat"]').last()
        await expect(startCombat).toBeVisible()
        await startCombat.click()
        await expect
            .poll(() => page.evaluate((id) => game.combats?.get(id)?.round, expiry.combatId))
            .toBe(1)
        const nextTurn = combatControls.locator('button[data-action="nextTurn"]').last()
        await expect(nextTurn).toBeVisible()
        // The marker has one caster turn-end phase remaining. Completing the
        // caster's first turn expires it and cleans up the linked token.
        await nextTurn.click()
        await page.waitForFunction(
            (markerId) => !game.actors?.getName('HatAlles')?.effects.get(markerId),
            expiry.markerId,
            { timeout: 20000 },
        )
        await page.waitForFunction(
            (tokenId) => {
                const actor = game.actors?.getName('HatAlles')
                return (
                    !canvas.scene?.tokens.get(tokenId) &&
                    !actor?.effects.some(
                        (effect: any) => effect.flags?.ilaris?.summonedTokenId === tokenId,
                    )
                )
            },
            expiry.summonedTokenId,
            { timeout: 20000 },
        )
        await expect
            .poll(() =>
                page.evaluate(
                    (actorName) =>
                        Number(game.actors?.getName(actorName)?.system?.abgeleitete?.gasp) || 0,
                    ACTOR_NAME,
                ),
            )
            .toBe(fixture.boundGasp)
        createdTokenIds = createdTokenIds.filter((id) => id !== expiry.summonedTokenId)
        createdEffectIds = createdEffectIds.filter((id) => id !== expiry.markerId)
    })

    test('Skelettarius visibly filters the creature picker and opens a Beherrschungsprobe', async ({}, testInfo) => {
        const page = session!.page
        const pageErrors: string[] = []
        const consoleDiagnostics: string[] = []
        const onPageError = (error: Error) => pageErrors.push(error.message)
        const onConsole = (message: any) => {
            if (['error', 'warning'].includes(message.type()))
                consoleDiagnostics.push(`${message.type()}: ${message.text()}`)
        }
        page.on('pageerror', onPageError)
        page.on('console', onConsole)
        creaturePacksSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'kreaturenPacks',
            '["Ilaris.kreaturen"]',
        )
        const casterTokenId = await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName)
            const casterTokens =
                canvas.scene?.tokens.filter((token: any) => token.actorId === actor?.id) ?? []
            if (casterTokens.length !== 1)
                throw new Error(`Expected one existing caster Token, found ${casterTokens.length}`)
            return casterTokens[0].id
        }, ACTOR_NAME)
        const fixture = await page.evaluate(
            async ({ actorName, packId, casterTokenId }) => {
                const actor = game.actors?.getName(actorName) as any
                const scene = canvas.scene as any
                const spellPack = game.packs?.get(packId) as any
                const creaturePack = game.packs?.get('Ilaris.kreaturen') as any
                const source = (await spellPack?.getDocuments())?.find(
                    (entry: any) => entry.name === 'Skelettarius Totenherr',
                ) as any
                const creatures = (await creaturePack?.getDocuments()) || []
                const creature = creatures.find(
                    (entry: any) =>
                        entry.type === 'kreatur' &&
                        entry.system.kreaturentyp === 'untot' &&
                        entry.name === 'Skelett mit Rüstung',
                ) as any
                const blockerActor = game.actors?.getName('Testlauf-Npc') as any
                if (!actor || !scene || !source || !creature || !blockerActor)
                    throw new Error('Skelettarius-Pickerfixture fehlt.')

                const gridSize = canvas.grid.size
                const casterToken = scene.tokens.get(casterTokenId)
                if (!casterToken) throw new Error('Existing caster Token disappeared')
                const originX = Math.round(casterToken.x / gridSize) * gridSize
                const originY = Math.round(casterToken.y / gridSize) * gridSize
                const [blockerToken] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Skelettarius Blocker',
                        actorId: blockerActor.id,
                        actorLink: true,
                        x: originX - gridSize * 2,
                        y: originY - gridSize,
                        flags: { ilaris: { e2eSkelettariusPicker: true } },
                    },
                ])
                const spellData = source.toObject()
                delete spellData._id
                spellData.name = 'E2E Skelettarius Picker'
                spellData.flags ??= {}
                spellData.flags.ilaris = {
                    ...(spellData.flags.ilaris || {}),
                    e2eSkelettariusPicker: true,
                }
                spellData.system.preEffects[0] = {
                    ...foundry.utils.deepClone(spellData.system.preEffects[0]),
                    summonCreature: {
                        ...foundry.utils.deepClone(spellData.system.preEffects[0].summonCreature),
                        enabled: true,
                        sourceUuid: '',
                        kreaturentypen: ['tier', 'untot'],
                        lifetime: 'permanent',
                        boundResourceCost: { enabled: false },
                        dominationChecks: {
                            enabled: true,
                            entries: [
                                {
                                    kreaturentyp: 'untot',
                                    difficulty: 0,
                                    probeType: 'attribut',
                                    attribut: 'MU',
                                },
                            ],
                        },
                    },
                }
                const [spell] = await actor.createEmbeddedDocuments('Item', [spellData])
                return {
                    casterTokenId: casterToken.id,
                    casterPosition: {
                        x: casterToken.x,
                        y: casterToken.y,
                        width: casterToken.width,
                        height: casterToken.height,
                    },
                    blockerPosition: {
                        x: blockerToken.x,
                        y: blockerToken.y,
                        width: blockerToken.width,
                        height: blockerToken.height,
                    },
                    gridSize,
                    blockerTokenId: blockerToken.id,
                    spellId: spell.id,
                    creatureUuid: creature.uuid,
                    creatureName: creature.name,
                    tokenIdsBefore: scene.tokens.map((token: any) => token.id),
                }
            },
            { actorName: ACTOR_NAME, packId: SPELL_PACK, casterTokenId },
        )
        createdTokenIds.push(fixture.blockerTokenId)
        createdItemIds.push(fixture.spellId)

        await page.waitForFunction(
            (tokenId) => Boolean(canvas.tokens?.get(tokenId)),
            fixture.casterTokenId,
        )
        await page.evaluate(
            (tokenId) => canvas.tokens?.get(tokenId)?.control(),
            fixture.casterTokenId,
        )
        const actorWindow = await openActorSheet(page, ACTOR_NAME)
        await openSpellDialog(actorWindow, 'E2E Skelettarius Picker')
        const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
        const typeSelector = spellDialog.locator('.summon-creature-type')
        const sourceSelector = spellDialog.locator('.summon-creature-source')
        await expect(typeSelector).toBeVisible()
        await expect(sourceSelector).toBeVisible()

        await typeSelector.selectOption('tier')
        await expect(sourceSelector.locator('option')).not.toHaveCount(0)
        await typeSelector.selectOption('untot')
        await expect(sourceSelector.locator(`option[value="${fixture.creatureUuid}"]`)).toHaveCount(
            1,
        )
        await sourceSelector.selectOption(fixture.creatureUuid)
        await expect(sourceSelector).toHaveValue(fixture.creatureUuid)
        await expect
            .poll(() =>
                page.evaluate((casterTokenId) => {
                    const dialog = Array.from(
                        (foundry.applications as any).instances?.values() ?? [],
                    ).find(
                        (app: any) =>
                            app.element?.classList?.contains('uebernatuerlich-dialog') &&
                            app.item?.name === 'E2E Skelettarius Picker',
                    ) as any
                    return {
                        selectionUuid: dialog?.summonCreatureSelections?.get(0)?.uuid,
                        executionUuid:
                            dialog?.getEffectiveSpellModificationContext?.()?.preEffects?.[0]
                                ?.summonCreature?.selectedCreatureUuid,
                        controlledCaster: Boolean(canvas.tokens?.get(casterTokenId)?.controlled),
                        casterDocumentPosition: {
                            x: canvas.scene?.tokens.get(casterTokenId)?.x,
                            y: canvas.scene?.tokens.get(casterTokenId)?.y,
                        },
                        casterPlaceablePosition: {
                            x: canvas.tokens?.get(casterTokenId)?.x,
                            y: canvas.tokens?.get(casterTokenId)?.y,
                        },
                    }
                }, fixture.casterTokenId),
            )
            .toEqual({
                selectionUuid: fixture.creatureUuid,
                executionUuid: fixture.creatureUuid,
                controlledCaster: true,
                casterDocumentPosition: {
                    x: fixture.casterPosition.x,
                    y: fixture.casterPosition.y,
                },
                casterPlaceablePosition: {
                    x: fixture.casterPosition.x,
                    y: fixture.casterPosition.y,
                },
            })
        await page.screenshot({ path: testInfo.outputPath('skelettarius-picker.png') })

        const rollInputs = await page.evaluate((actorName) => {
            const actor = game.actors?.getName(actorName) as any
            return {
                wunden: actor?.toObject()?.system?.gesundheit?.wunden,
                erschoepfung: actor?.toObject()?.system?.gesundheit?.erschoepfung,
                furchtstufe: actor?.toObject()?.system?.furcht?.furchtstufe,
                manuellerMod: actor?.toObject()?.system?.modifikatoren?.manuellermod,
                globalerMod: actor?.system?.abgeleitete?.globalermod,
            }
        }, ACTOR_NAME)
        expect(rollInputs, JSON.stringify(rollInputs)).toEqual({
            wunden: 0,
            erschoepfung: 0,
            furchtstufe: 0,
            manuellerMod: 0,
            globalerMod: 0,
        })

        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        const chatBeforeCast = await page.evaluate(() => game.messages.contents.length)
        await spellDialog
            .locator('.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]')
            .click()
        await page.waitForFunction(
            (count) =>
                game.messages.contents
                    .slice(count)
                    .some((message: any) => message.content?.includes('Das Wirken ist dir')),
            chatBeforeCast,
        )
        const castMessages = await page.evaluate(
            (count) =>
                game.messages.contents.slice(count).map((message: any) => ({
                    flavor: message.flavor ?? '',
                    content: message.content ?? '',
                })),
            chatBeforeCast,
        )
        expect(
            castMessages.some((message) => message.content.includes('Das Wirken ist dir gelungen')),
            JSON.stringify({ rollInputs, castMessages }),
        ).toBe(true)
        const summoned = await page
            .waitForFunction(
                ({ tokenIdsBefore, creatureUuid }) =>
                    Array.from(canvas.scene?.tokens ?? [])
                        .find(
                            (token: any) =>
                                !tokenIdsBefore.includes(token.id) &&
                                token.flags?.ilaris?.summonCreature?.sourceUuid === creatureUuid,
                        )
                        ?.toObject() || null,
                { tokenIdsBefore: fixture.tokenIdsBefore, creatureUuid: fixture.creatureUuid },
            )
            .catch(async (error) => {
                const evidence = await page.evaluate(
                    ({ expectedUuid, casterTokenId }) => {
                        const scene = canvas.scene
                        const dialog = Array.from(
                            (foundry.applications as any).instances?.values() ?? [],
                        ).find(
                            (app: any) =>
                                app.element?.classList?.contains('uebernatuerlich-dialog') &&
                                app.item?.name === 'E2E Skelettarius Picker',
                        ) as any
                        return {
                            expectedUuid,
                            selection: dialog?.summonCreatureSelections?.get(0),
                            contextPreEffects:
                                dialog?.getEffectiveSpellModificationContext?.()?.preEffects,
                            executionPreEffects: dialog?._getPreEffectsForExecution?.(
                                dialog?.getEffectiveSpellModificationContext?.()?.preEffects ?? [],
                            ),
                            selectedActors: dialog?.selectedActors,
                            targetSelectionEnabled: game.settings.get(
                                'Ilaris',
                                'useTargetSelection',
                            ),
                            creaturePacks: game.settings.get('Ilaris', 'kreaturenPacks'),
                            controlledCaster: Boolean(
                                canvas.tokens?.get(casterTokenId)?.controlled,
                            ),
                            casterTokens: scene?.tokens
                                .filter(
                                    (token: any) =>
                                        token.actorId === game.actors.getName('HatAlles')?.id,
                                )
                                .map((token: any) => ({
                                    id: token.id,
                                    name: token.name,
                                    x: token.x,
                                    y: token.y,
                                })),
                            summonedTokens: scene?.tokens
                                .filter((token: any) => token.flags?.ilaris?.summonCreature)
                                .map((token: any) => ({
                                    id: token.id,
                                    name: token.name,
                                    sourceUuid: token.flags.ilaris.summonCreature.sourceUuid,
                                })),
                            notifications: Array.from(
                                document.querySelectorAll('#notifications .notification'),
                            ).map((node) => node.textContent?.trim()),
                            chat: game.messages.contents
                                .slice(-8)
                                .map((message: any) => message.content),
                        }
                    },
                    { expectedUuid: fixture.creatureUuid, casterTokenId: fixture.casterTokenId },
                )
                throw new Error(
                    `Summon Token missing after successful cast: ${error.message}; ${JSON.stringify({ evidence, consoleDiagnostics, pageErrors })}`,
                )
            })
        const summonedToken = await summoned.jsonValue<any>()
        createdTokenIds.push(summonedToken._id)
        const overlaps = (left: any, right: any) =>
            left.x < right.x + right.width * fixture.gridSize &&
            left.x + left.width * fixture.gridSize > right.x &&
            left.y < right.y + right.height * fixture.gridSize &&
            left.y + left.height * fixture.gridSize > right.y
        expect(overlaps(summonedToken, fixture.casterPosition)).toBe(false)
        expect(overlaps(summonedToken, fixture.blockerPosition)).toBe(false)
        expect(
            Math.max(
                Math.abs(summonedToken.x - fixture.casterPosition.x),
                Math.abs(summonedToken.y - fixture.casterPosition.y),
            ),
        ).toBeLessThanOrEqual(fixture.gridSize * 3)
        const creatureSheet = page
            .locator('form.application.sheet.ilaris.actor')
            .filter({ hasText: fixture.creatureName })
            .last()
        await expect(creatureSheet).toBeVisible()
        await creatureSheet.getByRole('button', { name: 'Close Window' }).click()
        await expect(creatureSheet).toHaveCount(0)

        const dominationDialog = page.locator('.application.fertigkeit-dialog').last()
        await expect(dominationDialog).toBeVisible()
        const chatBeforeDomination = await page.evaluate(() => game.messages.contents.length)
        await dominationDialog
            .locator(
                '.modifier-summary.probe-summary.clickable-summary[data-action="previewClick"]',
            )
            .click()
        await page.waitForFunction(
            (count) => game.messages.contents.length > count,
            chatBeforeDomination,
        )
        await expect(dominationDialog).toBeVisible()
        page.removeListener('pageerror', onPageError)
        page.removeListener('console', onConsole)
        expect(pageErrors).toEqual([])
    })

    test('disabled and missing domination configurations do not open a further roll', async () => {
        const page = session!.page
        creaturePacksSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'kreaturenPacks',
            '["Ilaris.kreaturen"]',
        )
        const fixture = await page.evaluate(
            async ({ actorName, packId }) => {
                const actor = game.actors?.getName(actorName) as any
                const scene = canvas.scene as any
                const spellPack = game.packs?.get(packId) as any
                const creaturePack = game.packs?.get('Ilaris.kreaturen') as any
                const source = (await spellPack?.getDocuments())?.find(
                    (entry: any) => entry.name === 'Skelettarius Totenherr',
                ) as any
                const creature = (await creaturePack?.getDocuments())?.find(
                    (entry: any) =>
                        entry.type === 'kreatur' && entry.system.kreaturentyp === 'untot',
                ) as any
                if (!actor || !scene || !source || !creature)
                    throw new Error('Beherrschungsprobe-E2E-Fixture fehlt.')
                const [casterToken] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: 'E2E Beherrschungsprobe Caster',
                        actorId: actor.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + canvas.grid.size * 30,
                        y: canvas.dimensions.sceneY + canvas.grid.size * 28,
                        flags: { ilaris: { e2eDominationSkip: true } },
                    },
                ])
                const createSpell = async (name: string, dominationChecks: any) => {
                    const spellData = source.toObject()
                    delete spellData._id
                    spellData.name = name
                    spellData.flags ??= {}
                    spellData.flags.ilaris = {
                        ...(spellData.flags.ilaris || {}),
                        e2eDominationSkip: true,
                    }
                    spellData.system.preEffects[0] = {
                        ...foundry.utils.deepClone(spellData.system.preEffects[0]),
                        summonCreature: {
                            ...foundry.utils.deepClone(
                                spellData.system.preEffects[0].summonCreature,
                            ),
                            enabled: true,
                            sourceUuid: creature.uuid,
                            kreaturentypen: ['untot'],
                            lifetime: 'permanent',
                            boundResourceCost: { enabled: false },
                            dominationChecks,
                        },
                    }
                    const [spell] = await actor.createEmbeddedDocuments('Item', [spellData])
                    return { id: spell.id, name }
                }
                const disabled = await createSpell('E2E Skelettarius global deaktiviert', {
                    enabled: false,
                    entries: [
                        {
                            kreaturentyp: 'untot',
                            difficulty: 12,
                            probeType: 'attribut',
                            attribut: 'MU',
                        },
                    ],
                })
                const missing = await createSpell('E2E Skelettarius ohne Eintrag', {
                    enabled: true,
                    entries: [],
                })
                return {
                    casterTokenId: casterToken.id,
                    creatureUuid: creature.uuid,
                    creatureName: creature.name,
                    items: [disabled, missing],
                }
            },
            { actorName: ACTOR_NAME, packId: SPELL_PACK },
        )
        createdTokenIds.push(fixture.casterTokenId)
        createdItemIds.push(...fixture.items.map((item: any) => item.id))
        await page.waitForFunction(
            (tokenId) => Boolean(canvas.tokens?.get(tokenId)),
            fixture.casterTokenId,
        )
        await page.evaluate(
            (tokenId) => canvas.tokens?.get(tokenId)?.control(),
            fixture.casterTokenId,
        )
        const actorWindow = await openActorSheet(page, ACTOR_NAME)

        for (const item of fixture.items) {
            const tokenIdsBefore = await page.evaluate(() =>
                canvas.scene?.tokens.map((token) => token.id),
            )
            await openSpellDialog(actorWindow, item.name)
            const spellDialog = page.locator('.application.uebernatuerlich-dialog').last()
            await expect(spellDialog.locator('.summon-creature-selector')).toHaveCount(0)
            await page.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.01
            })
            const chatBeforeCast = await page.evaluate(() => game.messages.contents.length)
            await spellDialog
                .locator(
                    '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
                )
                .click()
            await page.waitForFunction(
                (count) => game.messages.contents.length > count,
                chatBeforeCast,
            )
            const tokenId = await page.waitForFunction(
                ({ before, creatureUuid }) =>
                    Array.from(canvas.scene?.tokens ?? []).find(
                        (token: any) =>
                            !before.includes(token.id) &&
                            token.flags?.ilaris?.summonCreature?.sourceUuid === creatureUuid,
                    )?.id || null,
                { before: tokenIdsBefore, creatureUuid: fixture.creatureUuid },
            )
            createdTokenIds.push(await tokenId.jsonValue<string>())
            await expect(page.locator('.application.fertigkeit-dialog')).toHaveCount(0)
            const creatureSheet = page
                .locator('form.application.sheet.ilaris.actor')
                .filter({ hasText: fixture.creatureName })
                .last()
            await expect(creatureSheet).toBeVisible()
            await creatureSheet.getByRole('button', { name: 'Close Window' }).click()
            await expect(creatureSheet).toHaveCount(0)
            await spellDialog.getByRole('button', { name: 'Close Window' }).click()
            await expect(spellDialog).toHaveCount(0)
        }
    })
})
