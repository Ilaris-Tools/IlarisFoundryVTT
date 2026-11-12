## Context

The current attack dialog resolves ordinary semantic effects through `resolveIlarisModifiers`, exposes applied and suppressed rows from its ledger, and computes the ordinary modifier subtotal. Separately, melee and ranged dialogs capture an armed attack context and add `getArmedAttackBonus(...)` directly to AT. The current armed snapshot is also used after resolution to spend a charge and, only on a confirmed hit, add damage. The recent `clarify-armed-effect-preview-and-disclosures` change added a visible ranged-only armed row and subtotal, but deliberately did not unify selection or presentation.

The desired boundary is narrow: make the attack-start armed bonus a transient resolver candidate with attack type in context. Keep the serialized `system.ilarisArmedCombat` payload and its trigger/lifecycle behavior unchanged. The resolver must be able to return selected and suppressed candidates without mutating source effects or the immutable attack snapshot.

## Goals / Non-Goals

**Goals:**

- Route armed AT candidates through the same resolver and ledger as ordinary `ilarisModifiers`, including selector/context matching and the configured Ilaris or Foundry stacking mode.
- Supply `attackType: melee | ranged` in the resolver context, alongside existing weapon skill/talent context where available.
- Use the same localized source labels and row formatting for selected and suppressed armed candidates as generic modifier rows. Compute AT once from the unified result and show one subtotal/total.
- Keep armed snapshot selection and lifecycle orthogonal to whether its numerical contribution wins: every matching attack consumes one charge once, even if the AT candidate is suppressed.
- Preserve attack-start snapshot semantics, optional source-item filtering, wrong-scope non-consumption, hit-only damage, and `onExhaust` deletion behavior.
- Present selected/suppressed AT sources and one total in the attack dialog. On the effect sheet show the configured bonus and lifecycle facts (trigger, source-item restriction, remaining charges, hit-only damage), and explain that final AT stacking is evaluated for each matching attack. Remove the prior `steht deshalb nicht in Modifikatorenliste` hint.

**Non-Goals:**

- Change trigger names, scope matching, effect ownership/authorization, source item identity rules, attack resolution order, or damage semantics.
- Migrate, rename, or otherwise change persisted fields; alter compendium data; or change the existing stacking policy for non-armed modifiers.
- Persist suppression state to an ActiveEffect or suppress the entire armed effect because its AT candidate loses.

## Decisions

1. **Represent the armed snapshot as ephemeral semantic candidates.** Adapt each matching snapshotted effect's resolved attack bonus into the resolver's input/ledger contract (source identity/name, numeric value and supernatural provenance). Do not write a synthetic modifier into the ActiveEffect. Preserve the `effectId`, source item filter result, remaining charge snapshot, and any damage fields separately for lifecycle resolution. The implementation should reuse the resolver's matching and candidate selection machinery rather than duplicate strongest-positive/negative rules in the dialog.

    _Alternative considered:_ convert the stored armed payload into persistent `system.ilarisModifiers`. Rejected because this changes serialized data and lifetime semantics, risks making a one-use bonus apply outside the next matching attack, and requires migration/cleanup.

2. **Give attack type an explicit resolver context dimension.** Add the minimum context field needed for armed scope/selector resolution (`attackType: melee` or `ranged`) and pass it from both attack dialogs. A scope of `any` matches either; a mismatched scope is filtered before the resolver and remains outside the consumed snapshot. Keep source-item-only filtering in the established armed snapshot matcher, since it is a lifecycle eligibility rule rather than numeric stacking.

    _Alternative considered:_ infer attack type from the weapon's item document in the generic resolver. Rejected because the dialogs already know the resolved attack flow and explicit context avoids hidden document lookups.

3. **Reuse existing source classification and stacking policy.** Armed supernatural AT candidates participate in the same Ilaris-mode strongest positive and strongest negative selection as other supernatural candidates. Ordinary armed candidates remain additive; Foundry mode adds every matching candidate according to the resolver's configured mode. The ledger marks each candidate selected or suppressed and retains source name/value. Suppression affects only the AT number, never the armed effect's trigger, charge, or hit-only damage.

    _Alternative considered:_ always add armed bonuses after the resolver. Rejected because that recreates the stacking inconsistency. Treating a suppressed candidate as an untriggered effect is also rejected because numerical stacking and one-use attack eligibility are independent.

4. **Use one canonical attack contribution result for formula and display.** The attack dialog obtains one resolved AT result, derives the modifier subtotal/total and formula from that value, and renders the unified ledger rows once. Remove the separately appended armed row to prevent duplication. The effect configuration sheet has no concrete attack context or competing-effect set, so it SHALL show the configured bonus and lifecycle facts and explain that final AT stacking is evaluated per matching attack. It SHALL NOT claim to show a selected/suppressed attack-time ledger or total.

    _Alternative considered:_ show a selected/suppressed total on the effect sheet. Rejected because the sheet has no specific attack context or competing-effect set, making that preview misleading.

