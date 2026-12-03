## Why

[Issue #522](https://github.com/Ilaris-Tools/IlarisFoundryVTT/issues/522) asks for a one-click way to bring a whole Sephrasto group from sephrasto.de into a world and keep it current. Today every character is imported or synced by hand from a downloaded XML file, without portrait, token image or folder, and only users who may create actors and upload files see the sync button. sephrasto.de now serves a sync link whose manifest names every character, its rule set, its images and change markers, so the system can fetch only what changed. Players who own one character also need to refresh it without GM-level permissions.

## What Changes

- Add a GM flow "Gruppe von sephrasto.de importieren": paste the manifest link once; the system creates a root actor folder with the group's subfolders, imports every character with portrait and token image, and imports the group's house rules as world compendiums.
- Add a folder-level "Von sephrasto.de aktualisieren" action on that root folder: it revalidates the manifest with its ETag, diffs it against the stored state, shows one dialog listing new, changed, unchanged, unlinked and removed characters, and updates only the selected characters and parts (Werte und Fähigkeiten, Ausrüstung, Notizen, Portrait und Token).
- Add a per-actor "Von sephrasto.de aktualisieren" action for any owner of a linked character, without further permissions. It runs entirely in the owner's client and updates everything that comes from the XML. Images are updated only when the user holds `FILES_UPLOAD`; otherwise the summary tells the user to ask the GM for the permission or for a group update. Nothing is relayed to the GM's client, so the world's permission configuration stays the only authority.
- Add "Mit sephrasto.de verknüpfen" for any owner of an existing, unlinked `held` actor: paste the character's XML download link from sephrasto.de (`…/links/{token}`) and the actor is linked for a one-click update. This works without a GM-managed group and without `ACTOR_CREATE`. It is the manual XML sync with the file fetched from the link instead of picked from disk: no images, no rule sets, no change detection; items resolve against the compendiums the world already has. An actor has at most one link: the option is not offered on group-linked actors, and a later group import that adopts the actor replaces the individual link.
- Images are only ever copied into the world on a sync click. Actor and token images never point at sephrasto.de, so playing a world causes no traffic there.
- Relax the existing manual "Sync Character with XML" icon to the same owner gate: it reads a local file in the browser and uploads nothing, so `ACTOR_CREATE` and `FILES_UPLOAD` are not needed. The header import button keeps its `ACTOR_CREATE` gate.
- Modify the existing XML sync so an update never resets play state: wounds, exhaustion, current Schicksalspunkte and current AsP/KaP/GuP are preserved. The one current violation, GuP `value` being overwritten with the maximum, is fixed.
- Modify compendium resolution so a character linked to a rule set resolves items in that rule set's packs first, and so house-rule spells, liturgies and invocations without Pre-Effekte inherit them from the system packs.
- Modify the XML rule updater: Vorteile are updated in place instead of deleted and recreated; only items carrying the rule-import flag are deleted when missing from the XML; Pre-Effekte maintained on a house-rule item survive an update; pack matching uses exact names.
- Creatures in the manifest (`art: "kreatur"`, schema 5) are listed and reported as not yet supported; nothing is created for them.
- Purely additive for worlds that never paste a link, except the bug fixes above, which change existing manual sync and rule update behaviour, and the relaxed gate of the manual sync icon.

## Capabilities

### New Capabilities

- `sephrasto-web-sync`: Manifest transport and validation, group import, folder and per-actor update, change detection, part selection, folder mirroring, image handling, owner-level update with permission-dependent images, individual XML links for existing actors, error reporting and the data stored on folders, actors and settings.

### Modified Capabilities

- `importer`: Owner gate for the manual XML sync, play-state preservation on sync, per-character rule-set resolution with Pre-Effekt inheritance, and rule-updater safety (in-place Vorteil updates, flag-scoped deletion, preserved Pre-Effekte, exact pack matching).

## Impact

Affected code: `scripts/importer/xml_character_importer.js` (dialog-free import and sync cores, pack-ordered resolution, GuP fix), `scripts/importer/xml_rule_importer/utils/compendium-updater.js` and `compendium-creator.js`, `scripts/core/init.js` actor-directory buttons, a new `scripts/importer/sephrasto-web/` feature folder (client, manifest, diff, folders, images, dialogs), new Handlebars templates and styles, `scripts/settings/` (one hidden world setting), user docs `docs/hausregeln.md`, `docs/faq.md`, `docs/einstellungen.md`, and the changelog. No compendium `_source` data changes, no new npm dependency, no actor or item schema changes; all new state lives in flags and one hidden setting.

External dependency: sephrasto.de sync-link API, manifest `schema_version` 5 (`backend/app/sync_export.py` in ArneStrehlow/sephrasto-web). Both the `/sammlungs-link/` and the legacy `/gruppen-link/` prefixes are served.

Foundry APIs touched:

- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html): `create`, `update`, `createEmbeddedDocuments`, `deleteEmbeddedDocuments`, `testUserPermission`, `setFlag`/`getFlag`, `prototypeToken`.
- [Folder](https://foundryvtt.com/api/v14/classes/foundry.documents.Folder.html): `create`, `update`, flags, `children`/`contents`, `depth`.
- [CONST.FOLDER_MAX_DEPTH](https://foundryvtt.com/api/v14/variables/CONST.FOLDER_MAX_DEPTH.html) (4) for subfolder capping.
- [CONST.USER_PERMISSIONS](https://foundryvtt.com/api/v14/variables/CONST.USER_PERMISSIONS.html): `ACTOR_CREATE`, `FILES_UPLOAD`, `SETTINGS_MODIFY` gates.
- [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html): `createCompendium`, `getIndex`, `getDocument`, `getDocuments`, `testUserPermission`.
- [FilePicker](https://foundryvtt.com/api/v14/classes/foundry.applications.apps.FilePicker.html): `upload`, `createDirectory`.
- [User](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html): `can`, `isGM`.
- [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html): `register`, `get`, `set` for the hidden rule-set registry and pack lists.
- [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) and [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html): import and update dialogs.
- [ActorDirectory](https://foundryvtt.com/api/v14/classes/foundry.applications.sidebar.tabs.ActorDirectory.html) and [DocumentDirectory](https://foundryvtt.com/api/v14/classes/foundry.applications.sidebar.DocumentDirectory.html): header button, folder header and entry controls.
- [Notifications](https://foundryvtt.com/api/v14/classes/foundry.applications.ui.Notifications.html): German progress and error messages.
- Hooks: `renderActorDirectory` (existing listener extended), [getFolderContextOptions](https://foundryvtt.com/api/v14/functions/hookEvents.getDocumentContextOptions.html) (the `get{Document}ContextOptions` family) for the folder context menu, `init` for registering the setting.
- [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html): `deepClone`, `mergeObject`, `getProperty`, `setProperty`, `randomID` where needed; browser `fetch` with `If-None-Match`.

## Testing Impact

- New Jest suites under `scripts/importer/sephrasto-web/_spec/`: manifest validation (schema 5 accepted, 4 and 6 rejected, every `regelwerk` resolvable, creatures recognised), diff table (ID match, name match, new, removed, `aktualisiert_am`, `regelwerk.version`, image ETags), rule-set skip by `(ref, version)`, pack-setting wiring without duplicates and without `abgeleiteteWertePacks`, folder path resolution with depth capping and move or no-move, image rule (no overwrite on `null`, no overwrite of foreign images), part-selection matrix, owner update gating (owner without `FILES_UPLOAD` updates values and gets the image notice, non-owner sees no action, missing rule-set version blocks the update of a group-linked actor), individual XML links (XML link accepted, PDF link rejected, not offered on linked or foreign actors, update equals the manual XML sync and touches no image, compendium or setting, later group import adopts a same-named actor, manual XML sync on a group character marks it as changed), and HTTP error mapping (304, 404, 429 with `Retry-After`, network failure).
- New Jest suites for the importer changes: play-state preservation including GuP `value`, pack-ordered resolution, Pre-Effekt inheritance, and compendium-updater behaviour (in-place Vorteil update, flag-scoped deletion, preserved `preEffects`, exact pack matching).
- Existing E2E `e2e/cases/e2e-016-xml-import` must stay green; the manual import button moves into the "Sephrasto" header menu, so its locator changes.
- New E2E case `e2e-035-sephrasto-web-sync` against a local fixture manifest served by Playwright route interception: GM import with subfolders, portrait and a house-rule talent; second run reports everything unchanged; third run with a newer `aktualisiert_am` and a changed `ordner`; wounds set before an update survive it; a player who owns one actor and lacks `FILES_UPLOAD` updates its values and sees the image notice; the same player links a second, unlinked actor to an XML download link and updates it. Environment: the configured E2E baseline world, one GM and one player login, the existing shared login and actor snapshot fixtures; promote a manifest fixture server helper to `e2e/shared/` if a second case needs it.

## Proposal Self-Review

Decision: PASS_WITH_NOTES

Reviewed proposal, design, delta specs and tasks on 2026-12-03 before implementation.

- Scope: matches issue #522, updated to the current server contract (schema 5, `/sammlungs-link/`, creatures) and extended by the owner-level update and the individual XML link for an existing actor agreed in the project thread (no relay through the GM's client, no images served from sephrasto.de, no images at all on individual links). Creature import, write-back to Sephrasto and further Pre-Effekte (#507) are excluded.
- Affected requirements: the new `sephrasto-web-sync` capability covers transport, import, update, owner-level update, folders, images, errors and stored data. The `importer` delta adds the owner gate for manual sync, play-state preservation, rule-set resolution with Pre-Effekt inheritance and rule-updater safety; existing importer requirements stay valid.
- API evidence: v14 API pages checked for `CONST.USER_PERMISSIONS` defaults, `CONST.FOLDER_MAX_DEPTH`, `FilePicker.upload`/`createDirectory`, `CompendiumCollection.createCompendium` and the `get{Document}ContextOptions` hook family. Not yet confirmed: whether `createCompendium` is restricted to full GMs or also Assistant GMs, and the exact folder-context hook name in v14 (`getFolderContextOptions`); both are verification subtasks before implementation. The community wiki was not consulted yet; tasks include it.
- Testing impact: test-first Jest suites for every pure decision (manifest, diff, folders, images, parts, owner gating, play state, resolution, updater), one new E2E case with GM and player, and a locator update in E2E-016.
- Migration/rollback: no schema or compendium source change. Existing worlds are untouched until a link is pasted. Rule packs created before this change carry no rule-import flag, so their unmatched items are reported instead of deleted until a later update flags them; documented. Rollback is a revert; created folders, actors, compendiums and uploaded images remain ordinary world data.
- UI ordering: actor-directory header gets one "Sephrasto" button with a two-entry menu (XML-Datei, Gruppe von sephrasto.de). Import dialog: link field and hint, manifest summary, folder name, rule-set checkbox, then Abbrechen/Importieren. Update dialog: rule-set rows, character rows with status and checkbox, part checkboxes, then Abbrechen/Aktualisieren. Link dialog: link field and hint, visibility notice, then Abbrechen/Verknüpfen. Per-actor dialog: part checkboxes (Portrait und Token disabled with a hint when `FILES_UPLOAD` is missing), then Abbrechen/Aktualisieren.
- Note (security): the sync-link token is stored in world data and readable by every connected client; it grants read-only access to the group and is revocable on sephrasto.de. The import dialog states this. No client acts on behalf of another user: every write is checked by Foundry against the acting user's own permissions.
- Note (size): this is one large change. Tasks are grouped so the importer fixes (groups 2 and 3) can land and be reviewed before the sync feature.
