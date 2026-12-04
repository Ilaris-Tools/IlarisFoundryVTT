## Why

The beta branch review found two combat regressions and a privileged GM request path that accepts player-controlled effect data without authenticating the requester. These defects affect healing, normal attacks, and persistent spell effects, so they must be corrected before beta release.

## What Changes

- Restore LEP healing as removal of accumulated `system.gesundheit.wunden` damage, floored at zero, and repair the regression tests that had encoded the opposite behavior.
- Treat absent damage types and the legacy `NORMAL` sentinel as silent Profan defaults while retaining warnings for genuinely missing configured keys.
- Replace privileged spell-zone and spell-sphere socket requests with an authenticated caster-Actor update-hook request path. The GM validates the real request creator, caster ownership, source spell, cast provenance, and draft ownership before creating effects; submitted effect definitions are checked against the source Item.
- Document the authorization boundary and runtime evidence. This modifies existing behavior and removes the unauthenticated privileged request path; no compendium data changes are planned.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `spell-zone-lifecycle`: Require authenticated, source-checked player requests for GM-owned zone drafts and persistent Regions.
- `detonatable-spell-spheres`: Apply the same authenticated ownership and source checks to GM-created spell spheres.

The existing `combat` and `damage-type-behavior` requirements already specify the intended behavior; implementation and tests must return to those contracts without changing their requirements.

## Impact

Affected code includes `scripts/combat/dialogs/shared-dialog-helpers.js`, `scripts/combat/dialogs/uebernatuerlich.js`, `scripts/combat/zones/zone-lifecycle.js`, `scripts/effects/pre-effects/spell-spheres.js`, `scripts/core/init.js`, and their tests. Foundry v14 APIs: [Game](https://foundryvtt.com/api/v14/classes/foundry.Game.html) (`settings`, `users`, `messages`), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) (`testUserPermission`, `update`), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) (`create`, author/flags), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) (`createEmbeddedDocuments`), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), and the [updateDocument hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), whose `userId` identifies the triggering user. Existing `foundry.utils.fromUuid`, `deepClone`, and `randomID` uses remain. No new dependency.

## Testing Impact

- Unit tests: restore LEP subtraction/zero-floor assertions; restore absent/`NORMAL` silent fallback assertions; add unauthorized, mismatched source, failed/replayed cast, and valid owner request cases for zone/sphere handlers.
- E2E: verify owner-cast Zone and sphere creation plus forged/replayed requests, and verify a visible Balsam cast decreases accumulated damage in LEP mode. Re-run the existing combat, Zone, and sphere cases. The absent/`NORMAL` fallback and named missing-key warning are deterministic resolver behavior covered by focused Jest assertions; the visible combat E2E confirms the shared damage path still resolves normally without duplicating its entire defense flow for each sentinel.
- Environment: one GM and one player in `ilaris-e2e-world-v14363-r1`, with owned caster, prepared spell Item, active Scene, and recoverable target Actor. Reuse `e2e/shared/` fixtures if the new cases need common login/setup logic.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to the three review findings and directly adjacent spell-sphere privilege path. Main requirements for LEP healing and `NORMAL` already exist; zone/sphere authorization requirements need the delta specs below. API evidence is linked above, including the authenticated `updateDocument(document, changed, options, userId)` hook; `game.socket.on` does not document an authenticated sender parameter. Tests and migration/rollback are covered: no data migration is needed, and reverting the code restores prior behavior but also its security defect. UI ordering: **not applicable**. The runtime plan must verify the player path before release.
