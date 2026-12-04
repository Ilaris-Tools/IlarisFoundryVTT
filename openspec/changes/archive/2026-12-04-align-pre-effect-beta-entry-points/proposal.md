## Why

The Pre-Effect beta has an illustrated Foundry journal, a web guide, and a coverage list. The beta upgrade guidance currently lacks a clickable journal link, and a world that skips the beta's release needs a durable way to discover the journal. The current changelog uses a different pack label from the manifest. Readers following the web navigation must take an extra step to find the introductory guide.

## What Changes

- Add a clickable link to **Übersicht: Zauber, Liturgien & Pre-Effects** in the generated v14.2 upgrade dialog, directly after the beta upgrade guidance. Use **Hilfe & Dokumentation → Guides & Tutorials → Übersicht: Zauber, Liturgien & Pre-Effects** wherever current help text directs readers to this Foundry journal. Preserve the upgrade advice to synchronize or reimport characters, check house rules, and verify incomplete beta automation.
- Post the linked journal once in the world chat on the first eligible startup with an active GM at Ilaris v14.2 or later. This includes a direct v14.1 → v14.3 upgrade. A world that received the post in v14.2 has already received the tutorial for future updates.
- Give the illustrated web guide a direct entry in the navigation, documentation home page, and README. Keep the coverage list and authoring exercises individually discoverable.
- Prepare one German announcement for Forum and Discord covering the upgrade, a verified game example, beta limits, and a shared feedback link. Use the existing GitHub issue tracker as the proposed feedback destination.
- Prepare the existing YouTube playlist as the destination once the showcase has documented final playback and gameplay acceptance and its visible assets are cleared for publication. The release guidance can ship independently of the video.

## Capabilities

### New Capabilities

- `pre-effect-beta-release-guidance` defines the web entry points, shared announcement, and video publication gate.

### Modified Capabilities

- `changelog-release-contract` supports version-specific Foundry journal links in generated upgrade content while keeping the source changelog readable on the web.
- `major-release-announcements` gains an independent one-time beta journal chat announcement keyed to the v14.2 introduction, including skipped releases.

## Impact

This adds navigation, release guidance, and one hidden world setting for the chat announcement. The beta guidance moves to the v14.2 release block as part of the planned version bump. Reuse the changelog parser, generator, and Foundry enrichment flow. The relevant APIs are [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [TextEditor.enrichHTML](https://foundryvtt.com/api/v14/classes/foundry.applications.ux.TextEditor.html#enrichHTML), [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html), [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [Users.activeGM](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.Users.html#activeGM), [Foundry utilities](https://foundryvtt.com/api/v14/modules/foundry.utils.html), and the existing [ready hook](https://foundryvtt.com/api/v14/functions/hookEvents.ready.html). Normalize the unreleased compendium journal's three invalid IDs and update their references. The journal's content and permissions are preserved. No world data migration is required.

## Testing Impact

Extend the generator unit suite for v14.2, later builds without a breaking-change block, and v14.0 metadata compatibility. Unit-test the separate chat announcement across direct and skipped upgrades, repeat logins, and creation failures. Extend the changelog Playwright coverage with real clicks from the v14.2 dialog and chat. Verify the v14.3 skip case and protect the existing major-release chat behavior. Use the isolated r1 world and shared GM/player fixtures. Validate the documentation build, link targets, and community draft.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**.

Scope includes the v14.2 dialog, a one-time world chat post that survives a skipped release, the shared entry points, and the dependency on showcase acceptance. API evidence covers enrichment, dialog rendering, chat publication, and world settings. Browser verification must confirm that both native links actually open the journal with normal player access. Unit and E2E coverage include first publication, retry, and duplicate prevention. Existing worlds default to eligible from v14.2 when no announcement is recorded, including worlds without reliable previous-version data. No data migration is needed. Rollback reverts the release sources and regenerates artifacts. The upgrade instructions precede the dialog link and the acknowledgement remains in the footer. The deployed guide and playlist destination still need verification before public sharing.
