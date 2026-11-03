# Runtime Verification: codify-pre-effect-authoring-knowledge

**Scope:** runtime-relevant
**Status:** pass
**World:** isolated copy of `ilaris-e2e-world-v14363-r1` on port `30001`; the active world on port `30000` was preserved
**Source revision:** working tree

## Applicability

The skill is agent-only, but selected shared patterns alter the in-game generator's prompt and visible GM review. Verify the browser-backed spell path and retain schema/unit checks for the static guide.

## Traceability

| Case  | Requirement                         | Visible behavior                                                                                 |
| ----- | ----------------------------------- | ------------------------------------------------------------------------------------------------ |
| RV-01 | Shared guide, spell-specific prompt | GM generates and reviews a supported proposal; existing Item remains unchanged until acceptance. |
| RV-02 | Unsupported example and validator   | Unsafe output is rejected and does not alter the Item.                                           |

## Preconditions and baseline

- **World/users:** baseline GM and player; E2E-059 fixtures.
- **Items/settings:** temporary Item copied from pack; snapshot `llmApiUrl`, `llmApiKey`, `llmModel` and affected Item source.
- **Restart action:** `node utils/foundry-lifecycle.mjs Status` checked port `30000`. Its `Restart` could not identify the active listener PID, so the isolated baseline and a private system-pack copy were launched with `fvtt launch --config` on port `30001`; the private instance was restarted after code changes. No compendium `_source` data changed.
- **APIs consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [community API guide](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Surface/order:** existing GM generator action remains before Automation; review follows the button.
- **Must remain visible:** rule assessment, manual remainder, old/new data, acceptance choice.
- **Theme:** existing theme; no new styling planned.
- **Evidence:** E2E-059 review and inspected [spell sheet](evidence/spell-sheet.png) and [review detail](evidence/spell-review.png). The button precedes the review and Automation; rules, manual remainder, and scrollable old/new JSON are visible. Existing dark theme was sufficient because no color styling changed.

## Cases

### RV-01 — Guide-backed spell suggestion

- **Status:** pass
- **Visible path:** GM opens temporary spell, clicks generator, inspects proposal, accepts selected field, reopens Item.
- **Expected:** selected guide pattern informed the prompt; saved field matches the reviewed value.
- **State/cleanup:** capture and remove temporary Item ID; restore LLM settings and chat.
- **Evidence:** E2E-059 passed after the guide example was updated; outgoing spell prompt contained `[instant-damage-resistance]`, excluded maneuver guidance, and acceptance persisted only selected `preEffects`. The screenshot above was inspected.

### RV-02 — Unsupported suggestion stays inert

- **Status:** pass
- **Visible path:** GM requests a suggestion whose result fails the production validator.
- **Expected:** visible error/manual guidance; no Item mutation.
- **State/cleanup:** compare Item source before/after; restore settings.
- **Evidence:** E2E-059 showed an invalid pair as a non-applicable manual review and left the Item unchanged; it also rejected a no-op proposal. Unit tests validate supported and unsupported guide examples against the production parser.

## Teardown record

E2E-059 deleted its three temporary world Items and restored GM/player LLM settings in `finally`; the subsequent browser cases passed the published baseline check. No changes were made to the active world.

## Final assessment

Pass. `npm test` passed 98 suites and 1,327 tests; lint and strict OpenSpec validation passed. The guide's v2 example now shows separate instant damage and a supported resistance success branch, with unsupported PA manual.
