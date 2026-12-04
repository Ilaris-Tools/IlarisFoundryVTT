## Why

The beta coverage category for 814 reviewed spells and liturgies exists only in a long external catalog. Players opening a compendium or owned spell cannot immediately tell whether the Item is fully automated, partial, marker-only, manual, or deferred. A video for every entry would be hard to maintain.

## What Changes

- Add a read-only German beta coverage panel near the top of the supernatural Item sheet. It shows the reviewed category and concise explanation for an exact shipped compendium source, including an owned copy with traceable source identity. A house-rule Item with no unambiguous shipped source receives no shipped-status claim.
- Generate the in-game lookup from the same pack-and-ID coverage ledger that generates `docs/pre-effect-beta.md`; keep category labels and manual remainders aligned. No compendium source JSON or rules are changed.
- Add a text-and-image beta guide with representative complete, partial, marker, and manual cases and links to the full catalog. Existing implemented UI screenshots provide initial illustrations.

## Capabilities

### New Capabilities

- `in-game-beta-coverage`: Exact-source category lookup, Item-sheet presentation, and illustrated beta guidance.

### Modified Capabilities

None.

## Impact

- Expected files: coverage generation utility and generated lookup, `UebernatuerlichTalentSheet`, its feature-specific Handlebars template, a German guide, focused tests, and a sheet E2E scenario. The existing ledger and `docs/pre-effect-beta.md` remain the source of truth; source compendium Items are untouched.
- Foundry v14 API surface: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) `uuid`, `pack`, and provenance metadata; [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) context preparation through [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html). No Foundry Hook event or `foundry.utils.*` helper is required. The system's existing Item text field is not rewritten.
- This is additive UI and documentation. The lookup is static shipped data; rollback removes it and the panel without changing world Documents. An owned Item without reliable compendium provenance stays unclassified rather than being matched by name.

## Testing Impact

- Unit: generate and verify all 814 exact pack/ID records, category labels, and description texts against the ledger/source data. Cover compendium UUID, owned provenance, house-rule same-name, missing asset, and malformed provenance lookup.
- E2E: in the local test world, open one shipped compendium Item and one sourced owned Item; assert the visible category and partial remainder, then open a same-name house-rule copy and assert no shipped badge. Use one GM and existing pack/Actor fixtures. Restore any created owned Item.
- Existing Item-sheet and source-data tests remain regression gates. No existing expectation should be weakened to make the new panel pass.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Exact-source, read-only in-game status plus an illustrated guide; no rule automation or source Item rewrite.
- **Affected requirements:** One new `in-game-beta-coverage` capability. Existing source-data and import rules remain authoritative.
- **API evidence:** Linked Foundry v14 `Item`, `ItemSheetV2`, and Handlebars API pages confirm the document and rendering surfaces. No Hook signature is changed.
- **Testing impact:** Unit and E2E cases above cover exact identity, manual remainder, provenance, and house-rule safety.
- **Migration/rollback:** No world migration. Generated shipped registry is versioned with the system; rollback removes the UI and asset.
- **UI ordering:** Panel follows the Item name header and precedes the rule text, so classification appears before authoring controls. Template markup remains in the feature-specific `.hbs`.
- **Note:** The existing catalog generator contains older hardcoded explanatory copy; implementation must keep the current catalog copy intact while adding registry output.
