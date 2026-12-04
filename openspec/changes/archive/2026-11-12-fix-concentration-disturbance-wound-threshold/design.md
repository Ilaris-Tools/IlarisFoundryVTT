## Context

`_applyDamageDirectly` computes `inflictedWounds` from WS/WS\* before applying health changes. In LEP mode it then replaces `woundsToAdd` with remaining LEP damage, and currently passes that replacement value to concentration disturbance handling. This can request a Willenskraft check for a subthreshold hit. The damage route already creates an event ID and deduplicates repeated owner-routed delivery before invoking the helper.

## Goals / Non-Goals

**Goals:**

- Base concentration disturbance eligibility and difficulty on the same wound calculation used by threshold damage.
- Keep a single disturbance request per damage-helper invocation and preserve event-ID deduplication in owner-routed damage.
- Preserve independent prompts for separate qualifying hits.

**Non-Goals:**

- Change the Willenskraft difficulty formula or concentration interruption outcome.
- Add a second deduplication layer or merge distinct damage events.
- Change damage, LEP, or chat presentation behavior.

## Decisions

- Pass `inflictedWounds` into `requestConcentrationDisturbance` and gate the call on `inflictedWounds > 0`. This value is captured before LEP mode repurposes `woundsToAdd` as residual health damage.
- Leave socket event delivery and its existing event-ID deduplication unchanged. Unit coverage will verify that one invocation requests one check, while two invocations remain independently eligible.
- Extend the existing E2E-051 scenario only after coordinating with the concurrent sphere-preview work; until then the E2E task remains explicitly pending for the parent.

Alternatives considered: calculating a second LEP-specific threshold at the request site duplicates damage rules; deduplicating by caster/time could suppress valid separate hits. Both are rejected.

## API Surface

- Foundry class used by existing code: [`Actor#update`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#update); no change to its use or signature.
- Hooks listened to or triggered: none added or changed. Existing `Ilaris.postSkillRoll` remains unchanged.
- `foundry.utils.*` helpers: none added or changed.
- Community wiki helper review: no helper is needed for this arithmetic-only change.

## Risks / Trade-offs

- [Risk] A caller may interpret damage points as wounds → Mitigation: derive the count only from the helper's existing WS/WS\* wound calculation, before LEP adjustment.
- [Risk] A broad deduplication change could hide valid checks on separate hits → Mitigation: retain event-ID deduplication as-is and explicitly test independent invocations.

## Migration Plan

No data migration. Rollback by reverting the helper change; no persistent state or serialized schema changes.

## Testing Strategy

- Unit tests use the existing dynamic import and real-module `jest.spyOn` pattern in `scripts/combat/_spec/shared_dialog_helpers.test.js` to observe `requestConcentrationDisturbance` at its module boundary.
- Cover threshold and LEP modes for subthreshold and one-wound damage, and separate applications for independent prompts.
- E2E-051 should visibly verify that subthreshold damage opens no Willenskraft dialog, then verify one qualifying hit opens one dialog and one failed roll detonates once. Existing fixture cleanup and diagnostic collection remain in force.
- Runtime execution is coordinated by the parent agent; this task does not mutate the user's Foundry test world.
