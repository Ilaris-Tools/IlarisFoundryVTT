## 1. Preparation

- [x] Confirm `add-elemental-side-effects` provides the shared _Nachbrennen_
      dispatcher; do not duplicate it in the Wall resolver.
- [x] Trace rectangle creation, rotation, and traversal in `zone-profile.js`,
      `zone-region-adapter.js`, and `zone-lifecycle.js`.
- [x] Verify Foundry v14 Region/Token containment APIs and consult the community
      wiki for Region geometry helpers; run `npm install` before testing.

## 2. Unit Tests

- [x] Extend `scripts/combat/zones/_spec/zone-profile.spec.js` for base
      rectangle dimensions and each Mächtige-Magie scaling increment.
- [x] Extend `zone-region-adapter.spec.js` for a rotated materialized rectangle
      and ensure source height stays descriptive metadata, not 3D containment.
- [x] Extend `zone-lifecycle.spec.js` to distinguish one `4W6` crossing outcome
      from the separate KO-12 proximity/_Nachbrennen_ outcome.

## 3. Implementation and Data

- [x] Add declarative base/increment geometry materialization before Region
      creation, retaining rotation and final dimensions in zone metadata.
- [x] Add the non-damage proximity countercheck and dispatch a failed check to
      the shared fire side-effect resolver.
- [x] Preserve notification-based GM movement: never cancel, relocate, or block
      a Token update.
- [x] Author _Wand aus Flammen_ with duration, scaling, `4W6` crossing damage,
      KO-12 branch, and descriptive height; run `npm run pack-all`.

## 4. E2E Tests

- [x] Create a Scene/Combat E2E placing a rotated wall and moving a target
      across it, proving one traversal damage outcome after `PackAndRestart`.
- [x] Resolve a target-owned KO-12 failure near the Wall and verify configured
      _Nachbrennen_ without token movement prevention.

## 5. Validation and Handoff

- [x] Run `npm test`, `npm run lint`, `git diff --check`, focused wall E2E, and
      regression-test ordinary rectangular zones.
- [x] Review and commit only scoped zone, source-pack, test, and spec files.
