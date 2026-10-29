## Why

After a successful Binden defense, the current dispatch can apply the continuing VT penalty to the defender instead of the attacker. Its separate immediate `VT -X` maneuver cost is valid, but the two must be shown and applied to the correct actors.

## What Changes

- **Modifies existing behavior:** Apply Binden's continuing effect to the attacking opponent after the defender wins; keep the defender as source for provenance and owner-turn expiry as specified.
- Preserve the immediate `VT -X` penalty on the defender's Binden check. Ensure a single successful use creates exactly one continuing penalty on the attacker.
- For a player who cannot edit the attacker, verify linked, owner-authored attack and defense roll messages on the GM client before applying the effect. Reject mismatched or replayed requests.
- Preserve the established behavior of other defense and hit-triggered maneuvers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `maneuver-pre-effects`: Successful-defense target, immediate-versus-persistent penalty, and expiry.

## Impact

Attack/defense dispatch changes; Binden `_source/` is checked as rule evidence and changes only if an audit finds duplicate data. Foundry APIs touched: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), and [Roll.toMessage](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html#toMessage). Reuse the existing `Ilaris.postAngriff` hook and system socket listener; no new Foundry Hook is registered. Reuse existing maneuver dispatch and `Actor.createEmbeddedDocuments`; check `foundry.utils` collection helpers before introducing custom iteration.

## Testing Impact

Unit scenarios: defender-wins dispatch target/source, no self-application, one continuing effect, separate immediate maneuver cost, validated message provenance, and concurrent replay rejection. Update `angriff.spec.js` and combat-dialog handler tests. E2E: extend `e2e-035` from a direct processor call to a real defense-dialog Binden result, then assert defender's -X on the current check, attacker's later penalty, and expiry in `ilaris-e2e-world-v14363-r1` with attacker/defender actors and GM/player sessions. Run `npm run pack-all` only if Binden source changes.

## Proposal Self-Review

Decision: **PASS**. Scope is C03's defender-wins target, cross-owner authority, and one-effect guarantee; the immediate `VT -X` remains intentional. The maneuver delta covers both actors, failure, forged evidence, and replay. Actor/ActiveEffect/Combat/ChatMessage/Roll API evidence is linked; the existing attack hook and socket are reused. A two-user defense-dialog E2E closes the direct-processor test gap, and concurrent-message unit coverage protects the GM boundary. No schema migration is needed; wrong effects already present in a world require manual cleanup, and the prior system version is rollback. UI ordering is not applicable; the current defense summary remains in place.
