/** Prepare the dedicated, disposable showcase world. This does not cast or roll. */
import { expect, test } from '@playwright/test'

const worldId = 'ilaris-showcase-story'
const owner = 'e2e-showcase-story'

function required(name: string): string {
    const value = process.env[name]
    if (!value) throw new Error(`${name} must be a Foundry-accessible asset path`)
    return value
}

test('prepare isolated showcase scene', async ({ page }) => {
    const assets = {
        background: required('SHOWCASE_BACKGROUND'),
        caster: required('SHOWCASE_CASTER_PORTRAIT'),
        target: required('SHOWCASE_TARGET_PORTRAIT'),
    }
    const origin = new URL(process.env.E2E_FOUNDRY_URL ?? 'http://localhost:30152')
    if (!['localhost', '127.0.0.1'].includes(origin.hostname) || origin.port !== '30152')
        throw new Error('Showcase setup is restricted to the isolated local instance on port 30152')
    await page.goto(origin.toString())
    await page.waitForURL(/\/(join|game)/)
    if (page.url().includes('/join')) {
        const users = page.locator('select[name="userid"]')
        await users.selectOption({ label: process.env.E2E_FOUNDRY_USER ?? 'e2e-gm' })
        const password = page.locator('input[name="password"]')
        if ((await password.isVisible()) && process.env.E2E_FOUNDRY_PASSWORD)
            await password.fill(process.env.E2E_FOUNDRY_PASSWORD)
        await page.getByRole('button', { name: /join game session/i }).click()
    }
    await page.waitForURL(/\/game/, { timeout: 60000 })
    await page.waitForFunction(() => typeof game !== 'undefined' && game.ready)
    const result = await page.evaluate(
        async ({ assets, worldId, owner }) => {
            if (game.world.id !== worldId || !game.user.isGM)
                throw new Error(
                    'Wrong world or insufficient permissions; no documents were created',
                )
            const existing = [...game.actors.contents, ...game.scenes.contents].filter(
                (doc: any) => doc.flags?.Ilaris?.showcaseOwner === owner,
            )
            if (existing.length)
                throw new Error('Showcase documents already exist; use a fresh isolated world')
            // A baseline world can contain an old saved registry missing newer defaults.
            // This is a dedicated disposable world, so initialise its damage types explicitly.
            const { serializeDefaultDamageTypes } =
                await import('/systems/Ilaris/scripts/settings/damage-types.js')
            await game.settings.set('Ilaris', 'damageTypes', serializeDefaultDamageTypes())
            const original = game.actors.getName('HatAlles') as any
            const pack = game.packs.get('Ilaris.zauberspruche-und-rituale') as any
            const spells = await Promise.all([
                pack?.getDocument('AxZ1uUWFUlGIECDS'),
                pack?.getDocument('veNTD1rnQURhqGjs'),
            ])
            if (!original || spells.some((spell) => !spell))
                throw new Error('Showcase baseline missing')
            const flag = { Ilaris: { showcaseOwner: owner } }
            const created: any[] = []
            try {
                const makeActor = async (name: string, image: string, caster: boolean) => {
                    const data = original.toObject()
                    delete data._id
                    data.name = name
                    data.img = image
                    data.flags = flag
                    data.effects = []
                    data.system.abgeleitete.asp_stern = 100
                    data.items = data.items.filter(
                        (item: any) => !spells.some((spell: any) => spell.name === item.name),
                    )
                    if (caster) {
                        for (const spell of spells) {
                            const item = spell.toObject()
                            delete item._id
                            data.items.push(item)
                        }
                    }
                    const actor = await game.actors.documentClass.create(data)
                    created.push(actor)
                    return actor
                }
                const caster = await makeActor('Mira – Zauberin', assets.caster, true)
                const target = await makeActor('Ardo – Ziel', assets.target, false)
                const scene = await game.scenes.documentClass.create({
                    name: 'Vorführung – Zauberzonen',
                    width: 1920,
                    height: 1080,
                    grid: { type: 1, size: 100, distance: 1, units: 'Schritt' },
                    padding: 0,
                    flags: flag,
                })
                created.push(scene)
                // Foundry v14 stores background textures on scene Levels.
                const level = scene.levels.contents[0]
                if (!level) throw new Error('The showcase scene has no default level')
                await level.update({ 'background.src': assets.background })
                if (level.background.src !== assets.background)
                    throw new Error('The showcase level background was not saved')
                const tokens = await scene.createEmbeddedDocuments('Token', [
                    {
                        name: caster.name,
                        actorId: caster.id,
                        actorLink: true,
                        x: 500,
                        y: 500,
                        texture: { src: assets.caster },
                    },
                    {
                        name: target.name,
                        actorId: target.id,
                        actorLink: true,
                        x: 800,
                        y: 500,
                        texture: { src: assets.target },
                    },
                ])
                await scene.activate()
                return {
                    sceneId: scene.id,
                    actorIds: [caster.id, target.id],
                    tokenIds: tokens.map((token: any) => token.id),
                    spells: spells.map((spell: any) => spell.name),
                }
            } catch (error) {
                for (const document of created.reverse()) await document.delete()
                throw error
            }
        },
        { assets, worldId, owner },
    )
    expect(result.actorIds).toHaveLength(2)
    expect(result.tokenIds).toHaveLength(2)
    expect(result.spells).toEqual(['Tlalucs Odem Pestgestank', 'Pandämonium'])
    console.log('Showcase documents:', JSON.stringify(result))
})
