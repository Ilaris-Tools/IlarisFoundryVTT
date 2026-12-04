import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import prettier from 'prettier'

const root = process.cwd()
const changeName = 'author-feasible-spell-liturgy-pre-effects'
const activeChange = join(root, 'openspec', 'changes', changeName)
const archiveDirectory = join(root, 'openspec', 'changes', 'archive')
const activeLedger = join(activeChange, 'coverage-ledger.md')
const archivedChanges = readdirSync(archiveDirectory)
    .filter((name) => name.endsWith(`-${changeName}`))
    .sort()
const archivedLedger = archivedChanges.length
    ? join(archiveDirectory, archivedChanges.at(-1), 'coverage-ledger.md')
    : null

function readLedger() {
    let content
    try {
        content = readFileSync(activeLedger, 'utf8')
    } catch (error) {
        if (error.code !== 'ENOENT' || !archivedLedger) throw error
        content = readFileSync(archivedLedger, 'utf8')
    }

    return content
        .split(/\r?\n/)
        .filter((line) => /^\|\s*(?:Spell|Liturgy)\s*\|/.test(line))
        .map((line) => {
            const cells = line
                .split(/(?<!\\)\|/)
                .slice(1, -1)
                .map((cell) => cell.trim())
            if (cells.length !== 13) throw new Error(`Ungültige Ledger-Zeile: ${line}`)
            return {
                pack: cells[0],
                id: cells[1],
                name: cells[2],
                sourceFile: cells[6].replace(/^`|`$/g, ''),
                decision: cells[8],
            }
        })
}

const labels = {
    complete: 'Vollständig',
    'verified-existing': 'Bereits umgesetzt und geprüft',
    'bounded-partial': 'Teilweise',
    'marker-only': 'Nur Marker',
    'manual-only': 'Manuell',
    'deferred-after-review': 'Zurückgestellt',
    excluded: 'Neue Logik nötig',
    'no-effect': 'Ohne zusätzlichen Effekt',
}

const completeDescriptions = {
    Attributo:
        'Acht wählbare Attribute: +2 auf die Attributsprobe und +1 auf zugehörige Fertigkeitsproben; Mächtige Magie skaliert beide Boni.',
    'Attributo (Tiergeist)':
        'Acht wählbare Attribute: +2 auf die Attributsprobe und +1 auf zugehörige Fertigkeitsproben; Mächtige Magie skaliert beide Boni.',
    'Blitz dich find':
        'Alle Proben des Ziels −2, je Mächtige-Stufe weitere −1, für vier eigene Initiativephasen; Blindheit ist als Effekt benannt.',
    'Corpofrigo Kälteschock':
        'Geschwindigkeit und bewegungsbezogene Athletikproben erhalten den vorgesehenen Malus samt Mächtige-Skalierung.',
    Hexenkrallen: 'Eine Handwaffe mit 2W6 Schaden und Mächtige-Skalierung wird beschworen.',
    'Hexenkrallen (Tiergeist)':
        'Eine Handwaffe mit 2W6 Schaden und Mächtige-Skalierung wird beschworen.',
    Krähenruf: 'Der Krähenschwarm wird mit skalierender WS, AT und TP beschworen.',
    'Krähenruf (Tiergeist)': 'Der Krähenschwarm wird mit skalierender WS, AT und TP beschworen.',
    Krötenkuss:
        'Überreden und Rhetorik −4, Betören −8; Mächtige Magie verstärkt beide Mali für die Wirkungsdauer.',
    'Tanz des Ungehorsams': 'MR +4 mit Mächtige-Skalierung für die Wirkungsdauer.',
    "Entzug von Nandus' Gaben":
        'KL und IN −4 sowie Fertigkeitsproben mit KL oder IN −2 samt Mächtige-Skalierung; sichtbarer Zielmarker.',
    'Innere Ruhe': 'Selbstbeherrschung +4 mit Mächtige-Skalierung für die Wirkungsdauer.',
    Mondsilberzunge: 'Überreden +4 mit Mächtige-Skalierung für die Wirkungsdauer.',
    'Rahjas Wohlgefallen':
        'Menschenkenntnis und Betören +4 mit Mächtige-Skalierung für die Wirkungsdauer.',
    'Rondras wundersame Rüstung': 'RS +2 für eine Stunde, je zwei Mächtige-Stufen zusätzlich +1.',
    'Segen der Heiligen Ardare': 'Das Armalion-Schwert wird mit seinen Werten beschworen.',
    Weisheitssegen: 'KL-Attributsproben +4 und KL-basierte Fertigkeitsproben +2 für eine Stunde.',
}

