import { expect, test } from '@playwright/test'
import { dismissBreakingChangeDialogIfPresent } from '../../shared/fixtures/foundry'

test('showcase: establishing scene', async ({ browser }) => {
    test.setTimeout(60000)
    const context = await browser.newContext({
        viewport: { width: 1366, height: 768 },
        recordVideo: { dir: '.tmp/showcase-story-intro', size: { width: 1366, height: 768 } },
    })
    const page = await context.newPage()
    try {
        await page.goto('http://127.0.0.1:30152')
        await page.waitForURL(/\/(join|game)/)
        if (page.url().includes('/join')) {
            await page
                .locator('select[name="userid"]')
                .selectOption({ label: process.env.E2E_FOUNDRY_USER ?? 'e2e-gm' })
            if (process.env.E2E_FOUNDRY_PASSWORD)
                await page.locator('input[type="password"]').fill(process.env.E2E_FOUNDRY_PASSWORD)
            await page.locator('button[type="submit"], input[type="submit"]').first().click()
        }
        await page.waitForURL(/\/game/)
        await page.waitForFunction(
            () => (globalThis as any).game?.ready && (globalThis as any).canvas?.ready,
        )
        await dismissBreakingChangeDialogIfPresent(page)
        await page.evaluate(async () => {
            if (
                game.world.id !== 'ilaris-showcase-story' ||
                !game.user.isGM ||
                canvas.scene?.name !== 'Vorführung – Zauberzonen'
            )
                throw new Error('Wrong showcase world or scene')
            const caster = canvas.tokens.placeables.find(
                (t: any) => t.actor?.name === 'Mira – Zauberin',
            )
            const target = canvas.tokens.placeables.find(
                (t: any) => t.actor?.name === 'Ardo – Ziel',
            )
            if (!caster || !target) throw new Error('Showcase tokens missing')
            await target.document.update({ rotation: 0 })
            await canvas.tokens.activate()
            canvas.tokens.releaseAll()
            await canvas.animatePan({
                x: (caster.center.x + target.center.x) / 2,
                y: caster.center.y,
                scale: 1,
            })
        })
        // Hide only Foundry's interface for the local recording; the scene remains live.
        await page.evaluate(() => {
            for (const id of ['interface', 'hud', 'notifications', 'tooltip']) {
                const element = document.getElementById(id)
                if (element) element.style.visibility = 'hidden'
            }
        })
        await page.waitForTimeout(1000)
        await page.screenshot({ path: '.tmp/showcase-story-intro/scene.png' })
        await page.waitForTimeout(6000)
    } finally {
        await context.close()
    }
})
