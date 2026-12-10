import { expect, test } from '@playwright/test'
import { assertE2EBaseline, E2E_BASELINE } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import { classifyUIRuntimeDiagnostics } from '../../shared/ui-diagnostics'
import { serializeDefaultDamageTypes } from '../../../scripts/settings/damage-types.js'
import { serializeDefaultSideEffectDefinitions } from '../../../scripts/settings/side-effect-definitions.js'
import {
    ActorDefaultSnapshot,
    captureActorDefaultSnapshot,
    captureDiceRandomUniform,
    clearChatLog,
    closeOpenApplications,
    createE2ESession,
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openPreEffectsTab,
    openChatSidebar,
    openSpellDialog,
    openRangedAttackDialogForWeapon,
    restoreActorFromDefaultSnapshot,
    restoreDiceRandomUniform,
    restoreFoundrySetting,
    setFoundrySettingForTest,
} from '../../shared/fixtures/foundry'

const CASTER_NAME = 'HatAlles'
const TARGET_NAME = 'Testlauf-Held'
const SPELL_PACK = 'Ilaris.zauberspruche-und-rituale'
const SPELL_NAME = 'Ignifaxius Flammenstrahl'

async function removeBallisticFixtures(page: import('@playwright/test').Page) {
    await page.evaluate(async () => {
        const scene = canvas.scene as any
        const tokenIds = Array.from(scene?.tokens ?? [])
            .filter((token: any) => token.flags?.Ilaris?.e2eBallistic)
            .map((token: any) => token.id)
        if (tokenIds.length) await scene.deleteEmbeddedDocuments('Token', tokenIds)
        for (const token of game.user.targets ?? [])
            token.setTarget(false, { releaseOthers: false })
    })
}

async function createTarget(page: import('@playwright/test').Page, select = true) {
    const targetTokenId = await page.evaluate(
        async ({ casterName, targetName }) => {
            const caster = game.actors.getName(casterName) as any
            const targetActor = game.actors.getName(targetName) as any
            const scene = canvas.scene as any
            const casterToken = canvas.tokens?.placeables?.find(
                (token: any) => token.actor?.id === caster?.id,
            )
            if (!caster || !targetActor || !scene || !casterToken)
                throw new Error('Ballistik-E2E fehlt.')

            const grid = canvas.grid.size
            const [targetDocument] = await scene.createEmbeddedDocuments('Token', [
                {
                    name: 'E2E Ballistik-Ziel',
                    actorId: targetActor.id,
                    actorLink: false,
                    x: casterToken.center.x + grid * 3 - grid / 2,
                    y: casterToken.center.y - grid / 2,
                    flags: { Ilaris: { e2eBallistic: true } },
                },
            ])
            return targetDocument.id
        },
        { casterName: CASTER_NAME, targetName: TARGET_NAME },
    )
    await page.waitForFunction((tokenId) => Boolean(canvas.tokens?.get(tokenId)), targetTokenId)

    // Explicitly guarantee the unlinked target token actor can resolve the
    // Akrobatik ranged-defense option instead of relying on the shared source
    // actor's mutable skills. The temporary token is removed in cleanup.
    await page.evaluate(async (tokenId) => {
        const tokenActor = canvas.tokens?.get(tokenId)?.actor as any
        if (!tokenActor) throw new Error('Ballistik-Ziel-Akteur fehlt.')

        const create: any[] = []
        if (
            !tokenActor.items.some(
                (item: any) => item.type === 'fertigkeit' && item.name === 'Athletik',
            )
        ) {
            create.push({
                name: 'Athletik',
                type: 'fertigkeit',
                system: {
                    basis: 0,
                    fw: 0,
                    pw: 0,
                    pwt: 0,
                    attribut_0: 'GE',
                    attribut_1: 'KK',
                    attribut_2: 'KO',
                    gruppe: 2,
                    text: '',
                },
            })
        }
        if (
            !tokenActor.items.some(
                (item: any) =>
                    item.type === 'talent' &&
                    item.name === 'Akrobatik' &&
                    item.system?.fertigkeit === 'Athletik',
            )
        ) {
            create.push({
                name: 'Akrobatik',
                type: 'talent',
                system: { text: '', fertigkeit: 'Athletik' },
            })
        }
        if (create.length) await tokenActor.createEmbeddedDocuments('Item', create)
    }, targetTokenId)

    if (select)
        await page.evaluate((tokenId) => {
            canvas.tokens?.get(tokenId)?.setTarget(true, { releaseOthers: true })
        }, targetTokenId)
    return { targetTokenId }
}

