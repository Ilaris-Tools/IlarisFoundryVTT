## 1. API and Source Review

- [x] 1.1 Verify against Foundry API docs (v14): `Actor.prepareData`, the `ActiveEffect` lifecycle and updates, `Item`, `Combat`, `Combatant`, `updateCombat`/`updateDocument`, `combatTurn`, and `combatRound`, including exact signatures; reconcile findings with the design.
- [x] 1.2 Check foundryvtt.wiki for relevant foundry.utils.\* helpers; compare `getProperty`, `deepClone`, `mergeObject`, and existing Document/Collection methods with system helpers.
- [x] 1.3 Review the five affected `_source/` Items, existing modifier and Actor preparation paths, Corpofesso processing, and tests against the three delta specs.

## 2. DH\* Modifiers and Pre-Effect Processing

- [x] 2.1 Add semantic prepare target `dh` to the modifier resolver and labels; retain existing stacking, disabled-effect, and suppression rules. Verify against Foundry API docs (v14) for Actor/ActiveEffect preparation.
- [x] 2.2 Apply the resolved DH* factor after type-specific DH* and armor calculations for Held and creature Actors, without multiplying KO or WS. Verify against Foundry API docs (v14) for `Actor.prepareData`.
- [x] 2.3 Materialize a factor increase of 1 per two Mächtige Magie QS, capped at 4, for the affected semantic multipliers, and use the effective stacking comparison. Check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 2.4 Show DH\* after GS, the Add/Multiply operation beside the modifier value, and the new stepped amplification fields beside Mächtige Magie in the Pre-Effect editor; preserve their values across save/reopen. Verify against Foundry API docs (v14) for Item sheet/document updates.

## 3. Configurable Physical-Exertion Intervals

- [x] 3.1 Add a base supernatural Item physical-exertion section after semantic modifiers and before summon sections, show `physicalExertion.intervalSource` when enabled, and copy it to `system.ilarisPhysicalExertion.intervalSource` when creating an ActiveEffect; accept only `system.…` paths and keep the path fixed for that effect. Verify against Foundry API docs (v14) for Item/ActiveEffect data updates; check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 3.2 At each eligible owner phase, resolve the current positive numeric value at that fixed Actor-system path with `foundry.utils.getProperty`, use it as an integer threshold, preserve progress, and award at most one Erschöpfung. Verify against Foundry API docs (v14) for Actor/ActiveEffect updates and Combat hooks; check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 3.3 Keep the stored interval for legacy effects without a path; pause only the affected effect for an invalid configured path/value without repeated round notifications; preserve correct concurrent effects, expiration, and rewind behavior.

## 4. Spell Sources and Packed Data

- [x] 4.1 Configure both Movimento variants and Weg des Windes in `_source/` with DH\* factors 2/3/4 and the correct owner-turn durations.
- [x] 4.2 Change Lied des Wanderers in `_source/` from `system.ziel: "Zone"` to `"Einzelperson"`, add factor 2 with owner-turn duration, and append a German note to the visible `system.text` explaining the single target, absence of a zone, and GM decisions about listener eligibility, lowest DH, and ties while retaining the original rule text. Do not add obstacle, general exertion, or automatic listener-eligibility logic.
- [x] 4.3 Configure Corpofesso's `_source/` Pre-Effect with `intervalSource: "system.abgeleitete.dh"`; support other numeric paths for future effects without changing Corpofesso's path at runtime.
- [x] 4.4 Run `npm run pack-all` after `_source/` changes; use `node utils/foundry-lifecycle.mjs PackAndRestart` before E2E and inspect the packed entries.

## 5. Unit Tests

- [x] 5.1 Extend `scripts/effects/pre-effects/_spec/pre-effects-processor.spec.js` for factors 2/3/4 across QS boundaries, stacking comparison, and the stored interval-source path.
- [x] 5.2 Extend `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js` for DH\* stacking in both world modes and disabled/suppressed effects.
- [x] 5.3 Extend appropriate Actor preparation tests under `scripts/actors/_spec/` for a Held with armor burden and a creature, asserting final DH\*.
- [x] 5.4 Extend `scripts/items/sheets/_spec/pre-effect-item.spec.js` for the DH\* target, stepped fields, and interval-source path after save/reopen.
- [x] 5.5 Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` for the five source Items, durations, factor sequence, Lied's `Einzelperson` target and visible German GM-adjudication note, and Corpofesso's path.
- [x] 5.6 Extend `scripts/effects/_spec/physical-exertion-effects.spec.js` for effects with fixed DH\*, MU, and WS paths; valid/invalid values; snapshot compatibility; changes in a value at an unchanged path; progress; and concurrent effects.
- [x] 5.7 Extend `scripts/effects/_spec/combat-turn-hooks.spec.js` for phase deduplication, final active phase, and rewind with a live interval value.
- [x] 5.8 Run `npm install` before the relevant unit tests and `npm test`; change existing regression expectations only when the specification justifies it.

## 6. E2E Tests and Final Review

- [x] 6.1 Add an E2E case under `e2e/cases/` covering the packed DH* spells, Lied's ordinary selection of one target with no zone placement and visible rule note, visible DH* when a buff starts or expires, and Corpofesso with changing DH\* in a started Encounter. Use a GM and test Actor/Token; add a player client only if target selection needs one; reuse `e2e/shared/` fixtures.
- [x] 6.2 Run `e2e/cases/e2e-047-corpofesso-exhaustion/e2e-047-corpofesso-exhaustion.spec.ts` as a regression case; compare the specification and test intent before changing expectations.
- [x] 6.3 Run `node utils/foundry-lifecycle.mjs Status` before E2E, use `PackAndRestart` or `Restart` as needed, execute new and affected cases deterministically, and restore fixtures.
- [x] 6.4 Run `npm run lint`, `openspec validate add-dh-bonus-spell-effects --strict`, review the diff, and complete the Git handoff after required E2E tests pass; commit only task-related changes.
