/**
 * Actor-directory integration of the Sephrasto importers: the manual XML
 * import and sync, and the sephrasto.de group and character sync.
 *
 * The gates here decide what the interface offers. Authorisation is Foundry's:
 * every write runs in the acting user's client and is checked by the server.
 */
import { XmlCharacterImporter } from '../xml_character_importer.js'
import {
    showActorUpdateFlow,
    showGroupImportFlow,
    showGroupUpdateFlow,
    showLinkFlow,
    showUnlinkFlow,
} from './dialogs.js'
import { canLink, canUnlink, canUpdate, isGroupFolder } from './sync.js'

const LABELS = Object.freeze({
    importGroup: 'Gruppe von sephrasto.de importieren',
    update: 'Von sephrasto.de aktualisieren',
    link: 'Mit sephrasto.de verknüpfen',
    unlink: 'Verknüpfung lösen',
})

function headerButton({ className, title, icon, label, onClick }) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = className
    button.title = title
    const iconElement = document.createElement('i')
    iconElement.className = icon
    button.append(iconElement, ` ${label}`)
    button.addEventListener('click', onClick)
    return button
}

function actorControl({ className, title, icon, onClick }) {
    const control = document.createElement('div')
    control.className = `${className} onhover`
    control.title = title
    control.setAttribute('role', 'button')
    control.setAttribute('aria-label', title)
    const iconElement = document.createElement('i')
    iconElement.className = `${icon} onhover`
    control.append(iconElement)
    control.addEventListener('click', (event) => {
        event.stopPropagation() // Do not open the actor sheet or toggle the folder
        onClick()
    })
    return control
}

function addHeaderButtons(element) {
    const headerActions = element.querySelector('.directory-header .header-actions')
    if (!headerActions) return
    // A partial re-render keeps the header: add the buttons only once.
    if (headerActions.querySelector('.import-xml-character, .import-sephrasto-group')) return

    // Importing creates an actor; nothing is uploaded, so FILES_UPLOAD is not required.
    if (game.user.can('ACTOR_CREATE')) {
        headerActions.append(
            headerButton({
                className: 'import-xml-character',
                title: 'Import Character from XML',
                icon: 'fas fa-file-import',
                label: 'Import Charakter XML',
                onClick: () => XmlCharacterImporter.showImportDialog(),
            }),
        )
    }
    // A group import creates folders, actors and compendiums and changes world settings.
    if (game.user.isGM) {
        headerActions.append(
            headerButton({
                className: 'import-sephrasto-group',
                title: LABELS.importGroup,
                icon: 'fas fa-cloud-download-alt',
                label: 'Gruppe von sephrasto.de',
                onClick: () => showGroupImportFlow(),
            }),
        )
    }
}

function addFolderControls(element) {
    if (!game.user.isGM) return
    element.querySelectorAll('.folder[data-folder-id]').forEach((folderElement) => {
        const folder = game.folders.get(folderElement.dataset.folderId)
        if (!isGroupFolder(folder)) return
        const header =
            folderElement.querySelector(':scope > .folder-header') ??
            folderElement.querySelector('.folder-header')
        if (!header || header.querySelector('.sephrasto-folder-sync')) return
        const control = actorControl({
            className: 'sephrasto-folder-sync',
            title: LABELS.update,
            icon: 'fas fa-cloud-download-alt',
            onClick: () => showGroupUpdateFlow(folder),
        })
        control.classList.remove('onhover')
        control.firstElementChild.classList.remove('onhover')
        header.append(control)
    })
}

function addActorControls(element) {
    element.querySelectorAll('.directory-item.actor').forEach((entry) => {
        const actorId = entry.dataset.entryId
        const actor = game.actors.get(actorId)
        if (!actor?.isOwner) return
        // A creature has a control only when a group import linked it.
        const isHero = actor.type === 'held'
        if (!isHero && !canUpdate(actor)) return
        if (entry.querySelector('.sync-xml-character, .sephrasto-actor-action')) return

        const added = []
        if (isHero) {
            // The manual sync reads a local file in the browser and updates one
            // owned actor, so ownership is the only gate.
            added.push(
                actorControl({
                    className: 'sync-xml-character',
                    title: 'Sync Character with XML',
                    icon: 'fas fa-sync-alt',
                    onClick: () => XmlCharacterImporter.showSyncDialog(game.actors.get(actorId)),
                }),
            )
            added[0].dataset.actorId = actorId
        }
        if (canUpdate(actor)) {
            added.push(
                actorControl({
                    className: 'sephrasto-actor-action sephrasto-actor-update',
                    title: LABELS.update,
                    icon: 'fas fa-cloud-download-alt',
                    onClick: () => showActorUpdateFlow(game.actors.get(actorId)),
                }),
            )
        } else if (canLink(actor)) {
            added.push(
                actorControl({
                    className: 'sephrasto-actor-action sephrasto-actor-link',
                    title: LABELS.link,
                    icon: 'fas fa-link',
                    onClick: () => showLinkFlow(game.actors.get(actorId)),
                }),
            )
        }

        let controls = entry.querySelector('.directory-item-controls')
        if (!controls) {
            controls = document.createElement('div')
            controls.className = 'directory-item-controls'
            entry.append(controls)
        }
        controls.prepend(...added)
    })
}

Hooks.on('renderActorDirectory', (app, element) => {
    addHeaderButtons(element)
    addFolderControls(element)
    addActorControls(element)
})

/**
 * A context-menu entry that works with the entry shape of Foundry 14
 * (`label`, `visible`, `onClick(event, target)`) and of earlier versions
 * (`name`, `condition`, `callback(target)`).
 */
function contextEntry({ label, icon, isVisible, run }) {
    const targetOf = (args) => {
        for (const arg of args) {
            if (arg instanceof HTMLElement) return arg
            if (arg?.[0] instanceof HTMLElement) return arg[0]
        }
        return null
    }
    const visible = (...args) => {
        const target = targetOf(args)
        return !!target && !!isVisible(target)
    }
    const onClick = (...args) => {
        const target = targetOf(args)
        if (target) run(target)
    }
    return {
        label,
        name: label,
        icon: `<i class="${icon}"></i>`,
        visible,
        condition: visible,
        onClick,
        callback: onClick,
    }
}

const folderOf = (target) =>
    game.folders.get(target.closest('[data-folder-id]')?.dataset.folderId) ?? null
const actorOf = (target) =>
    game.actors.get(target.closest('[data-entry-id]')?.dataset.entryId) ?? null

Hooks.on('getFolderContextOptions', (app, menuItems) => {
    menuItems.push(
        contextEntry({
            label: LABELS.update,
            icon: 'fas fa-cloud-download-alt',
            isVisible: (target) => game.user.isGM && isGroupFolder(folderOf(target)),
            run: (target) => showGroupUpdateFlow(folderOf(target)),
        }),
    )
})

Hooks.on('getActorContextOptions', (app, menuItems) => {
    menuItems.push(
        contextEntry({
            label: LABELS.update,
            icon: 'fas fa-cloud-download-alt',
            isVisible: (target) => canUpdate(actorOf(target)),
            run: (target) => showActorUpdateFlow(actorOf(target)),
        }),
        contextEntry({
            label: LABELS.link,
            icon: 'fas fa-link',
            isVisible: (target) => canLink(actorOf(target)),
            run: (target) => showLinkFlow(actorOf(target)),
        }),
        contextEntry({
            label: LABELS.unlink,
            icon: 'fas fa-unlink',
            isVisible: (target) => canUnlink(actorOf(target)),
            run: (target) => showUnlinkFlow(actorOf(target)),
        }),
    )
})
