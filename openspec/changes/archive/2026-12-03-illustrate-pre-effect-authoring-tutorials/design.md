## Context

`docs/pre-effect-beta-guide.md` introduces beta categories with four existing images; it is not an end-to-end authoring tutorial, and at least the authoring screenshot predates later editor changes. The existing quick-reference JournalEntry supplies useful in-game explanation, but includes stale labels and overbroad claims that some now-supported movement/zone behavior is entirely manual. The generated `docs/pre-effect-beta.md` remains the per-item source-of-truth companion. The current review list must be finished before implementation begins so captures show the settled UI and rules.

## Goals / Non-Goals

**Goals:** Enable a new author to reproduce a real basic effect; explain what each highlighted control does, how to verify the cast, and where automation stops. Use annotated current Foundry screenshots and accessible text, retain an accurate in-game reference and respect user-world isolation.

**Non-Goals:** Change game mechanics or editor layout; claim all individual spells are automated; build a comprehensive Ilaris rules manual; produce the separately discussed cinematic overview video.

## Decisions

1. **Three progressive, complete workflows.** Teach instant damage (a clearly scoped Fulminictus copy or a labeled exercise), a timed Actor buff, then a resistance test with distinct success/failure outcomes. Explain rule clause, recipient, trigger, duration, value and when a persistent effect exists. Each begins at an editable copy, follows the actual Item sheet, checks the persisted fields on reopening, makes a real visible cast and compares results. Any altered or simplified example is explicitly labeled; manual remainders are adjacent to the relevant step.
2. **Images follow the current application, not a mockup.** Capture fresh UI from a dedicated isolated, verified Foundry world after review work is complete. Use numbered boxes/arrows at meaningful points, preserve control names and values, use consistent colors and readable contrast, and avoid clutter; each image is accompanied by numbered instructions and descriptive alt text. Retain reproducible raw captures and editable or scripted annotation instructions so future UI changes can be updated. Avoid covering important text or suggesting a non-existent Save button; verify actual field-submit behavior after the review changes.
3. **Extend existing entry points.** Keep category guidance and the 814-entry catalog, add a prominent tutorial entry in docs navigation and link the existing quick-reference journal and the guide to one another. Update the existing journal source only where its claims/labels are outdated, retaining the currently specified modifier, stacking, creature, resistance and other reference content. If images are embedded in the JournalEntry, use paths served by the system and responsive HTML with meaningful alt text. Do not build a separate competing catalog.
4. **Show limitations where they matter.** Distinguish a configured house-rule Item from a shipped template's coverage badge; an absent badge is not a verified failure or success. Clarify encounter-based duration, marker versus real enforcement and the scope of matching-attack charges versus general next-roll consumption. Review actual capabilities after the outstanding review changes; do not imply all moving/repeated zones, target filters or distance effects are unsupported or universally automated.

## UI and Illustration Acceptance

The Foundry journal opens on the overview, with the four numbered exercises immediately after it and the resistance and summoning reference pages at the end. Generate the exercise HTML from the same German Markdown used online with `node utils/generate-pre-effect-tutorial-journal.mjs`, preserving stable embedded page IDs. Use the existing release package's `docs/assets/pre-effect-tutorials/` images. Images load from the system package and retain descriptive alt text. Existing separately imported world copies keep their content until the GM imports the new compendium version.

The guide SHALL show the real German item sheet in its current order: identify the editable item and its standard fields, then the actual **Automatisierung** section, add controls, resulting card, relevant configuration fields and test result. Damage, buff and resistance examples each SHALL have their own images at configuration and verification steps. Highlight boxes/arrows SHALL point to the exact field, remain readable at document display size, and have a matching text explanation. Screenshots SHALL contain no private user/world data; images SHALL not imply controls or features absent from the actual UI. Use a current normal theme; no theme-specific product change is proposed.

## API Surface

No new Foundry subclass, Hook or application behavior is planned. Isolated fixture preparation and verification can use documented [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) and [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) document APIs. Existing system actions and hooks remain untouched. No `foundry.utils.*` helper is assumed; check the [v14 utilities](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [community API guidance](https://foundryvtt.wiki/en/development/api) before implementing fixture utilities. The community API index was unavailable as readable text during this proposal; recheck at implementation. Verify actual v14 method signatures and any Hook introduced by implementation.

## Testing Strategy

- Before touching tutorial content, read current relevant code, beta catalog and journal; choose working sample values and record their expected outcomes. Preserve existing behavioral unit/E2E assertions. Add/update source/journal tests only if a changed requirement demands it; do not add tests merely duplicating Markdown.
- Reuse visible authoring and cast paths from E2E-025, E2E-026/027 and relevant effect tests. Run each workflow in an isolated Foundry instance; assert visible controls, save/reopen, correct target/result and manual boundary, then inspect screenshot crop, annotation placement, labels, wrapping and alt text. Capture warnings/errors and clean up recorded fixture IDs/settings.
- After changing `_source/` journal data, run `npm run pack-all` while Foundry is stopped, start/restart via lifecycle helper and verify the packed journal renders and its image links resolve. Validate documentation navigation and the generated coverage list without altering its contents.

## Risks / Trade-offs

- [UI or game behavior changes while review remains ongoing] → explicitly defer implementation until the review list is finished; recapture from the final state.
- [Screenshots imply capabilities beyond the tested Item] → use observable examples and specific manual limitations next to each result; never generalize a template badge to edited house rules.
- [Annotations obscure fields or rely on color only] → combine high-contrast outlines, numbered labels, alt text and written steps; inspect at actual reading size.
- [Updating journal overwrites valuable material or screenshots become unmaintainable] → retain existing correct content, record capture environment/fixture/version and keep reproducible annotation instructions.

## Migration Plan

No Actor or world-data migration. Rebuild packs if the shipped journal source changes. Roll back documentation and assets and repack the prior journal as needed. Existing copied world journals are not automatically replaced; document the expected compendium reimport/update path when applicable.

## Open Questions

None for the tutorial proposal. The promotional video is a separate discussion and is not an implementation prerequisite for these tutorials.
