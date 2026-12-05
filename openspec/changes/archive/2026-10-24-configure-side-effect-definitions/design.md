## Context

The six mechanical side effects are hardcoded in `elemental-side-effects.js`. `damageTypes` stores optional IDs, but the dialog accepts arbitrary text. Pre-Effect editor checkboxes are hardcoded, and old saved `damageTypes` arrays override the current defaults. Existing authored IDs and explicit GM mappings must survive upgrades.

## Goals / Non-Goals

**Goals:** A world registry of configurable labels, check attributes, and supported behavior kinds; searchable and validated bindings; editor options from settings; opt-in legacy repair.

**Non-Goals:** New side-effect mechanics, automatic overwrite of saved damage types, and automatic rewriting of authored spell Pre-Effects.

## Decisions

1. Register `sideEffectDefinitions` as a world String setting containing a JSON array. Six defaults use their existing IDs. Each entry has `{id,label,attribute,behaviorKind}`. The `behaviorKind` is restricted to the six known implementations. A configured ID can therefore alias a known behavior without adding a seventh behavior. Existing IDs continue to resolve unchanged. Alternatives: a code-only registry would retain the reported problem; embedding definitions in damage types would prevent independent reuse.
2. The damage type dialog uses a native `datalist` for keyboard search. The visible text is the unique label; the submit path resolves it to the stable ID and refuses unmatched text. A carried, previously unknown ID can be retained unchanged and shown as unresolved until the GM selects a valid definition. Duplicate labels are rejected so lookup stays deterministic. Alternative: an ordinary `<select>` is valid but lacks search; a free-text datalist without submit validation repeats the defect.
3. The registry editor is a separate General-settings list above damage types. A definition's technical ID is immutable after creation to avoid breaking existing references. Deleting a referenced definition is refused. Existing malformed references are displayed for repair. Stored `damageTypes` are not migrated automatically. A GM-only action fills absent mappings for the six built-in elemental keys while leaving explicit non-null mappings and custom damage types alone. This action never saves until the main Settings save action.
4. The Pre-Effect no-damage section takes side-effect options from the registry. Its associated damage-type dropdown contains only types whose referenced IDs resolve in the registry. Authored IDs absent from the registry remain visible as unresolved checkboxes to prevent silent deletion while editing.
5. Runtime resolves configured IDs to a supported `behaviorKind`, then uses the configured fallback attribute and label. Direct use of the six historical IDs remains compatible. The damage threshold and target-owned countercheck are unchanged.

## API Surface

- [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [DialogV2.input](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [ClientSettings.get/set/register](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [CompendiumCollection.getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex), and [Handlebars renderTemplate](https://foundryvtt.com/api/v14/functions/foundry.applications.handlebars.renderTemplate.html).
- No Hook event is added or changed. Existing settings dialog and item-sheet render lifecycle remain in place.
- No `foundry.utils.*` helper is needed for flat JSON arrays; the community wiki helper guidance was checked, and no deep document merge is introduced.

## Testing Strategy

- Pure-function Jest tests for registry normalization, duplicate/unsupported rejection, text-to-ID selection, options, and non-destructive repair. Existing `_spec` suites cover damage normalization and runtime thresholds; extend those.
- Existing Playwright `e2e-031` exercises settings CRUD and saved world values. Extend it to choose a side-effect by displayed label, reject free text, verify reopen and preservation. Extend `e2e-027` for derived Pre-Effect choices. Re-run an elemental damage E2E case for dispatch.
- Capture settings before E2E and restore in `finally`, including the new registry; inspect settings UI screenshot and browser errors.

## Risks / Trade-offs

- Duplicate labels would make text completion ambiguous → reject them case insensitively.
- A removed definition could strand damage types or authored IDs → block deletion of referenced IDs; display unresolved legacy IDs.
- A previous world may intentionally leave `FEUER` unmapped → provide explicit repair, never automatic backfill.
- Native datalist styling varies by browser → validate keyboard and pointer use in Foundry Chromium and keep the label readable.

## Migration Plan

The new setting defaults to the six historical definitions. Existing `damageTypes` JSON and Pre-Effects remain byte-for-byte unchanged. The GM may explicitly restore absent default mappings, review, then save. Rollback restores prior setting JSON; original IDs remain valid without the new alias mechanism.

## Open Questions

None for implementation. The live test-world `FEUER` value will be captured during E2E before any repair action.
