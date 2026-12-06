/**
 * Fixed German texts and defaults of the sephrasto.de sync, shared by the
 * orchestration and the dialogs.
 */

/**
 * Parts a group or owner update offers, with their defaults.
 * `bilderErzwingen` belongs to `bilder`: it also replaces an image that was
 * chosen in Foundry.
 */
export const DEFAULT_PARTS = Object.freeze({
    werte: true,
    ausruestung: false,
    notizen: false,
    bilder: true,
    bilderErzwingen: false,
})

/** The option below "Portrait und Token". */
export const FORCE_IMAGES = Object.freeze({
    key: 'bilderErzwingen',
    label: 'auch wenn das Bild in Foundry geändert wurde',
    tooltip:
        'Ersetzt auch ein Portrait oder Token, das in Foundry von Hand gewählt wurde, durch das Bild von sephrasto.de.',
})

/**
 * Clean a part selection from a dialog or a stored choice.
 * @param {Object} parts - Any object; only booleans under known keys count
 * @param {Object} [defaults] - What applies where `parts` says nothing
 * @returns {Object} One boolean per key of `DEFAULT_PARTS`
 */
export function normalizeParts(parts, defaults = DEFAULT_PARTS) {
    const result = {}
    for (const key of Object.keys(DEFAULT_PARTS)) {
        result[key] = typeof parts?.[key] === 'boolean' ? parts[key] : !!defaults[key]
    }
    // Without the image part there is nothing to force.
    result.bilderErzwingen = result.bilder && result.bilderErzwingen
    return result
}

export const PART_LABELS = Object.freeze({
    werte: 'Werte und Fähigkeiten',
    ausruestung: 'Ausrüstung',
    notizen: 'Notizen',
    bilder: 'Portrait und Token',
})

export const MESSAGES = Object.freeze({
    noUploadPermission:
        'Dir fehlt die Berechtigung, Bilder hochzuladen. Bitte deine SL, sie zu erteilen oder die Gruppe zu aktualisieren.',
    removed: 'Dieser Charakter ist nicht mehr Teil der Gruppe.',
    actorGone: 'Diesen Eintrag gibt es in der Welt nicht mehr. Die Liste wurde neu aufgebaut.',
    removedCreature: 'Diese Kreatur ist nicht mehr Teil der Gruppe.',
    pdfLink:
        'Dieser Link liefert ein PDF. Bitte erstelle auf sephrasto.de einen XML-Download-Link.',
    noCharacter:
        'Dieser Link liefert keinen Sephrasto-Charakter. Bitte erstelle auf sephrasto.de einen XML-Download-Link.',
    derivedValues:
        'Abgeleitete Werte folgen weiterhin der Einstellung der Welt: Kompendien für abgeleitete Werte werden von der Synchronisation nicht aktiviert.',
    reload: 'Neue Kompendien wurden in den Ilaris-Einstellungen aktiviert. Bitte ladet die Welt neu (F5), damit sie überall verwendet werden.',
    gmOnly: 'Nur die Spielleitung kann eine Gruppe importieren oder aktualisieren.',
    linkReplacedPreview:
        'Diese Gruppe ist in dieser Welt bereits unter einem anderen Sync-Link importiert. Es wird nichts doppelt angelegt: Ordner und Akteure werden auf den neuen Link umgestellt.',
    linkReplaced:
        'Die Gruppe war bereits unter einem anderen Sync-Link importiert. Ordner und Akteure sind jetzt mit dem neuen Link verknüpft.',
    groupGone:
        'Die Gruppe dieses Akteurs ist in dieser Welt nicht mehr mit sephrasto.de verknüpft. Die SL kann sie über „Gruppe von sephrasto.de“ mit dem Sync-Link wieder verknüpfen.',
})
