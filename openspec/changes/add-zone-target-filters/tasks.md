## 1. Preparation

- [ ] Trace profile materialization and all target dispatches in
      `scripts/combat/zones/zone-profile.js`, `zone-targets.js`, and
      `zone-lifecycle.js`, including passive, entry, and movement-resistance
      paths.
- [ ] Verify Foundry v14 `RegionDocument`, `TokenDocument`, Actor embedded Item
      APIs, and containment helpers; check the Foundry community wiki for a
      reusable normalization/helper before writing one.
- [ ] Run `npm install` before test or build work.

## 2. Unit Tests

- [ ] Extend `scripts/combat/zones/_spec/zone-profile.spec.js` for absent
      filters, case/whitespace normalization, item-name exclusion, and valid
      type-inclusion profile data.
- [ ] Extend `zone-targets.spec.js` with `held` → `humanoid`, a matching
      `system.kreaturentyp`, missing/nonstring creature type, and an Actor with
      _Unheilig_ versus an unrelated embedded Item.
- [ ] Extend `zone-lifecycle.spec.js` so passive, traversal, and
      movement-resistance dispatch each prove an ineligible target is skipped.

## 3. Implementation and Data

- [ ] Add a small declarative filter schema to zone-profile normalization;
      absent/empty filters must preserve universal target eligibility.
- [ ] Implement trim/case-insensitive comparison and the one virtual effective
      type `humanoid` for Held Actors; do not add aliases or infer types for
      other Actor kinds.
- [ ] Call the shared eligibility resolver before every zone consequence is
      assembled, including direct movement paths.
- [ ] Author _Pandämonium_'s _Unheilig_ exclusion and type-only Schutzkreis
      values using the actual `system.kreaturentyp` strings, then run
      `npm run pack-all`.

## 4. E2E Tests

- [ ] Extend E2E-041 with an _Unheilig_ target and a normal target in the same
      zone, verifying only the eligible target receives the effect.
- [ ] Add a Schutzkreis case with a matching daemon, a nonmatching creature, and
      a Held Actor matching the configured `humanoid` filter after
      `PackAndRestart`.

## 5. Validation and Handoff

- [ ] Run `npm test`, `npm run lint`, `git diff --check`, focused zone E2E, and
      verify existing universal zones still affect their normal targets.
- [ ] Review and commit only scoped zone resolver/tests/source-pack artifacts.
