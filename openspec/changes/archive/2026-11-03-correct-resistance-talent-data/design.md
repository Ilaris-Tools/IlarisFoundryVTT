## Context

The spell/liturgy `_source` audit found five explicitly enabled avoid tests. Aeolitus correctly uses a KK attribute. Fluch des Gewürms and Krabbelnder Schrecken store Willenskraft as `fertigkeit`; Hexengalle and Tlalucs Odem Pestgestank store Zähigkeit there. Those are talents of Selbstbeherrschung. The resistance handler reads `fertigkeit` as the actor skill and `talent` as an associated choice. A source-data unit test currently asserts the incorrect Fluch shape.

## Goals / Non-Goals

**Goals:** Correct the four source entries, audit all explicitly enabled checks, and verify actual shipped spell resistance selection.

**Non-Goals:** Change how a missing creature skill is handled; that has a separate completed change. Do not overwrite owned world Items.

## Decisions

1. Correct only the four `_source` entries to `fertigkeit: Selbstbeherrschung` plus the named `talent`. Keep all other avoidance settings, durations, and outcomes intact. Alternative: teach the runtime to reinterpret talent names in the skill slot; rejected because it hides malformed data and creates ambiguity with names that may overlap.
2. Add a source-audit test against configured skill/talent pack data, not a list of hardcoded exceptions. Update the existing Fluch assertion with behavioral justification and retain its resistance-branch coverage.
3. Document reimport/update for owned copies; do not silently mutate an actor's modified spell.

## API Surface

- Classes: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) compendium source/owned copy, [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) resistance context, and [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) indexing/import.
- Hooks: none added, listened to, or triggered explicitly.
- Utilities: reuse existing compendium-index helper and inspect `foundry.utils` collection/deepClone helpers; check [community API guidance](https://foundryvtt.wiki/en/development/api) before adding a helper.

## Risks / Trade-offs

- The generic source audit might find legitimate custom attribute-only checks. Check only entries with a named skill or talent; keep Aeolitus unchanged.
- An actor missing Selbstbeherrschung follows the established creature fallback; E2E must assert that branch rather than inventing a value.

## Migration Plan

Edit `_source` JSON, run `npm run pack-all`, and guide users to update/reimport owned copies. Rollback restores previous pack sources and world backup; no automatic world migration.

## Testing Strategy

Unit source audit validates name/type/parent linkage for all enabled resistance entries and retains existing outcome tests. E2E imports one corrected shipped spell, exercises its resistance request as a player, and checks a creature without the skill. Use `PackAndRestart` after packing before E2E.
