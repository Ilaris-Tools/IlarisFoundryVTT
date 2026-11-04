## Context

The ActiveEffect data model supplies `system.ilarisArmedCombat` as an empty object by default, so a truthiness check treats ordinary effects as armed. The ranged attack roll already adds `getArmedAttackBonus(...)`, but `getAttackSummaryContext` does not include that contribution in its rows or preview total. The shared Pre-Effect summary currently renders the disclosure control before the name.

## Goals / Non-Goals

**Goals:** Hide the armed summary for empty/non-armed payloads; show the armed bonus separately and include it in the preview arithmetic; position the disclosure after the Pre-Effekt name without harming accessibility or small-width wrapping.

**Non-Goals:** Change armed-effect matching, the attack formula, charge spending, damage resolution, persisted effect data, or the dialog's general summary format.

## Decisions

- Treat an armed payload as meaningful when it has a supported trigger, scope, non-zero finite attack bonus, positive remaining charges, or a configured positive damage contribution. This avoids showing the summary for the model's default empty object while retaining visibility of valid charged armed effects whose bonus is zero.
- Derive the preview bonus through the same `getArmedAttackBonus` helper used by the ranged roll, render an explicit `Bewaffneter Kampfeffekt` row (including zero only when a matching armed effect exists), and add it once to `totalMod`. Leave the actual roll formula untouched.
- Order the disclosure after the strong title in the existing semantic `summary`; use the current flex layout and wrapping rules. Keep its screen-reader-hidden text/icon treatment and the summary's accessible label.
- Test the effect summary helper through its existing config class unit boundary and test ranged summary context with matching armed state. Extend E2E-033 for player-visible confirmation; the parent coordinator owns Foundry runtime execution.

## API Surface

- Foundry class used: existing `foundry.applications.sheets.ActiveEffectConfig` subclass [`ActiveEffectConfig`](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html). No class is newly extended.
- The E2E-only ordinary-effect fixture uses [`Actor.createEmbeddedDocuments`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#methods) and `Actor.deleteEmbeddedDocuments` for creation and exact-ID cleanup; product code does not add these calls.
- Hooks listened to or triggered: none.
- `foundry.utils.*` helpers: none.
- The implementation does not add product-runtime Foundry API calls. Community helper guidance was checked at [Foundry VTT Wiki API](https://foundryvtt.wiki/en/development/api); no helper is needed for the payload predicate, preview arithmetic, or isolated document fixture.

## Testing Strategy

- Unit tests: test that an empty armed payload is omitted, a valid armed payload is represented, and a ranged summary with +4 displays the separate contribution and includes it exactly once in the total and heading.
- E2E: extend E2E-033's actual dialog flow to assert a visible Falkenauge Tiergeist +4 row, a total that matches the roll, and one charge consumed. Preserve its existing lifecycle regression coverage.
- Runtime screenshot: inspect the Pre-Effect disclosure after the title and verify no clipping/wrapping regression at the actual sheet width. The change does not alter theme colors, so one theme is sufficient.

## Risks / Trade-offs

- [A valid but unusual legacy payload may omit trigger/scope and contain only data fields] → Recognize the known functional fields and add representative unit cases before implementation.
- [The same bonus could be counted twice if the preview changes also leak into roll construction] → Keep the change confined to `getAttackSummaryContext`; assert preview arithmetic and preserve the actual roll path in regression verification.
- [Narrow sheets may wrap title/disclosure/chips] → Retain flex wrapping and inspect the actual rendered card screenshot.

## Migration Plan

No migration is needed. Rollback consists of reverting the summary predicate, ranged preview row/total adjustment, and template ordering/style edits.

## Open Questions

None.