function escapeMarkdown(value) {
    return value.replace(/\\/g, '\\\\').replace(/\*/g, '\\*').replace(/`/g, '\\`')
}

function descriptionFor(row, source) {
    if (row.decision === 'bounded-partial' || row.decision === 'marker-only') {
        const parts = (source.system.text ?? '').split('Automatisierung:')
        if (parts.length !== 2 || !parts[1].trim()) {
            throw new Error(`Deutscher Automatisierungshinweis fehlt: ${row.pack}:${row.id}`)
        }
        return parts[1].replace(/\s+/g, ' ').trim()
    }
    if (row.decision === 'complete' || row.decision === 'verified-existing') {
        const description = completeDescriptions[row.name]
        if (!description) throw new Error(`Vollständige Beschreibung fehlt: ${row.pack}:${row.id}`)
        return description
    }
    if (row.decision === 'manual-only') {
        return 'Keine Pre-Effect-Automatisierung; die erzählerische oder einmalige Wirkung bleibt am Spieltisch.'
    }
    if (row.decision === 'deferred-after-review') {
        return 'Keine Pre-Effect-Automatisierung; die Regelwirkung bleibt vorerst manuell.'
    }
    if (row.decision === 'excluded') {
        return 'Keine Pre-Effect-Automatisierung; für die Regelwirkung fehlt neue Laufzeitlogik.'
    }
    if (row.decision === 'no-effect') {
        return 'Kein zusätzlicher Effekt oder Marker in dieser Beta vorgesehen.'
    }
    throw new Error(`Unbekannte Entscheidung: ${row.decision}`)
}

const rows = readLedger()
if (rows.length !== 814) throw new Error(`Erwartet: 814 Quellen; gefunden: ${rows.length}`)
const keys = rows.map((row) => `${row.pack}:${row.id}`)
if (new Set(keys).size !== rows.length) throw new Error('Doppelte Pack/ID im Ledger')

const collator = new Intl.Collator('de', { sensitivity: 'base' })
const entries = rows.map((row) => {
    const source = JSON.parse(readFileSync(join(root, row.sourceFile), 'utf8'))
    if (source._id !== row.id || source.name !== row.name) {
        throw new Error(`Quelldaten stimmen nicht mit dem Ledger überein: ${row.pack}:${row.id}`)
    }
    return { ...row, description: descriptionFor(row, source) }
})

const counts = Object.fromEntries(Object.keys(labels).map((decision) => [decision, 0]))
for (const entry of entries) counts[entry.decision]++
const withoutAutomation =
    counts['manual-only'] + counts['deferred-after-review'] + counts.excluded + counts['no-effect']

const lines = [
    '# Pre-Effect-Beta: Zauber und Liturgien',
    '',
    '<!-- Erstellt mit: node utils/generate-pre-effect-beta-coverage.mjs. Grundlage: OpenSpec-Coverage-Ledger und die mitgelieferten Quell-Items. -->',
    '',
    '> Stand: 14. Oktober 2026. Diese Liste beschreibt die mitgelieferten Kompendiumseinträge dieses Beta-Branches. Zaubertricks sind nicht enthalten. Jede Variante zählt als eigener Eintrag.',
    '',
    `Die Beta prüft und beschreibt **${entries.length}** Zauber und Liturgien. **${counts.complete}** Einträge sind vollständig abgedeckt, **${counts['verified-existing']}** vorhandene Wirkungen wurden geprüft, **${counts['bounded-partial']}** sind teilweise umgesetzt und **${counts['marker-only']}** setzen nur einen Marker. Die übrigen **${withoutAutomation}** Einträge haben keine zusätzliche Pre-Effect-Automatisierung. Die Liste unten nennt für jeden Eintrag den tatsächlichen Stand; „teilweise“ bedeutet ausdrücklich nicht, dass die gesamte Regel automatisch abgewickelt wird.`,
    '',
    'Der Status beschreibt die **Wirkung nach der Zauber- oder Liturgieprobe**. Eine normale Probe und ihre Kosten können auch bei „Manuell“ oder „Zurückgestellt“ im System abgewickelt werden; die anschließende Regelwirkung übernimmt dann die Runde.',
    '',
    'Eine kurze Einführung mit Bildern steht im [bebilderten Beta-Leitfaden](pre-effect-beta-guide.md).',
    '',
    '## Was die Angaben bedeuten',
    '',
    `- **Vollständig (${counts.complete}):** Die geprüfte mechanische Regelwirkung ist umgesetzt.`,
    `- **Bereits umgesetzt und geprüft (${counts['verified-existing']}):** Ein vorhandener Effekt wurde gegen die Regel geprüft und beibehalten.`,
    `- **Teilweise (${counts['bounded-partial']}):** Nur die unter „Automatisierung“ genannte Wirkung läuft in Foundry; der dort genannte Rest bleibt manuell.`,
    `- **Nur Marker (${counts['marker-only']}):** Foundry zeigt Ziel oder Fläche und gegebenenfalls die Dauer. Entscheidungen und erzählerische Folgen übernimmt die Runde.`,
    `- **Manuell (${counts['manual-only']}):** Die erzählerische oder einmalige Wirkung wird am Spieltisch abgewickelt.`,
    `- **Zurückgestellt (${counts['deferred-after-review']}):** Die geprüfte Regel lässt sich mit der aktuellen Beta nicht verlässlich abbilden.`,
    `- **Neue Logik nötig (${counts.excluded}):** Die Kernregel erfordert zusätzliche Laufzeitlogik; der Eintrag wurde in diesem Durchgang nicht verändert.`,
    `- **Ohne zusätzlichen Effekt (${counts['no-effect']}):** Für diesen Eintrag ist kein sinnvoller Pre-Effect oder Marker vorgesehen.`,
    '',
    '## Hausregeln und bestehende Charaktere',
    '',
    'Diese Einstufung gilt für die **mitgelieferten** Zauber und Liturgien. Ein gleichnamiger Zauber aus einem Hausregel-Kompendium übernimmt die Automatisierung nicht allein durch seinen Namen. Entscheidend ist die Effektkonfiguration des Items, das der Charakter tatsächlich verwendet. Eigene Varianten können die vorhandenen Pre-Effects übernehmen und anpassen; abweichende Regeln müssen dabei erneut geprüft werden.',
    '',
    'Bereits auf Charakteren liegende Items erhalten geänderte Kompendiumsdaten nicht automatisch. Die Aktion **Charakter mit Kompendium synchronisieren** übernimmt Regeltext und Automatisierungsfelder für Zauber, Liturgien und Anrufungen aus ihrem eindeutig zugeordneten Kompendium, während die am Charakter gewählte Fertigkeit, PW und Gruppe erhalten bleiben. Bei mehreren gleichnamigen Einträgen ohne erkennbare Herkunft wird kein Kompendium stillschweigend ausgewählt; importiere das gewünschte Item dann gezielt neu. Der XML-Regelimport erzeugt für Hausregel-Zauber und -Liturgien keine Pre-Effects. Beim Aktualisieren vorhandener Kompendiumseinträge bewahrt er jedoch Foundry-Automatisierung und den Abschnitt **Automatisierung:** im Itemtext. Bei teilweise umgesetzten Einträgen steht dort weiterhin die genaue Grenze.',
    '',
    'Zeitlich laufende Effekte und beständige Zonen orientieren sich am Foundry-Encounter. Außerhalb eines Encounters muss die Runde Dauer und Ende selbst verfolgen. Ein Marker erzwingt weder Bewegung noch Handlungssperren oder erzählerische Entscheidungen.',
    '',
    '## Vollständige Liste',
    '',
    'Die Einträge sind nach Name sortiert. Die Angabe hinter dem Status ist bei **Teilweise** und **Nur Marker** der deutsche `Automatisierung:`-Text aus dem mitgelieferten Item.',
    '',
]

for (const [pack, heading] of [
    ['Spell', 'Zauber'],
    ['Liturgy', 'Liturgien und Mirakel'],
]) {
    const packEntries = entries
        .filter((entry) => entry.pack === pack)
        .sort((a, b) => collator.compare(a.name, b.name))
    lines.push(`### ${heading} (${packEntries.length})`, '')
    for (const entry of packEntries) {
        lines.push(
            `- **${escapeMarkdown(entry.name)}** — **${labels[entry.decision]}:** ${escapeMarkdown(entry.description)}`,
        )
    }
    lines.push('')
}

const outputPath = join(root, 'docs', 'pre-effect-beta.md')
const output = await prettier.format(`${lines.join('\n')}\n`, { filepath: outputPath })
const registryPath = join(root, 'assets', 'data', 'pre-effect-beta-coverage.json')
const packNames = {
    Spell: 'zauberspruche-und-rituale',
    Liturgy: 'liturgien-und-mirakel',
}
const registry = Object.fromEntries(
    entries
        .map((entry) => [
            `Compendium.Ilaris.${packNames[entry.pack]}.Item.${entry.id}`,
            {
                decision: entry.decision,
                label: labels[entry.decision],
                description: entry.description,
            },
        ])
        .sort(([first], [second]) => first.localeCompare(second, 'en')),
)
const registryOutput = `${JSON.stringify(registry, null, 2)}\n`
if (process.argv.includes('--check')) {
    if (readFileSync(outputPath, 'utf8') !== output) {
        throw new Error('Die öffentliche Pre-Effect-Beta-Liste ist nicht aktuell.')
    }
    if (readFileSync(registryPath, 'utf8') !== registryOutput) {
        throw new Error('Die Beta-Kennzeichnungen im Spiel sind nicht aktuell.')
    }
    process.stdout.write('Pre-Effect-Beta-Liste und Kennzeichnungen sind aktuell (814 Einträge).\n')
} else {
    writeFileSync(outputPath, output)
    mkdirSync(join(root, 'assets', 'data'), { recursive: true })
    writeFileSync(registryPath, registryOutput)
    process.stdout.write(
        'Pre-Effect-Beta-Liste und Kennzeichnungen mit 814 Einträgen aktualisiert.\n',
    )
}
