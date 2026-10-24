## Context

The current `buildPreEffectPrompt()` asks for `{"preEffects":[...]}` and describes duration as rounds. `UebernatuerlichTalentSheet.onGeneratePreEffect()` accepts any array and immediately calls `Item.update`; the permissive nested Item data field does not prove the draft has a runtime effect. Current authoring also includes `system.zone` and `system.spellModifications`, while beta source data contains marker, zone, Item-target, summon, bounded partial, and manual-only cases. The release ledger in `openspec/changes/author-feasible-spell-liturgy-pre-effects/coverage-ledger.md` is a test corpus, not a universal classification for house rules.

## Goals / Non-Goals

**Goals:**

- Make LLM output a conservative draft for GM review, with explicit mechanical coverage and remaining manual rules.
- Prevent invalid, ineffective, or incomplete model output from being represented as completed automation or silently persisted.
- Keep prompt guidance and deterministic draft validation aligned with the beta's actually supported authoring shapes.
- Preserve existing Item fields, client-scoped settings, and the GM-only sheet entry point.

**Non-Goals:**

- Automating mechanics that require new runtime behavior, or proving that the LLM interpreted natural language correctly.
- Reclassifying published spells and liturgies, changing the runtime processor, or editing their compendium `_source/` data. The settings quick-reference journal is updated as user documentation.
- Broadening the generator to other Item sheets or sending provider requests from player clients.

## Decisions

### 1. Use a structured proposal envelope

Ask the provider for one JSON object with `classification`, `ruleAssessment` (source-grounded rule clauses with `automated` / `manual` / `narrative` status, a short explanation, and references to proposed update fields for automated clauses), and `updates` containing only supported Item system fields that the model proposes to replace: `preEffects`, `zone`, and `spellModifications`. The parser rejects additional top-level or update keys and invalid enum values. A missing update field means “leave it alone”; empty collections and disabled zones are rejected because the generator only proposes positive authoring, not removal. `complete` is allowed only when no mechanical clause is marked manual, every claimed automated clause references an update, and at least one meaningful supported update exists. `bounded-partial` and `marker-only` remain available when a useful visible effect is possible and the omitted mechanics are shown. `manual-only` and `needs-runtime` produce guidance but no applicable update. The GM still checks the interpretation against the source text.

The alternative was to keep returning a bare `preEffects` array with a separate warning. That cannot represent zone or structured forms and makes missing fields indistinguishable from intentional clearing.

### 2. Keep a narrow, maintained capability catalog

Add a compact capability descriptor alongside the prompt builder for accepted draft families, fields, enums, target shapes, duration units, and known exclusions. Generate prompt instructions from that descriptor and validate the same supported shapes after parsing. Reuse existing editor/runtime constants and helpers where possible; do not duplicate a full execution engine. Unrecognized families, keys, or combinations fail closed to a non-applicable draft with a visible reason. Reference the coverage ledger only for representative fixtures and regression cases; do not bake its entry classifications into runtime behavior.

The alternative was a much larger prompt with examples alone. More prose would still allow unsupported or ineffective JSON to pass the current array check.

### 3. Separate provider request, review, and persistence

Keep the button and request ownership in `UebernatuerlichTalentSheet`. A provider adapter performs the configured POST with a finite `AbortController` timeout and extracts response text. A pure parser/validator produces an immutable review model. A feature-specific Handlebars preview shows classification, assessed rule clauses, manual remainder, and an old/new view for every proposed update field. Existing nonempty fields proposed for replacement require explicit field opt-in. The accept action rechecks GM authority, Item identity, and that the reviewed source fields have not changed since the preview; it then makes one `Item.update()` with only the selected fields. Cancel, a provider error, validation failure, or a stale preview makes no Item update.

The alternative was applying the response then offering Undo. That would still expose the world to a bad intermediate state and would not protect the old data if other edits occurred meanwhile.

### 4. Treat provider and model output as untrusted data

Render source excerpts and model explanations as escaped text through Handlebars, never as raw HTML. Validate JSON size, shape, paths, operation names, enum values, and meaningful work before allowing acceptance. Show a short, sanitized error and response excerpt without exposing the API key, Authorization header, or full provider payload. Distinguish HTTP failure, timeout, malformed JSON, invalid proposal, and a proposal with no safe automatic update. Restore button state in every exit path.

The alternative was to rely on the provider's JSON instruction and Foundry's permissive nested data fields. Neither establishes semantic safety.

## API Surface

- [`foundry.documents.Item`](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html): read current `system` data and call `Item.update()` only after the GM accepts a fresh preview.
- [`foundry.applications.sheets.ItemSheetV2`](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html): existing `UebernatuerlichTalentSheet` integration and render/event lifecycle. Confirm inherited method signatures in v14 before implementation.
- [`foundry.helpers.ClientSettings`](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html): retain the existing client-scoped `llmApiUrl`, `llmApiKey`, and `llmModel` settings; read them at request time.
- Hook events: none added or modified.
- `foundry.utils.*`: the current sheet uses `foundry.utils.deepClone`; confirm its v14 behavior before using it for preview snapshots. Check [`foundryvtt.wiki API guidance`](https://foundryvtt.wiki/en/development/api) and official helper documentation before choosing an existing diff/copy helper; no new utility is mandated by this design.
- Browser boundary: `fetch` and `AbortController` for the existing OpenAI-compatible endpoint. This is not a Foundry API.

## Testing Strategy

Pure function tests cover prompt construction, classification invariants, update whitelisting, concrete effect validation, preservation of omitted fields, and stale-preview comparisons. The current prompt-builder unit suite should assert observable response contracts and Ilaris semantics rather than merely string presence. Sheet handler tests should spy on a real `Item.update` boundary and fake only HTTP responses; preserve visibility/access regression cases. Include examples drawn from the current beta: a marker narrative spell, a zone with manual remainder, an owned-Item effect, and a structured form. An unsupported example must remain manual/needs-runtime.

Deterministic E2E uses a GM and player in the local Foundry world with browser-intercepted provider responses and isolated Item fixtures. Verify preview before persistence, field-level replacement choice, accept/cancel, invalid/no-op responses, and access control. Follow `node utils/foundry-lifecycle.mjs Status` and `Restart` for code/template changes before E2E; restore Item and client settings after each case. Run the existing suite and lint after `npm install` as required by repository rules.

## Risks / Trade-offs

- **Model misreads a rule** → require source-grounded rule assessments, visible manual remainder, and GM acceptance; do not claim semantic proof.
- **Capability catalog trails runtime features** → centralize prompt/validator descriptions and test representative beta fixtures; conservative rejection is preferable to false automation.
- **Long or malicious provider output** → bound response size, parse strictly, escape preview text, and sanitize errors.
- **Concurrent Item edit while preview is open** → compare reviewed source fields again before `Item.update`; ask the GM to regenerate on mismatch.
- **More clicks for GMs** → preview is the explicit safety boundary required by the changed authoring contract.

## Migration Plan

No Item data migration or new setting is needed. Existing client API configuration remains usable. Update `docs/einstellungen.md` and any in-game settings guidance only if its text describes one-click persistence; changing compendium `_source/` guidance would require `npm run pack-all` and a fresh runtime check. Rollback reverts the generator prompt, validator, and preview flow; accepted values remain normal Item data that a GM can edit in the existing authoring UI.

## Open Questions

No product decision is required before implementation. During apply, verify which existing editor fields and runtime operations can be safely included in the first validator whitelist; any unverified family stays manual/needs-runtime until its semantics are documented and tested.
