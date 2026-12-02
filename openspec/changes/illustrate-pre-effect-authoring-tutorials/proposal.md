## Why

The current beta guide explains coverage categories, but a first-time author cannot follow it from an editable spell to a working, verified Pre-Effect. Some screenshots and the bundled quick reference use earlier UI labels and do not show where to configure the current controls.

## What Changes

- After the current manual review list is finished, provide German step-by-step tutorials with new screenshots of the actual current Foundry UI. Annotate the relevant controls with readable boxes, arrows and numbered callouts, and explain each callout with concrete tips and common mistakes.
- Cover three complete workflows: instant damage, a timed Actor buff, and a resistance check with separate success/failure outcomes. Each starts with an editable example, explains target, trigger and effect, verifies persistence, and ends with an actual cast and observable result. Explicitly identify any simplified tutorial rule and manual remainder.
- Add a fourth walkthrough using an editable Pandämonium copy. Show the circle settings, placement, passive application triggers, and GE movement check. Use actual captures of the authoring controls and the scene, including the circle outline alongside grid coverage. Explain the GM's manual movement decision.
- Deliver all four illustrated exercises inside the existing Foundry journal. Keep the overview and both reference pages, and use local packaged images so reading the exercises works offline. Check each published annotation against its visible control and written step.
- Make supported and unsupported behavior discoverable for house-rule authors, including markers versus mechanical effects, duration/Encounter boundaries and the difference between configured effect data and the coverage of a shipped compendium template. Reuse the existing coverage list and guide.
- Reconcile the existing in-game `Zauber, Liturgien & Pre-Effects` journal and user-facing documentation where terminology or capability descriptions are stale; link the tutorials and quick reference where readers can find them. Keep existing valuable reference material.
- Maintain traceable screenshot sources and reproducible capture/annotation steps; capture in an isolated test world and protect user data. This modifies documentation and bundled journal content, not game mechanics. A promotional video is explicitly outside this change and remains a separate discussion.

## Capabilities

### New Capabilities

- `pre-effect-authoring-tutorials`: illustrated end-to-end German walkthroughs, annotated real UI captures, tips and documented manual boundaries.

### Modified Capabilities

- `spell-pre-effect-quick-reference`: align the existing bundled journal's terminology and capability limits with the current UI and connect it to the authoring tutorials.

## Impact

Likely files: `docs/pre-effect-beta-guide.md`, new authoring tutorial documents and images under `docs/` or `assets/images/tutorial/`, `mkdocs.yml` navigation, and the existing quick-reference JournalEntry `_source` JSON. Existing Playwright capture helpers and E2E fixtures are the starting point; no new game-system class or Hook is planned. If journal source changes, run `npm run pack-all` and verify the packed journal in a separate Foundry test world.

Foundry API surface used only for runtime capture/verification: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), and [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) plus their existing document/embedded-document and sheet APIs. No new Hook or `foundry.utils.*` helper is planned; confirm official v14 docs and community helper guidance during implementation. Capturing visible user actions should reuse the current UI rather than introduce product UI or change rules.

## Testing Impact

- Unit tests: no new behavioral unit test is expected for prose or screenshots. Existing journal/source-data assertions may need intentional updates only if they enforce stale wording; verify links, asset paths, German alt text and claims.
- E2E/runtime: use the existing Pre-Effect editor, casting and resistance fixtures to exercise each tutorial through visible authoring and a real result, reopen the item to verify persistence, inspect fresh annotated images and the packed in-game journal, and check diagnostics/cleanup. A GM and an isolated world suffice for authoring; use another player only if a chosen example requires it. Reuse existing `e2e/shared/` helpers rather than invent parallel authoring APIs.
- Do not change test assertions solely to make screenshots or tests green; compare any affected expectations with the current UI and intended behavior.

## Proposal Self-Review

- **PASS_WITH_NOTES** — Scope covers annotated tutorials and consistency of the existing guide/journal; it does not implement missing automation or the separately discussed video. The current review-list completion is an explicit prerequisite before starting implementation, unless the user changes that order.
- Requirements cover real capture, three worked examples, readability, manual limits, accessibility and discoverability. The actual examples and UI must be checked against the post-review branch at implementation time so screenshots do not freeze stale assumptions.
- Foundry v14 API evidence is linked above; no new Hook or helper is planned. Runtime/e2e and potential source-data repacking are recorded. The screenshot environment and originals must be reproducible; the current user test world must not be modified.
- Migration/rollback: documentation and, if updated, journal pack content can be reverted and repacked; no world-data migration is planned. UI ordering is not changed by this proposal: screenshots and steps must follow the actual current Item sheet, not invent a new layout.
