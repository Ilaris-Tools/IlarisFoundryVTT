## Why

Maneuvers already use the shared Pre-Effect editor and runtime, but their Item sheet has no AI proposal action. Reusing the spell generator unchanged would invent spell-only fields and miss maneuver activation, input, and defensive outcomes.

## What Changes

- Add a GM-only, review-before-write proposal for `manoever` Items using the existing shared Pre-Effect review infrastructure and a maneuver-specific prompt/validator contract.
- Ground activation (`onConfirmedHit` or `onSuccessfulDefense`), target direction, input-dependent values, and optional resistance in the maneuver's actual rule text and configured data. Unsupported or ambiguous mechanics remain manual, with no orphan Pre-Effects.
- Permit selective replacement of maneuver `system.preEffects` only after a visible comparison and explicit GM acceptance. Keep maneuver modifications, input, and other Item fields unchanged unless a later proposal separately supports them.
- This is additive beta authoring behavior. No released-data migration or breaking change is expected.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `llm-pre-effect-generation`: Support a constrained maneuver proposal mode and review.
- `maneuver-pre-effects`: Generated maneuver effects obey the existing activation and target semantics.

## Impact

- `ManoeverSheet`, shared `PreEffectItemSheet`, generator prompt/validator/review, and the shared Handlebars review partial. Consume the shared patterns from `codify-pre-effect-authoring-knowledge`; no compendium source edit is planned.
- Foundry API: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), and [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html). Hooks: none. Utilities: existing `foundry.utils.deepClone`; verify helper behavior before use.

## Testing Impact

- Unit: prompt, parser, review, stale-Item protection, wrong Item type, unsupported maneuver text, activation and target direction, and existing spell mode regressions.
- E2E: extend E2E-059 or add a maneuver-focused case for GM proposal, selective acceptance, reopen, cancel, and player denial; use E2E-035 to verify a generated Binden-style defensive effect applies to the attacker only after successful defense.
- Environment: isolated `ilaris-e2e-world-v14363-r1`, GM plus defender player for the cross-owner case, deterministic maneuver and Actor snapshots. Reuse shared E2E fixture helpers only when they serve both item types.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES.** Scope is maneuver Pre-Effect authoring only; no automatic rewrite of maneuver input or attack modifications. Existing `llm-pre-effect-generation` and `maneuver-pre-effects` requirements cover the new behavior. Foundry Item, ItemSheetV2, and ClientSettings APIs are identified above; method signatures require v14 verification during apply. Unit and browser tests cover acceptance, denial, and combat direction. No migration is required; cancellation and stale-review rejection preserve the Item. UI ordering uses the existing Pre-Effect section above Automation, with a maneuver-specific label. Apply after the shared authoring knowledge change so the skill and generator use the same maneuver patterns.
