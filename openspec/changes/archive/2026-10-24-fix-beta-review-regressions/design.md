## Context

`system.gesundheit.wunden` stores accumulated damage in both health modes. The current LEP healing branch adds to it, and a changed test now asserts that regression. The shared damage-type resolver also warns for absent and `NORMAL` values despite the main spec's silent-default contract. Persistent-zone and sphere socket handlers accept an untrusted payload as an instruction to the active GM.

## Goals / Non-Goals

**Goals:** Restore the documented healing and default-type behavior. Require an authenticated Foundry user ID and an owned source spell before a player request can cause GM-owned spell documents or effects. Preserve successful player casting.

**Non-Goals:** Provide a server-authoritative anti-cheat dice engine. Foundry clients create rolls and choose placements; the GM can verify provenance, ownership, source definitions, and allowed geometry, but cannot cryptographically prove that a player used an unmodified client.

## Decisions

1. LEP healing subtracts the positive amount from accumulated wounds with `Math.max(0, ...)`; no `wunden_max` lookup. Absence and `NORMAL` use the Profan fallback without a warning; other missing keys still warn once per registry state.
2. Privileged spell requests update a scoped Ilaris request flag on the caster Actor, which the player already owns. The active GM processes it from `updateActor(actor, changed, options, userId)`. Foundry supplies `userId` after the update; no sender field from the socket payload is trusted. The old direct socket cases are removed.
3. A successful supernatural cast records its caster UUID, spell UUID, and success on its roll/cost ChatMessage. Requests reference that message. The GM checks the cast author against the hook user ID, verifies matching source and success, and consumes the cast once. The request handler also verifies the caster's `OWNER` permission, the spell's parent, and the effective source Item profile. Draft ownership is derived from the hook user ID, and final Region geometry comes from the stored draft. Duplicate or stale requests have no effect.
4. The GM recomputes zone and spell-sphere definitions from the Item and selected modification IDs. For a zone draft, it accepts only the chosen placement, checks the caster Token and range, and regenerates the Region data from the source profile; submitted Region behaviors and flags are discarded. Draft Regions preserve the requested ID with Foundry's `keepId` option so the later cast can find the exact owned draft. Since Foundry does not await document hooks across clients, the player's dialog waits for the `createRegion` event before confirming placement or permitting the cast. A sphere request carries the caster Token ID because an Actor can have several Scene Tokens and the GM's selection may differ from the player's. The GM verifies that Token against the caster. The existing `createPersistentZone` and `createSpellSphereFromPreEffect` functions remain the one place where effects are actually created.

## API Surface

- Classes: [Game](https://foundryvtt.com/api/v14/classes/foundry.Game.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html).
- Hooks: [`updateActor(document, changed, options, userId)`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), the specialized `updateDocument` hook whose fourth argument is the user who triggered the update, and [`createRegion`](https://foundryvtt.com/api/v14/functions/hookEvents.createDocument.html), which fires on connected clients after draft creation. [Foundry hooks are not awaited](https://foundryvtt.com/api/v14/modules/hookEvents.html), so the player needs that explicit draft acknowledgment. No custom socket sender metadata is assumed.
- Utilities: [`foundry.utils.fromUuid`](https://foundryvtt.com/api/v14/functions/foundry.utils.fromUuid.html), [`deepClone`](https://foundryvtt.com/api/v14/functions/foundry.utils.deepClone.html), [`equals`](https://foundryvtt.com/api/v14/functions/foundry.utils.equals.html), [`randomID`](https://foundryvtt.com/api/v14/functions/foundry.utils.randomID.html). The [community API guide](https://foundryvtt.wiki/en/development/api) was checked; the public v14 helpers and document hook remain preferable to custom socket identity inference.

## Testing Strategy

- Behavioral Jest tests against the real helper modules cover LEP subtraction and zero floor, silent defaults (including a conflicting `NORMAL` registry entry), named-key warnings, missing/foreign/replayed cast evidence, source Item mismatch, draft ownership, and a valid owner request. Resolver assertions cover the exact warning contract; the existing visible combat E2E covers the shared damage path without duplicating its full defense interaction for each fallback sentinel.
- Add a focused two-client player-path case beside the existing zone and sphere E2E cases. Cast the Zone immediately after the dialog confirms placement, with no test-side wait for the GM draft, to cover the document-hook race. Use the running test world and `e2e/shared/` fixture patterns, collect console/page errors, and clean up created document IDs. A GM-side document/state assertion corroborates the visible cast result. Extend the existing Balsam case to cover LEP mode.
- Run `npm install`, focused Jest during implementation, then `npm test` and `npm run lint`; use the Foundry lifecycle helper for `Status` and `Restart` before E2E.

## Risks / Trade-offs

- **Client-generated roll evidence can be forged by a modified client** → constrain effects to spells the authenticated user owns, verify the effective Item profile, and keep a visible/auditable cast message. Server-authoritative roll validation would require a separate architecture change.
- **Document hook timing and duplicate delivery** → process only on active GM, persist a consumed marker on cast evidence, and keep an in-memory lock while creation is in flight.
- **Delayed GM draft creation** → wait for the created Region to reach the player before confirming placement; a bounded timeout leaves the draft selection available for a later retry and blocks casting until the draft is visible.
- **Existing socket clients during update** → their privileged request types are ignored until reloaded; the documented lifecycle `Restart` ensures a fresh client for testing and release.

## Migration Plan

No world-data migration. Existing Regions and spheres retain their persisted state. Players reload after updating the system. Rollback is a code rollback; it also restores the reviewed vulnerabilities, so it is not a production mitigation.

## Open Questions

None for the beta fix. A future server-authoritative roll protocol may supersede the audit-based cast evidence.
