## Context

The settings dialog uses fixed grid columns, leaving a large blank area in wide Automation and General tabs. The Active Effect editor serializes selectors as comma-separated text. It has a stable situation registry and configured Item packs for skills and talents, but its selector UI does not use them.

## Goals / Non-Goals

**Goals:** Make valid selector values discoverable, support several choices, preserve legacy unknown values, and clarify source/target labels. Use the full tab width for settings rows.

**Non-Goals:** Change roll resolution, stacking, compendium configuration, or stored modifier schema.

## Decisions

1. Keep `ordinary`, `probe`, and `talent` persistence identifiers. Only labels and help text change. `Probe` means a general skill or supernatural roll, including a roll with a selected talent. `Talent` means only a roll with that talent selected. Existing resolver tests remain authoritative.
2. Build selector choices from the currently configured `fertigkeitenPacks` and `talentePacks` through pack indexes and from the existing situation registry. Include all registered situation tags rather than adding another list. Deduplicate by persisted value and sort by German label. Do not preload documents.
3. Render each selector as a searchable native datalist input plus Add button and removable selected chips. The actual form value remains one hidden comma-separated string; submit conversion to arrays stays in the existing handler. An unknown stored value is displayed as an explicit warning chip and survives save until removed. A newly typed unknown value cannot be added.
4. Give settings rows a flexible first grid column and a compact control column; remove the Automation tab's 720px cap. Keep responsive one-column behavior under the existing breakpoint. The damage-type table retains its own full-width rule.

Alternatives considered: a plain datalist on the comma-separated text fails to suggest subsequent values or reject invalid text; a native `<select multiple>` hides search and is less usable for large packs. A custom popup would add unnecessary keyboard and accessibility work.

## UI Acceptance Contract

- Settings tabs retain Compendien, Automatisierung, Allgemein order. Automation and General descriptions fill the available row space while controls stay aligned and visible; at narrow widths each row becomes one column.
- Active Effect tabs remain Details, Dauer, Modifikatoren, Änderungen. The source displays `Profan` and a Vorteil source displays `Profan (Vorteil)`.
- Each modifier card retains Phase, Ziel, Wert, Stapelung, Vergleichswert, Fertigkeiten, Talente, Situation order. General Probe and selected Talent targets have distinguishable names/help. Selector pickers show current choices as removable chips and allow search of available values. Legacy unknown chips visibly say unknown.
- No clipping in the existing dialog width, including long German skill/talent names. Native Foundry colors and focus indicators remain in use.

## API Surface

- Extend [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html) via its documented `_prepareContext`, `_onRender`, and form handler paths.
- Read [CompendiumCollection#getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex) and the resulting index; read configured pack IDs with [ClientSettings#get](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html#get) via `game.settings`.
- No Hook events are added or consumed.
- Keep existing `foundry.utils.expandObject` for form submission and `foundry.utils.deepClone` for add/remove document edits; no new utility abstraction is needed. The community wiki helper reference was checked; it offers no dedicated selector widget helper, so the native datalist is used.

## Testing Strategy

- Pure helper tests cover option collection, canonical value resolution, deduplication, and legacy unknown labeling. Mock pack-index boundaries only; do not mock system modules.
- Existing Active Effect config tests cover source/target IDs and form submission. Add cases that unknown selector values remain in a save and invalid new text cannot be inserted into hidden form data.
- E2E: open a real Active Effect config, inspect the selector controls, select multiple values, save/reopen, then remove one and recheck persistence. Inspect settings tab widths and overflow in the same world. Capture console/page errors and a screenshot of each changed surface.

## Risks / Trade-offs

- Missing or inaccessible configured pack index → show existing values, an empty choice list, and an informative hint; never clear stored values.
- Duplicate names across packs → one canonical persisted name; this matches the current selector's name-based matcher.
- Legacy unknown values → preserve and flag visibly; authors can remove them deliberately.
- Native datalist presentation varies between browsers → the Add action performs canonical validation independent of browser suggestions.

## Migration Plan

No persisted data migration. Deploy UI changes; rollback only code/templates/styles. Existing source IDs and selectors remain valid. Record any legacy unknown selectors in the editor without silently rewriting them.

## Open Questions

None for this scoped change.
