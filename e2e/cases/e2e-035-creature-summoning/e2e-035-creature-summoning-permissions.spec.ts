import { expect, test } from '@playwright/test'
import { E2E_BASELINE } from '../../shared/baseline'
import {
    closeOpenApplications,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openChatSidebar,
    openSpellDialog,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'

const SPELL_NAME = 'E2E Kreatur beschwören'

test('creature summoning explains player permissions before first import and reuse', async ({
    page: gm,
    browser,
}, testInfo) => {
    const playerContext = await browser.newContext()
    const player = await playerContext.newPage()
    const name = `E2E Beschwörung ${crypto.randomUUID()}`
    const diagnostics: string[] = []
    const pageErrors: string[] = []
    let permissions: Record<string, number[]> | undefined
    let packSetting: Awaited<ReturnType<typeof setFoundrySettingForTest>> | undefined
    let themeSetting: Awaited<ReturnType<typeof setFoundrySettingForTest>> | undefined
    let paused: boolean | undefined
    let fixture:
        | { sceneId: string; playerId: string; role: number; sourceUuid: string; tokenId: string }
        | undefined
    let denialInProgress: 'actor' | 'token' | undefined
    const expectedDenials = [
        {
            kind: 'actor',
            pattern: new RegExp(
                `^User ${E2E_BASELINE.users.player} lacks permission to create Actor \\[\\w{16}\\]$`,
            ),
        },
        {
            kind: 'actor',
            pattern:
                /^Die Kreatur konnte nicht als Grundlage für den beschworenen Token importiert werden\.$/,
        },
        { kind: 'actor', pattern: /^Ilaris \| Failed to import creature summon base Actor:/ },
        {
            kind: 'token',
            pattern: new RegExp(
                `^User ${E2E_BASELINE.users.player} lacks permission to create Token \\[\\w{16}\\] in parent Scene \\[\\w{16}\\]$`,
            ),
        },
        {
            kind: 'token',
            pattern: /^Die beschworene Kreatur konnte nicht auf der Szene erstellt werden\.$/,
        },
        { kind: 'token', pattern: /^Ilaris \| Failed to summon creature:/ },
    ].map((denial) => ({ ...denial, count: 0 }))

    async function setPermissions(actorCreate: boolean, tokenCreate: boolean) {
        await gm.evaluate(
            async ({ role, actorCreate, tokenCreate, baseline }) => {
                const next = {
                    ...baseline,
                    ACTOR_CREATE: (baseline.ACTOR_CREATE ?? []).filter((entry) => entry !== role),
                    TOKEN_CREATE: (baseline.TOKEN_CREATE ?? []).filter((entry) => entry !== role),
                }
                if (actorCreate) next.ACTOR_CREATE.push(role)
                if (tokenCreate) next.TOKEN_CREATE.push(role)
                await game.settings.set('core', 'permissions', next)
            },
            { role: fixture!.role, actorCreate, tokenCreate, baseline: permissions! },
        )
        await expect
            .poll(() =>
                player.evaluate(() => [
                    game.user.hasPermission('ACTOR_CREATE'),
                    game.user.hasPermission('TOKEN_CREATE'),
                    game.users.some((user: any) => user.isGM && user.active),
                ]),
            )
            .toEqual([actorCreate, tokenCreate, true])
    }

    async function readSummons() {
        return gm.evaluate(({ sourceUuid, sceneId }) => {
            const actors = game.actors.contents.filter(
                (actor: any) => actor.flags.ilaris?.summonCreatureBaseSourceUuid === sourceUuid,
            )
            const tokens = game.scenes
                .get(sceneId)
                .tokens.contents.filter(
                    (token: any) => token.flags.ilaris?.summonCreature?.sourceUuid === sourceUuid,
                )
            return {
                actors: actors.map((actor: any) => actor.id),
                tokens: tokens.map((token: any) => ({
                    id: token.id,
                    actorId: token.actorId,
                    actorLink: token.actorLink,
                })),
            }
        }, fixture!)
    }

    async function cast(screenshot?: string, checkReference = false) {
        await closeOpenApplications(player)
        const character = await openActorSheet(player, name)
        await openSpellDialog(character, SPELL_NAME)
        const dialog = player.locator('.application.uebernatuerlich-dialog').last()
        const hint = dialog.locator('.summon-creature-permissions')
        const roll = dialog.locator(
            '.modifier-summary.talent-summary.clickable-summary[data-action="angreifen"]',
        )
        await expect(hint).toBeVisible()
        await expect(hint).toContainText('Berechtigung zum Erstellen von Tokens')
        await expect(hint).toContainText(/Fehlt.*Basisakteur.*Erstellen von Akteuren/)
        await expect(hint).toContainText('auch wenn die Spielleitung online ist')
        const referenceLink = hint.getByRole('link', { name: 'Kreaturen beschwören' })
        await expect(referenceLink).toBeVisible()
        await expect(dialog.locator('.summon-creature-source')).toHaveCount(0)
        await expect(roll).toBeVisible()
        if (screenshot) await dialog.screenshot({ path: testInfo.outputPath(screenshot) })
        if (checkReference) {
            await referenceLink.click()
            const heading = player.getByRole('heading', { name: 'Foundry-Berechtigungen' })
            const journal = player.locator('.journal-entry').filter({ has: heading })
            await expect(heading).toBeVisible()
            await expect(
                journal.getByText(/Waffen und Gegenstände sind eingebettete Items/),
            ).toBeVisible()
            await journal.screenshot({
                path: testInfo.outputPath('creature-permissions-journal.png'),
            })
            await journal.locator('.window-header [data-action="close"]').click()
            await expect(journal).toBeHidden()
        }
        const successes = player.getByText('Das Wirken ist dir gelungen', { exact: false })
        const previous = await successes.count()
        await roll.click()
        await expect.poll(() => successes.count()).toBeGreaterThan(previous)
    }

    try {
        await loginAndJoinWorld(gm, foundryConfig)
        await loginAndJoinWorld(player, { ...foundryConfig, username: E2E_BASELINE.users.player })
        for (const client of [gm, player]) {
            client.on('pageerror', (error) => pageErrors.push(error.message))
            client.on('console', (message) => {
                if (!['warning', 'error'].includes(message.type())) return
                const denial = expectedDenials.find(
                    ({ kind, pattern }) =>
                        kind === denialInProgress && pattern.test(message.text().trim()),
                )
                if (client === player && denial) {
                    denial.count += 1
                    return
                }
                diagnostics.push(message.text())
            })
        }
        permissions = await gm.evaluate(() => game.settings.get('core', 'permissions'))
        paused = await gm.evaluate(() => game.paused)
        if (paused) await gm.evaluate(() => game.togglePause(false, { broadcast: true }))
        await player.waitForFunction(() => !game.paused)
        packSetting = await setFoundrySettingForTest(
            gm,
            'Ilaris',
            'kreaturenPacks',
            '["Ilaris.kreaturen"]',
        )
        await player.waitForFunction(
            () => game.settings.get('Ilaris', 'kreaturenPacks') === '["Ilaris.kreaturen"]',
        )
        fixture = await gm.evaluate(
            async ({ name, spellName, actorName, playerName }) => {
                const scene = canvas.scene as any
                const user = game.users.getName(playerName)
                const template = game.actors.getName(actorName)
                const pack = game.packs.get('Ilaris.kreaturen') as any
                const spellPack = game.packs.get('Ilaris.zauberspruche-und-rituale') as any
                const spell = (await spellPack.getDocuments()).find(
                    (item: any) => item.name === 'Herbeirufung des Feuers',
                )
                const importedSources = new Set(
                    game.actors.contents.map(
                        (actor: any) => actor.flags.ilaris?.summonCreatureBaseSourceUuid,
                    ),
                )
                for (const token of scene?.tokens ?? []) {
                    importedSources.add(token.flags.ilaris?.summonCreature?.sourceUuid)
                }
                const creature = (await pack.getDocuments()).find(
                    (actor: any) =>
                        actor.system.kreaturentyp === 'elementar' &&
                        !importedSources.has(actor.uuid),
                )
                if (!scene || !user || !template || !spell || !creature)
                    throw new Error('Testdaten für die Kreaturenbeschwörung fehlen.')
                const source = template.toObject()
                delete source._id
                source.name = name
                source.ownership = { default: 0, [user.id]: 3 }
                source.system.abgeleitete.asp_stern = 999
                const spellSource = spell.toObject()
                delete spellSource._id
                spellSource.name = spellName
                spellSource.system.schwierigkeit = '12'
                spellSource.system.kosten = '1 AsP'
                spellSource.system.pw = 30
                spellSource.system.preEffects[0].summonCreature.sourceUuid = creature.uuid
                source.items.push(spellSource)
                const [caster] = await Actor.createDocuments([source])
                const [token] = await scene.createEmbeddedDocuments('Token', [
                    {
                        name,
                        actorId: caster.id,
                        actorLink: true,
                        x: canvas.dimensions.sceneX + canvas.grid.size * 20,
                        y: canvas.dimensions.sceneY + canvas.grid.size * 20,
                    },
                ])
                return {
                    sceneId: scene.id,
                    playerId: user.id,
                    role: user.role,
                    sourceUuid: creature.uuid,
                    tokenId: token.id,
                }
            },
            {
                name,
                spellName: SPELL_NAME,
                actorName: E2E_BASELINE.actors.allCapabilities,
                playerName: E2E_BASELINE.users.player,
            },
        )
        await player.waitForFunction((id) => Boolean(canvas.tokens?.get(id)), fixture.tokenId)
        await player.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await openChatSidebar(player)

        await setPermissions(false, true)
        denialInProgress = 'actor'
        await cast('creature-permissions-before-first-import.png', true)
        await expect(
            player.getByText('Die Kreatur konnte nicht als Grundlage', { exact: false }),
        ).toBeVisible()
        expect(await readSummons()).toEqual({ actors: [], tokens: [] })
        denialInProgress = undefined

        await setPermissions(true, true)
        await cast()
        await expect.poll(async () => (await readSummons()).tokens.length).toBe(1)
        const first = await readSummons()
        expect(first.actors).toHaveLength(1)
        expect(first.tokens[0]).toMatchObject({ actorId: first.actors[0], actorLink: false })
        await gm.evaluate(
            async ({ baseId, playerId }) => {
                await game.actors.get(baseId).update({ ownership: { [playerId]: 3 } })
            },
            { baseId: first.actors[0], playerId: fixture.playerId },
        )

        await setPermissions(false, true)
        const uiConfig = await player.evaluate(() => game.settings.get('core', 'uiConfig'))
        themeSetting = await setFoundrySettingForTest(player, 'core', 'uiConfig', {
            ...uiConfig,
            colorScheme: { ...uiConfig.colorScheme, applications: 'light' },
        })
        await expect(player.locator('body.theme-light')).toBeVisible()
        await cast('creature-permissions-before-reuse.png')
        await expect.poll(async () => (await readSummons()).tokens.length).toBe(2)
        const reused = await readSummons()
        expect(reused.actors).toEqual(first.actors)
        expect(
            reused.tokens.every(
                (token: any) => token.actorId === first.actors[0] && !token.actorLink,
            ),
        ).toBe(true)

        await setPermissions(false, false)
        denialInProgress = 'token'
        await cast()
        await expect(
            player.getByText(
                'Die beschworene Kreatur konnte nicht auf der Szene erstellt werden.',
                { exact: false },
            ),
        ).toBeVisible()
        expect(await readSummons()).toEqual(reused)
        denialInProgress = undefined
        expect(expectedDenials.map(({ count }) => count)).toEqual([1, 1, 1, 1, 1, 1])
        expect(pageErrors).toEqual([])
        expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
    } finally {
        await testInfo.attach('creature-permissions-diagnostics', {
            body: JSON.stringify({
                diagnostics,
                pageErrors,
                expectedDenials: expectedDenials.map(({ kind, pattern, count }) => ({
                    kind,
                    pattern: pattern.source,
                    count,
                })),
            }),
            contentType: 'application/json',
        })
        await runE2ECleanups([
            {
                name: 'player theme',
                run: async () => {
                    if (themeSetting) await restoreFoundrySetting(player, themeSetting)
                },
            },
            { name: 'player session', run: () => playerContext.close() },
            {
                name: 'summoning test documents',
                run: async () => {
                    const summons = fixture ? await readSummons() : { actors: [], tokens: [] }
                    await gm.evaluate(
                        async ({ name, summons, fixture }) => {
                            if (!game.ready) return
                            const caster = game.actors.getName(name)
                            const scene = fixture ? game.scenes.get(fixture.sceneId) : canvas.scene
                            const casterTokens =
                                scene?.tokens.contents.filter(
                                    (token: any) =>
                                        token.actorId === caster?.id && token.name === name,
                                ) ?? []
                            const tokenIds = [...summons.tokens, ...casterTokens].map(
                                (token) => token.id,
                            )
                            if (tokenIds.length)
                                await scene.deleteEmbeddedDocuments('Token', tokenIds)
                            if (caster) await caster.delete()
                            if (summons.actors.length) await Actor.deleteDocuments(summons.actors)
                            const chatIds = game.messages.contents
                                .filter(
                                    (message: any) =>
                                        caster && message.speaker?.actor === caster.id,
                                )
                                .map((message: any) => message.id)
                            if (chatIds.length) await ChatMessage.deleteDocuments(chatIds)
                        },
                        { name, summons, fixture },
                    )
                },
            },
            {
                name: 'role permissions',
                run: async () => {
                    if (permissions)
                        await gm.evaluate(
                            (value) => game.settings.set('core', 'permissions', value),
                            permissions,
                        )
                },
            },
            {
                name: 'creature pack setting',
                run: async () => {
                    if (packSetting) await restoreFoundrySetting(gm, packSetting)
                },
            },
            {
                name: 'pause state',
                run: async () => {
                    if (paused) await gm.evaluate(() => game.togglePause(true, { broadcast: true }))
                },
            },
        ])
    }
})
