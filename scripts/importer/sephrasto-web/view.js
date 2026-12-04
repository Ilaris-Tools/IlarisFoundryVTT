/**
 * View models for the sephrasto.de dialogs. Pure functions over the plans
 * and summaries of `sync.js`; the Handlebars templates only print them.
 * Names from the manifest are untrusted and reach the page only through
 * Handlebars' escaping `{{ }}`.
 */
import { RULE_STATUS, STATUS, STATUS_LABELS, reasonLabel } from './diff.js'
import { splitOrdner } from './folders.js'
import { ART } from './manifest.js'
import { MESSAGES, PART_LABELS } from './texts.js'

export const LINK_NOTICES = Object.freeze({
    gruppe: 'Der Link wird in der Welt gespeichert und ist für alle Spielerinnen und Spieler dieser Welt sichtbar. Er gewährt nur lesenden Zugriff auf die Gruppe und kann auf sephrasto.de jederzeit widerrufen werden.',
    selbst: 'Die Adresse wird am Charakter gespeichert und ist für alle in dieser Welt sichtbar. Sie gewährt nur lesenden Zugriff auf diesen Charakter und kann auf sephrasto.de jederzeit widerrufen werden.',
})

function counted(count, singular, plural) {
    return `${count} ${count === 1 ? singular : plural}`
}

function ruleSetLabel(ruleSet) {
    return ruleSet.version ? `${ruleSet.name} (Version ${ruleSet.version})` : ruleSet.name
}

function ruleSetStatus(ruleSet) {
    if (ruleSet.status === RULE_STATUS.NEU) {
        return ruleSet.basis ? 'Grundregeln, werden nicht importiert' : 'neu'
    }
    if (ruleSet.status === RULE_STATUS.VERSION) {
        return `Version ${ruleSet.alteVersion ?? '?'} → ${ruleSet.version ?? '?'}`
    }
    if (ruleSet.status === RULE_STATUS.UNVOLLSTAENDIG) {
        return 'unvollständig, wird erneut importiert'
    }
    return 'vorhanden'
}

const isCreature = (charakter) => charakter?.art === ART.KREATUR

function reasonLabels(gruende, charakter) {
    return gruende.map((reason) => reasonLabel(reason, charakter?.art)).join(', ')
}

function statusDetail(row) {
    if (row.status === STATUS.AKTUALISIERT) return reasonLabels(row.gruende, row.charakter)
    if (row.status === STATUS.VERKNUEPFEN) {
        return row.grund === 'selbst'
            ? `vorhandener Akteur „${row.actorName}“ mit eigenem Link`
            : `vorhandener Akteur „${row.actorName}“ im Ordner`
    }
    if (row.status === STATUS.NEU && row.charakter.regelwerk.ref !== null) {
        return `Regelwerk ${row.charakter.regelwerk.name}`
    }
    return ''
}

/** What the status column adds to the status; a creature is marked as one. */
function rowDetail(row) {
    const detail = statusDetail(row)
    if (!isCreature(row.charakter)) return detail
    return detail ? `Kreatur · ${detail}` : 'Kreatur'
}

const CREATURE_PARTS_HINT =
    'Für Kreaturen gelten nur „Werte und Fähigkeiten“ sowie „Portrait und Token“; in Foundry hinzugefügte Einträge einer Kreatur bleiben erhalten.'

function partOptions(parts, { canUpload = true, keys = Object.keys(PART_LABELS) } = {}) {
    return keys.map((key) => {
        const locked = key === 'bilder' && !canUpload
        return {
            key,
            label: PART_LABELS[key],
            checked: !!parts[key] && !locked,
            disabled: locked,
            hint: locked ? MESSAGES.noUploadPermission : '',
        }
    })
}

/**
 * Data for the group import and update dialog.
 * @param {Object} plan - From `prepareGroupImport` or `prepareGroupUpdate`
 * @returns {Object}
 */
