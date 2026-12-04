## Context

`Pand_monium_veNTD1rnQURhqGjs.json` declares a circle of radius 2 and describes `+4 Schritt` radius per Mächtige-Magie QS, but omits `zone.scaling`. `materializeZoneGeometry` already resolves `distancePerQs` generically before a [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) creates its [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). The source already excludes embedded _Unheilig_ Items; the old Pandämonium spec predates that filter.

## Goals / Non-Goals

**Goals:** Author `distancePerQs: 4`, retain base radius 2, and align the Pandämonium contract and coverage docs with the implemented filter.

**Non-Goals:** Change damage scaling, duration, zone triggers, GE-16 movement notifications, or generic geometry code; add automatic token movement.

## Decisions

1. Use the established `zone.scaling.distancePerQs` field rather than spell-specific logic. The materializer already computes `base + 4 × QS`; this keeps subsequent scaling spells on the same path.
2. Keep _Unheilig_ exclusion in `targetFilter.excludeItemNames`; only outdated prose changes. Replacing it with another Actor classification would be an unrelated behavioral change.
3. Validate the source profile and materialized radius at QS 0, 1, and 2. Do not add a separate Pandämonium E2E when the generic Zone scaling E2E already covers the runtime path.

## API Surface

- Existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source data is read; existing [Scene.createEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) creates a [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). No Foundry class is extended.
- No Hook is added, removed, or changed; Hook signatures are not applicable.
- Existing `foundry.utils.deepClone` in Zone profile normalization is reused. Confirm its v14 API and the [community wiki API guidance](https://foundryvtt.wiki/en/development/api) during application before considering any helper changes.

## Testing Strategy

- Update `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` to assert source scaling. Use the real `normalizeZoneProfile`/`materializeZoneGeometry` in a focused unit assertion rather than mocking internal modules; `zone-profile.spec.js` provides the pure-function pattern.
- Run `npm install`, `npm test`, `npm run lint`, `npm run pack-all`; `PackAndRestart` before any E2E. Re-run an existing Zone-scaling E2E in the baseline world with a GM; no new player is required. No new E2E case or `e2e/shared/` helper is justified.

## Risks / Trade-offs

- [The scaled Region can include more Tokens than before] → Assert geometry at multiple QS; this is the intended rule behavior.
- [Stale packed compendium hides the source fix] → Pack and restart before runtime verification.

## Migration / Rollback

No data migration. Repacking updates the distributed source Item. Revert the source field and repack to roll back; existing placed Regions retain their snapshot geometry until recreated.

## Open Questions

None.
