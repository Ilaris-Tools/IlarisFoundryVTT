## 1. Confirm Current Beta Contract

- [x] 1.1 Inventory the existing LLM handler, prompt, supernatural Item editor, pre-effect processor, and current beta coverage ledger; record supported proposal families and exclusions before coding.
- [x] 1.2 Verify against Foundry API docs (v14): `Item.update()`, `ItemSheetV2` render/event lifecycle, `ClientSettings`, and any utility selected for snapshots or diffs.
- [x] 1.3 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers before introducing data-copy, path, or diff code.
- [x] 1.4 Confirm the local Item-field and runtime operation names used by the whitelist against the existing editor and processor; make unsupported combinations explicit.

## 2. Unit Tests

- [x] 2.1 Update `scripts/effects/utils/_spec/llm-prompt-builder.spec.js` with requirement-derived cases for duration units, source-rule versus flavor context, current beta shapes, unsupported mechanics, and the structured response contract; keep existing modifier guidance coverage.
- [x] 2.2 Create `scripts/effects/utils/_spec/llm-pre-effect-proposal.spec.js` for strict parsing, allowed fields and enums, meaningful-effect detection, classification invariants, bounded partial/manual remainder, malformed/empty output, and stale-source comparison.
- [x] 2.3 Update `scripts/items/sheets/_spec/uebernatuerlich-talent.spec.js` for GM-only visibility, loading and duplicate-click handling, preview before write, selective acceptance, cancel, timeout, HTTP failure, sanitized errors, and restoration of button state; spy on the real Item update boundary where possible.
- [x] 2.4 Use representative beta fixtures for a marker, zone with manual remainder, owned-Item effect, structured form, and unsupported mechanism; ensure assertions fail when intended behavior is violated rather than merely matching the implementation shape.

## 3. Proposal and Request Logic

- [x] 3.1 Build a narrow shared capability descriptor and refresh `scripts/effects/utils/llm-prompt-builder.js` from it, preserving existing semantic-modifier guidance and using owner-turn/Initiativephase duration semantics.
- [x] 3.2 Implement a pure proposal parser/validator that accepts only the documented envelope and applicable `preEffects`, `zone`, and `spellModifications` updates; reject unsupported or ineffective effects and contradictory classifications.
- [x] 3.3 Add bounded provider-response handling and an `AbortController` timeout to the existing sheet request path; keep secrets out of diagnostics and distinguish transport, parse, validation, and no-applicable-update outcomes.
- [x] 3.4 Capture reviewed Item fields, prevent overlapping requests, and recheck authority and source freshness before a single selected-field `Item.update()` call.
- [x] 3.5 Verify against Foundry API docs (v14) the exact document-update and sheet lifecycle calls introduced in tasks 3.3–3.4.
- [x] 3.6 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers used by snapshot, validation, and selected-field update construction.

## 4. Review UI and Documentation

- [x] 4.1 Add a feature-specific Handlebars review view with escaped text for classification, source-grounded rule clauses, manual remainder, and old/new values of each proposed field.
- [x] 4.2 Add explicit opt-in for replacement of existing nonempty fields and accept/cancel controls; make manual-only and needs-runtime assessments viewable without an accept action.
- [x] 4.3 Verify against Foundry API docs (v14) the `ItemSheetV2` integration and rerender behavior used by the preview and accept flow.
- [x] 4.4 Update `docs/einstellungen.md` and the canonical `comp_packs/kurzuebersichten/_source/templates/kurzwpage001.html` in German to explain preview, acceptance, and manual remainder; regenerate its journal JSON via packing.
- [x] 4.5 Run `npm run pack-all` after the quick-reference `_source/` change; do not edit LevelDB files directly.

## 5. E2E Tests

- [x] 5.1 Create `e2e/cases/e2e-059-llm-pre-effect-review/e2e-059-llm-pre-effect-review.spec.ts` with intercepted provider responses and isolated Items for GM preview/accept, replacement opt-in, cancel, invalid/no-op output, bounded partial display, and non-GM access denial.
- [x] 5.2 Verify existing `e2e-027-pre-effect-sheet-config`, `e2e-037-structured-spell-modifications`, and relevant Item-sheet smoke cases still pass without weakening their assertions.
- [x] 5.3 Keep E2E deterministic: restore changed Items and client settings, avoid fixed waits, and promote provider interception to `e2e/shared/` only if reused.
- [x] 5.4 Use `node utils/foundry-lifecycle.mjs Status` and `PackAndRestart` after the `_source/` edit before E2E; start the world if unavailable.

## 6. Validation and Handoff

- [x] 6.1 Run `npm install` before builds or tests, then `npm test`, `npm run lint`, and the focused deterministic E2E cases; diagnose failures against the delta requirements before changing tests.
- [x] 6.2 Review the final diff for unrelated changes, exposed credentials, stale documentation, accidental field clearing, and unsupported capability claims.
- [x] 6.3 Record runtime verification and a risk-based review decision; after required E2E passes, commit only this change's implementation and documentation files with an accurate message.
