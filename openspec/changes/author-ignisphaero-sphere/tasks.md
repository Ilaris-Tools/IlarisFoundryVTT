## 1. Preparation

- [x] Confirm `add-concentration-lifecycle` and `add-elemental-side-effects` are
      implemented and trace reusable summon/action/zone helpers in
      `summoned-creatures.js`, zone lifecycle, and direct damage.
- [x] Verify Foundry v14 Actor, TokenDocument, RegionDocument, and embedded Item
      action APIs; check the community wiki for supported circular-region and
      Token-center helper patterns.
- [x] Run `npm install` before test or build work.

## 2. Unit Tests

- [x] Extend `scripts/effects/pre-effects/_spec/summoned-creatures.spec.js` or
      add a focused sphere spec for caster/GM authorization, provenance, and
      one-time detonation guards.
- [x] Add pure radial calculation tests for center, each authored falloff band,
      radius boundary, and target outside the area.
- [x] Test concentration cleanup before detonation and post-detonation cleanup,
      including delegation of fire effects to the common dispatcher.

## 3. Implementation and Data

- [x] Create a caster-owned sphere Actor/Token carrying application provenance
      and a permission-checked `Detonieren` action.
- [x] Atomically mark the sphere spent, calculate each target's planar distance
      from its Token center, materialize the round source zone, and resolve the
      authored damage falloff exactly once.
- [x] Delegate fire side effects and concentration cleanup to their shared
      services; do not implement sight, flight, forced movement, or duplicate
      Nachbrennen logic.
- [x] Author _Ignisphaero_ data, its falloff bands/radius, action template, and
      concentration requirement; run `npm run pack-all`.

## 4. E2E Tests

- [x] Add a Scene/Combat E2E after `PackAndRestart`: place a caster-owned sphere,
      reject an unauthorized detonation, then detonate as owner once.
- [x] Assert deterministic center/edge target outcomes, outside-radius safety,
      and cleanup when concentration fails before detonation.

## 5. Validation and Handoff

- [x] Run `npm test`, `npm run lint`, `git diff --check`, focused sphere E2E,
      and regression E2E for creature summons, zones, and elemental fire.
- [x] Review and commit only scoped summon/action/zone/source-pack/test/spec
      files after dependency changes are present.