async function createSpellFixture(
    page: import('@playwright/test').Page,
    sourceName: string,
    name: string,
    target: string,
    preEffects?: unknown[],
) {
    return page.evaluate(
        async ({ casterName, packId, sourceName, name, target, preEffects }) => {
            const caster = game.actors.getName(casterName) as any
            const pack = game.packs.get(packId) as any
            const source = (await pack.getDocuments()).find((item: any) => item.name === sourceName)
            if (!caster || !source) throw new Error(`Zauber fehlt: ${sourceName}`)
            const data = source.toObject()
            delete data._id
            data.name = name
            data.system.ziel = target
            data.system.ballistic = { enabled: false }
            if (preEffects) data.system.preEffects = foundry.utils.deepClone(preEffects)
            const [spell] = await caster.createEmbeddedDocuments('Item', [data])
            return { id: spell.id, uuid: spell.uuid }
        },
        { casterName: CASTER_NAME, packId: SPELL_PACK, sourceName, name, target, preEffects },
    )
}

test.describe('E2E-042 · Ballistische Zauberauflösung', () => {
    let casterSnapshot: ActorDefaultSnapshot | undefined
    let targetSelectionSetting: Awaited<ReturnType<typeof enableTargetSelectionForTest>> | undefined
    let damageTypesSetting: Awaited<ReturnType<typeof setFoundrySettingForTest>> | undefined
    let sideEffectsSetting: Awaited<ReturnType<typeof setFoundrySettingForTest>> | undefined
    let session: Awaited<ReturnType<typeof createE2ESession>> | undefined
    let defenderContext: import('@playwright/test').BrowserContext | undefined
    let defenderPage: import('@playwright/test').Page | undefined
    let fixtureSpellUuid: string | undefined

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async ({ browser }, testInfo) => {
        await assertE2EBaseline(session!.page)
        const page = session!.page
        fixtureSpellUuid = undefined
        defenderContext = undefined
        defenderPage = undefined
        if (
            testInfo.title.startsWith('Aeolitus ') ||
            testInfo.title.startsWith('Ignifaxius offers a manual dodge PW')
        ) {
            defenderContext = await browser.newContext()
            defenderPage = await defenderContext.newPage()
            await loginAndJoinWorld(defenderPage, {
                ...foundryConfig,
                username: E2E_BASELINE.users.player,
            })
        }
        casterSnapshot = undefined
        targetSelectionSetting = undefined
        damageTypesSetting = undefined
        sideEffectsSetting = undefined
        await captureDiceRandomUniform(page)
        await closeOpenApplications(page).catch(() => {})
        await removeBallisticFixtures(page)
        await clearChatLog(page)
        await openChatSidebar(page)
        targetSelectionSetting = await enableTargetSelectionForTest(page)
        damageTypesSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'damageTypes',
            serializeDefaultDamageTypes(),
        )
        sideEffectsSetting = await setFoundrySettingForTest(
            page,
            'Ilaris',
            'sideEffectDefinitions',
            serializeDefaultSideEffectDefinitions(),
        )
        casterSnapshot = await captureActorDefaultSnapshot(page, CASTER_NAME)
        await page.evaluate(
            async ({ casterName, packId, spellName }) => {
                const caster = game.actors.getName(casterName) as any
                const spell = caster?.items.find((item: any) => item.name === spellName)
                const pack = game.packs?.get(packId) as any
                const source = (await pack?.getDocuments?.())?.find(
                    (item: any) => item.name === spellName,
                )
                if (!spell || !source)
                    throw new Error('Ignifaxius fehlt in E2E-Akteur oder Kompendium.')
                await spell.update({
                    'system.ballistic': foundry.utils.deepClone(source.system.ballistic),
                    'system.preEffects': foundry.utils.deepClone(source.system.preEffects),
                })
            },
            { casterName: CASTER_NAME, packId: SPELL_PACK, spellName: SPELL_NAME },
        )
    })

    test.afterEach(async () => {
        const page = session!.page
        await runE2ECleanups([
            { name: 'remove ballistic fixtures', run: () => removeBallisticFixtures(page) },
            {
                name: 'remove effects from temporary spell',
                run: () =>
                    fixtureSpellUuid
                        ? page.evaluate(
                              async ({ casterName, spellUuid }) => {
                                  const caster = game.actors.getName(casterName) as any
                                  const ownedEffects = Array.from(caster.effects)
                                      .filter(
                                          (effect: any) =>
                                              effect.flags?.ilaris?.spellUuid === spellUuid,
                                      )
                                      .map((effect: any) => effect.id)
                                  if (ownedEffects.length)
                                      await caster.deleteEmbeddedDocuments(
                                          'ActiveEffect',
                                          ownedEffects,
                                      )
                              },
                              { casterName: CASTER_NAME, spellUuid: fixtureSpellUuid },
                          )
                        : Promise.resolve(),
            },
            { name: 'restore dice source', run: () => restoreDiceRandomUniform(page) },
            {
                name: 'restore caster',
                run: () =>
                    casterSnapshot
                        ? restoreActorFromDefaultSnapshot(page, casterSnapshot)
                        : Promise.resolve(),
            },
            {
                name: 'restore side effect definitions',
                run: () =>
                    sideEffectsSetting
                        ? restoreFoundrySetting(page, sideEffectsSetting)
                        : Promise.resolve(),
            },
            {
                name: 'restore damage types',
                run: () =>
                    damageTypesSetting
                        ? restoreFoundrySetting(page, damageTypesSetting)
                        : Promise.resolve(),
            },
            {
                name: 'restore target selection',
                run: () =>
                    targetSelectionSetting
                        ? restoreFoundrySetting(page, targetSelectionSetting)
                        : Promise.resolve(),
            },
            { name: 'clear chat', run: () => clearChatLog(page) },
            { name: 'verify published baseline', run: () => assertE2EBaseline(page) },
            { name: 'close defender client', run: () => defenderContext?.close() },
        ])
    })

    test('visible target gets one Pre-Effect only after the rendered Nicht-verteidigen outcome', async () => {
        const page = session!.page
        const { targetTokenId } = await createTarget(page)
        // An older owned spell can still explicitly name the same effect as FEUER.
        // Keep this stale data in the fixture to prove it produces one prompt.
        await page.evaluate(
            ({ actorName, spellName }) => {
                const actor = game.actors.getName(actorName) as any
                const spell = actor.items.find((item: any) => item.name === spellName)
                const preEffects = foundry.utils.deepClone(spell.system.preEffects)
                preEffects[0].elementalSideEffectIds = ['nachbrennen']
                return spell.update({ 'system.preEffects': preEffects })
            },
            { actorName: CASTER_NAME, spellName: SPELL_NAME },
        )
        await page.evaluate(
            ({ actorName, spellName }) => {
                const actor = game.actors.getName(actorName) as any
                actor.items.find((item: any) => item.name === spellName)?.sheet.render(true)
            },
            { actorName: CASTER_NAME, spellName: SPELL_NAME },
        )
        const spellSheet = page
            .locator('.application.sheet.item')
            .filter({ hasText: SPELL_NAME })
            .last()
        await expect(spellSheet.locator('input[name="system.ballistic.enabled"]')).toBeChecked()
        await openPreEffectsTab(spellSheet)
        await expect(spellSheet.locator('.elemental-side-effects-section')).toContainText(
            'Automatisch durch Schadenstyp: Feuer → Nachbrennen',
        )
        await closeOpenApplications(page)
        const woundBefore = await page.evaluate((tokenId) => {
            return (canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ?? 0
        }, targetTokenId)
        const actorSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(actorSheet, SPELL_NAME)
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        await expect(dialog.locator('.ballistic-profile-notice')).toContainText(
            'Das Ziel kann den Treffer verteidigen',
        )
        await expect(dialog.locator('.aimed-hit-zone')).toHaveCount(0)
        await expect(dialog.locator('.selected-actors-list')).toBeVisible()
        await expect(dialog.locator('[data-action="angreifen"]')).toBeVisible()
        await dialog.screenshot({ path: 'test-results/e2e-042-ballistic-dialog.png' })
        await actorSheet.getByRole('button', { name: 'Close Window' }).click()
        await expect(actorSheet).not.toBeVisible()
        await expect(dialog).toBeVisible()

        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await dialog.locator('[data-action="angreifen"]').click()
        await openChatSidebar(page)
        const decline = page.locator('.defend-button[data-weapon-id="no-defense"]').last()
        await expect(decline).toBeVisible({ timeout: 20000 })
        await decline.click()

        await expect
            .poll(() =>
                page.evaluate(
                    ({ tokenId, baseline }) =>
                        ((canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ??
                            0) > baseline,
                    { tokenId: targetTokenId, baseline: woundBefore },
                ),
            )
            .toBe(true)
        await expect(
            page
                .locator('.chat-message')
                .filter({ hasText: 'Ignifaxius Flammenstrahl trifft' })
                .last(),
        ).toBeVisible()
        await expect(page.locator('.chat-message .resist-button')).toHaveCount(1)
    })

    test('successful rendered Akrobatik defense prevents the target Pre-Effect', async () => {
        const page = session!.page
        const { targetTokenId } = await createTarget(page)
        const woundBefore = await page.evaluate((tokenId) => {
            return (canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ?? 0
        }, targetTokenId)
        const actorSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(actorSheet, SPELL_NAME)
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        await actorSheet.getByRole('button', { name: 'Close Window' }).click()
        await expect(actorSheet).not.toBeVisible()
        const modifier = dialog.locator('input[id^="modifikator-"]')
        // Land the attack just above the spell difficulty (deterministic d20 of
        // 10 with randomUniform 0.5) so the defense prompt renders while the
        // Akrobatik defense (d20 20 with randomUniform 0.01) can still beat it.
        const attackModifier = await page.evaluate(
            ({ casterName, spellName }) => {
                const caster = game.actors.getName(casterName) as any
                const spell = caster?.items.find((item: any) => item.name === spellName)
                const difficulty = Number.parseInt(spell?.system?.schwierigkeit, 10) || 0
                const pw = Number(spell?.system?.pw ?? 0)
                const globalermod = Number(caster?.system?.abgeleitete?.globalermod ?? 0)
                return difficulty + 1 - 10 - pw - globalermod
            },
            { casterName: CASTER_NAME, spellName: SPELL_NAME },
        )
        await modifier.fill(String(attackModifier))
        await modifier.dispatchEvent('change')
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.5
        })
        await dialog.locator('[data-action="angreifen"]').click()
        await openChatSidebar(page)

        const akrobatik = page.locator('.defend-button.defend-akrobatik').last()
        await expect(akrobatik).toBeVisible({ timeout: 20000 })
        await akrobatik.click()
        const defenseDialog = page
            .locator('.application, .dialog')
            .filter({ hasText: 'Ausweichen mit Akrobatik' })
            .last()
        await expect(defenseDialog).toBeVisible({ timeout: 15000 })
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await defenseDialog.getByRole('button', { name: 'OK' }).click()

        await expect(
            page
                .locator('.chat-message')
                .filter({ hasText: 'Ignifaxius Flammenstrahl wird erfolgreich abgewehrt' })
                .last(),
        ).toBeVisible()
        await expect
            .poll(() =>
                page.evaluate(
                    ({ tokenId }) =>
                        (canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ??
                        0,
                    { tokenId: targetTokenId },
                ),
            )
            .toBe(woundBefore)
    })

    for (const attack of ['Ignifaxius', 'Fernkampf'] as const) {
        test(`${attack} offers a manual dodge PW when the creature has no rating`, async ({}, testInfo) => {
            const page = session!.page
            const ballistic = attack === 'Ignifaxius'
            const setting = await setFoundrySettingForTest(
                page,
                'Ilaris',
                'defaultRangedDodgeTalent',
                '',
            )
            let defenderId: string | undefined
            try {
                const fixture = await page.evaluate(
                    async ({ name, playerName, ballistic }) => {
                        const target = game.actors.getName(name) as any
                        if (
                            target?.type !== 'kreatur' ||
                            target.freietalente?.some((talent: any) =>
                                ['Akrobatik', 'Athletik'].includes(talent.name),
                            )
                        )
                            throw new Error(
                                'Expected the published creature without a dodge rating',
                            )
                        const casterToken = canvas.tokens.placeables.find(
                            (token: any) => token.actor?.name === 'HatAlles',
                        )
                        const owner = ballistic ? game.users.getName(playerName) : game.user
                        const defender = await target.clone(
                            {
                                name: 'E2E Ballistik ohne Akrobatik',
                                ownership: {
                                    default: 0,
                                    [owner.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER,
                                },
                            },
                            { save: true },
                        )
                        const [token] = await canvas.scene.createEmbeddedDocuments('Token', [
                            {
                                name: 'E2E Ballistik ohne Akrobatik',
                                actorId: defender.id,
                                actorLink: true,
                                x: casterToken.document.x + 2 * canvas.grid.size,
                                y: casterToken.document.y,
                                flags: { Ilaris: { e2eBallistic: true } },
                            },
                        ])
                        return { targetId: token.id, defenderId: defender.id }
                    },
                    {
                        name: E2E_BASELINE.actors.npc,
                        playerName: E2E_BASELINE.users.player,
                        ballistic,
                    },
                )
                const { targetId } = fixture
                defenderId = fixture.defenderId
                const defensePage = ballistic ? defenderPage! : page
                if (ballistic) await openChatSidebar(defensePage)
                await page.waitForFunction((id) => Boolean(canvas.tokens.get(id)), targetId)
                await page.evaluate((id) => {
                    canvas.tokens.get(id).setTarget(true, { releaseOthers: true })
                    ;(CONFIG.Dice as any).randomUniform = () => 0.5
                }, targetId)
                const sheet = await openActorSheet(page, CASTER_NAME)
                if (ballistic) await openSpellDialog(sheet, SPELL_NAME)
                else await openRangedAttackDialogForWeapon(sheet)
                const dialog = page
                    .locator(
                        ballistic
                            ? '.application.uebernatuerlich-dialog'
                            : '.application.fernkampf-dialog',
                    )
                    .last()
                await expect(dialog).toBeVisible()
                await sheet.getByRole('button', { name: 'Close Window' }).click()
                const modifier = dialog.locator('input[id^="modifikator-"]')
                await modifier.fill('20')
                await modifier.dispatchEvent('change')
                await dialog.locator('[data-action="angreifen"]').click()
                await openChatSidebar(page)
                const dodge = defensePage.locator('.defend-button.defend-akrobatik').last()
                const decline = defensePage
                    .locator('.defend-button[data-weapon-id="no-defense"]')
                    .last()
                await expect(dodge).toBeVisible()
                await dodge.click()
                const defenseDialog = defensePage.locator('.application').filter({
                    has: defensePage.getByRole('heading', { name: 'Ausweichen mit Akrobatik' }),
                })
                const pw = defenseDialog.getByLabel('Unmodifizierter Probenwert')
                await expect(pw).toBeVisible()
                await defenseDialog.getByRole('button', { name: 'Abbrechen' }).click()
                await expect(defenseDialog).toHaveCount(0)
                await expect(dodge).toBeEnabled()
                await expect(decline).toBeEnabled()
                await dodge.click()
                await expect(pw).toBeVisible()
                await defenseDialog.getByRole('button', { name: 'Close Window' }).click()
                await expect(defenseDialog).toHaveCount(0)
                await expect(dodge).toBeEnabled()
                await expect(decline).toBeEnabled()
                await dodge.click()
                await pw.fill('99')
                await defenseDialog.screenshot({ path: testInfo.outputPath('manual-dodge.png') })
                await defenseDialog.getByRole('button', { name: 'OK' }).click()
                const result = defensePage
                    .locator('.ilaris-defense-roll')
                    .filter({ hasText: 'manueller PW 99' })
                await expect(result).toHaveCount(1)
                await expect(result).toContainText('Erfolgreich ausgewichen')
                if (ballistic) {
                    await expect(
                        page.getByText('Ignifaxius Flammenstrahl wird erfolgreich abgewehrt'),
                    ).toBeVisible()
                }
            } finally {
                await removeBallisticFixtures(page)
                if (defenderId)
                    await page.evaluate((id) => game.actors.get(id)?.delete(), defenderId)
                await restoreFoundrySetting(page, setting)
            }
        })
    }

    for (const form of ['Basis', 'Langer Atem']) {
        test(`Aeolitus ${form} resolves geometric occupants' defenses before their KK checks`, async () => {
            const page = session!.page
            const defender = defenderPage!
            const diagnostics: string[] = []
            const onConsole = (message: import('@playwright/test').ConsoleMessage) => {
                if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
            }
            const onError = (error: Error) => diagnostics.push(error.message)
            const spellName = 'E2E Windstoß'
            let spellUuid = ''
            let draftId = ''
            try {
                await openChatSidebar(defender)
                for (const client of [page, defender]) {
                    client.on('console', onConsole)
                    client.on('pageerror', onError)
                }
                spellUuid = await page.evaluate(
                    async ({ casterName, packId, spellName }) => {
                        const caster = game.actors.getName(casterName) as any
                        await caster.update({ 'system.abgeleitete.asp_stern': 20 })
                        const pack = game.packs.get(packId) as any
                        const source = (await pack.getDocuments()).find(
                            (item: any) => item.name === 'Aeolitus Windgebraus',
                        )
                        const data = source.toObject()
                        delete data._id
                        const [item] = await caster.createEmbeddedDocuments('Item', [
                            { ...data, name: spellName },
                        ])
                        return item.uuid
                    },
                    { casterName: CASTER_NAME, packId: SPELL_PACK, spellName },
                )
                const tokenIds: string[] = []
                for (let i = 0; i < 3; i++)
                    tokenIds.push((await createTarget(page, false)).targetTokenId)
                const actorSheet = await openActorSheet(page, CASTER_NAME)
                await openSpellDialog(actorSheet, spellName)
                const dialog = page.locator('.application.uebernatuerlich-dialog').last()
                await actorSheet.getByRole('button', { name: 'Close Window' }).click()
                if (form === 'Langer Atem')
                    await dialog.locator('.spell-modification[value="langer-atem"]').check()
                await dialog.getByRole('button', { name: /Zone platzieren/ }).click()
                await page.waitForFunction(() =>
                    Boolean((canvas.regions as any)?._placementContext),
                )
                await page.mouse.move(120, 400)
                await page.mouse.click(120, 400)
                await expect(dialog).toContainText('Zone platziert')
                // Put the three synthetic actors onto a covered cell of the player-placed cone.
                draftId = await page.evaluate(async (ids) => {
                    const draft = Array.from(canvas.scene.regions).find(
                        (r: any) => r.flags.Ilaris?.zoneDraft?.ownerUserId === game.user.id,
                    ) as any
                    const shape = draft.shapes[0]
                    const angle = (shape.rotation * Math.PI) / 180
                    const x = Math.round(
                        shape.x + Math.cos(angle) * shape.radius * 0.6 - canvas.grid.size / 2,
                    )
                    const y = Math.round(
                        shape.y + Math.sin(angle) * shape.radius * 0.6 - canvas.grid.size / 2,
                    )
                    await canvas.scene.updateEmbeddedDocuments(
                        'Token',
                        ids.map((_id) => ({ _id, x, y })),
                    )
                    if (
                        !ids.every((id) => canvas.scene.tokens.get(id).testInsideRegion(draft)) ||
                        game.user.targets.size
                    )
                        throw new Error(
                            'Die drei unmarkierten Testziele müssen im platzierten Kegel stehen.',
                        )
                    CONFIG.Dice.randomUniform = () => 0.01
                    return draft.id
                }, tokenIds)
                await dialog.locator('[data-action="angreifen"]').click({ force: true })
                const prompt = (id: string, weapon: string) =>
                    defender.locator(
                        `.defend-button[data-weapon-id="${weapon}"][data-roll-result*="${id}"]`,
                    )
                const countercheck = (id: string) =>
                    defender.locator(`.resist-button[data-pre-effect-data*="${id}"]`)
                for (const id of tokenIds) {
                    await expect(prompt(id, 'no-defense')).toBeVisible()
                    await expect(countercheck(id)).toHaveCount(0)
                }
                for (const [index, modifier] of ['100', '-100'].entries()) {
                    await prompt(tokenIds[index], 'akrobatik').click()
                    const dodge = defender
                        .locator('.application, .dialog')
                        .filter({ hasText: 'Ausweichen mit Akrobatik' })
                        .last()
                    await expect(dodge).toBeVisible()
                    await dodge.locator('input[id^="modifikator-"]').fill(modifier)
                    await dodge.getByRole('button', { name: 'OK' }).click()
                    await expect(
                        defender
                            .locator('.chat-message')
                            .filter({
                                hasText:
                                    index === 0
                                        ? 'Erfolgreich ausgewichen!'
                                        : 'Ausweichen fehlgeschlagen',
                            })
                            .last(),
                    ).toBeVisible()
                }
                await prompt(tokenIds[2], 'no-defense').click()
                for (const id of tokenIds.slice(1)) {
                    await expect(countercheck(id)).toHaveCount(1)
                    await expect(
                        countercheck(id).locator('..').locator('.ilaris-resist-failure'),
                    ).toContainText('Niederschmettern')
                    const data = JSON.parse(
                        decodeURIComponent(
                            (await countercheck(id).getAttribute('data-pre-effect-data'))!,
                        ),
                    )
                    expect(data.target.tokenId).toBe(id)
                    expect(data.avoidTest).toMatchObject({ attribut: 'KK', resistDifficulty: 16 })
                }
                await expect(countercheck(tokenIds[0])).toHaveCount(0)
                await expect(
                    defender
                        .locator('.chat-message')
                        .filter({ hasText: 'E2E Windstoß wird erfolgreich abgewehrt' })
                        .last(),
                ).toBeVisible()
                await defender.screenshot({
                    path: `test-results/e2e-042-aeolitus-${form === 'Basis' ? 'basis' : 'langer-atem'}.png`,
                })
                expect(classifyUIRuntimeDiagnostics(diagnostics).unexpected).toEqual([])
            } finally {
                for (const client of [page, defender]) {
                    client.off('console', onConsole)
                    client.off('pageerror', onError)
                }
                await runE2ECleanups([
                    {
                        name: 'remove the cast Regions',
                        run: () =>
                            page.evaluate(
                                async ({ spellUuid, draftId }) => {
                                    const ids = Array.from(canvas.scene.regions)
                                        .filter(
                                            (r: any) =>
                                                r.id === draftId ||
                                                r.flags?.Ilaris?.zone?.spellUuid === spellUuid,
                                        )
                                        .map((r: any) => r.id)
                                    if (ids.length)
                                        await canvas.scene.deleteEmbeddedDocuments('Region', ids)
                                },
                                { spellUuid, draftId },
                            ),
                    },
                ])
            }
        })
    }

    test('selected Gezielter Strahl applies -4 and carries the chosen zone through target defense', async () => {
        const page = session!.page
        const { targetTokenId } = await createTarget(page)
        const woundBefore = await page.evaluate((tokenId) => {
            return (canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ?? 0
        }, targetTokenId)
        await page.evaluate(
            async ({ actorName, spellName }) => {
                const actor = game.actors.getName(actorName) as any
                const spell = actor?.items.find((item: any) => item.name === spellName)
                if (!spell) throw new Error('Ignifaxius fehlt im E2E-Akteur.')
                await spell.update({
                    'system.spellModifications': [
                        {
                            id: 'gezielter-strahl',
                            name: 'Gezielter Strahl',
                            profile: { difficulty: -4, aimedHitZone: { enabled: true } },
                            preEffects: [],
                        },
                    ],
                })
            },
            { actorName: CASTER_NAME, spellName: SPELL_NAME },
        )

        const actorSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(actorSheet, SPELL_NAME)
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog).toBeVisible()
        const formChoice = dialog.locator('.spell-modification[value="gezielter-strahl"]')
        await expect(formChoice).toBeVisible()
        await formChoice.check()
        const zoneChoice = dialog.locator('.aimed-hit-zone')
        await expect(zoneChoice).toBeVisible()
        await zoneChoice.selectOption('6')
        await actorSheet.getByRole('button', { name: 'Close Window' }).click()
        await expect(actorSheet).not.toBeVisible()
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })

        await dialog.locator('[data-action="angreifen"]').click()
        await openChatSidebar(page)
        const castMessage = page
            .locator('.chat-message')
            .filter({ hasText: 'Gezielter Strahl' })
            .last()
        await expect(castMessage).toContainText('Schwierigkeit: 8')
        await expect(castMessage).toContainText('Trefferzone: Kopf')
        const decline = page.locator('.defend-button[data-weapon-id="no-defense"]').last()
        await expect(decline).toBeVisible({ timeout: 20000 })
        await expect
            .poll(() =>
                page.evaluate(
                    (tokenId) =>
                        (canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ??
                        0,
                    targetTokenId,
                ),
            )
            .toBe(woundBefore)
        await decline.click()
        await expect(
            page.locator('.chat-message').filter({ hasText: 'Trefferzone: Kopf' }).last(),
        ).toBeVisible()
        await expect
            .poll(() =>
                page.evaluate(
                    ({ tokenId, baseline }) =>
                        ((canvas.tokens?.get(tokenId)?.actor as any)?.system?.gesundheit?.wunden ??
                            0) > baseline,
                    { tokenId: targetTokenId, baseline: woundBefore },
                ),
            )
            .toBe(true)
    })

    test('an automated ballistic cast with no target commits no roll or cost', async ({}, testInfo) => {
        const page = session!.page
        const casterBefore = await page.evaluate((name) => {
            const caster = game.actors.getName(name) as any
            return {
                wounds: caster.system.gesundheit.wunden,
                energy: caster.system.abgeleitete.asp_stern,
            }
        }, CASTER_NAME)
        const actorSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(actorSheet, SPELL_NAME)
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog.locator('.target-selection-warning')).toContainText(
            'Wähle genau ein gültiges Ziel aus.',
        )
        await dialog.screenshot({ path: testInfo.outputPath('missing-target.png') })
        await actorSheet.getByRole('button', { name: 'Close Window' }).click()
        await dialog.locator('[data-action="angreifen"]').click()

        await expect(dialog).toBeVisible()
        await expect(page.locator('.chat-message')).toHaveCount(0)
        await expect
            .poll(() =>
                page.evaluate((name) => {
                    const caster = game.actors.getName(name) as any
                    return {
                        wounds: caster.system.gesundheit.wunden,
                        energy: caster.system.abgeleitete.asp_stern,
                    }
                }, CASTER_NAME),
            )
            .toEqual(casterBefore)
    })

    test('manual resolution with no selected token never applies the ballistic effect to the caster', async () => {
        const page = session!.page
        const setting = await setFoundrySettingForTest(page, 'Ilaris', 'useTargetSelection', false)
        try {
            const casterBefore = await page.evaluate(async (name) => {
                const caster = game.actors.getName(name) as any
                await caster.update({ 'system.abgeleitete.asp_stern': 32 })
                return {
                    wounds: caster.system.gesundheit.wunden,
                    energy: caster.system.abgeleitete.asp_stern,
                }
            }, CASTER_NAME)
            const actorSheet = await openActorSheet(page, CASTER_NAME)
            await openSpellDialog(actorSheet, SPELL_NAME)
            const dialog = page.locator('.application.uebernatuerlich-dialog').last()
            await actorSheet.getByRole('button', { name: 'Close Window' }).click()
            await page.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.01
            })
            await dialog.locator('[data-action="angreifen"]').click()
            await openChatSidebar(page)
            await expect(
                page.locator('.chat-message').filter({ hasText: SPELL_NAME }).last(),
            ).toBeVisible()
            await expect
                .poll(() =>
                    page.evaluate((name) => {
                        const caster = game.actors.getName(name) as any
                        return caster.system.abgeleitete.asp_stern
                    }, CASTER_NAME),
                )
                .toBeLessThan(casterBefore.energy)
            const casterAfter = await page.evaluate((name) => {
                const caster = game.actors.getName(name) as any
                return {
                    wounds: caster.system.gesundheit.wunden,
                    energy: caster.system.abgeleitete.asp_stern,
                }
            }, CASTER_NAME)
            expect(casterAfter.wounds).toBe(casterBefore.wounds)
            expect(casterAfter.energy).toBeLessThan(casterBefore.energy)
        } finally {
            await restoreFoundrySetting(page, setting)
        }
    })

    test('a non-ballistic single-target cast blocks without a recipient and accepts the visible Selbst selection', async () => {
        const page = session!.page
        const fixture = await createSpellFixture(
            page,
            'Adlerauge Luchsenohr',
            'E2E Einzelziel ohne Ballistik',
            'Einzelperson',
            [
                {
                    baseDuration: 1,
                    instant: false,
                    changes: [{ key: 'system.abgeleitete.globalermod', value: '1', type: 'add' }],
                    avoidTest: { enabled: false },
                },
            ],
        )
        fixtureSpellUuid = fixture.uuid
        const before = await page.evaluate((name) => {
            const caster = game.actors.getName(name) as any
            return {
                energy: caster.system.abgeleitete.asp_stern,
                effects: caster.effects.size ?? caster.effects.length,
            }
        }, CASTER_NAME)
        const actorSheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(actorSheet, 'E2E Einzelziel ohne Ballistik')
        const dialog = page.locator('.application.uebernatuerlich-dialog').last()
        await expect(dialog.locator('.target-selection-warning')).toContainText(
            'Wähle genau ein gültiges Ziel aus.',
        )
        await actorSheet.getByRole('button', { name: 'Close Window' }).click()
        await dialog.locator('[data-action="angreifen"]').click()
        await expect(page.locator('.chat-message')).toHaveCount(0)
        await expect
            .poll(() =>
                page.evaluate((name) => {
                    const caster = game.actors.getName(name) as any
                    return {
                        energy: caster.system.abgeleitete.asp_stern,
                        effects: caster.effects.size ?? caster.effects.length,
                    }
                }, CASTER_NAME),
            )
            .toEqual(before)

        await dialog.locator('[data-action="showNearby"]').click()
        const targets = page.locator('.application.target-selection-dialog').last()
        await expect(targets.locator('.target-sel-current')).toBeVisible()
        await targets.locator('.target-sel-current').click()
        await targets.getByRole('button', { name: 'Auswählen' }).click()
        await expect(dialog.locator('.target-selection-warning')).toBeHidden()
        await page.evaluate(() => {
            ;(CONFIG.Dice as any).randomUniform = () => 0.01
        })
        await dialog.locator('[data-action="angreifen"]').click()
        await openChatSidebar(page)
        await expect(
            page
                .locator('.chat-message')
                .filter({ hasText: 'E2E Einzelziel ohne Ballistik' })
                .last(),
        ).toBeVisible()
        await expect
            .poll(() =>
                page.evaluate(
                    ({ casterName, spellUuid }) => {
                        const caster = game.actors.getName(casterName) as any
                        return Array.from(caster.effects).some(
                            (effect: any) => effect.flags?.ilaris?.spellUuid === spellUuid,
                        )
                    },
                    { casterName: CASTER_NAME, spellUuid: fixture.uuid },
                ),
            )
            .toBe(true)

        await closeOpenApplications(page)
        const { targetTokenId } = await createTarget(page)
        await page.evaluate(
            async ({ casterName, spellId }) => {
                const spell = game.actors.getName(casterName).items.get(spellId) as any
                const preEffects = spell.toObject().system.preEffects
                preEffects[0].avoidTest = { enabled: true, attribut: 'MU', resistDifficulty: 16 }
                await spell.update({ 'system.preEffects': preEffects })
            },
            { casterName: CASTER_NAME, spellId: fixture.id },
        )
        const sheet = await openActorSheet(page, CASTER_NAME)
        await openSpellDialog(sheet, 'E2E Einzelziel ohne Ballistik')
        await sheet.getByRole('button', { name: 'Close Window' }).click()
        await dialog.locator('[data-action="angreifen"]').click()
        await openChatSidebar(page)
        await expect(page.getByRole('button', { name: 'Widerstand leisten (MU)' })).toBeVisible()
        expect(
            await page.evaluate(
                ({ id, uuid }) =>
                    Array.from(canvas.tokens.get(id).actor.effects).some(
                        (effect: any) => effect.flags?.ilaris?.spellUuid === uuid,
                    ),
                { id: targetTokenId, uuid: fixture.uuid },
            ),
        ).toBe(false)
    })

    test('a genuine Selbst spell applies to its caster with empty and unrelated scene selections', async () => {
        const page = session!.page
        const fixture = await createSpellFixture(
            page,
            'Adlerauge Luchsenohr',
            'E2E Selbstzauber',
            'selbst',
        )
        fixtureSpellUuid = fixture.uuid
        const casterEffectCount = () =>
            page.evaluate(
                ({ casterName, spellUuid }) =>
                    Array.from((game.actors.getName(casterName) as any).effects).filter(
                        (effect: any) => effect.flags?.ilaris?.spellUuid === spellUuid,
                    ).length,
                { casterName: CASTER_NAME, spellUuid: fixture.uuid },
            )
        const cast = async () => {
            const previousCount = await casterEffectCount()
            const sheet = await openActorSheet(page, CASTER_NAME)
            await openSpellDialog(sheet, 'E2E Selbstzauber')
            const dialog = page.locator('.application.uebernatuerlich-dialog').last()
            await sheet.getByRole('button', { name: 'Close Window' }).click()
            await page.evaluate(() => {
                ;(CONFIG.Dice as any).randomUniform = () => 0.01
            })
            await dialog.locator('[data-action="angreifen"]').click()
            await openChatSidebar(page)
            await expect(
                page.locator('.chat-message').filter({ hasText: 'E2E Selbstzauber' }).last(),
            ).toBeVisible()
            await expect.poll(casterEffectCount).toBe(previousCount + 1)
            await closeOpenApplications(page)
        }

        await cast()
        const { targetTokenId } = await createTarget(page)
        const targetEffectsBefore = await page.evaluate((tokenId) => {
            const effects = (canvas.tokens.get(tokenId)?.actor as any)?.effects
            return effects?.size ?? effects?.length ?? 0
        }, targetTokenId)
        await cast()
        await expect
            .poll(() =>
                page.evaluate(
                    ({ tokenId, baseline }) => {
                        const effects = (canvas.tokens.get(tokenId)?.actor as any)?.effects
                        return effects?.size ?? effects?.length ?? 0
                    },
                    { tokenId: targetTokenId, baseline: targetEffectsBefore },
                ),
            )
            .toBe(targetEffectsBefore)
    })
})
