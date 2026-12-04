## Why

The alpha LLM helper still describes an early `preEffects` schema and writes any returned array directly to an Item. The current beta supports substantially more spell and liturgy mechanisms, so this can silently erase existing authoring, misstate what was automated, or accept a valid JSON payload that has no effect. GMs need a reviewable draft that distinguishes rules from narrative text and states the limits of automation, including for house rules.

## What Changes

- **BREAKING (authoring workflow):** Replace immediate persistence of `{"preEffects":[...]}` with a structured proposal, local validation, a preview of all proposed Item-field changes, and an explicit GM acceptance step. Cancel, errors, and empty or unusable proposals leave the Item unchanged.
- Refresh the prompt from current beta capabilities and current Item fields. It must distinguish mechanical rules from flavor, choose the correct target or zone shape, and distinguish fully supported, bounded partial, marker-only, manual-only, and unsupported runtime behavior. Partial drafts must name the rule clauses left to the GM.
- Validate candidate structures and semantics against the same supported fields and operations used by current authoring/runtime code before showing an applicable draft. Do not treat syntactically valid JSON or a nonempty array as sufficient.
- Preserve existing `preEffects`, zones, and structured spell modifications unless the GM explicitly accepts a field-by-field replacement; never silently clear a field because the model omitted it.
- Add deterministic request cancellation/timeout and actionable, sanitized errors. Update German GM documentation to describe the review flow and its limits; retain the current client-scoped settings and GM-only entry point.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `llm-pre-effect-generation`: The prompt contract, response contract, generation flow, validation, and documentation change from direct application to reviewed, capability-aware proposals.

## Impact

This modifies existing user-facing authoring behavior. Expected areas are `scripts/effects/utils/llm-prompt-builder.js`, `scripts/items/sheets/uebernatuerlich-talent.js`, the supernatural Item sheet's Handlebars presentation, a focused proposal parser/validator, `docs/einstellungen.md`, and relevant tests. No compendium `_source/` migration or new provider dependency is planned.

Foundry v14 API surface: [`foundry.documents.Item`](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) (`update` only after explicit acceptance), [`foundry.applications.sheets.ItemSheetV2`](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) (existing sheet integration), and [`foundry.helpers.ClientSettings`](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) (existing client-scoped settings). No new Hook event is planned. No `foundry.utils.*` helper is assumed; the design and implementation must check documented helpers before introducing data-copy or diff logic. The provider interface remains an OpenAI-compatible chat-completions HTTP endpoint.

## Testing Impact

- New unit scenarios: prompt includes current target, duration, zone, Item-target, structured-modification, and consumption guidance; parsing and validation reject malformed, unknown, no-op, and contradictory drafts; partial classification retains manual clauses; accept/cancel paths preserve the right existing fields; timeout and provider errors restore UI state without leaking credentials.
- Existing unit tests to extend: `scripts/effects/utils/_spec/llm-prompt-builder.spec.js` and `scripts/items/sheets/_spec/uebernatuerlich-talent.spec.js`. Existing button visibility and GM access assertions remain regression evidence.
- New E2E cases: in the local Foundry v14 test world, a GM previews and accepts a deterministic mocked provider response; cancel and invalid/no-op responses leave an existing Item untouched; a non-GM cannot invoke the flow. Verify at least one bounded partial example displays its manual remainder. Existing Item-sheet E2E smoke coverage must still pass.
- Environment: one GM and one player in `ilaris-e2e-world-v14363-r1`; seed or clone isolated spell Items, intercept the request at the browser boundary, and restore any Item and client setting changes. Promote reusable provider interception or fixture setup to `e2e/shared/` only if another E2E test uses it.

## Proposal Self-Review

- **Decision: PASS_WITH_NOTES.**
- Scope: confines the change to the LLM authoring workflow and its documentation; spell runtime and compendium automation remain separate.
- Affected requirements: one existing `llm-pre-effect-generation` capability is modified; the delta will replace conflicting direct-write and response-format scenarios and add review/validation requirements.
- API evidence: the Foundry v14 Item, ItemSheetV2, and ClientSettings references above support the intended document, UI, and settings boundaries. No Hook signature is involved. The exact sheet render and update signatures, plus relevant `foundry.utils.*` helpers, must be rechecked during implementation.
- Testing impact: unit and deterministic E2E coverage is specified above, including a failure path and preservation of existing data.
- Migration/rollback: existing Items and client settings need no schema migration. Reverting the prompt, validator, and preview UI restores the old authoring flow; Items already accepted remain ordinary Item data and are not auto-rewritten.
- UI ordering: request and loading state → classification and manual remainder → field-by-field preview against current values → explicit accept or cancel → persistence and rerender. The applicability gate precedes the accept action.
- Note: proposal quality depends on model output. The deterministic validator and explicit GM review are the correctness boundary; the change does not claim reliable automated understanding of arbitrary house rules.
