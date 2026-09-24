## 1. Preparation

- [ ] Trace owned weapon selection, `actor-weapon-utils.js`, armed-combat
      metadata, and combat modifier construction; identify whether a structured
      summoned-entity banishment context already exists.
- [ ] Verify Foundry v14 Item and Actor embedded-document update/delete APIs and
      check the community wiki for supported Item lifecycle helpers.
- [ ] Run `npm install` before test or build work.

## 2. Unit Tests

- [ ] Extend `scripts/actors/_spec/weapon-utils.test.js` (or add a focused
      enchantment spec) for eligible owned selection, foreign/nonweapon
      rejection, provenance, and unchanged base Item fields.
- [ ] Test temporary expiry, persistent release, recast/dispel, and two separate
      enchantments on one Actor so cleanup removes only its application id.
- [ ] Test `magisch` classification and prove `+2` applies only in a structured
      banishment-against-summoned context, never as an ordinary attack bonus.

## 3. Implementation and Data

- [ ] Add an Item-bound enchantment payload with application id, caster/source
      provenance, calculated values, magic classification, and lifecycle data.
- [ ] Implement temporary cleanup and a visible authorized persistent-release
      control; preserve existing next-attack/armed-combat behavior.
- [ ] If the combat boundary lacks a banishment context, add a narrow explicit
      one; do not infer it from Actor names or types.
- [ ] Author _Bannschwert_ range/lifecycle/bonus data and run `npm run pack-all`.

## 4. E2E Tests

- [ ] Add an owner/GM E2E after `PackAndRestart`: select a weapon, inspect the
      active enchantment, execute a relevant roll, and release it.
- [ ] Verify a second enchanted weapon remains intact and the special bonus is
      absent outside the explicit summoned-entity banishment context.

## 5. Validation and Handoff

- [ ] Run `npm test`, `npm run lint`, `git diff --check`, focused weapon E2E,
      and regression tests for ordinary armed combat.
- [ ] Review and commit only scoped Item/combat/UI/source-pack/test/spec files.
