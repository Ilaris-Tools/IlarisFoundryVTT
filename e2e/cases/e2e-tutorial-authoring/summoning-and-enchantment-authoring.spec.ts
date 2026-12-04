import { expect, test } from '@playwright/test'
import { foundryConfig, loginAndJoinWorld, openItemSheet } from '../../shared/fixtures/foundry'

const examples = [
    {
        pack: 'Ilaris.zauberspruche-und-rituale',
        id: 'jOLx1F2MCxrIIfMg',
        editor: '.summon-creature-section',
        field: 'input[name$=".kreaturentypen"]',
        value: 'elementar',
        output: 'creature-pre-effect.png',
    },
    {
        pack: 'Ilaris.liturgien-und-mirakel',
        id: 'nniOXont43xAf4Bq',
        editor: '.summon-item-section',
        field: 'select[name$=".sourceKind"]',
        value: 'waffe',
        output: 'item-summon-pre-effect.png',
    },
    {
        pack: 'Ilaris.zauberspruche-und-rituale',
        id: 'YjKGD5RL5gfkTgy5',
        editor: '.item-target-editor',
        field: 'select[name$=".changes.0.value"]',
        value: 'MAGISCH',
        output: 'item-enchantment-pre-effect.png',
    },
]

test('capture the creature summon, item summon and enchantment authoring controls', async ({
    page,
}, testInfo) => {
    await loginAndJoinWorld(page, foundryConfig)
    for (const example of examples) {
        const fixture = await page.evaluate(async ({ pack, id }) => {
            const source = await game.packs.get(pack)?.getDocument(id)
            if (!source) throw new Error(`Tutorial fixture missing from ${pack}: ${id}`)
            const data = source.toObject()
            delete data._id
            const item = await Item.create({ ...data, name: `Übung: ${source.name}`, folder: null })
            return { id: item.id, name: item.name }
        }, example)
        try {
            const sheet = await openItemSheet(page, fixture.name)
            const editor = sheet.locator(example.editor)
            const summary = sheet
                .locator('.pre-effect-card .pre-effect-accordion > summary')
                .first()
            if (!(await editor.isVisible())) await summary.click()
            await expect(editor).toBeVisible()
            await expect(editor.locator(example.field)).toHaveValue(example.value)
            if (example.output === 'item-summon-pre-effect.png') {
                await expect(sheet.locator('input[name$=".baseDuration"]')).toHaveValue('16')
                const sourceInput = editor.locator('input[name$=".summonItem.sourceSelection"]')
                await expect(sourceInput).toHaveValue('Armalion')
                await expect(sourceInput).toHaveAttribute(
                    'list',
                    'ilaris-summon-item-sources-waffe',
                )
                const alternateSource = await sheet
                    .locator('#ilaris-summon-item-sources-waffe option')
                    .evaluateAll((options) => {
                        const entries = options.map((option: any) => ({
                            name: option.value,
                            uuid: option.dataset.uuid,
                        }))
                        return entries.find((entry) => entry.name && entry.name !== 'Armalion')
                    })
                expect(alternateSource).toBeTruthy()

                // Keep the original tutorial screenshot centered on the unmodified example.
                await editor.screenshot({ path: testInfo.outputPath(example.output) })

                await sourceInput.fill(alternateSource!.name)
                await sourceInput.press('Tab')
                await expect
                    .poll(() =>
                        page.evaluate(
                            ({ id }) => {
                                const preEffect = Object.values(
                                    game.items.get(id)?.system?.preEffects ?? {},
                                ).find((entry: any) => entry?.summonItem)
                                return {
                                    sourceUuid: (preEffect as any)?.summonItem?.sourceUuid,
                                    sourceName: (preEffect as any)?.summonItem?.sourceName,
                                }
                            },
                            { id: fixture.id },
                        ),
                    )
                    .toEqual({
                        sourceUuid: alternateSource!.uuid,
                        sourceName: alternateSource!.name,
                    })

                await page.evaluate((id) => game.items.get(id)?.sheet?.close(), fixture.id)
                const reopenedSheet = await openItemSheet(page, fixture.name)
                const reopenedEditor = reopenedSheet.locator(example.editor)
                const reopenedSummary = reopenedSheet
                    .locator('.pre-effect-card .pre-effect-accordion > summary')
                    .first()
                if (!(await reopenedEditor.isVisible())) await reopenedSummary.click()
                await expect(
                    reopenedEditor.locator('input[name$=".summonItem.sourceSelection"]'),
                ).toHaveValue(alternateSource!.name)
            } else {
                await editor.screenshot({ path: testInfo.outputPath(example.output) })
            }
        } finally {
            await page.evaluate(async (id) => {
                await game.items.get(id)?.delete()
            }, fixture.id)
        }
    }
})
