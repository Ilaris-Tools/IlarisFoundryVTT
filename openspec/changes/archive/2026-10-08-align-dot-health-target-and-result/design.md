## Context

`IlarisActiveEffect.getDotEffects` currently recognizes wound keys only. `applyDotDamage` accepts any health prefix, rolls a value, falls back to `PROFAN`, applies damage through `_applyDamageDirectly`, then describes the roll total as health points based on the path spelling. The shared damage helper actually chooses the health pool from configured damage-type behavior. The Actor field is singular `system.gesundheit.erschoepfung`; the existing spec documents a plural spelling. Current Pandämonium data uses wound DOT, so its behavior must remain intact.

## Goals / Non-Goals

**Goals:** Discover wound and exhaustion DOTs, make key and damage-type behavior agree before any health mutation, retain a legacy plural key alias, and describe the actual rolled damage without overstating resulting health points.

**Non-Goals:** Replace the shared damage engine, change combat timing, rewrite all spell data, or change Pandämonium's wound profile.

## Decisions

1. Treat the key as a declaration of intended health pool and the configured damage type as authority for damage behavior. Accept only exact supported health paths: `system.gesundheit.wunden`, canonical `system.gesundheit.erschoepfung`, and saved-data alias `system.gesundheit.erschoepfungen`. Prefix matches to arbitrary nested paths are not valid DOT targets. The plural alias has the same exhaustion intent; new authoring uses singular.
2. Resolve the type with the existing `resolveDamageType` registry helper before calling `_applyDamageDirectly`. Reject `exists: false`, healing types, or a mismatch between `behavior.targetsErschoepfung` and key intent. For a missing type, the established `PROFAN` default can remain only for wound DOTs; it must never silently turn an exhaustion DOT into wound damage. Validation occurs before the roll or health mutation so an invalid tick produces one warning and no chat claim of applied damage.
3. Apply finite and infinite ticks through the same validated path. Keep owner-turn dispatch, formula evaluation, WS/LEP rules, and native damage chat unchanged. The supplemental source message names the effect and rolled typed damage; it does not equate the roll with wound or exhaustion points. Prefer the existing chat-card rendering convention, with safe content composition.
4. Validate DOT source change pairs when Pre-Effects are materialized so newly authored changes cannot persist a contradictory key/type pair. Retain saved legacy data and validate it at tick time as well. Do not duplicate the damage-type registry.

## API Surface

- Documents and dice: [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), and [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html).
- Existing Hooks: [`combatTurn`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html) and [`combatRound`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html) each receive `(combat, updateData, updateOptions)`; [`updateCombat`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) follows `(combat, changed, options, userId)`. This proposal adds no Hook and leaves dispatch order intact.
- Existing helper: `resolveDamageType` in `shared-dialog-helpers.js` is the system registry adapter. No new `foundry.utils.*` helper is required. The [community wiki API guide](https://foundryvtt.wiki/en/development/api) was checked for utilities; the official v14 docs govern document and Hook signatures.

## Testing Strategy

- Unit tests should drive the public DOT discovery and application behavior with a configured type registry and observe both health fields, warning/chat outcomes, and shared damage helper calls. Test canonical and plural exhaustion, wound defaults, wrong pool, invalid/healing type, invalid formula, and a low roll that yields fewer health points than its roll total. Do not mock the system-internal damage helper where a spy or Actor/document boundary is available.
- Preserve finite and infinite owner-turn dispatch tests, adding an exhaustion case without loosening timing assertions.
- E2E should create a temporary exhaustion DOT with a configured exhaustion damage type in a started Encounter, advance one eligible owner turn, inspect exhaustion and wounds, and verify the supplemental chat wording. Re-run Pandämonium wound DOT and passive-Zone timing cases. Restore health, effects, Combat, and chat through existing fixtures.

## Risks / Trade-offs

- [A world lacks an exhaustion-targeting type] → Fail the exhaustion DOT visibly and leave health unchanged; require an actual configured type for E2E.
- [Plural saved key persists] → Recognize it as an alias for discovery and validation without silently rewriting stored effects.
- [Shared damage calculation applies less health change than rolled value] → Report the roll as damage, not a count of wounds or exhaustion points.

## Migration Plan

No bulk migration. Newly authored DOTs use the singular path. Existing plural effects remain readable; invalid saved pairings warn and do not apply until corrected. Roll back code and spec changes together if required; no source pack rewrite is planned.

## UI Ordering

Not applicable: only warning and chat wording change; no controls or list ordering change.

## Open Questions

None blocking. Confirm whether current world damage types include an exhaustion-targeting entry and create a test-owned one if the E2E baseline does not.
