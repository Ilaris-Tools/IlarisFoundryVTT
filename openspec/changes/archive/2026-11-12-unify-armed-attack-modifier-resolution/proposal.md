## Why

Armed attack bonuses currently bypass the context-sensitive Ilaris modifier resolver and its selected/suppressed ledger. As a result, an armed supernatural bonus can stack incorrectly with a stronger supernatural AT effect, and the effect sheet and attack dialog present it outside the ordinary modifier breakdown.

## What Changes

- Resolve the snapshotted armed AT contribution through the same attack-context modifier resolver and ledger as ordinary `ilarisModifiers`, with explicit melee/ranged context and existing Ilaris versus Foundry stacking policy.
- Show applied and suppressed armed contributions with their source names in ordinary modifier rows and one accurate total in the attack dialog. On the effect sheet, show the configured bonus and lifecycle details and explain that actual stacking is resolved in attack context; remove the hint that armed effects are absent from the modifier list.
- Explain the one-use trigger and current charge in the effect sheet and attack dialog, while preserving matching, source-item filtering, snapshot timing, charge consumption, hit-only damage, exhaustion cleanup, and exactly-once resolution.
- A matching charged effect SHALL consume one charge even when its numeric AT contribution is suppressed by a stronger supernatural contribution.
- No persisted schema migration or compendium data change is planned.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `armed-combat-effects`: define resolver participation and suppression display without changing the armed trigger lifecycle or hit-only damage.
- `combat`: require attack-context AT resolution and a single complete modifier ledger/total for melee and ranged attacks.
- `rule-aware-active-effect-modifiers`: define armed snapshot contributions as ephemeral resolver inputs, subject to the existing Ilaris supernatural stacking policy and additive Foundry mode.

## Impact

Likely touchpoints include `scripts/combat/dialogs/combat-dialog.js`, `scripts/combat/dialogs/angriff.js`, `scripts/combat/dialogs/fernkampf-angriff.js`, `scripts/combat` armed-effect snapshot/resolution helpers, `scripts/effects/utils/ilaris-modifier-resolver.js`, and the effect configuration template/controller. Existing armed lifecycle tests in `scripts/combat/_spec/` and E2E-033 are affected; modifier resolver tests and attack-dialog tests need focused additions.

Foundry API surface to verify before implementation: `Actor` embedded ActiveEffect APIs for charge updates and deletion ([Actor v14](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect v14](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)); `ActiveEffectConfig` for sheet presentation ([ActiveEffectConfig v14](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html)); and the existing `Hooks` event `renderActiveEffectConfig` if the current integration uses it ([Hooks v14](https://foundryvtt.com/api/v14/classes/foundry.helpers.Hooks.html)). No new Hook is intended. Verify whether existing `foundry.utils.deepClone` or other helpers are needed for immutable attack-start snapshots; do not introduce a new utility without checking the [Foundry utils API](https://foundryvtt.com/api/v14/classes/foundry.utils.html) and [community API wiki](https://foundryvtt.wiki/en/development/api).

This modifies existing numerical resolution and presentation behavior while preserving the trigger/charge lifecycle; it is not purely additive. It removes the misleading “not in Modifikatorenliste” disclosure. It does not change persisted data or require migration.

## Testing Impact

- Unit tests: add resolver cases for armed snapshot contributions in melee and ranged context, ordinary additive behavior, strongest positive and negative supernatural selection, Foundry additive mode, selected/suppressed source ledger, and charge consumption despite numeric suppression. Preserve snapshot timing, every matching outcome including miss/defense, wrong scope/source filter, hit-only damage, onExhaust cleanup, and exactly-once coverage.
- Existing unit tests to update: `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js`, `scripts/combat/_spec/angriff.spec.js`, `scripts/combat/_spec/fernkampf_angriff.spec.js`, and `scripts/combat/_spec/armed-defense-resolution.spec.js` as needed.
- E2E: extend E2E-033 with overlapping armed and supernatural AT effects; verify the visible selected/suppressed rows and single total, one charge consumed on a suppressed bonus, and existing miss/defense, wrong-scope, damage, and exhaustion behavior.
- Environment: use the existing E2E-033 world and player-visible attack dialog; no extra player or new world state should be needed if the existing fixture can create a competing effect. Reuse existing E2E helpers where possible; promote only genuinely reusable setup to `e2e/shared/`. Run against the documented isolated E2E world, not the user's active world.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** The artifacts limit the change to numeric AT resolution and presentation. They explicitly preserve the full `ilarisArmedCombat` matching, attack-start snapshot, optional source-Item filter, charge, hit-only damage, `onExhaust` cleanup, and exactly-once lifecycle.
- **Affected requirements:** Delta specs cover `armed-combat-effects`, `combat`, and `rule-aware-active-effect-modifiers`; each has testable scenarios for attack type, stacking mode, ledger output, and lifecycle behavior.
- **API evidence:** The proposal and design link the relevant Foundry v14 `Actor`, `ActiveEffect`, `Item`, `ActiveEffectConfig`, `Hooks`, and utility docs. Tasks require checking exact existing API signatures and community wiki helper guidance before implementation. No new Hook is intended.
- **Testing impact:** Focused resolver and combat unit tests plus E2E-033 are specified. The E2E uses the isolated world and covers the user-visible selected/suppressed breakdown while preserving charge and damage regressions.
- **Migration / rollback:** No persisted schema or compendium data changes are planned; rollback is a code/template revert with no data migration.
- **UI ordering:** The attack dialog will show source-named selected/suppressed AT rows and one total. The effect sheet will show the configured bonus, trigger, source-item restriction, remaining charge, hit-only damage, and a concise contextual-stacking explanation; it will not imply that it can predict another effect's attack-time selection. The misleading modifier-list hint is removed.
- **Note:** The precise existing effect-sheet integration and current resolver candidate contract must be verified during apply; tasks call this out before implementation. No unresolved product decision blocks the proposal.
