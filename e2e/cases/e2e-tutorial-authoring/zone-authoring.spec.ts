import { expect, test } from '@playwright/test'
import { foundryConfig, loginAndJoinWorld, openItemSheet } from '../../shared/fixtures/foundry'

test('capture the editable Pandämonium Zone profile', async ({ page }, testInfo) => {
    await loginAndJoinWorld(page, foundryConfig)
    const name = 'Übung: Pandämonium-Zone'
    const id = await page.evaluate(async (name) => {
        const pack = game.packs.get('Ilaris.zauberspruche-und-rituale')
        const source = await pack?.getDocument('veNTD1rnQURhqGjs')
        if (!source) throw new Error('Pandämonium fehlt im Kompendium.')
        const data = source.toObject()
        delete data._id
        const item = await Item.create({ ...data, name, folder: null })
        return item.id
    }, name)

    try {
        const sheet = await openItemSheet(page, name)
        const zone = sheet.locator('.zone-card')
        await expect(zone).toBeVisible()
        const shape = zone.locator('.zone-shape-group')
        const placement = zone.locator('.zone-placement-group')
        const triggers = zone.locator('.zone-trigger-group')
        const movement = zone.locator('.zone-movement-resistance')
        await expect(shape.locator('select')).toHaveValue('circle')
        await expect(shape.locator('input')).toHaveValue('2')
        await expect(placement.locator('select')).toHaveValue('free')
        await expect(placement.locator('input')).toHaveValue('16')
        await expect(triggers.getByLabel('Beim Erzeugen auslösen')).toBeChecked()
        await expect(triggers.getByLabel('Beim Betreten auslösen')).toBeChecked()
        await expect(triggers.getByLabel('Zu Rundenbeginn auslösen')).not.toBeChecked()
        await expect(movement.locator('select')).toHaveValue('GE')
        await expect(movement.locator('input[type="number"]')).toHaveValue('16')
        await shape.screenshot({ path: testInfo.outputPath('zone-01-shape.png') })
        await placement.screenshot({ path: testInfo.outputPath('zone-02-placement.png') })
        await triggers.screenshot({ path: testInfo.outputPath('zone-03-triggers.png') })
        await movement.screenshot({ path: testInfo.outputPath('zone-04-movement.png') })

        const radius = shape.locator('input')
        await radius.fill('3')
        await radius.press('Tab')
        await expect
            .poll(() => page.evaluate((id) => (game.items.get(id) as any).system.zone.distance, id))
            .toBe(3)
        await sheet.locator('.window-header [data-action="close"]').click()
        await expect(sheet).toBeHidden()
        const reopened = await openItemSheet(page, name)
        await expect(reopened.locator('.zone-shape-group input')).toHaveValue('3')
        await expect(reopened.locator('.zone-movement-resistance select')).toHaveValue('GE')
    } finally {
        await page.evaluate(async (id) => {
            await game.items.get(id)?.delete()
        }, id)
    }
})
