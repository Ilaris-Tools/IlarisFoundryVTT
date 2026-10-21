## Context

The completed `author-feasible-spell-liturgy-pre-effects` ledger identifies 814 records by source pack and `_id`. `utils/generate-pre-effect-beta-coverage.mjs` already turns those decisions into the public German catalog. The supernatural Item sheet renders rule text, automation, and forms, but does not show that category. Existing Actor Items may retain `_stats.compendiumSource` or `flags.core.sourceId`; the system's sync helper already uses these provenance fields before a name fallback.

## Goals / Non-Goals

**Goals:** Show a trustworthy category and short description on a shipped compendium Item, show the source template's category on a provenance-linked owned copy with explicit wording, and provide a maintainable illustrated guide.

**Non-Goals:** Reclassify source entries, infer status from name or payload shape, rewrite 814 `_source/` files, claim a modified owned Item still has identical automation, or make a video catalog.

## Decisions

1. Extend the existing ledger-based catalog generator to emit `assets/data/pre-effect-beta-coverage.json` as a second deterministic artifact. Each key is an exact `Compendium.<pack>.Item.<id>` UUID. Each value contains the reviewed decision, German label, and description already computed for the catalog. A `--check` run verifies both generated outputs. Update stale hardcoded catalog prose in the generator to the current maintained text before writing either output.
2. Add a small pure lookup helper with an injected registry and an async loader for the generated JSON, cached after first successful fetch. For a compendium [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), use its UUID. For an owned Item, use only its explicit compendium provenance (`_stats.compendiumSource` or `flags.core.sourceId`). A name match is never enough. The owned panel says `Stand der Kompendiumvorlage` and tells users to review changed house rules; it does not assert the current owned Item matches that template. A missing or failed lookup yields no status claim and a non-blocking diagnostic.
3. Prepare a `betaCoverage` view model in `UebernatuerlichTalentSheet._prepareContext`. Render a small fieldset after the name header and before rule text in `uebernatuerlich_talent.hbs`. Use inherited theme colors and HTML structure; keep the panel read-only so form submission cannot alter source data.
4. Make `docs/pre-effect-beta-guide.md` a German text-first walkthrough with a small set of representative outcomes and existing implemented UI screenshots. Give every image a caption and alternative text, link to the complete 814-entry catalog, and explain that partial entries show the exact manual remainder. The guide is not a replacement for the per-Item rule text.

## API Surface

- [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html): `uuid`, `inCompendium`, owned Actor relationship, and stored provenance metadata. [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) via [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html): existing context and template rendering.
- No Foundry Hook event is registered or emitted. No `foundry.utils.*` helper is needed; exact UUID comparison and static JSON parsing suffice. The community wiki request timed out during proposal research; the relevant UUID and compendium identity assumptions were checked against the official Foundry API documentation.

## Testing Strategy

- Pure unit tests for registry generation and exact-source lookup, including duplicate names across packs, owned provenance, malformed UUID, and missing registry. Extend the existing Item sheet test with a prepared `betaCoverage` context case rather than mocking the module itself.
- E2E through the actual Foundry Item sheet: open one `Teilweise` spell in its system pack, observe the label and manual remainder, then create/open an owned copy with provenance and an unrelated same-name house-rule copy. Assert read-only panel ordering and remove only test-owned copies. Screenshot the rendered panel in the active theme.

## Risks / Trade-offs

- [Catalog drift] → One generator and `--check` cover both Markdown and JSON, keyed by stable pack/ID rather than names.
- [Owned copy differs from its template] → Explicit template-status wording and a house-rule caveat; no completeness claim about local edits.
- [Registry fetch fails] → No badge and a bounded diagnostic; the Item sheet still opens normally.
- [Guide images age] → Use a few representative screenshots, captions that describe capabilities rather than incidental button positions, and review them during UI changes.

## Migration Plan

No world migration or compendium repack. Ship the generated registry alongside the system and update the guide. Rollback removes the panel, helper, and registry; no persistent documents change.

## Open Questions

None blocking. The guide may gain additional screenshots after manual beta use without changing the classification contract.
