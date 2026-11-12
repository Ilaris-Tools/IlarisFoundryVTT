## Context

`_applyDamageDirectly` in `shared-dialog-helpers.js` derives wounds using the applicable WS or WS\* threshold. It currently calls `requestConcentrationDisturbance` only when the target is in the Wunden pool and `inflictedWounds > 0`. `requestConcentrationDisturbance` in `concentration-lifecycle.js` independently rejects a zero wound count. Both gates conflict with the rule: damage is the trigger, while wounds set the check's difficulty. In LEP mode, the existing pre-conversion wound count remains the modifier source even though the health pool stores residual LEP damage.

The prior active change `fix-concentration-disturbance-wound-threshold` encoded the opposite trigger and its tests assert no check for positive subthreshold damage. This change supersedes that behavior and must replace those assertions rather than preserve them as regression expectations.

## Goals / Non-Goals

**Goals:**

- Request one concentration disturbance after each qualifying positive damage application to a concentrating Actor, including subthreshold damage and damage that produces no health-pool delta.
- Use the wound count calculated from the same event before LEP conversion to set difficulty: 16 + 4 per wound.
- Apply eligibility to authored damage targeting either Wunden or Erschöpfung.
- Preserve owner event deduplication, separate-hit independence, success continuity, and failure detonation followed by exact application cleanup.
- Specify the damage boundary clearly: a qualifying event is a positive incoming damage roll delivered to the system damage application. Combat handlers pass that roll total to the application; WS\* is applied there as the threshold for causing wounds, rather than subtracting from the incoming damage amount. Therefore a positive roll still triggers a check when WS\* prevents a wound. A zero damage roll does not qualify.

**Non-Goals:**

- Changing damage, healing, armor, WS/WS\* or LEP calculations.
- Triggering on healing, zero/negative damage, or a zero damage roll.
- Changing the existing concentration check resolution or cleanup artifact selection.
- Treating non-damage status effects as damage.

## Decisions

1. **Use positive damage-event eligibility separately from wound count.** The damage application determines whether the non-healing event amount is greater than zero, then supplies the already-derived wound count as modifier input. This is preferable to deriving eligibility from Actor pool deltas: normal mode may produce no update below WS\*, while LEP mode can store a residual amount, so pool changes differ for the same rule event.

2. **Keep the pre-LEP wound calculation as the modifier source.** Calculate the count using existing WS/WS\* and armor-bypass behavior before residual LEP conversion. LEP residual damage is not itself a wound count. Do not use the final changed Wunden/LEP field to infer either trigger or difficulty.

3. **Allow zero wounds through the lifecycle request boundary.** `requestConcentrationDisturbance` must distinguish a qualifying zero-wound event from no event. The implementation should represent eligibility explicitly (for example, damage amount plus wound count, or an equivalent event object) instead of using a truthy wound count as the sentinel. Keep a single request per application call; do not introduce a second listener that could duplicate the prompt.

4. **Retain current concentration resolution.** The existing caster-owned dialog and `Ilaris.postSkillRoll` handling continue to own success and failure. Failed checks still detonate applicable spheres before exact concentration cleanup. Existing owner request deduplication remains intact. Separate calls to the damage application remain separate events.

5. **Use the incoming damage roll as the event amount.** Attack handlers pass the damage roll total into `_applyDamageDirectly`. That helper applies WS\* when it calculates wounds, so damage at or below WS\* causes no wound but remains a positive incoming damage event for concentration. Do not infer event eligibility from wound counts or later health-pool deltas. A damage roll of zero remains ineligible.

Alternatives considered: retaining wounds as the trigger was rejected because it contradicts the rule and fails for subthreshold damage; observing Actor updates was rejected because it misses events with no update and conflates LEP storage; adding an independent damage hook was rejected because existing centralized damage paths already converge on `_applyDamageDirectly` and an extra hook risks duplicate prompts.

## API Surface

- Foundry class used: [`Actor`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), through existing `Actor#update` calls in damage application and concentration request persistence. No new Actor methods are proposed.
- Hook events: no new Hook event is introduced. Existing concentration lifecycle handling uses `updateActor` with callback `(actor, changed, options, userId)` and the system event `Ilaris.postSkillRoll` with `(dialog, payload)`. Preserve their current use and verify signatures against the project's v14 runtime/API documentation during implementation.
- `foundry.utils.*`: no utility is proposed for this change. Existing `foundry.utils.getProperty` use in update handling is unchanged; check the community wiki for an existing helper before adding any utility.
- Community wiki: https://foundryvtt.wiki/en/development/api

