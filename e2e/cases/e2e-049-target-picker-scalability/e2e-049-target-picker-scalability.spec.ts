import { expect, test } from '@playwright/test'
import {
    enableTargetSelectionForTest,
    foundryConfig,
    loginAndJoinWorld,
    openActorSheet,
    openMeleeAttackDialogForWeapon,
    restoreFoundrySetting,
} from '../../shared/fixtures/foundry'

test('crowded target picker keeps its actions and filtered selections usable', async ({
    page,
}, testInfo) => {
    const diagnostics: string[] = []
    page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning')
            diagnostics.push(`${message.type()}: ${message.text()}`)
    })
    page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
    await page.setViewportSize({ width: 900, height: 600 })
    await loginAndJoinWorld(page, foundryConfig)

    const setting = await enableTargetSelectionForTest(page)
    const setup = await page.evaluate(async () => {
        const actor = game.actors.getName('HatAlles')
        const scene = canvas.scene
        if (!actor || !scene || !actor.getActiveTokens()[0]) {
            throw new Error('Target picker test requires HatAlles on the active scene')
        }
        const previousTargets = Array.from(game.user.targets, (token: any) => token.id)
        const sources = Array.from({ length: 32 }, (_, index) => ({
            name: `E2E Picker ${String(index).padStart(2, '0')}`,
            actorId: actor.id,
            actorLink: true,
            x: 100 + (index % 8) * 100,
            y: 100 + Math.floor(index / 8) * 100,
            disposition: index % 2 ? -1 : 1,
        }))
        const tokens = await scene.createEmbeddedDocuments('Token', sources)
        const ids = tokens.map((token: any) => token.id)
        return { sceneId: scene.id, ids, previousTargets }
    })

    try {
        const weapon = await page.evaluate(
            () =>
                game.actors
                    .getName('HatAlles')
                    ?.items.find((item: any) => item.type === 'nahkampfwaffe')?.name,
        )
        if (!weapon) throw new Error('HatAlles requires a melee weapon')
        const sheet = await openActorSheet(page, 'HatAlles')
        await openMeleeAttackDialogForWeapon(sheet, weapon)
        await page.locator('.application.angriff-dialog [data-action="showNearby"]').last().click()
        const dialog = page.locator('.target-selection-dialog').last()
        await expect(dialog).toBeVisible()
        await expect(
            dialog.locator('[name="encounter-filter"] option[value="encounter"]'),
        ).toHaveAttribute('disabled', '')
        await expect(dialog.locator('#target-sel-encounter-help')).toContainText('Kein Encounter')
        await testInfo.attach('target-picker', {
            body: await page.screenshot(),
            contentType: 'image/png',
        })
        const list = dialog.locator('.target-sel-list')
        await expect(list.locator('.target-sel-row').filter({ hasText: 'E2E Picker' })).toHaveCount(
            32,
        )
        const metrics = await list.evaluate((el) => ({
            scrollHeight: el.scrollHeight,
            height: el.clientHeight,
        }))
        expect(metrics.scrollHeight).toBeGreaterThan(metrics.height)
        await list.evaluate((el) => {
            el.scrollTop = el.scrollHeight
        })
        await expect(
            list.locator('.target-sel-row').filter({ hasText: 'E2E Picker 31' }),
        ).toBeVisible()
        const submit = dialog.locator('button.submit')
        const close = dialog.locator('button.close')
        const selectedSelf = dialog.locator('.target-sel-current')
        await selectedSelf.click()
        await expect(selectedSelf).toHaveClass(/selected/)
        const resizeHandle = dialog.locator('.window-resize-handle')
        await expect(resizeHandle).toBeVisible()
        const initialWindow = await dialog.boundingBox()
        const initialList = await list.boundingBox()
        const handle = await resizeHandle.boundingBox()
        expect(initialWindow).not.toBeNull()
        expect(initialList).not.toBeNull()
        expect(handle).not.toBeNull()
        expect(initialWindow!.height).toBeGreaterThan(400)
        const drag = async (deltaY: number) => {
            const box = await resizeHandle.boundingBox()
            if (!box) throw new Error('Resize handle is no longer visible')
            const x = box.x + box.width / 2
            const y = box.y + box.height / 2
            await page.mouse.move(x, y)
            await page.mouse.down()
            // Foundry captures the pointer on its first move and throttles updates by frame.
            await page.mouse.move(x, y + Math.sign(deltaY) * 2)
            await page.evaluate(() => new Promise(requestAnimationFrame))
            await page.mouse.move(x, y + deltaY / 2)
            await page.evaluate(() => new Promise(requestAnimationFrame))
            await page.mouse.move(x, y + deltaY)
            await page.evaluate(() => new Promise(requestAnimationFrame))
            await page.mouse.up()
        }
        await drag(-80)
        await expect
            .poll(async () => (await dialog.boundingBox())!.height)
            .toBeLessThan(initialWindow!.height - 30)
        const smallerList = await list.boundingBox()
        expect(smallerList!.height).toBeLessThan(initialList!.height)
        await expect(selectedSelf).toHaveClass(/selected/)
        for (const button of [submit, close]) {
            const box = await button.boundingBox()
            const windowBox = await dialog.boundingBox()
            expect(box!.y + box!.height).toBeLessThanOrEqual(windowBox!.y + windowBox!.height)
        }
        await drag(80)
        await expect
            .poll(async () => (await dialog.boundingBox())!.height)
            .toBeGreaterThan(initialWindow!.height - 35)
        expect((await list.boundingBox())!.height).toBeGreaterThan(smallerList!.height)
        await expect(selectedSelf).toHaveClass(/selected/)
        await selectedSelf.click()
        for (const button of [submit, close]) {
            const box = await button.boundingBox()
            expect(box).not.toBeNull()
            expect(box!.y).toBeGreaterThanOrEqual(0)
            expect(box!.y + box!.height).toBeLessThanOrEqual(600)
        }

        const search = dialog.locator('[name="target-search"]')
        const disposition = dialog.locator('[name="disposition-filter"]')
        await disposition.selectOption('friendly')
        await expect(
            dialog.locator('.target-sel-row').filter({ hasText: 'E2E Picker 00' }),
        ).toBeVisible()
        await expect(
            dialog.locator('.target-sel-row').filter({ hasText: 'E2E Picker 31' }),
        ).toBeHidden()
        const self = dialog.locator('.target-sel-current')
        await expect(self).toBeVisible()
        await self.click()
        await expect(self).toHaveClass(/selected/)
        await self.click()
        await search.fill('no-such-picker-token-xyz')
        await expect(dialog.locator('.target-sel-empty')).toBeVisible()
        await dialog.locator('.target-sel-clear').click()
        await expect(search).toHaveValue('')
        await expect(disposition).toHaveValue('all')
        await search.fill('E2E PICKER')
        await dialog.locator('[name="target-sort"]').selectOption('name')
        const sorted = dialog.locator('.target-sel-row:visible')
        await expect(sorted.first()).toContainText('E2E Picker 00')
        await expect(sorted.last()).toContainText('E2E Picker 31')
        for (let index = 0; index < 20; index++) await sorted.nth(index).click()
        await expect(dialog.locator('#selection-list')).toContainText('20:')
        const selectedSummary = await dialog.locator('#selected-actors').evaluate((element) => ({
            height: element.clientHeight,
            scrollHeight: element.scrollHeight,
        }))
        expect(selectedSummary.scrollHeight).toBeGreaterThan(selectedSummary.height)
        const selectedSubmitBox = await submit.boundingBox()
        expect(selectedSubmitBox!.y + selectedSubmitBox!.height).toBeLessThanOrEqual(600)
        for (let index = 0; index < 20; index++) await sorted.nth(index).click()
        await search.fill('picker 00')
        const first = dialog.locator('.target-sel-row').filter({ hasText: 'E2E Picker 00' })
        await expect(first).toBeVisible()
        await first.click()
        await expect(first).toHaveClass(/selected/)
        await search.fill('picker 31')
        const last = dialog.locator('.target-sel-row').filter({ hasText: 'E2E Picker 31' })
        await expect(last).toBeVisible()
        await last.click()
        await expect(last).toHaveClass(/selected/)
        await submit.click()
        await expect(dialog).toBeHidden()
        const selected = await page.evaluate(() =>
            Array.from(game.user.targets, (token: any) => token.name),
        )
        expect(selected).toEqual(expect.arrayContaining(['E2E Picker 00', 'E2E Picker 31']))
        expect(selected).toHaveLength(2)
    } finally {
        await page.evaluate(async ({ sceneId, ids, previousTargets }) => {
            const scene = game.scenes.get(sceneId)
            if (!scene) throw new Error(`Test scene ${sceneId} disappeared`)
            await scene.deleteEmbeddedDocuments('Token', ids)
            game.user.targets.clear()
            for (const id of previousTargets)
                canvas.tokens.get(id)?.setTarget(true, { releaseOthers: false })
            const leftovers = ids.filter((id: string) => scene.tokens.has(id))
            if (leftovers.length) throw new Error(`Test tokens remain: ${leftovers.join(', ')}`)
        }, setup)
        await restoreFoundrySetting(page, setting)
        await testInfo.attach('browser-diagnostics', {
            body: diagnostics.join('\n') || 'No browser warnings or errors',
            contentType: 'text/plain',
        })
    }
})
