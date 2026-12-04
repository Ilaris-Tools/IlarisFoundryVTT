## Why

_Corpofesso Gliederschmerz_ grants one Erschöpfung every DH\* initiative phases when its target undertakes strenuous movement such as fighting. The current implementation advances an effect-owned counter once per qualifying roll. Multiple attacks in one phase therefore accelerate the spell, while a combat phase without a roll does not count. Corpofesso is primarily used in combat, so a running Foundry Encounter is a practical, visible clock for this automation.

## What Changes

- **MODIFIED:** While an Encounter has started, each beginning owner initiative phase of a participating affected Actor counts once toward that Actor's Corpofesso interval, whether or not the Actor rolls or takes an action. Merely being listed in an unstarted Encounter does not count.
- **MODIFIED:** At the target's existing effect-owned DH* interval, apply exactly one Erschöpfung directly. Keep the DH* snapshot and independent progress already stored on each applied effect. Existing DOT timing and typed damage remain unchanged.
- **REMOVED for Corpofesso:** Physical-skill and attack-roll completion as the counter's clock. Several rolls within a phase add no extra progress.
- **OPERATIONAL LIMIT:** Outside a running Encounter, Corpofesso does not automatically count initiative phases. The table can start an Encounter when it needs the spell's phase-based exhaustion tracked. No manual exertion control or Token-movement inference is added.

This deliberately treats participation in combat as sufficient evidence of exertion, even if a combatant waits or makes no roll in a phase. It is an automation convention for this spell, not a rewrite of its compendium rule text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `physical-exertion-effects`: Replace Corpofesso's roll-based progress with one count per eligible owner initiative phase in a started Encounter. Keep effect-owned DH\* intervals and direct Erschöpfung.

## Impact

The expected implementation touches `scripts/effects/physical-exertion-effects.js` and its integration with `scripts/effects/combat-turn-hooks.js`, plus their unit tests, E2E-047, and user-facing guidance about starting an Encounter. Repeated skill rolls in that E2E exposed a pending dialog preview callback after the dialog closes; guard that callback in `scripts/skills/dialogs/fertigkeit.js`. The existing Corpofesso `_source/` Pre-Effect, materializer, effect schema, and ordinary DOT behavior require no data or API expansion. This modifies existing behavior and removes Corpofesso's roll-count path; it is not purely additive.

Foundry v14 APIs to use or verify: [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) (`started`, `turns`, combatant membership), [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) (`update`), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) (`update`), and [Hooks](https://foundryvtt.com/api/v14/classes/foundry.helpers.Hooks.html). The owner-turn integration already listens to [`combatTurn`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html), [`combatRound`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html), and [`updateCombat` via the documented update hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html). No new `foundry.utils.*` helper is planned; consult the [v14 namespace](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [community wiki](https://foundryvtt.wiki/en/development/api) before introducing one.

## Testing Impact

- Unit scenarios: started versus unstarted Encounter, participant versus nonparticipant, an owner phase without a roll, multiple rolls in one phase, independent overlapping Corpofesso effects, target-DH\* interval, direct +1 Erschöpfung, expiry/disable, last combatant, rewind, and unchanged ordinary DOTs.
- Update `scripts/effects/_spec/physical-exertion-effects.spec.js` and `scripts/effects/_spec/combat-turn-hooks.spec.js`. Preserve the existing target-DH\* materialization test in `scripts/effects/pre-effects/_spec/pre-effects-processor.spec.js` and unaffected DOT assertions.
- Rewrite `e2e/cases/e2e-047-corpofesso-exhaustion/e2e-047-corpofesso-exhaustion.spec.ts` around a controlled started Encounter, including phases with no roll. Regression-run relevant finite DOT and passive-Zone E2E cases.
- Use the canonical E2E world with a caster, target, Corpofesso source, GM-driven Encounter, and one player session if needed to demonstrate that player rolls do not add progress. Restore actor, effect, combat, and settings state through existing `e2e/shared/` cleanup helpers.

## Proposal Self-Review

**Decision: PASS.** Scope is limited to Corpofesso's phase clock and its existing effect-owned exhaustion state; the `active-effects` DOT requirement is no longer changed. The affected `physical-exertion-effects` requirement is covered by a replacement delta. Foundry v14 API classes and hook documentation are linked above, and exact signatures and phase ordering are verification tasks. Unit and E2E coverage include no-roll combat, round boundaries, and ordinary DOT regression. No compendium or effect-data migration is required because the existing DH\* interval/progress representation remains; previously applied Corpofesso effects should be expired and reapplied after deployment because their saved progress was measured in rolls. Rollback restores the old roll counter but cannot undo Erschöpfung already awarded. UI ordering: **not applicable**; this change adds no control or other UI element. User-facing guidance will explain the Encounter requirement and the reapplication policy.
