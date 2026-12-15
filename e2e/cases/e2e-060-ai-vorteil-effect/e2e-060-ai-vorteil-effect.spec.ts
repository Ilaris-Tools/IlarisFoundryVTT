/**
 * @spec openspec/changes/generate-vorteil-effects-with-ai/specs/ai-vorteil-effect-authoring/spec.md
 */
import { expect, test } from '@playwright/test'
import { E2E_BASELINE } from '../../shared/baseline'
import { foundryConfig, loginAndJoinWorld, openActorSheet } from '../../shared/fixtures/foundry'

const endpoint = 'https://llm.example.test/v1/vorteil'

test('GM reviews a Vorteil proposal and a player uses its situational modifier', async ({
    browser,
}, testInfo) => {
    const gmContext = await browser.newContext()
    const playerContext = await browser.newContext()
    const gm = await gmContext.newPage()
    const player = await playerContext.newPage()
    const diagnostics: string[] = []
    let itemId = ''
    let actorId = ''
    let actorName = ''
    let previousSettings: Record<string, unknown> | undefined
    let messagesBefore: string[] = []
    try {
        await loginAndJoinWorld(gm, foundryConfig)
        await loginAndJoinWorld(player, { ...foundryConfig, username: E2E_BASELINE.users.player })
        for (const page of [gm, player]) {
            page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
            page.on('console', (message) => {
                if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text())
            })
        }
        const fixture = await gm.evaluate(
            async ({ sourceName, playerName }) => {
                const source = game.actors.getName(sourceName).toObject()
                const owner = game.users.getName(playerName)
                delete source._id
                source.name = `KI-Vorteil Testheld ${foundry.utils.randomID(8)}`
                source.items = source.items.filter(
                    (item) => !['nahkampfwaffe', 'fernkampfwaffe'].includes(item.type),
                )
                source.ownership = { default: 0, [owner.id]: 3 }
                const [actor] = await Actor.createDocuments([source])
                return { id: actor.id, name: actor.name }
            },
            { sourceName: E2E_BASELINE.actors.hero, playerName: E2E_BASELINE.users.player },
        )
        actorId = fixture.id
        actorName = fixture.name
        previousSettings = await gm.evaluate(async (url) => {
            const keys = ['llmApiUrl', 'llmApiKey', 'llmModel']
            const previous = Object.fromEntries(
                keys.map((key) => [key, game.settings.get('Ilaris', key)]),
            )
            await game.settings.set('Ilaris', 'llmApiUrl', url)
            await game.settings.set('Ilaris', 'llmApiKey', 'e2e-placeholder-key')
            await game.settings.set('Ilaris', 'llmModel', 'test-model')
            return previous
        }, endpoint)
        messagesBefore = await gm.evaluate(() =>
            game.messages.contents.map((message) => message.id),
        )

        itemId = await gm.evaluate(async (name) => {
            const actor = game.actors.getName(name)
            const [item] = await actor.createEmbeddedDocuments('Item', [
                {
                    name: `KI-Vorteil E2E ${foundry.utils.randomID(8)}`,
                    type: 'vorteil',
                    system: { text: 'Beim Zerstören eines Gegenstands +4 auf die Probe.' },
                    effects: [
                        {
                            name: 'Vorhandener Testeffekt',
                            transfer: true,
                            disabled: false,
                            system: {
                                ilarisSource: 'ordinary',
                                ilarisModifiers: [{ phase: 'roll', target: 'at', value: '1' }],
                            },
                        },
                    ],
                },
            ])
            return item.id
        }, actorName)

        const proposal = {
            rules: [
                {
                    source: 'Gegenstand zerstören',
                    status: 'automated',
                    explanation: '+4 auf die Probe',
                },
                {
                    source: 'Weitere erzählerische Wirkung',
                    status: 'manual',
                    explanation: 'Bleibt manuell.',
                },
            ],
            effects: [
                {
                    name: 'Zerstören +4',
                    target: 'probe',
                    value: '4',
                    selector: { situation: ['gegenstandZerstoeren'] },
                },
                { name: 'Alternativer Angriff', target: 'at', value: '2', selector: {} },
                {
                    name: 'Unbekannte Situation',
                    target: 'probe',
                    value: '2',
                    selector: { situation: ['unbekannt'] },
                },
            ],
        }
        await gm.route(endpoint, async (route) => {
            if (route.request().method() === 'OPTIONS') {
                await route.fulfill({
                    status: 204,
                    headers: {
                        'access-control-allow-origin': '*',
                        'access-control-allow-methods': 'POST, OPTIONS',
                        'access-control-allow-headers': 'Authorization, Content-Type',
                    },
                })
                return
            }
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                headers: { 'access-control-allow-origin': '*' },
                body: JSON.stringify({
                    choices: [{ message: { content: JSON.stringify(proposal) } }],
                }),
            })
        })

        await gm.evaluate(
            ({ actorName: name, id }) => game.actors.getName(name).items.get(id).sheet.render(true),
            { actorName, id: itemId },
        )
        const sheet = gm.locator('.application.sheet.item.vorteil').last()
        await expect(sheet).toBeVisible()
        const generate = sheet.locator('[data-action="generateVorteilEffects"]')
        await expect(generate).toBeVisible()
        await generate.click()
        const review = sheet.locator('.llm-pre-effect-review')
        await expect(review).toContainText('Bleibt manuell.')
        await expect(review).toContainText('Unbekannte Situation')
        await expect(review.locator('.vorteil-ai-selection')).toHaveCount(2)
        await review.getByRole('button', { name: 'Vorschlag schließen' }).click()
        await expect(review).toHaveCount(0)
        expect(
            await gm.evaluate(
                ({ name, id }) => game.actors.getName(name).items.get(id).effects.size,
                { name: actorName, id: itemId },
            ),
        ).toBe(1)

        await generate.click()
        await expect(review.locator('.vorteil-ai-selection')).toHaveCount(2)
        await review.locator('.vorteil-ai-selection').nth(1).uncheck()
        await review.screenshot({ path: testInfo.outputPath('vorteil-ai-review.png') })
        await review.getByRole('button', { name: 'Ausgewählte Effekte hinzufügen' }).click()
        await expect(review).toHaveCount(0)
        await expect
            .poll(() =>
                gm.evaluate(
                    ({ name, id }) =>
                        Array.from(
                            game.actors.getName(name).items.get(id).effects,
                            (effect) => effect.name,
                        ),
                    { name: actorName, id: itemId },
                ),
            )
            .toEqual(expect.arrayContaining(['Vorhandener Testeffekt', 'Zerstören +4']))
        expect(
            await gm.evaluate(
                ({ name, id }) => game.actors.getName(name).items.get(id).effects.size,
                { name: actorName, id: itemId },
            ),
        ).toBe(2)

        const actor = await openActorSheet(player, actorName)
        await actor.locator('nav [data-tab="fertigkeiten"]').click()
        await actor
            .locator(
                'section.tab.fertigkeiten tbody tr.main-row td[data-action="rollable"][data-rolltype="fertigkeit_diag"]',
            )
            .first()
            .click()
        const dialog = player.locator('.application.ilaris.fertigkeit-dialog').last()
        await expect(dialog).toBeVisible()
        const condition = dialog.locator('input[value="gegenstandZerstoeren"]')
        await expect(condition).toBeVisible()
        await condition.check()
        await expect(
            dialog.locator('.modifier-item').filter({ hasText: 'KI-Vorteil E2E' }),
        ).toContainText('+4')
        const before = await player.evaluate(() => game.messages.contents.length)
        await dialog.locator('[data-action="previewClick"]').click()
        await player.waitForFunction((count) => game.messages.contents.length > count, before)
        const formula = await player.evaluate(
            () => game.messages.contents.at(-1)?.rolls?.[0]?.formula ?? '',
        )
        expect(formula).toMatch(/\+\s*4\s*$/)
        expect(diagnostics).toEqual([])
    } finally {
        if (itemId) {
            await gm.evaluate(
                async ({ name, id }) => {
                    const actor = game.actors.getName(name)
                    if (actor?.items.has(id)) await actor.deleteEmbeddedDocuments('Item', [id])
                },
                { name: actorName, id: itemId },
            )
        }
        if (actorId) await gm.evaluate((id) => Actor.deleteDocuments([id]), actorId)
        if (previousSettings) {
            await gm.evaluate(async (settings) => {
                for (const [key, value] of Object.entries(settings))
                    await game.settings.set('Ilaris', key, value)
            }, previousSettings)
        }
        if (messagesBefore.length) {
            await gm.evaluate(async (before) => {
                const created = game.messages.contents
                    .filter((message) => !before.includes(message.id))
                    .map((message) => message.id)
                if (created.length) await ChatMessage.deleteDocuments(created)
            }, messagesBefore)
        }
        await playerContext.close()
        await gmContext.close()
    }
})
