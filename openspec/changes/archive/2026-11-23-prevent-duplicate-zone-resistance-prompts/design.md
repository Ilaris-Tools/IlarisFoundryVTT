## Context

Foundry moveToken fires on all clients; the GM handles its own event and can also receive a forwarded event. Existing deduplication protects only in-flight processing. A single screenshot demonstrates duplicate prompts but does not prove which delivery path caused it.

## Goals / Non-Goals

**Goals:** Correct the observed behavior with existing mechanisms and preserve unrelated rules.

**Non-Goals:** Broad unrelated redesign or weakening existing tests.

## Decisions

First reproduce with GM and player, including requester identity and stable movement identity. Integrate with the existing wall crossing deduplication and any G01 authority work; key exact deliveries by movement, region, token, pre-effect and trigger, with bounded cleanup. A distinct movement or separately configured event must remain valid; do not deduplicate different actors or unrelated region triggers.

## API Surface

Consult the Foundry v14 API links in the proposal and community wiki; verify relevant documents, Hooks and `foundry.utils.*` helpers against the installed version before implementation. Prefer existing shared system helpers and document APIs.

## Testing Strategy

Add behavior-derived unit regression coverage in or near `scripts/combat/zones/_spec/zone-lifecycle.spec.js` after checking the actual test layout. Exercise the user-visible Foundry path in an isolated world using `e2e/cases/e2e-041-pandemonium-zone/e2e-041-pandemonium-zone.spec.ts` as starting points. Test GM/player paths where relevant, inspect console errors, and preserve existing assertions. Run pack-all and restart if compendium source data changes.

## Risks / Trade-offs

Verify the current world and configurations separately from the checked-in sources. Do not modify shared test-world state without controlled setup and cleanup. Existing spec requirements and valid distinct events must remain intact.
