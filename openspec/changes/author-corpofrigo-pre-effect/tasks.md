## 1. Preparation

- [x] Trace target-MR, semantic modifiers, and situations in
      `ilaris-modifier-resolver.js` and `ilaris-roll-situations.js`.
- [x] Verify Foundry v14 ActiveEffect/Actor preparation APIs and relevant roll
      Hooks; check the community wiki for derived-data helper guidance.
- [x] Run `npm install` before test or build work.

## 2. Unit Tests

- [x] Extend `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js` for
      `1/2`, `1/4`, `1/8`, combined factors, expiry, and unchanged base GS.
- [x] Extend dialog/roll-situation tests for explicit `bewegung` and prove the
      malus selects only Athletik plus that tag.
- [x] Add source-materialization tests proving failed MR creates no effect and
      successful MR creates the eight-phase, correctly scaled effect.

## 3. Implementation and Data

- [x] Add deterministic semantic GS-factor collection in Actor preparation;
      apply the derived result only to prepared data, without persisting it or
      authoring a native ActiveEffect change for `system.abgeleitete.gs`.
- [x] Plumb explicit movement context through applicable skill dialogs without
      relabelling ordinary combat rolls as movement.
- [x] Author _Corpofrigo Kälteschock_ with MR, duration, halving progression,
      and movement-scoped Athletik modifier; run `npm run pack-all`.
- [x] Refresh the casting-summary part when a target-owned MR W20 resolves, so
      the previously pending cast action becomes available.

## 4. E2E Tests

- [x] Add target-owned MR coverage after the NPM world start: failed MR yields no
      effect; successful MR gives the expected deterministic GS fraction.
- [x] Compare a movement-labelled Athletik roll with unlabelled Athletik and a
      non-Athletik movement-labelled roll.

## 5. Validation and Handoff

- [x] Run `npm test`, `npm run lint`, `git diff --check`, focused Corpofrigo E2E,
      and regression coverage for other semantic modifiers.
- [x] Review and commit only scoped modifier, dialog, source-pack, test, and
      OpenSpec files.
