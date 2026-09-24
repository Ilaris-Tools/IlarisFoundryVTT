## 1. Preparation

- [x] Trace armor/WS\* preparation in `scripts/actors/data/actor.js` and the
      shared damage resolver; identify where worn armor is aggregated.
- [x] Verify Foundry v14 Actor preparation and ActiveEffect lifecycle APIs; check
      the community wiki for existing derived-data/helper patterns.
- [x] Run `npm install` before test or build work.

## 2. Unit Tests

- [x] Add or extend Actor preparation tests for base `+1 RS`, each two-QS
      increment, worn armor plus spell protection, and multiple contributions.
- [x] Add damage-path tests proving the effective RS changes derived WS\*/wound
      thresholds and that effect expiry/deletion restores the prior result.
- [x] Add a regression for modifying/removing worn armor while Armatrutz remains
      active, proving no stale derived field is persisted.

## 3. Implementation and Data

- [x] Define a narrow semantic `armorProtection` effect contribution and collect
      it before current effective RS/WS\* calculation.
- [x] Reuse normal ActiveEffect expiry and shared damage handling; never update a
      nonexistent `system.abgeleitete.rs` or mutate armor Items.
- [x] Author _Armatrutz_ with four-minute duration, base `+1`, and one extra RS
      per two Mächtige-Magie QS; run `npm run pack-all`.

## 4. E2E Tests

- [x] Add an Armatrutz target-selection E2E after `PackAndRestart`, checking the
      displayed/effective protection before, during, and after expiry/removal.
- [x] Apply deterministic incoming damage to prove the rule affects the shared
      damage result rather than only showing an effect marker.

## 5. Validation and Handoff

- [x] Run `npm test`, `npm run lint`, `git diff --check`, focused Armatrutz E2E,
      and regression tests for equipment-derived values.
- [x] Review and commit only scoped Actor/damage/source-pack/test/spec files.
