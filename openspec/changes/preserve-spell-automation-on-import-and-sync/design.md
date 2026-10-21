## Context

The sheet action currently compares legacy spell fields one by one and scans every Item pack by name. XML rule conversion emits defaults (`fertigkeit_ausgewaehlt`, `pw`, `gruppe`) and only XML rule fields; the updater starts from that object and preserves a short blacklist. Beta compendium items add `preEffects`, `zone`, modification configurations, resistance/ballistic/concentration settings, and a prose `Automatisierung:` suffix. The update flows disagree about ownership.

## Goals / Non-Goals

**Goals:** Make the ownership explicit for supernatural items; carry compendium automation to existing character items; keep XML updates from erasing Foundry-authored automation and annotations; avoid false updates from reference inequality.

**Non-Goals:** Change spell execution, import new beta automation from XML, synchronize actor-local `pw`/`gruppe`/selected skill, migrate all item types to one ownership policy, or reinterpret arbitrary prose in descriptions.

## Decisions

1. Define two positive field lists for supernatural items. XML owns `fertigkeiten`, `text` (rule body only), `maechtig`, `schwierigkeit`, `modifikationen`, `vorbereitung`, `ziel`, `reichweite`, `wirkungsdauer`, `kosten`, and `erlernen`. The compendium-to-character action owns those complete fields plus `magicResistance`, `ballistic`, `requiresConcentration`, `preEffects`, `zone`, `spellModifications`, and `spellModificationGroups`. It excludes selected skill, `pw`, and `gruppe` on existing items. This is narrower than a global blacklist flip and avoids changing other importer categories in this fix.
2. For XML updates to an existing supernatural item, build a partial `Item.update` payload only from the XML allowlist. Split an existing description at the first line starting `Automatisierung:`; append that suffix after the new XML rule body. This retains beta coverage notes without freezing the XML rule description. Existing ActiveEffect documents remain untouched. New items still use the converter's complete creation data.
3. The actor action builds update payloads from the compendium-owned list and uses value comparison for arrays/objects. It matches same-type entries, prefers an existing compendium source UUID/pack+ID when available, and otherwise uses a unique name/type match. If several packs contain the same name/type and no provenance exists, do not choose one silently. Apply at most one update per actor item. Type replacement remains the existing path only when provenance identifies the source. This avoids overwriting a house-rule item from an unrelated pack.
4. Keep the existing sheet button and notification wording. Document the new behavior and beta limitations.

## API Surface

- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html): `updateEmbeddedDocuments`, `deleteEmbeddedDocuments`, and `createEmbeddedDocuments` for embedded Items.
- [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html): `update`, `toObject`, and embedded ActiveEffect preservation. [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) is retained, not modified.
- [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html): `getDocuments` and `getDocument` to load source Items.
- Hooks: none added or handled. Standard Foundry document update hooks fire as consequences of the documented methods; no hook signature is relied upon.
- `foundry.utils`: [v14 utility docs](https://foundryvtt.com/api/v14/modules/foundry.utils.html) expose `deepClone` and `equals` for copying and value comparison. The [community API wiki](https://foundryvtt.wiki/en/development/api) was checked for existing patterns before implementing helpers.

## Testing Strategy

- Pure helper tests assert the two allowlists' observable update payloads and comparison behavior, including empty automation arrays, null zone, changed nested resistance, and preservation of character-local fields.
- Existing `CompendiumUpdater.mergeItemData` can be tested without Foundry runtime, following converter `_spec/` patterns. Unit tests must confirm XML rule text changes while automation annotation, effects, and Foundry-only system data remain.
- E2E exercises the existing sheet action and XML dialog against disposable world data, verifying actual persisted Item values after a fresh client. Reuse `e2e/shared/` fixtures where suitable. Run the existing importer and sheet cases as regressions.

## Risks / Trade-offs

- [Same-name entries across packs] → Use provenance or skip ambiguous matches; tell the user that a unique source is required.
- [Automation label embedded in XML prose] → Treat `Automatisierung:` only as a separate line at the end of a Foundry-authored description; keep the first suffix, avoid duplicate append.
- [Changing nested data with partial updates] → Send complete allowed nested values, verify through persisted Foundry documents in E2E.

## Migration Plan

No schema migration. After deployment, users can use the existing sheet action to refresh embedded spells and liturgies. XML refresh preserves existing beta configuration from this version onward. Roll back code to the previous version; for already changed user data, restore a compendium backup.

## Open Questions

Confirm exact provenance field behavior in v14 imported Items during implementation. The safe fallback for missing provenance is a unique name/type match.
