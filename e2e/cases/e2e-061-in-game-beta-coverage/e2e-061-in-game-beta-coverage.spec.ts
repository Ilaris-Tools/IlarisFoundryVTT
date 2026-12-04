/**
 * E2E-061 · Exact-source beta coverage in the supernatural Item sheet.
 * @spec openspec/changes/show-beta-coverage-on-spell-items/specs/in-game-beta-coverage/spec.md
 */
import { expect, test, type Page } from '@playwright/test'
import { assertE2EBaseline } from '../../shared/baseline'
import { runE2ECleanups } from '../../shared/isolation.js'
import {
    closeOpenApplications,
    createE2ESession,
    loginAndJoinWorld,
    foundryConfig,
} from '../../shared/fixtures/foundry'

const SOURCE_ID = 'AHKVpJV10EfGqeAZ'
const SOURCE_PACK = 'Ilaris.zauberspruche-und-rituale'
const SOURCE_NAME = 'Aerofugo Vakuum'

test.describe('E2E-061 · in-game beta coverage', () => {
    let session: Awaited<ReturnType<typeof createE2ESession>>
    let ownedIds: string[] = []
    let diagnostics: string[] = []

    test.beforeAll(async ({ browser }) => {
        session = await createE2ESession(browser)
        session.page.on('pageerror', (error) => diagnostics.push(error.stack || error.message))
        session.page.on('console', (message) => {
            if (message.type() === 'error') diagnostics.push(message.text())
        })
    })

    test.afterAll(async () => {
        await session?.close()
    })

    test.beforeEach(async () => {
        const page = session.page
        await assertE2EBaseline(page)
        await loginAndJoinWorld(page, foundryConfig)
        diagnostics = []
        ownedIds = []
    })

    test.afterEach(async ({}, testInfo) => {
        const page = session.page
        await runE2ECleanups([
            { name: 'close Item sheets', run: () => closeOpenApplications(page) },
            {
                name: 'delete test-owned Items',
                run: async () => {
                    if (!ownedIds.length) return
                    await page.evaluate(async (ids) => {
                        await Item.deleteDocuments(ids)
                        for (const id of ids) {
                            if (game.items.has(id)) throw new Error(`E2E-061 Item ${id} remains`)
                        }
                    }, ownedIds)
                },
            },
            {
                name: 'check runtime diagnostics',
                run: async () => {
                    await testInfo.attach('runtime-diagnostics', {
                        body: JSON.stringify(diagnostics, null, 2),
                        contentType: 'application/json',
                    })
                    expect(diagnostics).toEqual([])
                },
            },
        ])
    })

    async function openWorldItem(page: Page, name: string) {
        await page.locator('[data-tab="items"]').first().click()
        const entry = page.getByRole('listitem').filter({
            has: page.getByRole('img', { name, exact: true }),
        })
        await expect(entry).toBeVisible()
        await entry.dblclick()
        const sheet = page.locator('.application, .window-app').filter({ hasText: name }).last()
        await expect(sheet).toBeVisible()
        return sheet
    }

    test('shows partial source status and qualifies owned copies without classifying house rules', async ({}, testInfo) => {
        const page = session.page
        const source = await page.evaluate(
            async ({ packId, sourceId }) => {
                const item = await game.packs.get(packId)?.getDocument(sourceId)
                if (!item) throw new Error('E2E-061 spell source is missing')
                return { uuid: item.uuid, name: item.name }
            },
            { packId: SOURCE_PACK, sourceId: SOURCE_ID },
        )
        expect(source.name).toBe(SOURCE_NAME)

        await page.evaluate(
            async ({ packId, sourceId }) => {
                const item = await game.packs.get(packId)?.getDocument(sourceId)
                if (!item) throw new Error('E2E-061 spell source is missing')
                item.sheet.render(true)
            },
            { packId: SOURCE_PACK, sourceId: SOURCE_ID },
        )
        const sourceSheet = page
            .locator('.application, .window-app')
            .filter({ hasText: SOURCE_NAME })
            .last()
        await expect(sourceSheet.locator('.beta-coverage')).toContainText('Teilweise')
        await expect(sourceSheet.locator('.beta-coverage')).toContainText('Manuell:')
        await expect(sourceSheet.locator('.beta-coverage')).not.toContainText(
            'Stand der Kompendiumvorlage',
        )
        await expect(sourceSheet.locator('.beta-coverage')).toBeVisible()
        await testInfo.attach('compendium-beta-coverage', {
            body: await sourceSheet.screenshot(),
            contentType: 'image/png',
        })
        await closeOpenApplications(page)

        ownedIds = await page.evaluate(
            async ({ packId, sourceId, sourceName }) => {
                const sourceItem = await game.packs.get(packId)?.getDocument(sourceId)
                if (!sourceItem) throw new Error('E2E-061 spell source is missing')
                const original = sourceItem.toObject()
                delete original._id
                original.folder = null
                const linked = foundry.utils.deepClone(original)
                linked.name = `${sourceName} [E2E-061 Vorlage]`
                linked.flags = { ...(linked.flags || {}), core: { sourceId: sourceItem.uuid } }
                const houseRule = foundry.utils.deepClone(original)
                houseRule.name = sourceName
                houseRule.flags = {}
                delete houseRule._stats
                const created = await Item.createDocuments([linked, houseRule])
                return created.map((item) => item.id)
            },
            { packId: SOURCE_PACK, sourceId: SOURCE_ID, sourceName: SOURCE_NAME },
        )

        const linkedSheet = await openWorldItem(page, `${SOURCE_NAME} [E2E-061 Vorlage]`)
        await expect(linkedSheet.locator('.beta-coverage')).toContainText('Teilweise')
        await expect(linkedSheet.locator('.beta-coverage')).toContainText(
            'Stand der Kompendiumvorlage',
        )
        await closeOpenApplications(page)

        const houseRuleSheet = await openWorldItem(page, SOURCE_NAME)
        await expect(houseRuleSheet.locator('.beta-coverage')).toHaveCount(0)
    })
})
