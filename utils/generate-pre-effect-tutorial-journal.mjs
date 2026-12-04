import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { marked } from 'marked'

const journalPath = new URL(
    '../comp_packs/kurzuebersichten/_source/Zauber_Liturgien_Pre_Effects_Quick_Reference_preeffect001.json',
    import.meta.url,
)
const docs = new URL('../docs/', import.meta.url)
const tutorial = readFileSync(new URL('pre-effect-authoring-tutorials.md', docs), 'utf8')
const journal = JSON.parse(readFileSync(journalPath, 'utf8'))
const prefix = 'preeffectguide'
const tokens = marked.lexer(tutorial)
const exercises = []

for (const token of tokens) {
    if (token.type === 'heading' && token.depth === 2) {
        const match = /^Übung ([1-7]): /.exec(token.text)
        if (!match && exercises.length) break
        if (match) exercises.push({ number: Number(match[1]), title: token.text, tokens: [] })
        continue
    }
    exercises.at(-1)?.tokens.push(token)
}

if (exercises.map(({ number }) => number).join(',') !== '1,2,3,4,5,6,7') {
    throw new Error('Expected seven ordered tutorial exercises')
}

const pages = exercises.map(({ number, title, tokens: exerciseTokens }) => {
    const id = `${prefix}0${number}`
    const content = marked
        .parser(exerciseTokens)
        .replace(/<img src="([^"]+)" alt="([^"]+)">/g, (_image, source, alt) => {
            if (
                !/^assets\/pre-effect-tutorials\/(?:raw\/)?[\w-]+\.png$/.test(source) ||
                !existsSync(new URL(source, docs))
            ) {
                throw new Error(`Invalid or missing tutorial image: ${source}`)
            }
            return `<img src="systems/Ilaris/docs/${source}" alt="${alt}">`
        })
    if (!content.includes('<img src="systems/Ilaris/')) {
        throw new Error(`No local illustration on ${title}`)
    }
    return {
        _id: id,
        name: title,
        type: 'text',
        title: { show: true, level: 1 },
        text: { format: 1, content },
        video: { controls: true, volume: 0.5 },
        src: null,
        system: {},
        sort: number * 100000,
        ownership: { default: -1 },
        flags: {},
        _key: `!journal.pages!${journal._id}.${id}`,
    }
})

const [overview, ...references] = journal.pages.filter((page) => !page._id.startsWith(prefix))
references.forEach((page, index) => {
    page.sort = (index + pages.length + 1) * 100000
})
journal.pages = [overview, ...pages, ...references]
const output = JSON.stringify(journal)
if (process.argv.includes('--check')) {
    const saved = JSON.stringify(JSON.parse(readFileSync(journalPath, 'utf8')))
    if (saved !== output) throw new Error('Regenerate the illustrated Foundry journal')
} else {
    writeFileSync(journalPath, `${JSON.stringify(journal, null, 2)}\n`)
}
