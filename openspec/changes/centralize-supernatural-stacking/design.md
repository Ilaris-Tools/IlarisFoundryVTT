## Context

`ilaris-modifier-resolver.js` currently uses the world mode and each modifier's `stacking` flag. Existing ActiveEffects and compendium data contain `add` and `strongest-supernatural`; the Pre-Effect and ActiveEffect editors expose that flag. The current rule spec requires the local flag. The requested simpler policy intentionally changes that contract.

## Goals / Non-Goals

**Goals:** One world-level decision for supernatural competition; ordinary and Vorteil additions remain unchanged; migrate every pre-release spell/effect instance and remove the local field entirely.

**Non-Goals:** Alter native Foundry `changes`, recast replacement, or the magnitude comparison algorithm.

## Decisions

1. In `ilaris` mode, every matching modifier whose _effect source_ is supernatural enters the strongest-positive/strongest-negative comparison. In `foundry` mode, all matching semantic modifiers add. The resolver no longer reads a local stacking value. Alternative: expose an “advanced exception” per modifier; rejected because it recreates the confusing local policy. Existing Fesselranken/Bannschwert `add` entries are audited and brought under the world rule. Maneuver effects such as Binden and Umklammern are ordinary effects, so their formerly local `add` behavior is represented by `ilarisSource: ordinary` at creation and in migrated test-world effects.
2. Remove the local select and field from both editors, the modifier schema/defaults, and the LLM prompt/validator. New data cannot write it.
3. Migrate `_source` JSON for spells, liturgies, maneuvers, and other affected Items/ActiveEffects, including nested form Pre-Effects and embedded effect data, then pack. Use a one-time Foundry Document API migration for owned test-world spell Items and Actor/Item ActiveEffects. Inventory before and after; require zero persisted local stacking keys. Do not keep a runtime compatibility shim.
4. Reuse the current resolver's selected/suppressed ledger and the world setting. Separate ordinary/Vorteil classification still decides additive behavior.

## API Surface

- Classes: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) `update` for owned spells, [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) `allApplicableEffects` and embedded-document updates, [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) `get`.
- Hooks: none added, listened to, or triggered explicitly.
- Utilities: inspect existing `foundry.utils.deepClone` for editor drafts; use the existing effect collection. Check [community API guidance](https://foundryvtt.wiki/en/development/api) before creating any helper.

## Risks / Trade-offs

- Existing pre-release test-world data must be updated without touching user-customized rule text or unrelated fields. Back up exact documents, use `Item.update` and embedded-document APIs, and verify the post-migration inventory.
- A source-classification error could suppress an ordinary effect. Keep ordinary/Vorteil control tests and inspect formerly additive source entries explicitly.

## Migration Plan

Before release, remove `stacking` from all relevant `_source` entries, rebuild packs, and run the one-time migration against the development/test world through Foundry Document APIs. Store a recoverable backup of touched document data and verify zero remaining local stacking keys in source, compendiums, and owned Items/ActiveEffects. Rollback restores that backup and the prior source revision. No legacy reader, field, or ongoing migration code ships.

## Testing Strategy

Pure resolver tests cover both modes, ordinary/Vorteil behavior, opposite signs, and same-effect overlap. Source-data checks reject any local stacking key. E2E verifies migrated spells/effects and mode switches plus both editors. Run `PackAndRestart` after source migration and before E2E.
