## Context

`ilaris-modifier-resolver.js` currently uses the world mode and each modifier's `stacking` flag. Existing ActiveEffects and compendium data contain `add` and `strongest-supernatural`; the Pre-Effect and ActiveEffect editors expose that flag. The current rule spec requires the local flag. The requested simpler policy intentionally changes that contract.

## Goals / Non-Goals

**Goals:** One world-level decision for supernatural competition; ordinary and Vorteil additions remain unchanged; old saved effects remain readable.

**Non-Goals:** Alter native Foundry `changes`, recast replacement, or the magnitude comparison algorithm.

## Decisions

1. In `ilaris` mode, every matching modifier whose _effect source_ is supernatural enters the strongest-positive/strongest-negative comparison. Ignore a legacy local `stacking` value in resolution. In `foundry` mode, all matching semantic modifiers add. Alternative: expose an “advanced exception” per modifier; rejected because it recreates the confusing local policy. Existing Fesselranken/Bannschwert `add` entries are audited and brought under the world rule.
2. Remove the local select in both editors and stop writing `stacking` for new modifiers, including LLM-generated ones. Keep the persisted field readable for old data until normal data migrations can retire it; do not rewrite every world effect eagerly. The LLM validator may accept a legacy field during transition but SHALL not teach the model to emit it.
3. Reuse the current resolver's selected/suppressed ledger and the world setting. Separate ordinary/Vorteil classification still decides additive behavior.

## API Surface

- Classes: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) `allApplicableEffects`; [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html); [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) `get`.
- Hooks: none added, listened to, or triggered explicitly.
- Utilities: inspect existing `foundry.utils.deepClone` for editor drafts; use the existing effect collection. Check [community API guidance](https://foundryvtt.wiki/en/development/api) before creating any helper.

## Risks / Trade-offs

- Saved supernatural `add` modifiers change meaning when this version loads. Explain this in the breaking-change dialog and release note; provide a rollback path via world backup and previous system version.
- A source-classification error could suppress an ordinary effect. Keep ordinary/Vorteil control tests and test legacy `add` values explicitly.

## Migration Plan

No eager data rewrite. Old `stacking` values remain in documents but are ignored for supernatural comparison; new editors omit them. Reimport compendium Items for corrected authoring defaults. Rollback requires the previous system version and a pre-upgrade world backup to restore prior results.

## Testing Strategy

Pure resolver tests cover both modes, legacy flags, ordinary/Vorteil behavior, opposite signs, and same-effect overlap. E2E verifies mode switches on already-created ActiveEffects and both editors. Restart Foundry before E2E; no compendium repack unless source data is changed.
