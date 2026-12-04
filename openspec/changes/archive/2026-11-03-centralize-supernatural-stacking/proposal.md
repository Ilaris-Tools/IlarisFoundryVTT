## Why

The world stacking setting and each modifier's local “Addieren / Stärkster übernatürlicher Effekt” field appear to express the same decision, while the resolver actually uses both. This is confusing and can make a world setting seem ineffective.

## What Changes

- **Modifies unreleased beta behavior:** In Ilaris mode, the world policy alone determines competition among applicable supernatural modifiers; in Foundry mode, they add as configured by Foundry behavior. Ordinary and Vorteil contributions stay additive.
- Remove the local stacking choice and field from both authoring surfaces, the data model, and the LLM proposal contract after auditing existing `add` entries such as Fesselranken and Bannschwert.
- Migrate all affected spell/liturgy and effect source data, rebuild compendiums, and migrate existing owned spells and ActiveEffects in the pre-release test world through Foundry Document APIs. Do not leave a legacy stacking branch, inert field, or transitional authoring path in the released code.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `rule-aware-active-effect-modifiers`: World-authoritative competition and removal of the ambiguous local policy.
- `settings`: Stacking-mode explanation and behavior.
- `spell-pre-effect-quick-reference`: Authoring and migration guidance.
- `llm-pre-effect-generation`: Generated modifiers no longer request a local stacking policy.

## Impact

The shared modifier resolver, Pre-Effect and ActiveEffect editors, LLM proposal contract, existing spell/effect data, and settings copy change. Foundry APIs touched: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html). Hook events: none added or changed. Review current use of `foundry.utils.deepClone`; prefer existing Actor effect collection APIs.

## Testing Impact

Unit scenarios: overlap in each mode, ordinary/Vorteil additions, positive and negative competitors, and one-time source/world migration with no remaining local field. Update resolver tests only for the intended policy change. E2E: extend `e2e-031`, `e2e-057`, and `e2e-027`; verify migrated spell/effect data and results across world-mode switches in `ilaris-e2e-world-v14363-r1` as GM, with a player roll observing the result. Reuse existing effect-setup helpers in `e2e/shared`.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is B03 before any release; the delta covers resolver, settings, guide, generator, and complete migration of spell/effect data. API evidence links Item, Actor, ActiveEffect, and ClientSettings, with no new Hooks. Existing tests change only for the intended world-only policy; migration tests must show no remaining local field. Rollback uses the pre-migration test-world backup and prior source revision. UI ordering is simpler in both effect editors because the local dropdown disappears. A separate reviewer should check the source/world migration and absence of legacy code before completion.
