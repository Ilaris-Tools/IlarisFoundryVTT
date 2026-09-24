## 1. Preparation

- [ ] Trace current pre-effect creation, summons, zones, direct damage, and
      spell/skill completion boundaries; list each document collection carrying
      an artifact that can require concentration cleanup.
- [ ] Verify Foundry v14 ActiveEffect, Actor embedded-document, RegionDocument,
      and Token deletion APIs; check the community wiki for supported document
      traversal/query helpers.
- [ ] Run `npm install` before test or build work.

## 2. Unit Tests

- [ ] Add a concentration lifecycle spec covering application-id provenance on
      an effect, summoned Item, summoned Actor/Token, and Region.
- [ ] Test new cast and ordinary skill-check interruption, while proving the
      marked disturbance Willenskraft check does not interrupt recursively.
- [ ] Test damage at zero/one/multiple new wounds: difficulty `16 + 4×wounds`,
      success preserves everything, failure cleans up only the matching id.
- [ ] Test idempotent cleanup and two simultaneous concentrated applications
      from the same caster.

## 3. Implementation

- [ ] Generate one application id at concentrated cast resolution and persist
      caster/application provenance onto every created artifact.
- [ ] Implement one idempotent cleanup service using normal embedded-document,
      Token, and Region deletion flows.
- [ ] Invoke it on a new cast and non-concentration skill check; mark the
      disturbance check as exempt.
- [ ] Integrate the shared damage path with a target-owned Willenskraft prompt
      at `16 + 4` per new wound and invoke cleanup only on failure.

## 4. E2E Tests

- [ ] Add owner/GM E2E after `Restart`: cast a concentrated multi-artifact spell,
      interrupt by a new cast and ordinary skill roll, and inspect all cleanup.
- [ ] Apply deterministic damage to the caster and cover both target-owned
      Willenskraft outcomes without enforcing per-phase concentration actions.

## 5. Validation and Handoff

- [ ] Run `npm test`, `npm run lint`, `git diff --check`, focused lifecycle E2E,
      and regression E2E for existing summons/zones.
- [ ] Review and commit only scoped lifecycle, roll/damage integration, tests,
      and source/spec files.