## Risks / Trade-offs

- [Risk] A future caller may mistake WS* as reducing the incoming event amount → [Mitigation] Document and test that any positive non-healing damage delivered to `_applyDamageDirectly` triggers, while WS* affects wound count only.
- [Risk] Allowing zero wounds at the lifecycle API could accidentally permit calls without a real event → [Mitigation] Keep the positive-damage guard in `_applyDamageDirectly`, exclude zero and healing, and retain one request at that centralized boundary.
- [Risk] Existing tests encode the incorrect gate → [Mitigation] Replace only the contradicted no-prompt expectations with observable positive-damage prompt assertions; retain unrelated damage and concentration coverage.

## Migration Plan

No persisted data migration is required. Update the combat and lifecycle code/tests in one change, supersede the prior active wound-threshold delta and its contradicted tests, then run the required unit and E2E verification. Roll back by reverting the behavior, its tests, and this requirement delta together. Do not archive the prior wound-gated requirement as authoritative.

## Missing Willenskraft fallback and UI acceptance

If the skill is absent, the active GM receives a compact DialogV2 input with the actor name and a required integer Probenwert, followed by the existing skill check dialog at the unchanged wound-derived difficulty. The damage executor sends each distinct event in a separately identified Actor flag update to the first active GM. The GM verifies the authenticated updater is the Actor owner or a GM, deduplicates request IDs, and filters out application IDs no longer active. Completed request flags are removed. Closing the input or having no active GM reports that the check was not rolled and requires manual handling; neither outcome resolves concentration. Separate events create separate inputs and checks. The input uses a feature-specific Handlebars template. The GM rolls the check; existing success and failure processing remains unchanged.

API surface: [DialogV2.input](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html#input) returns form data or null on cancellation. The existing `updateActor` hook supplies the authenticated user and the Actor; no new utility is needed (community wiki helper guidance checked). Runtime verification must inspect the GM input, then the check dialog and resulting concentration state, including cancellation and distinct hits.

Instant spell pre-effects, including resistance outcomes, route damage through the existing owner executor when the initiating client cannot update the target. Preserve the token identity for unlinked Actors and the elemental-side-effect suppression option across the request; distinct damage changes remain distinct events. Authorized direct damage continues through its existing path.

Token targets carry their scene ID. The receiving client resolves the Token document from that scene even when viewing another scene. An explicitly unlinked Token that cannot be resolved must never fall back to its world Actor; the damage request is rejected instead.

Legacy resistance cards without a scene ID may resolve their stored Actor UUID when the resulting synthetic Actor's Token ID matches the card and, when present, its scene ID matches. For an explicitly linked Token, an exact world Actor UUID and matching Actor ID may also resolve the target. A missing or mismatched unlinked Token cannot fall back to an Actor ID. Instant damage forwarded from such a card retains the recovered scene ID for synthetic Actors; a linked Actor whose Token cannot be found is routed by its verified world Actor ID.

## Testing Strategy

- Pure/helper unit tests in `scripts/combat/_spec/shared_dialog_helpers.test.js`: positive subthreshold damage triggers at difficulty 16 in normal and LEP modes, including when WS\* prevents a wound; thresholds map to +4 per wound using pre-LEP WS/WS\* calculations; armor-bypassing and ordinary damage use their established threshold; positive subthreshold Erschöpfung-targeting damage triggers; zero damage and healing do not.
- Lifecycle unit tests in `scripts/effects/_spec/concentration-lifecycle.spec.js`: explicit zero-wound positive event is accepted; difficulty payload is 16/20/24 for zero/one/two wounds; duplicate owner event is deduplicated; separate damage calls remain independent; success preserves concentration; failure detonates once before cleanup.
- E2E-051 verifies user-visible prompt behavior and sphere failure flow. It must include a positive subthreshold hit and a zero-damage control, and retain separate-hit behavior if the existing fixture permits deterministic sequencing.
- Test patterns: real module with `jest.spyOn` at the lifecycle boundary, as existing tests do; do not mock system-internal modules. E2E uses the isolated existing world and GM browser fixture.

## Open Questions

- During apply, audit every `_applyDamageDirectly` caller and preserve the established semantics: positive incoming damage roll triggers even when WS\* prevents a wound; zero damage and healing do not.
