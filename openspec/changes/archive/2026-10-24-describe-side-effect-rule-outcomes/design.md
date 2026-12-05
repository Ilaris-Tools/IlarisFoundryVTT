## Context

`SIDE_EFFECT_BEHAVIOR_OPTIONS` currently derives its visible labels from `DEFAULT_SIDE_EFFECT_DEFINITIONS`. The add/edit dialog and the General-settings list both use those labels, so a default row can show “Nachbrennen” in both the name and behavior columns. A custom definition stores a stable `behaviorKind` and may reuse one of six existing mechanical outcomes. `applyElementalSideEffectOutcomes` dispatches on the technical kind, while damage and no-damage sources establish their checks separately.

## Goals / Non-Goals

**Goals:** Make the consequence of each selectable `behaviorKind` understandable in the editor and settings list; preserve clear marker/manual limitations and the independent check-attribute field; keep all persisted values and dispatch unchanged.

**Non-Goals:** New effect mechanics, configurable formulas/durations, changes to check thresholds, default mappings, reset behavior, damage-type selection, Pre-Effect labels, or compendium data.

## Decisions

1. Keep the existing six technical values and define one stable German outcome label per value, independent of the customizable side-effect definition name. Use `SIDE_EFFECT_BEHAVIOR_OPTIONS` as the single display source for both editor and list. Candidate labels: `1 Wunde nach 4 eigenen Phasen`, `1 Punkt Erschöpfung`, `Handlungsunfähig (2 Phasen; Marker)`, `Gefesselt (4 Phasen; Marker)`, `Sehr schlechte Position (Liegend)`, and `4 Schritt zurückstoßen (manuell)`. Review each phrase against the runtime outcome before implementation. Alternative: keep the default names and add tooltips; a collapsed dropdown and the list would still hide the rule consequence.
2. Rename only the side-effect definition's field and list column to **Regelwirkung**. Keep the `Anzeigename` and technical Key separate. The existing `DialogV2.input` select continues to submit `behaviorKind` values; the text is presentation data, not part of the world setting. Alternative: store free-text descriptions in definitions; that would create stale descriptions when mechanics change and add migration needs.
3. Keep descriptions about the consequence after a failed check, not the check itself. Do not hard-code KO/GE/KK or difficulty 20 in the labels because damage sources, no-damage Pre-Effects, and configurable default attributes can differ. Identify timed marker and table-managed outcomes explicitly; the labels must not claim that a token is physically blocked or moved.
4. Allow the Regelwirkung column to wrap inside the existing full-width settings section. Preserve all five columns and edit/delete actions at the current 900-pixel dialog width; use a feature-scoped CSS adjustment only if the real rendered UI clips an outcome or control. Alternative: truncate the consequence text; that would defeat the new affordance.

## API Surface

- Existing [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) settings dialog renders the General tab and its structured Handlebars context; no new application class is introduced.
- Existing [DialogV2.input](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) presents the side-effect editor. The `behaviorKind` option `value` remains unchanged when its label changes.
- Existing [Handlebars renderTemplate](https://foundryvtt.com/api/v14/functions/foundry.applications.handlebars.renderTemplate.html) renders the editor partial; no inline markup is added to JavaScript.
- Existing [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) JSON save/reopen path remains unchanged and is used only to verify persistence compatibility.
- Hook events listened to or triggered: none. `foundry.utils.*` helpers: none. The [community wiki API guide](https://foundryvtt.wiki/en/development/api) offers no necessary helper for replacing six static display labels; verify again before implementation.

## Testing Strategy

- `scripts/settings/_spec/side-effect-definitions.spec.js` uses a real module import to assert a one-to-one mapping from six stable technical kinds to their outcome labels. Check the description contract for delayed Wunde, Erschöpfung, timed markers, Liegend condition, and manual push. Retain existing normalization and validation tests unchanged.
- Extend `e2e/cases/e2e-031-damage-type-settings/e2e-031-damage-type-settings.spec.ts` using its existing one-GM settings fixture. Inspect the add/edit `DialogV2.input` dropdown and the list column, create a custom alias by selecting visible outcome text, save/reopen, and assert that the JSON still stores the original kind ID. Snapshot/restore world settings in teardown. Inspect screenshots of the editor and table for clipping and column/control order.
- Run the affected E2E file plus `npm test`, `npm run lint`, and strict OpenSpec validation. `e2e-027-pre-effect-sheet-config` remains an adjacent regression surface only if shared display code is touched; the intended implementation does not change its labels.

## Risks / Trade-offs

- Outcome text can drift from runtime rules → derive each phrase from the runtime switch and timing constants; assert all six in a focused unit test.
- Long phrases may crowd the five-column table or native select → inspect real 900-pixel Foundry screenshots and wrap the Regelwirkung cell if needed, keeping actions visible.
- Someone may interpret the selected outcome as the entire check rule → retain the separate Standard-Prüfattribut field and avoid fixed difficulty or check type in outcome labels.

## Migration Plan

No data migration. Existing settings retain the same IDs and `behaviorKind` strings; only their rendered descriptions change. Roll back by reverting the display mapping and template labels.

## Open Questions

None. The wording candidates must be checked against current implementation and the rendered dialog during apply.
