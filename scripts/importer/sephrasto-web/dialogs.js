/**
 * Dialog flows of the sephrasto.de sync. Each flow fetches first, shows what
 * would happen, writes only after the user confirmed, and ends with exactly
 * one summary dialog.
 */
import { SephrastoSyncError } from './manifest.js'
import { wireSelectAll } from './select-all.js'
import {
    applyActorUpdate,
    applyGroupPlan,
    linkActor,
    prepareActorUpdate,
    prepareGroupImport,
    prepareGroupUpdate,
    unlinkActor,
    validateXmlLink,
} from './sync.js'
import { PART_LABELS } from './texts.js'
import { LINK_NOTICES, buildActorView, buildGroupView, formatSummary } from './view.js'

const TEMPLATE_PATH = 'systems/Ilaris/scripts/importer/sephrasto-web/templates'
const PROGRESS_ID = 'ilaris-import-progress'
const DIALOG_CLASS = 'ilaris-sephrasto-dialog'

const CANCEL_BUTTON = Object.freeze({
    action: 'cancel',
    icon: 'fas fa-times',
    label: 'Abbrechen',
})

function dialogs() {
    return foundry.applications.api.DialogV2
}

/**
 * Open one of the sync dialogs and wait for its answer. The class lets the
 * styles keep the buttons in view: the content scrolls, the footer does not.
 */
function waitForDialog(config) {
    return dialogs().wait({ ...config, classes: [DIALOG_CLASS, ...(config.classes ?? [])] })
}

function render(template, data) {
    return foundry.applications.handlebars.renderTemplate(`${TEMPLATE_PATH}/${template}.hbs`, data)
}

/**
 * A dialog resolves to the confirm button's value, to the action name of a
 * button without a callback, or to null when it is closed. Only a confirm
 * button returns an object.
 */
function confirmed(result) {
    return result && typeof result === 'object' ? result : null
}

/** The importer's loading overlay, with the text set as text (names are untrusted). */
function showProgress(message) {
    let overlay = document.getElementById(PROGRESS_ID)
    if (!overlay) {
        overlay = document.createElement('div')
        overlay.id = PROGRESS_ID
        overlay.setAttribute('role', 'status')
        const content = document.createElement('div')
        content.className = 'ilaris-import-progress-content'
        const spinner = document.createElement('i')
        spinner.className = 'fas fa-spinner fa-spin'
        content.append(spinner, document.createElement('span'))
        overlay.append(content)
        document.body.append(overlay)
    }
    overlay.querySelector('span').textContent = message
}

async function withProgress(message, task) {
    showProgress(message)
    try {
        return await task(showProgress)
    } finally {
        document.getElementById(PROGRESS_ID)?.remove()
    }
}

/**
 * Show a notification. Messages can contain names from sephrasto.de, so they
 * are always cleaned as untrusted input.
 */
function notify(type, message) {
    ui.notifications[type](message, { clean: true })
}

/** Show an error from a flow; unexpected errors also go to the console. */
function reportError(error) {
    if (!(error instanceof SephrastoSyncError)) console.error('sephrasto.de sync failed:', error)
    notify(
        'error',
        error instanceof SephrastoSyncError
            ? error.message
            : `Die Synchronisation mit sephrasto.de ist fehlgeschlagen: ${error?.message ?? error}`,
    )
}

function readParts(element) {
    const parts = {}
    for (const key of Object.keys(PART_LABELS)) {
        const input = element.querySelector(`input[name="part-${key}"]`)
        if (input) parts[key] = input.checked && !input.disabled
    }
    return parts
}

/**
 * Ask for a link. Returns the pasted text, or null when cancelled.
 * @param {Object} options - Title, texts, confirm label and a previous value/error
 */
async function promptLink({ title, confirmLabel, ...data }) {
    const content = await render('link-dialog', data)
    const result = await waitForDialog({
        window: { title },
        position: { width: 520 },
        content,
        buttons: [
            CANCEL_BUTTON,
            {
                action: 'confirm',
                icon: 'fas fa-check',
                label: confirmLabel,
                default: true,
                callback: (event, button, dialog) => ({
                    link: dialog.element.querySelector('input[name="link"]').value.trim(),
                }),
            },
        ],
        rejectClose: false,
    })
    return confirmed(result)?.link || null
}

