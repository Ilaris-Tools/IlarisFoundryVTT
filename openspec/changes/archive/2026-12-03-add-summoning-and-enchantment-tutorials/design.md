## Context

The journal and documentation share one source for exercises. The existing journal generator embeds local captures and preserves the reference pages.

## Decisions

- Extend the existing generator and exercise source. Keep all existing exercises, journal IDs and reference text.
- Use a focused image of each editor section, followed by a real outcome image. Reuse established isolated-run captures for the three outcomes and record their sources.
- Keep each exercise focused on its supported outcome and describe manual consequences adjacent to the relevant step.
- The Ardare source explicitly sets `summonItem.enabled`. Runtime already performs the summon for this source, but the authoring view requires the explicit flag to show its fields. Duration and source Item remain the same.

## UI Acceptance

Four existing exercises stay first. The three new exercises follow in creature, item, enchantment order. The existing resistance and creature pages follow the exercises. On the creature reference, the editor capture comes before the picker.

## API Surface

[Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) copies furnish authoring fixtures. The existing [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) and [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) display local assets. No hooks or `foundry.utils.*` additions.

## Testing Strategy

Check the three live editor cards in the isolated world and verify the corresponding outcome evidence. Pack the journal there, open each page and confirm the local images load. Verify the remaining instructions cover actual supported behavior.