export function buildGroupView(plan) {
    const isImport = !plan.folder
    const baseRules = plan.ruleSets.find((ruleSet) => ruleSet.basis)
    const houseRuleCount = plan.ruleSets.filter((ruleSet) => !ruleSet.basis).length
    const creatureCount = plan.manifest.charaktere.filter(isCreature).length
    const characterCount = plan.manifest.charaktere.length - creatureCount
    return {
        isImport,
        gruppe: plan.manifest.gruppe,
        folderName: plan.folder?.name ?? plan.manifest.gruppe,
        contents: [
            counted(characterCount, 'Charakter', 'Charaktere'),
            ...(creatureCount > 0 ? [counted(creatureCount, 'Kreatur', 'Kreaturen')] : []),
            ...(houseRuleCount > 0
                ? [counted(houseRuleCount, 'Hausregelwerk', 'Hausregelwerke')]
                : []),
        ].join(', '),
        ruleSets: plan.ruleSets.map((ruleSet) => ({
            label: ruleSetLabel(ruleSet),
            status: ruleSetStatus(ruleSet),
        })),
        offerBaseRules: !!baseRules && baseRules.status !== RULE_STATUS.AKTUELL,
        rowsLabel: creatureCount > 0 ? 'Charaktere und Kreaturen' : 'Charaktere',
        rows: plan.rows.map((row) => ({
            key: row.key,
            name: row.charakter?.name ?? row.actorName,
            ordner: splitOrdner(row.charakter?.ordner).join(' / '),
            status: row.status,
            statusLabel: STATUS_LABELS[row.status],
            detail: rowDetail(row),
            selectable: row.selectable,
            checked: row.selected,
        })),
        parts: partOptions(plan.parts, { canUpload: plan.canUpload }),
        notice: isImport
            ? LINK_NOTICES.gruppe
            : plan.ersetzterLink
              ? MESSAGES.linkReplacedPreview
              : '',
        partsHint:
            (isImport
                ? 'Neue Charaktere werden vollständig angelegt. Die Auswahl gilt für bereits vorhandene Charaktere und wird für spätere Aktualisierungen gemerkt.'
                : 'Die Auswahl wird für diese Gruppe gemerkt. Wunden, Erschöpfung und aktuelle Energie bleiben immer erhalten.') +
            (creatureCount > 0 ? ` ${CREATURE_PARTS_HINT}` : ''),
    }
}

/**
 * Data for the update dialog of one actor.
 * @param {Object} plan - From `prepareActorUpdate`
 * @returns {Object}
 */
export function buildActorView(plan) {
    const isGroup = plan.art === 'gruppe'
    const creature = isCreature(plan.charakter)
    let status =
        'Der Charakter wird von seinem XML-Download-Link geladen und wie bei der manuellen XML-Synchronisation übernommen.'
    if (isGroup) {
        status =
            plan.gruende.length > 0
                ? `Auf sephrasto.de geändert: ${reasonLabels(plan.gruende, plan.charakter)}.`
                : 'Auf sephrasto.de hat sich seit der letzten Aktualisierung nichts geändert.'
    }
    let keys = ['werte', 'ausruestung', 'notizen']
    if (creature) keys = ['werte', 'bilder']
    else if (isGroup) keys = Object.keys(PART_LABELS)
    return {
        name: plan.actor.name,
        isGroup,
        status,
        parts: partOptions(plan.parts, { canUpload: !!plan.canUpload, keys }),
        hint: creature
            ? 'Wunden, Erschöpfung, Schicksalspunkte, aktuelle Energie und in Foundry hinzugefügte Einträge bleiben erhalten.'
            : 'Wunden, Erschöpfung, Schicksalspunkte und aktuelle Energie bleiben erhalten.',
    }
}

function section(label, items) {
    return items.length > 0 ? [{ label, items }] : []
}

/**
 * Turn a run's summary into the sections of the summary dialog.
 * @param {Object} summary - From `sync.js`
 * @returns {{title: string, sections: Object[], notes: string[], errors: string[], empty: boolean}}
 */
export function formatSummary(summary) {
    const itemLists = (entries) =>
        entries.map((entry) => `${entry.name}: ${entry.items.join(', ')}`)
    const sections = [
        ...section(
            'Regelwerke',
            summary.regelwerke.map((entry) =>
                entry.status === 'fehler'
                    ? `${entry.name}: nicht importiert`
                    : `${entry.name}: ${entry.status}`,
            ),
        ),
        ...section('Neu angelegt', summary.erstellt),
        ...section('Aktualisiert', summary.aktualisiert),
        ...section('Verknüpft und aktualisiert', summary.verknuepft),
        ...section('Nicht in den Kompendien gefunden', itemLists(summary.nichtGefunden)),
        ...section('Pre-Effekte vom Ilaris-Standard übernommen', itemLists(summary.preEffekte)),
        ...section(
            'Bilder',
            summary.bilderHochgeladen > 0 ? [`${summary.bilderHochgeladen} hochgeladen`] : [],
        ),
        ...section('Eigenes Bild behalten', summary.bilderFremd),
        ...section('Ordnerpfad zu tief, Unterordner zusammengefasst', summary.ordnerGekuerzt),
        ...section('Von Hand verschoben, nicht umsortiert', summary.nichtVerschoben),
        ...section('Nicht mehr in der Gruppe (nicht gelöscht)', summary.entfernt),
        ...section('Nicht unterstützt', summary.nichtUnterstuetzt),
        ...section('Nicht synchronisiert', summary.ausstehend),
    ]
    const errors = summary.fehler.map((entry) => `${entry.name}: ${entry.message}`)
    return {
        title: summary.title,
        sections,
        notes: [...summary.hinweise],
        errors,
        empty: sections.length === 0 && errors.length === 0,
    }
}
