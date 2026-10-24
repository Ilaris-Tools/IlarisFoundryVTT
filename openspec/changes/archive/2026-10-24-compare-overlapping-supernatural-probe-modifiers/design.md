## Context

`FertigkeitDialog._getIlarisProbeResult()` currently calls `resolveIlarisModifiers()` once per eligible semantic target and sums those independent results. This correctly discovers `probe`, `talent`, and attribute modifiers, but each call selects its own supernatural winner. A Zähigkeit roll with +1 general probe and +10 talent therefore displays +11. The resolver already compares all matching candidates within one call and records selected/suppressed components.

## Goals / Non-Goals

**Goals:** Give one roll one supernatural comparison group across all eligible semantic targets; preserve ordinary and Vorteil addition, opposite-sign handling, Foundry stack mode, and the existing result ledger.

**Non-Goals:** Change target IDs or effect source classification; migrate saved data; alter damage/prepare comparison groups; change roll dialog layout.

## Decisions

1. Let the existing resolver accept one target or an array of targets. A modifier matches if its normalized target is in that set; all other selectors and phase checks stay unchanged. Keep single-target callers unchanged. This reuses the existing selection, comparison, and ledger logic rather than writing a second cross-target selection pass in the dialog.
2. The skill dialog passes its existing eligible target set in one resolver call. It derives that set as today: general `probe`, optional `talent`, and applicable attribute targets. The one returned result provides value, selected, suppressed, and suppression state. Do not pre-collapse the list of active effects or mutate their source data.
3. Use observable control cases to guard ordinary + supernatural = +11, no selected talent = +1, Ilaris supernatural overlap = +10 with a suppressed +1 ledger entry, opposite-sign winners, and Foundry mode = +11.

## API Surface

- [Actor#allApplicableEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#allApplicableEffects) remains the source of applicable effect documents. No Foundry class is extended. No Hook event is used or emitted. No new `foundry.utils.*` helper is needed; the resolver uses native arrays and Sets. The community wiki API page timed out during review; official Foundry v14 API documentation is authoritative for the Actor call.

## Testing Strategy

- Add a pure resolver unit case for a target array and an unchanged single-target case in `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js`. Extend `scripts/skills/_spec/skills-api.spec.js` for the actual dialog calculation and selected/suppressed ledger. Follow the existing real-module test fixtures without mocking the resolver.
- Extend the visible `e2e-006` skill-dialog flow with temporary source-tagged supernatural effects and a Zähigkeit selection. Assert displayed modifier and rolled total; clean only test-created effect IDs. Recheck existing skill and effect E2E cases.

## Risks / Trade-offs

- [Broadening comparison] → Restrict grouped targets to one skill/attribute roll; other resolver consumers still pass a single target.
- [Ordinary regressions] → Explicit +11 ordinary control and Foundry-mode control.
- [User-owned test-world B03 data] → Preserve exact data, use a canonical temporary baseline only if safe, and never delete the user's manual test effects as cleanup.

## Migration Plan

No data migration. Existing effects receive the corrected calculation on the next roll. Rollback restores the old per-target calculation; no document conversion is required.

## Open Questions

None for the rule behavior. Runtime validation is contingent on a canonical test-world baseline without disturbing the user's current B03 examples.
