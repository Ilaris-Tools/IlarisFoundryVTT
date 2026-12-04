## Context

The Pre-Effect JournalEntry already has four illustrated exercises. Its three reference pages still use text alone.

## Goals / Non-Goals

Illustrate recognition of the controls readers look up. Keep the existing reference content, journal navigation and exercise sequence. Gameplay and application layout are outside this change.

## Decisions

- Place each capture immediately after its relevant explanation. Use system-local image paths, descriptive alt text and a concise visible caption.
- Reuse packaged tutorial captures for effects and resistance controls. Use the existing isolated summoning test capture for the creature picker. Reuse an image only if its visible fields agree with the reference.
- Update the relevant existing HTML. Preserve the journal and page IDs and keep the tutorial generator scoped to the four generated exercise pages.

## API Surface

The [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) and [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) data use existing text pages and normal HTML. No new Foundry hooks or utilities are needed.

## Risks / Trade-offs

The setting or control may change later. Record the test and capture that supplied each image, and keep the adjacent instructions authoritative.

## Testing Strategy

Open the packed reference through the compendium and navigate to each illustrated page. Verify local images load, alt text is present, and existing section titles and exercise images still render.
