## Why

Four elemental wall spells still have no structured Zone source data, while the two authored walls leave their different beta boundaries scattered across documentation. A single reviewed wall-family change can make all six spells placeable and apply the effects the current Zone lifecycle can represent without implying that Foundry enforces physical barriers or timed escape attempts.

## What Changes

- Author persistent, freely placed, Mächtige-scaled rectangular Zones for _Gletscherwand_, _Orkanwand_, _Wasserwand_, and _Wand aus Erz_; add the missing dimension scaling to _Wand aus Dornen_. Preserve _Wand aus Flammen_'s existing behavior.
- Reuse the _Wand aus Flammen_ entry interpretation for _Gletscherwand_ (KO 12 against _Erfrieren_) and _Orkanwand_ (KK 16 against _Zurückstoßen_). Reuse the _Wand aus Dornen_ table-managed traversal resistance for _Wasserwand_'s initial KO 16 entry attempt, with an entry-only event filter so ordinary exits do not masquerade as timed escape attempts.
- Add a narrowly validated, fixed exhaustion-point consequence for an eligible Zone traversal. _Orkanwand_ uses 2 points plus 1 per purchased Mächtige-Magie QS. This is a direct Actor health update, not wound-threshold damage.
- Keep hardness, regeneration, climbing, physical blocking, and timed escape attempts manual. In particular, _Wasserwand_'s KO 16 exit attempt every two initiative phases and 1 exhaustion point **per exit attempt** remain manual. _Wand aus Dornen_'s existing movement-triggered 2W6 remains; scheduling its four-phase exit attempts stays manual. Do not incorrectly award Wasserwand exhaustion on entry.
- Make each spell's beta boundary visible in source-facing guidance and reconcile the stale main-spec statement that _Wand aus Flammen_ is only a one-time damage approximation.
- This **modifies existing behavior** for _Wand aus Dornen_'s geometry, adds Zone behavior for four spells and a reusable traversal consequence, and removes no functionality.

## Capabilities

### New Capabilities

- `elemental-wall-spells`: Spell-by-spell Zone source behavior and explicit beta/manual boundaries for the six reviewed walls.

### Modified Capabilities

- `wall-traversal-triggers`: An eligible traversal can apply a fixed, QS-scaled exhaustion-point consequence once per movement without using wound-threshold damage; existing thorn/fire outcomes remain intact.
- `scalable-zone-spells`: Geometry scaling is required for every reviewed wall, including _Wand aus Dornen_.
- `supported-spell-pre-effects`: Correct the outdated description of _Wand aus Flammen_ as a one-time direct-damage-only approximation.

## Impact

- Four spell `_source/` Items gain Zones, _Wand aus Dornen_ gains geometry scaling, and the existing _Wand aus Flammen_ source is retained. The Zone profile normalization, traversal dispatch, source-data tests, wall E2E cases, and German beta guidance are affected. Compendium packs must be rebuilt.
- Foundry v14 APIs used: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source/owned data; [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) and [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) persistent Zones; [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) `segmentizeRegionMovementPath` for traversal; [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) updates for exhaustion and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) for existing failure markers; [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) for resistance and outcome notices. Existing [`moveToken`](https://foundryvtt.com/api/v14/functions/hookEvents.moveToken.html) dispatch and [`combatRound`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html) Zone-duration handling remain in use with [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html); no new Hook is planned. Existing `foundry.utils.deepClone` is reused during Zone materialization; no new Foundry utility is planned.
- No dependency or world migration is planned for this unreleased beta. Refresh only older owned wall copies in the dedicated test world. Reverting source/code and repacking restores the prior behavior; already created Regions may be deleted or allowed to expire.

## Testing Impact

- Unit: extend `scripts/combat/zones/_spec/zone-profile.spec.js` for valid/invalid fixed exhaustion profiles; `scripts/combat/zones/_spec/zone-lifecycle.spec.js` for one direct exhaustion update per traversal, QS scaling, no wound-threshold conversion, deduplication, and unchanged fire/thorn dispatch; `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` for each wall's authored geometry, triggers, scaling, and manual exclusions; `scripts/items/sheets/_spec/pre-effect-item.spec.js` to ensure unrelated form saves retain source-authored traversal fields.
- E2E: extend `e2e-039-wall-traversal-trigger` with a visible _Orkanwand_ crossing and Actor exhaustion assertion plus _Wasserwand_ KO 16 entry/marker without automatic exhaustion; extend `e2e-048-wall-of-flames-zone` or a focused wall placement case for _Gletscherwand_ entry/_Erfrieren_ and representative QS-scaled geometry. Re-run the existing _Wand aus Dornen_ and _Wand aus Flammen_ paths after source changes.
- Environment: dedicated `ilaris-e2e-world-v14363-r1`, GM plus a player-owned target where the resist prompt is exercised, an active Scene with movable Tokens, freshly packed spell Items, controlled resistance results, and snapshots/cleanup of Regions, Actors, chat, targets, and settings. Reuse `e2e/shared/` fixtures; promote helpers only if several cases need the same wall placement or movement setup.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES.** The scope covers all six reviewed wall spells, but intentionally leaves the rulebook's timed exit attempts, hard barriers, hardness, regeneration, and climbing to the table. The affected requirements are `elemental-wall-spells`, `wall-traversal-triggers`, `scalable-zone-spells`, and `supported-spell-pre-effects`; the v14 Item, Scene, RegionDocument, TokenDocument, Actor, ActiveEffect, ChatMessage, Combat, `moveToken`, `combatRound`, and `foundry.utils.deepClone` surfaces are listed above. Unit, source-data, and visible Foundry E2E coverage are required. Only older owned copies in the dedicated beta test world need refreshing; rollback is source/code revert plus repack, with live Regions removed or expired. UI ordering is not applicable: no editor layout change is proposed; existing German Zone and resistance controls remain in place. **Note:** Source spell text must explicitly explain that Wasserwand's exhaustion applies to manually managed exit attempts and that Regions do not enforce movement; the implementation review should check this before acceptance.