/**
 * Ask for a link until it loads or the user cancels.
 * @param {Object} options - See `promptLink`
 * @param {string} progressText - Shown while the link loads
 * @param {Function} load - Receives the link; a `SephrastoSyncError` is shown in the dialog
 * @returns {Promise<*>} What `load` returned, or null when cancelled
 */
async function promptUntilLoaded(options, progressText, load) {
    let value = ''
    let error = ''
    for (;;) {
        value = await promptLink({ ...options, value, error })
        if (!value) return null
        try {
            return await withProgress(progressText, () => load(value))
        } catch (caught) {
            if (!(caught instanceof SephrastoSyncError)) throw caught
            error = caught.message
        }
    }
}

/** Show what a run did. */
export async function showSummary(summary) {
    const view = formatSummary(summary)
    const content = await render('summary-dialog', view)
    await waitForDialog({
        window: { title: view.title },
        position: { width: 520 },
        content,
        buttons: [{ action: 'ok', icon: 'fas fa-check', label: 'Schließen', default: true }],
        rejectClose: false,
    })
}

async function chooseGroupChanges(plan) {
    const view = buildGroupView(plan)
    const content = await render('group-dialog', view)
    const result = await waitForDialog({
        window: {
            title: view.isImport
                ? 'Gruppe von sephrasto.de importieren'
                : 'Von sephrasto.de aktualisieren',
        },
        position: { width: 640 },
        content,
        render: (event, dialog) => wireSelectAll(dialog.element),
        buttons: [
            CANCEL_BUTTON,
            {
                action: 'confirm',
                icon: 'fas fa-cloud-download-alt',
                label: view.isImport ? 'Importieren' : 'Aktualisieren',
                default: true,
                callback: (event, button, dialog) => {
                    const element = dialog.element
                    return {
                        selectedKeys: [
                            ...element.querySelectorAll('input[name="row"]:checked'),
                        ].map((input) => input.value),
                        parts: readParts(element),
                        folderName: element.querySelector('input[name="folderName"]')?.value,
                    }
                },
            },
        ],
        rejectClose: false,
    })
    return confirmed(result)
}

async function runGroupPlan(plan) {
    const choice = await chooseGroupChanges(plan)
    if (!choice) return
    const summary = await withProgress('Synchronisiere mit sephrasto.de…', (onProgress) =>
        applyGroupPlan(plan, { ...choice, onProgress }),
    )
    ui.actors?.render()
    await showSummary(summary)
}

/** Game master: paste a sync link, preview the group, import it. */
export async function showGroupImportFlow() {
    try {
        const plan = await promptUntilLoaded(
            {
                title: 'Gruppe von sephrasto.de importieren',
                confirmLabel: 'Gruppe laden',
                label: 'Sync-Link der Gruppe',
                placeholder: 'https://sephrasto.de/api/sammlungs-link/…/manifest.json',
                hint: 'Den Link erzeugst du auf sephrasto.de im Menü deiner Sammlung unter „Sync-Link…“. Kopiere dort den Manifest-Link. Foundry lädt damit nur das Inhaltsverzeichnis und danach nur, was neu ist oder sich geändert hat; die ZIP-Datei wird nie heruntergeladen. Nach dem Laden siehst du, was importiert wird, bevor etwas angelegt wird.',
                notice: LINK_NOTICES.gruppe,
            },
            'Lade Gruppe von sephrasto.de…',
            prepareGroupImport,
        )
        if (!plan) return
        if (plan.status === 'exists') {
            notify(
                'info',
                `Diese Gruppe ist bereits im Ordner „${plan.folder.name}“ importiert. Sie wird jetzt auf Änderungen geprüft.`,
            )
            await showGroupUpdateFlow(plan.folder, { force: true })
            return
        }
        await runGroupPlan(plan)
    } catch (error) {
        reportError(error)
    }
}