5. **Leave attack resolution ownership and ordering intact.** Continue to snapshot before the roll. Continue to dispatch the existing `armedAttackResolved` resolution path exactly once after the attack outcome is known. Consumption stays tied to a matching snapshot and occurs for hit, miss, or successful defense; hit damage is appended from the snapshot only on confirmed hit. Wrong scope or source item never enters that snapshot and consumes nothing. Preserve owning-item and linked-marker cleanup when the exhausted effect requests it.

    _Alternative considered:_ consume only when the bonus is selected by the ledger. Rejected because a matching charged effect represents a one-use preparation applied to that attack; suppression only changes numerical contribution and must not refund or preserve the charge.

6. **Keep presentation semantic and localized.** Use the existing Handlebars/template row rendering and structured dialog context. In attack dialogs show the armed source name and AT amount with an applied/suppressed indication as part of the existing ledger. On the effect sheet show configured trigger (“Nächster passender Angriff”), attack scope/source-item restriction, remaining charge, configured AT bonus and optional hit-only damage, and explain that contextual stacking is decided in the matching attack dialog. Remove the misleading modifier-list disclaimer. Do not create duplicate totals or a second armed subtotal.

## API Surface

- **Foundry classes:** Existing `Actor` embedded-document APIs are used by the armed lifecycle to update/delete ActiveEffects and, where configured, owned Items ([Actor v14](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect v14](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Item v14](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html)). Existing `ActiveEffectConfig` integration supplies effect-sheet presentation ([ActiveEffectConfig v14](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html)). No new Foundry subclass is intended.
- **Hooks:** No new Hook is intended. Verify the current effect configuration integration's existing `renderActiveEffectConfig` subscription, if touched, against the exact v14 signature in [Hooks v14](https://foundryvtt.com/api/v14/classes/foundry.helpers.Hooks.html); preserve rather than broaden it.
- **Utilities:** No new `foundry.utils.*` helper is assumed. The attack snapshot must remain stable; check `foundry.utils.deepClone` and the community wiki's documented cloning guidance before deciding whether existing snapshot construction needs it ([Foundry utils v14](https://foundryvtt.com/api/v14/classes/foundry.utils.html), [community API wiki](https://foundryvtt.wiki/en/development/api)). Prefer existing project helper behavior if already sufficient.
- **System APIs:** `resolveIlarisModifiers`, armed snapshot/matching helpers, `getArmedAttackBonus`, and the existing `armedAttackResolved` socket lifecycle are system-owned APIs, not Foundry APIs; retain their current boundary and prevent duplicate resolution.

## Testing Strategy

- Unit-test pure resolver behavior with synthetic candidate input: attack-type selectors/scopes, Ilaris mode strongest positive and negative supernatural selection, Foundry additive mode, ordinary additions, source-name ledger status, and exact total.
- Attack-dialog unit tests should assert melee and ranged formula/display agreement, each candidate represented exactly once, and suppressed rows disclosed without being added to the total. Reuse the existing dynamic import / `Object.create` dialog test boundaries where appropriate; avoid internal-module mocks when a real module spy or boundary fixture works.
- Armed lifecycle unit tests should demonstrate that an attack snapshot still consumes exactly one charge on every matching resolution even when its AT candidate is suppressed; preserve wrong-scope and source-item filter behavior, miss/defense consumption, hit-only damage, `onExhaust` cleanup, and no double consumption.
- E2E-033 should cover a visible matching attack with overlapping armed and ordinary/supernatural AT sources, selected and suppressed rows, one total that agrees with the roll, and charge decrement despite suppression. Inspect the effect sheet for configured bonus and lifecycle facts without asserting a context-dependent selection there. Existing E2E-033 cases must remain in the regression run. Use deterministic fixture setup/teardown and the isolated E2E world.

## Risks / Trade-offs

- [The ordinary resolver may currently assume every candidate originates in an ActiveEffect] → Introduce the smallest transient-candidate adapter at the resolver boundary and keep document lifecycle references separate; add ledger tests before dialog integration.
- [Attack type or weapon selector context may be incomplete in one dialog path] → Trace both melee and ranged context construction and add a scenario for each before implementation is considered complete.
- [A previously displayed raw armed bonus may disappear under Ilaris stacking] → This is intentional; display the suppressed amount and reason while retaining one charge consumption.
- [Refactoring preview and roll construction could count a bonus twice] → Build formula and display from the same unified resolved value and assert candidate uniqueness and arithmetic for both dialogs.
- [Resolver re-evaluation during dialog refresh could use a changed effect state] → Keep attack-start snapshot data authoritative for this attack; do not query current effects again to determine its armed AT or charge outcome.

## Migration Plan

No migration, persisted schema change, or compendium update is required. Rollback consists of reverting the ephemeral candidate adapter, attack context wiring, and presentation changes. Existing serialized `system.ilarisArmedCombat` data and charge counts remain valid and continue to use the established lifecycle.

## Open Questions

None. Implementation should verify the exact existing integration points and Foundry v14 API signatures in the specified tasks.
