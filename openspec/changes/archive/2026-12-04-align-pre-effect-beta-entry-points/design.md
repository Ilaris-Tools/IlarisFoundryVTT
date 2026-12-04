## Context

The branch currently has the beta upgrade guidance in v14.1. The planned release is v14.2. The changelog's tutorial paragraph sits below the breaking-change block and is absent from the generated dialog. `utils/changelog-parser.js` collects `Tutorials:` references in release metadata and removes the metadata line before generating visible HTML. The dialog already enriches HTML. Its setting tracks acknowledgement per client. The chat tracks only the last announced major version per world. Neither value establishes a reliable previous minor version for the whole world.

`system.json` declares **Hilfe & Dokumentation** as the compendium folder and **Guides & Tutorials** as the pack label. The internal pack name remains `kurzuebersichten`. The shipped journal has UUID `Compendium.Ilaris.kurzuebersichten.JournalEntry.kurzpreffect0001`. The documentation navigation already exposes the coverage list and authoring exercises. The local `docs/pre-effect-beta-guide.md` exists and is already linked from the changelog.

## Goals / Non-Goals

**Goals.** Give the user a direct journal action in Foundry, consistent directions in release material, and a first-click web entry. Prepare one community announcement and a conditional video handoff.

**Non-goals.** Changing gameplay, reorganizing compendiums, renaming the journal, adding a new release dialog, changing major-release chat timing, or reopening the video production change.

## Decisions

### Build the upgrade link from release metadata

Move the beta guidance to the v14.2 breaking-change block for the planned version bump. Use a hidden `Beta-Tutorial:` declaration in the existing changelog parser so the Foundry UUID is hidden on GitHub. Preserve the existing `Tutorials:` metadata for v14.0 and older rows. Generate a short journal link line from the declared Foundry reference after the beta guidance and before the existing acknowledgement footer. Build from `CHANGELOG.md` with `npm run generate-breaking-changes`. Keep the visible menu directions and web-guide link in the source changelog.

Sanitize the generated HTML with Foundry's `cleanHTML` helper before enriching its `@UUID` reference. Pass the enriched content to DialogV2 as a detached DIV so the string-content sanitizer does not strip the native link UUID. Verify activation by clicking the rendered link and respect Foundry's normal journal permissions. Include the visible menu path and the web guide for readers who cannot open the journal.

### Post the journal once across the release boundary

The announcement belongs to the v14.2 beta introduction. Compare the running version to that threshold and use a separate hidden world-scope marker for successful publication. At v14.2 or any later version, an unannounced world is eligible on its first startup with the active GM. This covers v14.1 → v14.3 and worlds without a reliable previous version, including fresh worlds. Subsequent startups and updates in the same world preserve the recorded announcement state. Opening or acknowledging any upgrade dialog is independent of the chat.

Generate and ship a durable announcement descriptor from the historical v14.2 declaration. Keep it through later release generation and cleanup, including builds whose current version has no breaking-change block. Both v14.2 outputs refer to the same journal declaration. Future dialogs keep their own release content. Existing major-release metadata and the major chat post retain their behavior.

Use `ChatMessage.create` for one public world-chat post. Keep the UUID reference as text in stored content so the Foundry chat renderer enriches it on each viewer's client. Use the designated active GM to publish and mark success only after creation. Give the post a stable announcement flag so a retry after a settings-write failure can recognize and record the existing message. A failed create leaves the announcement eligible for a later startup.

### Link directly to the entry guide

Put **Pre-Effect-Beta – Einstieg** in the top-level documentation navigation ahead of the coverage list and authoring exercises. On the documentation home page and README, link directly to the illustrated guide with a brief description of who it helps. Use repository-relative or MkDocs-relative links where appropriate and the generated public guide URL in the community text. Verify the deployed URL before sharing.

### Use one announcement and an optional video follow-up

Store one editable German source for the Forum and Discord copy. Keep the same message, upgrade steps, example, caveat, and GitHub Issues feedback destination on both platforms. Platform-specific formatting may vary. The following text is the review draft.

