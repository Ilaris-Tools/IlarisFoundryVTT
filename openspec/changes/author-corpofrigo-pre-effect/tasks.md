## 1. Preparation

- [ ] Confirm `add-elemental-side-effects` is available for _Erfrieren_ and
      trace target-MR, semantic modifiers, and situations in
      `ilaris-modifier-resolver.js` and `ilaris-roll-situations.js`.
- [ ] Verify Foundry v14 ActiveEffect/Actor preparation APIs and relevant roll
      Hooks; check the community wiki for derived-data helper guidance.
- [ ] Run `npm install` before test or build work.

## 2. Unit Tests

- [ ] Extend `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js` for
      `1/2`, `1/4`, `1/8`, combined factors, expiry, and unchanged base GS.
- [ ] Extend dialog/roll-situation tests for explicit `bewegung` and prove the
      malus selects only Athletik plus that tag.
- [ ] Add source-materialization tests proving failed MR creates no effect and
      successful MR creates the eight-phase, correctly scaled effect.

## 3. Implementation and Data

- [ ] Add deterministic semantic GS-factor collection in Actor preparation; do
      not write `system.abgeleitete` directly.
- [ ] Plumb explicit movement context through applicable skill dialogs without
      relabelling ordinary combat rolls as movement.
- [ ] Author _Corpofrigo Kälteschock_ with MR, duration, halving progression,
      movement-scoped Athletik modifier, and shared Erfrieren reference; run
      `npm run pack-all`.

## 4. E2E Tests

- [ ] Add target-owned MR coverage after `PackAndRestart`: failed MR yields no
      effect; successful MR gives the expected deterministic GS fraction.
- [ ] Compare a movement-labelled Athletik roll with unlabelled Athletik and a
      non-Athletik movement-labelled roll.

## 5. Validation and Handoff

- [ ] Run `npm test`, `npm run lint`, `git diff --check`, focused Corpofrigo E2E,
      and regression coverage for other semantic modifiers.
- [ ] Review and commit only scoped modifier, dialog, source-pack, test, and
      OpenSpec files.
