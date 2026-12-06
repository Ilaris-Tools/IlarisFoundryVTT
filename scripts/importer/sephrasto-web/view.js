/**
 * View models for the sephrasto.de dialogs. Pure functions over the plans
 * and summaries of `sync.js`; the Handlebars templates only print them.
 * Names from the manifest are untrusted and reach the page only through
 * Handlebars' escaping `{{ }}`.
 */
import { RULE_STATUS, STATUS, STATUS_LABELS, reasonLabel } from './diff.js'
import { splitOrdner } from './folders.js'
import { ART } from './manifest.js'
import { FORCE_IMAGES, MESSAGES, PART_LABELS, normalizeParts } from './texts.js'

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
    if (ruleSet.status === RULE_STATUS.NEU) return 'neu'
    if (ruleSet.status === RULE_STATUS.VERSION) {
        return `Version ${ruleSet.alteVersion ?? '?'} → ${ruleSet.version ?? '?'}`
    }
    if (ruleSet.status === RULE_STATUS.UNVOLLSTAENDIG) {
        return 'unvollständig, wird erneut importiert'
    }
    // The world keeps the newer version; this group cannot repair it.
    if (ruleSet.unvollstaendig) {
        const version = ruleSet.alteVersion ?? '?'
        return `Version ${version} vorhanden, aber unvollständig; eine Gruppe mit Version ${version} importiert sie erneut`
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

const CREATURE_PART_KEYS = ['werte', 'bilder']

function partOptions(parts, { canUpload = true, keys = Object.keys(PART_LABELS) } = {}) {
    return keys.map((key) => {
        const locked = key === 'bilder' && !canUpload
        const checked = !!parts[key] && !locked
        const option = {
            key,
            label: PART_LABELS[key],
            checked,
            disabled: locked,
            hint: locked ? MESSAGES.noUploadPermission : '',
        }
        if (key === 'bilder') {
            // Belongs to the image part: there is nothing to force without it.
            option.sub = {
                ...FORCE_IMAGES,
                checked: checked && !!parts[FORCE_IMAGES.key],
                disabled: !checked,
            }
        }
        return option
    })
}

/**
 * A selection in words, for tooltips and hints.
 * @param {Object} parts - Parts object
 * @param {string[]} [keys] - The parts that apply to the actor
 * @returns {string}
 */
export function describeParts(parts, keys = Object.keys(PART_LABELS)) {
    const names = keys
        .filter((key) => parts?.[key])
        .map((key) =>
            key === 'bilder' && parts[FORCE_IMAGES.key]
                ? `${PART_LABELS[key]} (${FORCE_IMAGES.label})`
                : PART_LABELS[key],
        )
    return names.length > 0 ? names.join(', ') : 'nichts'
}

const partKeysOf = (creature) => (creature ? CREATURE_PART_KEYS : Object.keys(PART_LABELS))

/**
 * The control of a row that shows whether its actor follows the group or its
 * own selection. Only an actor that is linked already has one. The tooltip
 * holds fixed words only: Foundry shows tooltips as HTML.
 */
function rowSelection(row, standard) {
    const linked = row.status === STATUS.AKTUALISIERT || row.status === STATUS.UNVERAENDERT
    if (!linked || !row.actorId) return null
    if (!row.auswahl) {
        return {
            actorId: row.actorId,
            own: false,
            label: 'Standard der Gruppe',
            tooltip: 'Standard der Gruppe. Klicken, um eine eigene Auswahl festzulegen.',
        }
    }
    const parts = normalizeParts(row.auswahl, standard)
    return {
        actorId: row.actorId,
        own: true,
        label: 'Eigene Auswahl',
        tooltip: `Eigene Auswahl: ${describeParts(parts, partKeysOf(isCreature(row.charakter)))}. Klicken zum Ändern.`,
    }
}

/**
 * Data for the group import and update dialog.
 * @param {Object} plan - From `prepareGroupImport` or `prepareGroupUpdate`
 * @returns {Object}
 */
export function buildGroupView(plan) {
    const isImport = !plan.folder
    const houseRuleCount = plan.ruleSets.length
    const creatureCount = plan.manifest.charaktere.filter(isCreature).length
    const characterCount = plan.manifest.charaktere.length - creatureCount
    const rows = plan.rows.map((row) => ({
        key: row.key,
        name: row.charakter?.name ?? row.actorName,
        ordner: splitOrdner(row.charakter?.ordner).join(' / '),
        status: row.status,
        statusLabel: STATUS_LABELS[row.status],
        detail: rowDetail(row),
        selectable: row.selectable,
        checked: row.selected,
        // A match by name is a guess: "select all" leaves the row to the user.
        einzeln: row.status === STATUS.VERKNUEPFEN,
        auswahl: rowSelection(row, plan.parts),
    }))
    const hasSelections = rows.some((row) => row.auswahl)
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
        rowsLabel: creatureCount > 0 ? 'Charaktere und Kreaturen' : 'Charaktere',
        rows,
        hasSelectable: plan.rows.some((row) => row.selectable),
        hasSelections,
        parts: partOptions(plan.parts, { canUpload: plan.canUpload }),
        partsLegend: 'Was wird übernommen? (Standard der Gruppe)',
        notice: isImport
            ? LINK_NOTICES.gruppe
            : plan.ersetzterLink
              ? MESSAGES.linkReplacedPreview
              : '',
        partsHint:
            (isImport
                ? 'Neue Charaktere werden vollständig angelegt. Die Auswahl gilt für bereits vorhandene Charaktere und wird für spätere Aktualisierungen gemerkt.'
                : 'Die Auswahl wird für diese Gruppe gemerkt. Wunden, Erschöpfung und aktuelle Energie bleiben immer erhalten.') +
            (hasSelections
                ? ' Einträge mit eigener Auswahl (hervorgehobenes Symbol in der Liste) folgen ihrer Auswahl; ein Klick auf das Symbol ändert sie.'
                : '') +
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
    if (isGroup) keys = partKeysOf(creature)
    const thisOne = creature ? 'diese Kreatur' : 'diesen Charakter'
    return {
        name: plan.actor.name,
        isGroup,
        status,
        parts: partOptions(plan.parts, { canUpload: !!plan.canUpload, keys }),
        merken: {
            checked: !!plan.eigeneAuswahl,
            label: `Für ${thisOne} merken`,
            hint: isGroup
                ? `Ohne Haken gilt für ${thisOne} der Standard der Gruppe.`
                : 'Ohne Haken gilt beim nächsten Mal wieder die Vorgabe.',
        },
        hint: creature
            ? 'Wunden, Erschöpfung, Schicksalspunkte, aktuelle Energie und in Foundry hinzugefügte Einträge bleiben erhalten.'
            : 'Wunden, Erschöpfung, Schicksalspunkte und aktuelle Energie bleiben erhalten.',
    }
}

/**
 * Data for the dialog that sets the selection of one group-linked actor
 * without updating it.
 * @param {Actor} actor
 * @param {{standard: Object, own: Object|null}} state - From `selectionState`
 * @returns {Object}
 */
export function buildSelectionView(actor, { standard, own }) {
    const creature = actor.type === 'kreatur'
    const keys = partKeysOf(creature)
    return {
        name: actor.name,
        own: !!own,
        ownLabel: `Eigene Auswahl für ${creature ? 'diese Kreatur' : 'diesen Charakter'}`,
        standardText: `Standard der Gruppe: ${describeParts(standard, keys)}.`,
        parts: partOptions(own ?? standard, { keys }),
        hint: 'Die Auswahl gilt, wann immer dieser Akteur aktualisiert wird: durch die Spielleitung mit der Gruppe oder durch seine Besitzer.',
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
        ...section(
            'Automatisierung (Pre-Effekte und mehr) vom Ilaris-Standard übernommen',
            itemLists(summary.preEffekte),
        ),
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
