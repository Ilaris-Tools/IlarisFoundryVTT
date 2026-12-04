import { expect, test } from '@playwright/test'
import { foundryConfig, loginAndJoinWorld, openActorSheet } from '../../shared/fixtures/foundry'

const ACTOR_NAME = 'E2E Regelabgleich Held'
const PACK_ID = 'world.e2e-regelabgleich-uebernatuerlichetalente'
const XML_NAME = 'E2E Regelabgleich Zauber'

test.describe('E2E-060 supernatural update ownership', () => {
    let actorId: string | null = null
    let packId: string | null = null
    let previousSyncSetting: boolean | null = null
    let browserErrors: string[] = []

    test.beforeEach(async ({ page }) => {
        browserErrors = []
        page.on('pageerror', (error) => browserErrors.push(error.message))
        page.on('console', (message) => {
            if (message.type() === 'error') browserErrors.push(message.text())
        })
    })

    test.afterEach(async ({ page }) => {
        await page.evaluate(
            async ({ actorId, packId }) => {
                if (actorId) await game.actors?.get(actorId)?.delete()
                if (packId) await game.packs?.get(packId)?.deleteCompendium()
            },
            { actorId, packId },
        )
        if (previousSyncSetting !== null) {
            await page.evaluate(
                (value) => game.settings.set('Ilaris', 'hideSyncKampfstileButton', value),
                previousSyncSetting,
            )
        }
        actorId = null
        packId = null
        previousSyncSetting = null
        expect(browserErrors).toEqual([])
    })

    test('sheet update restores spell automation while retaining character values', async ({
        page,
    }, testInfo) => {
        await loginAndJoinWorld(page, foundryConfig)
        previousSyncSetting = await page.evaluate(async () => {
            const previous = game.settings.get('Ilaris', 'hideSyncKampfstileButton') as boolean
            await game.settings.set('Ilaris', 'hideSyncKampfstileButton', false)
            return previous
        })
        const fixture = await page.evaluate(async (actorName) => {
            const pack = game.packs?.get('Ilaris.zauberspruche-und-rituale')
            const source = (await pack?.getDocument('QWvcmxbDxTgNnA33')) as any
            if (!source) throw new Error('Adamantium compendium source unavailable')
            const actor = await Actor.create({ name: actorName, type: 'held' })
            if (!actor) throw new Error('Actor fixture creation failed')
            const data = source.toObject()
            delete data._id
            data._stats = { ...data._stats, compendiumSource: source.uuid }
            data.system.preEffects = []
            data.system.zone = null
            data.system.text = 'Veralteter Regeltext'
            data.system.fertigkeit_ausgewaehlt = 'Erz'
            data.system.pw = 12
            data.system.gruppe = 3
            const [item] = await actor.createEmbeddedDocuments('Item', [data])
            return { actorId: actor.id as string, itemId: item.id as string }
        }, ACTOR_NAME)
        actorId = fixture.actorId

        const sheet = await openActorSheet(page, ACTOR_NAME)
        const syncButton = sheet.locator('[data-action="syncItems"]')
        await expect(syncButton).toBeVisible()
        await syncButton.click()
        await expect(page.getByText('1 Items erfolgreich synchronisiert.')).toBeVisible()
        await page.waitForFunction(({ actorId, itemId }) => {
            const item = game.actors?.get(actorId)?.items.get(itemId) as any
            return item?.system?.preEffects?.length > 0
        }, fixture)
        await expect(sheet).toContainText('Charakter mit Kompendium synchronisieren')
        await sheet.screenshot({ path: testInfo.outputPath('actor-sync.png') })

        const result = await page.evaluate(({ actorId, itemId }) => {
            const item = game.actors?.get(actorId)?.items.get(itemId) as any
            return {
                preEffects: item.system.preEffects.length,
                text: item.system.text,
                skill: item.system.fertigkeit_ausgewaehlt,
                pw: item._source.system.pw,
                gruppe: item.system.gruppe,
            }
        }, fixture)
        expect(result.preEffects).toBeGreaterThan(0)
        expect(result.text).toContain('Automatisierung:')
        expect(result).toMatchObject({ skill: 'Erz', pw: 12, gruppe: 3 })
        await syncButton.click()
        await expect(page.getByText('Alle Items sind bereits aktuell.')).toBeVisible()
    })

    test('XML update preserves authored automation in an existing pack', async ({ page }) => {
        await loginAndJoinWorld(page, foundryConfig)
        const fixture = await page.evaluate(async () => {
            const pack = await CompendiumCollection.createCompendium({
                name: 'e2e-regelabgleich-uebernatuerlichetalente',
                label: 'E2E Regelabgleich',
                type: 'Item',
                package: 'world',
                system: game.system.id,
            })
            const item = await Item.create(
                {
                    name: 'E2E Regelabgleich Zauber',
                    type: 'zauber',
                    system: {
                        text: 'Alte Regel.\n\nAutomatisierung: Eigene Hinweise bleiben.',
                        fertigkeiten: 'Alt',
                        preEffects: [{ type: 'marker', label: 'E2E' }],
                        zone: { radius: 4 },
                        magicResistance: { enabled: true },
                        fertigkeit_ausgewaehlt: 'Erz',
                        pw: 12,
                        gruppe: 3,
                    },
                    effects: [{ name: 'E2E Item-Effekt', changes: [] }],
                },
                { pack: pack.collection },
            )
            if (!item) throw new Error('Compendium Item fixture creation failed')
            return { packId: pack.collection as string, itemId: item.id as string }
        })
        packId = fixture.packId

        await page.locator('[data-tab="compendium"]').first().click()
        const updateButton = page.locator('button.update-xml-rules')
        await expect(updateButton).toBeVisible()
        await updateButton.click()
        const dialog = page
            .locator('.application')
            .filter({ hasText: 'Ilaris Regeln Importieren' })
            .last()
        await expect(dialog.locator('input[name="xmlFile"]')).toBeVisible()
        await dialog.locator('input[name="xmlFile"]').setInputFiles({
            name: 'e2e-regelabgleich.xml',
            mimeType: 'application/xml',
            buffer: Buffer.from(
                '<Datenbank><Talent name="E2E Regelabgleich Zauber" kategorie="1" fertigkeiten="Neu">Neue Regel.</Talent></Datenbank>',
            ),
        })
        await dialog.locator('button[data-action="import"]').click()
        await expect(page.getByText('Erfolgreich aktualisiert: 1 aktualisiert')).toBeVisible()
        await page.reload({ waitUntil: 'domcontentloaded' })
        await page.waitForFunction(() => game?.ready)

        const result = await page.evaluate(async ({ packId, itemId }) => {
            const item = (await game.packs?.get(packId)?.getDocument(itemId)) as any
            return {
                text: item.system.text,
                skills: item.system.fertigkeiten,
                effects: item.effects.size,
                preEffects: item.system.preEffects.length,
                zone: item.system.zone,
                magicResistance: item.system.magicResistance.enabled,
                selected: item.system.fertigkeit_ausgewaehlt,
                pw: item.system.pw,
                gruppe: item.system.gruppe,
            }
        }, fixture)
        expect(result).toMatchObject({
            text: 'Neue Regel.\n\nAutomatisierung: Eigene Hinweise bleiben.',
            skills: 'Neu',
            effects: 1,
            preEffects: 1,
            zone: { radius: 4 },
            magicResistance: true,
            selected: 'Erz',
            pw: 12,
            gruppe: 3,
        })
    })
})
