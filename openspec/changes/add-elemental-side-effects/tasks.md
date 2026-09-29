## 1. Preparation

- [ ] Trace configured mappings in `scripts/settings/damage-types.js`, direct
      damage application, `nachbrennen-effect.js`, condition helpers, and
      target-owned roll delivery.
- [ ] Verify Foundry v14 ActiveEffect/Actor update APIs and check the community
      wiki for duration/status helpers that can replace custom bookkeeping.
- [ ] Run `npm install` before test or build work.

## 2. Unit Tests

- [ ] Extend `scripts/settings/_spec/damage-types.spec.js` for default stable
      ids, default/GM-selected side-effect attributes, legacy entries without
      an attribute, and an unknown/unset mapping that is a safe no-op.
- [ ] Extend or create `scripts/effects/_spec/elemental-side-effects.spec.js`
      for target-owned checks and each attribute. For every default id, assert
      damage difficulties at two/three/four wounds (20/24/28) from one attack
      without counting older wounds; assert no check at zero or one wound.
- [ ] Test no-damage counterchecks at zero/one/two Mächtige-Magie quality
      stages (source base/base+4/base+8), with no wound-scaling contribution.
- [ ] Test no-damage Fertigkeit with optional Talent or Attribut overrides the
      damage-type attribute; absent source selection falls back first to the
      damage-type attribute, then to the effect-id default. Assert one target
      check per trigger and damage checks never use Fertigkeit/Talent.
- [ ] Test explicit `preEffect.elementalSideEffectIds` without a damage type:
      one id and several ids, failed/successful checks, no duplicate prompts or
      outcomes, and validation of differing implicit fallback attributes.
- [ ] Cover each persistent result: delayed/cleared Nachbrennen, timed
      Ertränken/Fesseln marker, prone result, GM-only Zurückstoßen, and expiry.

## 3. Implementation and Settings

- [ ] Extract existing Nachbrennen behind a shared stable-id dispatcher without
      changing its extinguish/delayed-wound behavior.
- [ ] Implement target-owned counterchecks for the five missing ids using normal
      Actor exhaustion/effect paths and marker/GM semantics where agreed.
- [ ] Pass newly inflicted wound count from direct damage and route no-damage
      sources through the same target-owned check boundary. Trigger the damage
      path only from two wounds in one attack and apply +4 per further wound;
      apply +4 per Mächtige-Magie quality stage only on the no-damage
      countercheck path.
- [ ] Add default effect-id and attribute mappings plus an attribute selector
      in the damage-type settings editor; preserve every existing GM override
      and fall back by effect id for world entries without the new field.
- [ ] Reuse source-defined `avoidTest` Fertigkeit/Talent/Attribut selection for
      no-damage effects where present, without generating a duplicate check;
      otherwise apply the damage-type then effect-id attribute fallbacks.
- [ ] Add `elementalSideEffectIds` selection to Pre-Effect authoring and route
      its known ids through the shared dispatcher only after the single
      countercheck fails; do not infer ids from description text.
- [ ] Author _Aeolitus Windgebraus_ and its _Sturm_ modification with their
      explicit ids, replacing equivalent existing condition/marker payloads so
      the outcomes are not duplicated. Run `npm run pack-all` after changing
      compendium `_source/` data.

## 4. E2E Tests

- [ ] Extend E2E-043 for the shared Nachbrennen route and add representative
      owner/GM checks for Erfrieren, Fesseln, and Zurückstoßen after `Restart`.
- [ ] Verify player-owned checks, timed-effect expiry, and no automatic Token
      relocation for Zurückstoßen.
- [ ] Verify a custom damage-type attribute and a no-damage source-defined
      Fertigkeit/Talent or Attribut produce the correct single target prompt.
- [ ] Verify the authored _Aeolitus_ base and _Sturm_ forms apply one or two
      outcomes, respectively, after one failed target-owned KK-16 check.

## 5. Validation and Handoff

- [ ] Run `npm test`, `npm run lint`, `git diff --check`, focused elemental E2E,
      and regression E2E-043; inspect persisted Actor effects after cleanup.
- [ ] Review and commit only scoped settings, effect resolver, tests, docs, and
      deliberate source-pack artifacts.