> **Pre-Effekte in Ilaris für Foundry VTT sind in der Beta.** Synchronisiert bestehende Charaktere über **Charakter mit Kompendium synchronisieren** oder importiert sie neu. Prüft vorher eure Hausregeln und selbst bearbeiteten Zauber und Liturgien.
>
> Probiert zum Beispiel **Pandämonium** aus. Platziert die Zone und bewegt einen Token hinein. Foundry fordert die GE-Widerstandsprobe an. Ob ein Token bei Misslingen zurückgesetzt wird, entscheidet die Spielleitung. Viele Wirkungen sind bereits automatisiert, andere brauchen weiterhin Handarbeit. Auch bei automatisierten Wirkungen können noch Fehler auftreten.
>
> In Foundry findet ihr die bebilderten Übungen unter **Hilfe & Dokumentation → Guides & Tutorials → Übersicht: Zauber, Liturgien & Pre-Effects**. [Bebilderter Einstieg im Web](https://ilaris-tools.github.io/IlarisFoundryVTT/pre-effect-beta-guide/) · [Feedback und Fehlermeldungen](https://github.com/Ilaris-Tools/IlarisFoundryVTT/issues)

The existing [Screencasts playlist](https://www.youtube.com/playlist?list=PLgv_FQFVPJ-6vOKI3jrfy9d2xfqzQSE-X) is listed in the README and documentation home. Keep its current tutorial links. Any new showcase link or publication depends on the active `create-pre-effect-beta-showcase` change providing final gameplay and playback acceptance, removal of private data, and documented publication rights for visible assets. The release handoff can record the destination while that dependency is open. An actual upload or posting requires the release maintainer's publishing decision and access.

## API Surface

- [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) owns the existing notification and its acknowledgement. [TextEditor.enrichHTML and activateListeners](https://foundryvtt.com/api/v14/classes/foundry.applications.ux.TextEditor.html) handle native content link rendering and interaction if explicit activation is needed.
- [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) and [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) have 16-character document IDs in v14. Normalize the unreleased guide and the two invalid legacy page IDs. Preserve valid exercise IDs, content, permissions, and the pack identifier. Update the bundle's references together.
- Existing [ready hook](https://foundryvtt.com/api/v14/functions/hookEvents.ready.html) is registered with a no-argument callback. No new hook or custom version comparator is needed.
- [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) stores the public post, [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) stores its world marker, and [Users.activeGM](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.Users.html#activeGM) selects the posting GM. Use [foundry.utils.isNewerVersion](https://foundryvtt.com/api/v14/modules/foundry.utils.html) to compare the running version against the introduction threshold.
- The [community API wiki](https://foundryvtt.wiki/en/development/api) returned no readable content. Use the official v14 docs and the existing enrichment path.

## Testing Strategy

- Extend `utils/_spec_/generate-breaking-changes.spec.js` with hidden metadata, v14.2 generated HTML, durable descriptor output under v14.3 even without breaking changes, and unchanged legacy major metadata. Keep existing import marker assertions.
- Test the chat announcer using game/settings/message boundaries. Cover the version threshold, missing previous state, already-announced worlds, non-active clients, post creation failure, and recovery after a settings-write failure.
- In E2E-033, retain overflow and acknowledgement coverage and click through the real v14.2 dialog to the packed journal. In E2E-032, verify the separate beta chat post and its visible link, a v14.1 → v14.3 skip, and deduplication after reload or a later update. Keep the major announcement assertions. Reuse shared login/settings and packed-journal fixtures with normal GM/player permissions.
- Build MkDocs in strict mode. Check the README, docs home, and nav for direct destinations and use the pack manifest and journal source to verify the menu labels and document identity. Confirm the shared copy describes the verified Pandämonium movement flow.

## Risks / Trade-offs

- Rendering and activating a Foundry content link are separate. Treat an actual click and an opened journal as the acceptance condition.
- The beta guide exists in the branch. Verify the deployed route before publishing external copy.
- The video can slip independently. The release can still communicate the beta with the journal and web guide.

## Migration and Rollback

No persisted data migration. The old invalid guide IDs were absent from the previous release branch. Rollback reverts the release sources and compendium IDs with their references, then regenerates the artifacts and packs the journal. Preserve existing acknowledgement and major-announcement settings. The hidden beta marker and ordinary chat post do not require rollback cleanup.
