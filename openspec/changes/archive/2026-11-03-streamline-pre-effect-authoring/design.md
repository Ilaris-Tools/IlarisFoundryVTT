## Context

The shared `pre-effect-card.hbs` renders the damage card inside “Wirkungen,” then modifiers and side effects below it. `pre-effect-item.js` already derives side effects from damage types and detects redundant explicit IDs. `elemental-side-effects.js` deliberately supports independent no-damage checks. The ActiveEffect duration template has an unstyled explanatory hint.

## Goals / Non-Goals

**Goals:** One coherent authoring group, contextual controls, a clear automatic-side-effect summary, and an accessible duration warning.

**Non-Goals:** Change the resistance math, remove independent side effects, or change persisted Pre-Effect schema.

## Decisions

1. Move the three existing outcome editors under one Handlebars fieldset. An add-action menu creates a damage change, independent side-effect selection, or Ilaris modifier. Reuse the existing `addAuthoringEntry` action and editor context. Alternative: three permanently visible forms; rejected because it retains clutter.
2. Compute option visibility from configured damage types and side-effect definitions in the existing sheet context. An ID already derived from damage SHALL be shown only as automatic provenance, not an editable second choice. On the next save, omit redundant explicit IDs while preserving unknown IDs for manual correction. Alternative: hide the warning but leave the redundant checkbox; rejected because it still suggests a second effect.
3. When no standalone side effect is selected, show one add action instead of the full checklist. Expanded controls remain available for no-damage effects. Use semantic warning markup and Foundry theme variables for the duration notice.

## API Surface

- Classes: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) `update`; [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) configuration; [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) context/render.
- Hooks: none added, listened to, or triggered explicitly.
- Utilities: inspect existing `foundry.utils.deepClone` and `mergeObject` use before altering draft data. The [community API wiki](https://foundryvtt.wiki/en/development/api) is a helper check, not authority for v14 signatures.

## Risks / Trade-offs

- A saved duplicate may disappear on its next save. The UI SHALL disclose the automatic mapping; the save removes only exact duplicate IDs, and an older world backup restores the previous JSON.
- Collapsing empty controls can hide a valid no-damage effect. The add action remains visible and is covered by an E2E path.

## Migration Plan

No eager world migration. Existing data renders; the next authorized Item save normalizes exact redundant IDs. Rollback restores the previous templates and, if needed, an Item backup.

## Testing Strategy

Pure editor-option tests cover derived/independent/unknown IDs. Update existing `e2e-027` assertions to the intended wording and exercise all three add paths and no-damage resistance; use `e2e-057` for duration warning in both themes. Run Foundry lifecycle `Restart` before E2E.
