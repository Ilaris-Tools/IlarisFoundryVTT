## Why

The world stacking setting and each modifier's local “Addieren / Stärkster übernatürlicher Effekt” field appear to express the same decision, while the resolver actually uses both. This is confusing and can make a world setting seem ineffective.

## What Changes

- **BREAKING behavior change:** In Ilaris mode, the world policy alone determines competition among applicable supernatural modifiers; in Foundry mode, they add as configured by Foundry behavior. Ordinary and Vorteil contributions stay additive.
- Remove the local stacking choice from both authoring surfaces and the LLM proposal contract after auditing existing `add` entries such as Fesselranken and Bannschwert. These supernatural entries then follow the same world policy.
- Preserve saved effects and explain the changed result in release/reimport guidance; a mode switch recalculates existing effects without recreating them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `rule-aware-active-effect-modifiers`: World-authoritative competition and removal of the ambiguous local policy.
- `settings`: Stacking-mode explanation and behavior.
- `spell-pre-effect-quick-reference`: Authoring and migration guidance.
- `llm-pre-effect-generation`: Generated modifiers no longer request a local stacking policy.

## Impact

The shared modifier resolver, Pre-Effect and ActiveEffect editors, LLM proposal contract, existing effect data, and settings copy change. Foundry APIs touched: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html). Hook events: none added or changed. Review current use of `foundry.utils.deepClone`; prefer existing Actor effect collection APIs.

## Testing Impact

Unit scenarios: overlap in each mode, ordinary/Vorteil additions, positive and negative competitors, and saved local `add` values. Update resolver tests only for the intended policy change. E2E: extend `e2e-031`, `e2e-057`, and `e2e-027`; verify persisted effects before/after a world-mode switch in `ilaris-e2e-world-v14363-r1` as GM, with a player roll observing the result. Reuse existing effect-setup helpers in `e2e/shared`.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is B03 and deliberately changes existing supernatural stacking semantics; the delta covers resolver, setting, guide, and LLM generation. API evidence links Actor, ActiveEffect, and ClientSettings, with no new Hooks. Existing resolver/E2E tests must change only where the world-only rule changes them. No eager data migration is planned; old flags remain readable but inert, and rollback requires the previous version plus world backup. UI ordering is simpler in both effect editors because the local dropdown disappears. A separate reviewer should check the shipped `add` audit and breaking-change wording during apply.
