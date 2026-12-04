## Context

The editor uses an HTML datalist whose values are compendium UUIDs, although its labels show a readable name. The same template serves base effects and structured forms.

## Decisions

- Keep the existing type-filtered compendium options and datalist. Put the human-readable selection in a temporary form field and resolve it through the indexed options when processing the form. Never use a typed name to cast a summon.
- Present the name and show the pack and type in suggestions. Make duplicate choices unambiguous. Preserve a matching stored UUID when editing other fields, including when two sources share the same name.
- For UUID-only entries, display the name from the current configured index. If the source is unavailable, show its saved name when known and warn beside the field. Keep its saved UUID on unrelated edits. Use the same enabled-state interpretation as the summon runtime for legacy configurations.

## UI Acceptance

Art remains above Quelle. Typing a name shows suggestions from the configured packs for the selected kind. Once a choice is saved, the value is its name only. An unavailable source is indicated below the field and the input never shows the raw UUID.

## API Surface

[ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) uses the existing form handler and document update. [CompendiumCollection#getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex) supplies source Items. Continue using existing `foundry.utils.expandObject` for submitted form paths. No new hooks.

## Testing Strategy

Test selection resolution on plain indexed options. Use existing E2E-027 and the isolated Ardare tutorial fixture to exercise name search, persistence, type switching and re-opening.
