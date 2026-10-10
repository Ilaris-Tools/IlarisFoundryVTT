let NahkampfwaffeSheet
let FernkampfwaffeSheet
let WaffeBaseSheet

beforeAll(async () => {
    global.foundry.applications.sheets = {
        ItemSheetV2: class ItemSheetV2 {
            async _prepareContext() {
                return { document: this.document }
            }

            get isEditable() {
                return true
            }
        },
    }
    ;({ WaffeBaseSheet } = await import('../waffe.js'))
    ;({ NahkampfwaffeSheet } = await import('../nahkampfwaffe.js'))
    ;({ FernkampfwaffeSheet } = await import('../fernkampfwaffe.js'))
})

async function prepareWeapon(Sheet, { legacy = [], itemEffects = [], eigenschaften = [] } = {}) {
    global.CONFIG = { ILARIS: {} }
    const sheet = Object.create(Sheet.prototype)
    const actor = { isOwner: true, pack: null, misc: { speicherplatz_list: [] } }
    sheet.document = {
        actor,
        isOwner: true,
        system: { eigenschaften },
        flags: { ilaris: { weaponEnchantments: legacy } },
        effects: itemEffects,
        update: jest.fn(),
    }
    sheet.item = sheet.document
    sheet.actor = actor
    jest.spyOn(sheet, '_getAvailableEigenschaften').mockResolvedValue([])
    return { sheet, context: await sheet._prepareContext({}) }
}

describe('melee and ranged weapon effect presentation', () => {
    test.each(['melee', 'ranged'])(
        '%s keeps legacy and Item-owned enchantments available in the same context',
        async (kind) => {
            const Sheet = kind === 'melee' ? NahkampfwaffeSheet : FernkampfwaffeSheet
            const legacy = [
                {
                    applicationId: 'legacy',
                    source: { spellName: 'Alte Bindung' },
                    magisch: true,
                    lifecycle: { type: 'persistent' },
                },
            ]
            const itemEffects = [
                {
                    id: 'effect',
                    flags: {
                        ilaris: {
                            applicationId: 'item-effect',
                            itemEffectKind: 'override',
                            spellName: 'Neue Bindung',
                        },
                    },
                    system: { ilarisTiming: { durationType: 'infinite' } },
                },
            ]
            const { context } = await prepareWeapon(Sheet, { legacy, itemEffects })

            expect(context.weaponEnchantments).toEqual([
                expect.objectContaining({ sourceLabel: 'Alte Bindung', persistent: true }),
            ])
            expect(context.itemEffectApplications).toEqual([
                expect.objectContaining({ sourceLabel: 'Neue Bindung' }),
            ])
            expect(context.displayEigenschaften).toEqual([])
        },
    )

    test.each([
        ['empty', [], [], 0, 0],
        ['legacy only', [{ applicationId: 'old', source: { spellName: 'Alt' } }], [], 1, 0],
        [
            'Item only',
            [],
            [
                {
                    flags: {
                        ilaris: {
                            applicationId: 'new',
                            itemEffectKind: 'override',
                            spellName: 'Neu',
                        },
                    },
                },
            ],
            0,
            1,
        ],
    ])(
        '%s enchantment source stays distinct',
        async (_name, legacy, itemEffects, oldCount, newCount) => {
            const { context } = await prepareWeapon(NahkampfwaffeSheet, { legacy, itemEffects })
            expect(context.weaponEnchantments).toHaveLength(oldCount)
            expect(context.itemEffectApplications).toHaveLength(newCount)
        },
    )

    test.each(['melee', 'ranged'])(
        '%s exposes migration only to an editor and retains an empty property list',
        async (kind) => {
            const Sheet = kind === 'melee' ? NahkampfwaffeSheet : FernkampfwaffeSheet
            const authorized = await prepareWeapon(Sheet, { eigenschaften: { stumpf: true } })
            expect(authorized.context.canMigrateEigenschaften).toBe(true)
            expect(authorized.context.displayEigenschaften).toEqual([])
            expect(authorized.sheet.document.system.eigenschaften).toEqual({ stumpf: true })

            authorized.sheet.document.isOwner = false
            const unauthorized = await authorized.sheet._prepareContext({})
            expect(unauthorized.canMigrateEigenschaften).toBe(false)
        },
    )

    test('migration action refuses an unauthorized sheet before confirmation', async () => {
        const { sheet } = await prepareWeapon(NahkampfwaffeSheet, {
            eigenschaften: { stumpf: true },
        })
        sheet.document.isOwner = false
        const confirm = jest.fn().mockResolvedValue(true)
        global.foundry.applications.api.DialogV2.confirm = confirm

        await WaffeBaseSheet.DEFAULT_OPTIONS.actions.migrateEigenschaften.call(
            sheet,
            {},
            {
                disabled: false,
            },
        )

        expect(confirm).not.toHaveBeenCalled()
        expect(sheet.document.update).not.toHaveBeenCalled()
    })

    test('cancelling the migration confirmation leaves legacy data untouched', async () => {
        const { sheet } = await prepareWeapon(NahkampfwaffeSheet, {
            eigenschaften: { stumpf: true },
        })
        const confirm = jest.fn().mockResolvedValue(false)
        global.foundry.applications.api.DialogV2.confirm = confirm

        await WaffeBaseSheet.DEFAULT_OPTIONS.actions.migrateEigenschaften.call(
            sheet,
            {},
            {
                disabled: false,
            },
        )

        expect(confirm).toHaveBeenCalledWith(
            expect.objectContaining({
                content: expect.stringContaining('einmalig'),
            }),
        )
        expect(sheet.document.update).not.toHaveBeenCalled()
        expect(sheet.document.system.eigenschaften).toEqual({ stumpf: true })
    })

    test('world Item owner can see migration without an owning Actor', async () => {
        const { sheet } = await prepareWeapon(NahkampfwaffeSheet, {
            eigenschaften: { stumpf: true },
        })
        sheet.document.actor = null
        sheet.actor = null
        sheet.document.isOwner = true

        const context = await sheet._prepareContext({})
        expect(context.canMigrateEigenschaften).toBe(true)
    })

    test('GM can see migration on an editable Item without ownership', async () => {
        const { sheet } = await prepareWeapon(FernkampfwaffeSheet, {
            eigenschaften: { stumpf: true },
        })
        sheet.document.isOwner = false
        global.game.user = { isGM: true }

        const context = await sheet._prepareContext({})
        expect(context.canMigrateEigenschaften).toBe(true)
        global.game.user = undefined
    })
})
