## Design

Normalize declarative include/exclude Item-name and `kreaturentyp` predicates in zone profiles, then apply them to every passive, traversal, and movement-resistance dispatch. The type predicate compares normalized strings against `actor.system.kreaturentyp`; for `held` Actors it instead compares against the virtual value `humanoid`.

## API Surface

Uses [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), Actor embedded Items, `TokenDocument#testInsideRegion`, and `foundry.utils.deepClone`.

## Testing Strategy

Cover profile normalization and every lifecycle dispatch; extend E2E-041 and add Schutzkreis coverage.