/** Game master: check an imported group for changes and apply the selected ones. */
export async function showGroupUpdateFlow(folder, { force = false } = {}) {
    try {
        const plan = await withProgress('Prüfe Gruppe auf sephrasto.de…', () =>
            prepareGroupUpdate(folder, { force }),
        )
        if (plan.status === 'unchanged') {
            const answer = await waitForDialog({
                window: { title: 'Von sephrasto.de aktualisieren' },
                content:
                    '<p><strong>Alles aktuell.</strong> Auf sephrasto.de hat sich seit der letzten Aktualisierung nichts geändert.</p>',
                buttons: [
                    { action: 'ok', icon: 'fas fa-check', label: 'Schließen', default: true },
                    { action: 'force', icon: 'fas fa-sync-alt', label: 'Trotzdem anzeigen' },
                ],
                rejectClose: false,
            })
            if (answer === 'force') await showGroupUpdateFlow(folder, { force: true })
            return
        }
        await runGroupPlan(plan)
    } catch (error) {
        reportError(error)
    }
}

/** What the dialogs call an actor: a creature is not a character. */
const nounOf = (actor) => (actor?.type === 'kreatur' ? 'Kreatur' : 'Charakter')

/** Owner: update one linked character or creature. */
export async function showActorUpdateFlow(actor) {
    try {
        const plan = await withProgress(`Lade ${nounOf(actor)} von sephrasto.de…`, () =>
            prepareActorUpdate(actor),
        )
        const content = await render('actor-dialog', buildActorView(plan))
        const result = await waitForDialog({
            window: { title: 'Von sephrasto.de aktualisieren' },
            position: { width: 480 },
            content,
            buttons: [
                CANCEL_BUTTON,
                {
                    action: 'confirm',
                    icon: 'fas fa-cloud-download-alt',
                    label: 'Aktualisieren',
                    default: true,
                    callback: (event, button, dialog) => ({ parts: readParts(dialog.element) }),
                },
            ],
            rejectClose: false,
        })
        const choice = confirmed(result)
        if (!choice) return
        const summary = await withProgress(`Aktualisiere ${nounOf(actor)}…`, () =>
            applyActorUpdate(plan, choice),
        )
        ui.actors?.render()
        await showSummary(summary)
    } catch (error) {
        reportError(error)
    }
}

/** Owner: link an existing, unlinked character to its XML download link. */
export async function showLinkFlow(actor) {
    try {
        const validated = await promptUntilLoaded(
            {
                title: `„${actor.name}“ mit sephrasto.de verknüpfen`,
                confirmLabel: 'Verknüpfen',
                label: 'XML-Download-Link des Charakters',
                placeholder: 'https://sephrasto.de/api/links/…',
                hint: 'Den Link erzeugst du auf sephrasto.de bei deinem Charakter (Download-Link, Format XML). Danach aktualisierst du den Charakter hier mit einem Klick, wie bei der manuellen XML-Synchronisation: ohne Bilder und ohne Hausregel-Import.',
                notice: LINK_NOTICES.selbst,
            },
            'Prüfe Link…',
            validateXmlLink,
        )
        if (!validated) return
        await linkActor(actor, validated.xmlUrl)
        ui.actors?.render()
        notify(
            'info',
            validated.name && validated.name !== actor.name
                ? `„${actor.name}“ ist jetzt mit dem Charakter „${validated.name}“ auf sephrasto.de verknüpft.`
                : `„${actor.name}“ ist jetzt mit sephrasto.de verknüpft.`,
        )
        await showActorUpdateFlow(actor)
    } catch (error) {
        reportError(error)
    }
}

/** Remove an actor's link after a confirmation. */
export async function showUnlinkFlow(actor) {
    try {
        const yes = await dialogs().confirm({
            // The name goes into the title, which is set as text.
            window: { title: `Verknüpfung von „${actor.name}“ lösen` },
            // Fixed text; the noun is one of two constants.
            content: `<p>Die Verknüpfung mit sephrasto.de wird entfernt. ${
                actor?.type === 'kreatur' ? 'Die Kreatur' : 'Der Charakter'
            } selbst bleibt unverändert.</p>`,
            rejectClose: false,
        })
        if (!yes) return
        await unlinkActor(actor)
        ui.actors?.render()
        notify('info', `Die Verknüpfung von „${actor.name}“ wurde gelöst.`)
    } catch (error) {
        reportError(error)
    }
}
