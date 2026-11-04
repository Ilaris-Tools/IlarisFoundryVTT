## Context

`_applyDamageDirectly` in `shared-dialog-helpers.js` derives wounds using the applicable WS or WS\* threshold. It currently calls `requestConcentrationDisturbance` only when the target is in the Wunden pool and `inflictedWounds > 0`. `requestConcentrationDisturbance` in `concentration-lifecycle.js` independently rejects a zero wound count. Both gates conflict with the rule: damage is the trigger, while wounds set the check's difficulty. In LEP mode, the existing pre-conversion wound count remains the modifier source even though the health pool stores residual LEP damage.

The prior active change `fix-concentration-disturbance-wound-threshold` encoded the opposite trigger and its tests assert no check for positive subthreshold damage. This change supersedes that behavior and must replace those assertions rather than preserve them as regression expectations.

## Goals / Non-Goals

**Goals:**

- Request one concentration disturbance after each qualifying positive damage application to a concentrating Actor, including subthreshold damage and damage that produces no health-pool delta.
- Use the wound count calculated from the same event before LEP conversion to set difficulty: 16 + 4 per wound.
- Apply eligibility to authored damage targeting either Wunden or Erschöpfung.
- Preserve owner event deduplication, separate-hit independence, success continuity, and failure detonation followed by exact application cleanup.
- Specify the armor boundary clearly: a qualifying amount is positive damage delivered to the system damage application after attack armor mitigation; zero or fully mitigated damage is not delivered as positive damage. WS/WS\* determines the wound modifier, not eligibility.

**Non-Goals:**

- Changing damage, healing, armor, WS/WS\* or LEP calculations.
- Triggering on healing, zero/negative damage, or a hit fully absorbed before system damage application.
- Changing the concentration dialog, its resolution, or cleanup artifact selection.
- Treating non-damage status effects as damage.

## Decisions

1. **Use positive damage-event eligibility separately from wound count.** The damage application determines whether the non-healing event amount is greater than zero, then supplies the already-derived wound count as modifier input. This is preferable to deriving eligibility from Actor pool deltas: normal mode may produce no update below WS\*, while LEP mode can store a residual amount, so pool changes differ for the same rule event.

2. **Keep the pre-LEP wound calculation as the modifier source.** Calculate the count using existing WS/WS\* and armor-bypass behavior before residual LEP conversion. LEP residual damage is not itself a wound count. Do not use the final changed Wunden/LEP field to infer either trigger or difficulty.

3. **Allow zero wounds through the lifecycle request boundary.** `requestConcentrationDisturbance` must distinguish a qualifying zero-wound event from no event. The implementation should represent eligibility explicitly (for example, damage amount plus wound count, or an equivalent event object) instead of using a truthy wound count as the sentinel. Keep a single request per application call; do not introduce a second listener that could duplicate the prompt.

4. **Retain current concentration resolution.** The existing caster-owned dialog and `Ilaris.postSkillRoll` handling continue to own success and failure. Failed checks still detonate applicable spheres before exact concentration cleanup. Existing owner request deduplication remains intact. Separate calls to the damage application remain separate events.

5. **Treat system-entry amount as the armor boundary.** The requirement concerns positive damage handed to the system damage application after attack armor mitigation. If current callers pass pre-mitigation values, apply-phase implementation must correct or clarify that boundary at the caller before using the amount as the trigger. Do not infer damage from a later health-pool delta.

Alternatives considered: retaining wounds as the trigger was rejected because it contradicts the rule and fails for subthreshold damage; observing Actor updates was rejected because it misses events with no update and conflates LEP storage; adding an independent damage hook was rejected because existing centralized damage paths already converge on `_applyDamageDirectly` and an extra hook risks duplicate prompts.

## API Surface

- Foundry class used: [`Actor`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), through existing `Actor#update` calls in damage application and concentration request persistence. No new Actor methods are proposed.
- Hook events: no new Hook event is introduced. Existing concentration lifecycle handling uses `updateActor` with callback `(actor, changed, options, userId)` and the system event `Ilaris.postSkillRoll` with `(dialog, payload)`. Preserve their current use and verify signatures against the project's v14 runtime/API documentation during implementation.
- `foundry.utils.*`: no utility is proposed for this change. Existing `foundry.utils.getProperty` use in update handling is unchanged; check the community wiki for an existing helper before adding any utility.
- Community wiki: https://foundryvtt.wiki/en/development/api

## Risks / Trade-offs

- [Risk] The damage argument may be upstream of armor mitigation in one caller → [Mitigation] Audit every `_applyDamageDirectly` caller and define/preserve a post-mitigation input at the system damage boundary; add caller-level regression coverage where needed.
- [Risk] Allowing zero wounds at the lifecycle API could accidentally permit calls without a real event → [Mitigation] Pass explicit positive-damage eligibility from the damage application, and keep zero, healing, and pre-application armor absorption excluded.
- [Risk] Existing tests encode the incorrect gate → [Mitigation] Replace only the contradicted no-prompt expectations with observable positive-damage prompt assertions; retain unrelated damage and concentration coverage.

## Migration Plan

No persisted data migration is required. Update the combat and lifecycle code/tests in one change, supersede the prior active wound-threshold delta and its contradicted tests, then run the required unit and E2E verification. Roll back by reverting the behavior, its tests, and this requirement delta together. Do not archive the prior wound-gated requirement as authoritative.

## Testing Strategy

- Pure/helper unit tests in `scripts/combat/_spec/shared_dialog_helpers.test.js`: positive subthreshold damage triggers at difficulty 16 in normal and LEP modes; thresholds map to +4 per wound using pre-LEP WS/WS\* calculations; armor-bypassing and ordinary damage use their established threshold; positive Erschöpfung-targeting damage triggers; zero damage, healing, and damage absorbed before application do not.
- Lifecycle unit tests in `scripts/effects/_spec/concentration-lifecycle.spec.js`: explicit zero-wound positive event is accepted; difficulty payload is 16/20/24 for zero/one/two wounds; duplicate owner event is deduplicated; separate damage calls remain independent; success preserves concentration; failure detonates once before cleanup.
- E2E-051 verifies user-visible prompt behavior and sphere failure flow. It must include a positive subthreshold hit and a zero-damage control, and retain separate-hit behavior if the existing fixture permits deterministic sequencing.
- Test patterns: real module with `jest.spyOn` at the lifecycle boundary, as existing tests do; do not mock system-internal modules. E2E uses the isolated existing world and GM browser fixture.

## Open Questions

- During apply, confirm from every caller whether `_applyDamageDirectly` receives an amount after armor mitigation. If not, define and implement the exact upstream boundary before triggering; this must not silently expand the trigger to fully absorbed hits.
