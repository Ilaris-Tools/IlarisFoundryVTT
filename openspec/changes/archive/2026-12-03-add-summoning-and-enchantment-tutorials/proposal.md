## Why

The in-game tutorial teaches damage, modifiers, resistance and Zones. Creature and Item authoring still lack a guided exercise, and the creature reference shows the picker without showing its source Pre-Effect.

## What Changes

- Add a real creature Pre-Effect editor capture to the existing creature reference.
- Add three illustrated exercises to the same journal and its Markdown source. Use Herbeirufung des Feuers, Segen der Heiligen Ardare and Bannschwert as editable examples.
- Distinguish a creature Token, an Item granted by a summon, and an effect applied to an already owned Item. Document permissions, duration, and manual rule boundaries where relevant.
- Explicitly enable the already functional summon block in the Ardare compendium source so the editor exposes its fields.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pre-effect-authoring-tutorials`: Add three complete in-game exercises after the existing four.
- `spell-pre-effect-quick-reference`: Show where to configure the creature Pre-Effect.

## Impact

This is additive documentation and compendium content. Use existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) and [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) data and rendering. No new hooks, utilities or gameplay rules. Revert the affected files and repack to roll back. Existing imported journal copies need a fresh import.

## Testing Impact

Check generated source and stable page IDs. Verify the three current editor sections and the packed journal with a GM in the isolated E2E world. Reuse observed outcome evidence from E2E-034, E2E-035 and E2E-049, and preserve the existing exercises and reference checks.

## Proposal Self-Review

Decision: **PASS**. The scope covers the three exercises and the creature reference capture. The Foundry API surface, isolated testing, rollback and import behavior are explicit. The new pages follow the original exercises and precede the reference pages. The original journal and page IDs remain stable.
