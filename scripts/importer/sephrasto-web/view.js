/**
 * View models for the sephrasto.de dialogs. Pure functions over the plans
 * and summaries of `sync.js`; the Handlebars templates only print them.
 * Names from the manifest are untrusted and reach the page only through
 * Handlebars' escaping `{{ }}`.
 */
import { REASON_LABELS, RULE_STATUS, STATUS, STATUS_LABELS } from './diff.js'
import { splitOrdner } from './folders.js'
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
    return 'vorhanden'
}

function rowDetail(row) {
    if (row.status === STATUS.AKTUALISIERT) {
        return row.gruende.map((reason) => REASON_LABELS[reason]).join(', ')
    }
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
    return {
        isImport,
        gruppe: plan.manifest.gruppe,
        folderName: plan.folder?.name ?? plan.manifest.gruppe,
        contents: [
            counted(plan.manifest.charaktere.length, 'Charakter', 'Charaktere'),
            ...(plan.manifest.kreaturen.length > 0
                ? [counted(plan.manifest.kreaturen.length, 'Kreatur', 'Kreaturen')]
                : []),
            ...(houseRuleCount > 0
                ? [counted(houseRuleCount, 'Hausregelwerk', 'Hausregelwerke')]
                : []),
        ].join(', '),
        ruleSets: plan.ruleSets.map((ruleSet) => ({
            label: ruleSetLabel(ruleSet),
            status: ruleSetStatus(ruleSet),
        })),
        offerBaseRules: !!baseRules && baseRules.status !== RULE_STATUS.AKTUELL,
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
        notice: isImport ? LINK_NOTICES.gruppe : '',
        partsHint: isImport
            ? 'Neue Charaktere werden vollständig angelegt. Die Auswahl gilt für bereits vorhandene Charaktere und wird für spätere Aktualisierungen gemerkt.'
            : 'Die Auswahl wird für diese Gruppe gemerkt. Wunden, Erschöpfung und aktuelle Energie bleiben immer erhalten.',
    }
}

/**
 * Data for the update dialog of one actor.
 * @param {Object} plan - From `prepareActorUpdate`
 * @returns {Object}
 */
export function buildActorView(plan) {
    const isGroup = plan.art === 'gruppe'
    let status =
        'Der Charakter wird von seinem XML-Download-Link geladen und wie bei der manuellen XML-Synchronisation übernommen.'
    if (isGroup) {
        status =
            plan.gruende.length > 0
                ? `Auf sephrasto.de geändert: ${plan.gruende.map((reason) => REASON_LABELS[reason]).join(', ')}.`
                : 'Auf sephrasto.de hat sich seit der letzten Aktualisierung nichts geändert.'
    }
    return {
        name: plan.actor.name,
        isGroup,
        status,
        parts: partOptions(plan.parts, {
            canUpload: !!plan.canUpload,
            keys: isGroup ? Object.keys(PART_LABELS) : ['werte', 'ausruestung', 'notizen'],
        }),
        hint: 'Wunden, Erschöpfung, Schicksalspunkte und aktuelle Energie bleiben erhalten.',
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
        ...section('Kreaturen (noch nicht unterstützt)', summary.kreaturen),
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
