# Runtime Verification: author-ignisphaero-sphere

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `feature/effect-extension-2` working tree

## Applicability

The change adds a compendium pre-effect, an Actor/Token, an Actor-sheet action,
an ephemeral Region, fire damage, and concentration-dependent cleanup.

## Traceability

| Case  | Requirement                        | Visible behavior                                                                            |
| ----- | ---------------------------------- | ------------------------------------------------------------------------------------------- |
| RV-01 | Detonatable sphere / authorization | Owner sees `Detonieren`; another player cannot activate it.                                 |
| RV-02 | Radial explosion / fire            | Targets at differing ranges receive distance-reduced fire damage; outside targets are safe. |
| RV-03 | Concentration                      | Losing concentration removes the sphere before detonation.                                  |

## Preconditions and baseline

- **World / user / scene:** active grid Scene, GM, `e2e-player`.
- **Actors, items, packs, and settings:** `HatAlles`, test targets, packed _Ignisphaero_ in `Ilaris.zauberspruche-und-rituale`.
- **Baseline IDs/state to restore:** exact temporary Token, Actor, Item, ActiveEffect, and Combat IDs; initial ChatMessage IDs, caster ownership, active Combat IDs, and pause state.
- **Restart action:** `PackAndRestart`, because the spell `_source/` JSON changed.
- **Foundry v14 API / wiki references consulted:** Actor creation/ownership/embedded Item, TokenDocument#getCenterPoint, RegionDocument#testPoint, Scene embedded documents at https://foundryvtt.com/api/; community wiki search found no more specific v14 helper than these public API methods.

## UI acceptance contract

- **Affected surface:** Kreatur sheet of the summoned sphere.
- **Order:** existing name/image header, then one `Detonieren` action, then existing creature status block.
- **Unchanged:** ordinary Kreatur sheets have no sphere action; ordinary header/status content remains.
- **Ownership:** the concrete Kreatur sheet owns button placement; the spell-sphere service owns execution.
- **Theme:** current world theme only, as no theme-sensitive CSS is added.
- **Visual reference:** written contract in `design.md` and existing Kreatur sheet.

## Cases

### RV-01 — owner-only action

- **Trace:** detonation scenario; tasks 11–12.
- **Status:** passed.
- **Fixture/setup:** caster-owned spell and placed sphere; distinct non-owner player.
- **Visible player path:** open sphere Actor sheet, inspect `Detonieren`, click as owner.
- **Expected visible result:** explosion resolves once; unauthorized request has no effect.
- **Visual assertion:** button appears between header and status without clipping or duplication; an ordinary Kreatur sheet has no button. Screenshot: `test-results/e2e-051-ignisphaero-action.png` (inspected).
- **State corroboration:** spent sphere removed; no persisted Region is created; repeat does not damage.
- **`page.evaluate` use:** setup, document inspection, cleanup, and one negative permission probe; the accepted GM and player-owner detonations use visible sheet buttons.
- **Console/page errors:** collect and fail on unexpected errors.
- **Evidence:** `e2e-051-ignisphaero-sphere.spec.ts`, focused Playwright pass; final scoped six-case regression pass; screenshot above.
- **Cleanup:** exact fixture IDs in `finally`.
- **Result / unverified boundary:** non-owner rejected, GM and player-owner actions accepted; no automated sight contact or flight by design.

### RV-02 — radial fire damage

- **Trace:** circular falloff scenario; tasks 11–12.
- **Status:** passed.
- **Fixture/setup:** center, near-edge, and outside target Tokens around the sphere; controlled die source.
- **Visible player path:** RV-01 detonation button.
- **Expected visible result:** center takes more damage than edge; outside is unchanged.
- **Visual assertion:** the sphere Token/action and resulting damage chat remain visible; the instant Region is not persisted or rendered.
- **State corroboration:** damage type `FEUER` uses configured elemental dispatcher, without a second Nachbrennen implementation.
- **`page.evaluate` use:** setup, document inspection, cleanup only.
- **Console/page errors:** collect and fail on unexpected errors.
- **Evidence:** `e2e-051` asserts center damage exceeds near-edge and outside receives none; `e2e-043` verifies the configured elemental fire path.
- **Cleanup:** exact fixture IDs in `finally`.
- **Result / unverified boundary:** radial outcomes passed; Nachbrennen itself remains conditional on the existing two-wound rule and is delegated, not reimplemented.

### RV-03 — concentration cleanup

- **Trace:** concentration scenario; task 12.
- **Status:** passed.
- **Fixture/setup:** second concentrated sphere.
- **Visible player path:** caster opens a normal Fertigkeit dialog and rolls.
- **Expected visible result:** sphere Token and Actor disappear before detonation.
- **Visual assertion:** no residual action or map object.
- **State corroboration:** matching provenance is gone; unrelated objects remain.
- **`page.evaluate` use:** setup, document inspection, cleanup only.
- **Console/page errors:** collect and fail on unexpected errors.
- **Evidence:** `e2e-051` visible skill roll and Actor/Token disappearance; `e2e-048-concentration-lifecycle` regression pass.
- **Cleanup:** exact fixture IDs in `finally`.
- **Result / unverified boundary:** ordinary skill interruption passed; wound disturbance is covered by the shared concentration regression, not repeated here.

## Teardown record

- **Created IDs removed:** the test records exact Actor, Token, Item, ActiveEffect, and Combat IDs in `baseline.created` and asserts their absence after teardown.
- **Settings, targets, documents, chat, map objects, and effects restored:** ChatMessage baseline, caster ownership, active Combat state, and pause state restored; the ephemeral Region leaves no document.
- **Termination/failure cleanup verified:** `try/finally` teardown ran on successful and earlier failing diagnostic runs; the final run passed its exact-ID absence assertion.

## Final assessment

- **Passed cases:** RV-01–03.
- **Failed / blocked / not-run cases:** none.
- **Unexpected console diagnostics and disposition:** none in the final focused and scoped regression runs. An earlier persisted-Region token-update race was eliminated by using ephemeral Region geometry. Two broader 26-case runs each passed 25 cases and failed a different existing case (`e2e-038` Pestgestank target membership, then `e2e-035` Skelettarius token creation). Both cases passed isolated reruns and the final fresh-world scoped run; no existing assertions were weakened or retained diagnostics added.
- **Runtime validation conclusion:** Foundry v14 behavior verified for the scoped proposal.
