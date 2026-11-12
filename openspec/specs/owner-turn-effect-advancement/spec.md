## Purpose

Define serialized owner-phase advancement for timed effects during forward Encounter transitions.

## Requirements

### Requirement: Forward Encounter transitions advance only their eligible owner phases

For each forward [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) transition, the system SHALL resolve the prior [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html)'s completed owner-turn end and the current Combatant's entering owner-turn start exactly once. It SHALL serialize overlapping async work even though Foundry [Hook callbacks are not awaited](https://foundryvtt.com/api/v14/modules/hookEvents.html). A rewind, unchanged state, or duplicate delivery SHALL NOT advance counters or repeat consequences.

#### Scenario: Two combatants advance

- **WHEN** combat moves forward from A to B
- **THEN** only A's eligible turn-end effects and B's eligible turn-start effects SHALL advance
- **AND** another combatant's effects SHALL retain their prior values.

#### Scenario: Round wrap with one combatant

- **WHEN** a one-combatant Encounter advances to its next round
- **THEN** that combatant's completed turn-end and entering turn-start phases SHALL each run once in their prescribed order.

#### Scenario: Rewind and repeated notification

- **WHEN** combat rewinds or reports the same transition twice
- **THEN** no extra owner-turn decrement, damage, exhaustion, or expiry SHALL occur.

#### Scenario: Forward progression resumes after a rewind

- **WHEN** combat advances from A to B, rewinds from B to A, then advances from A to B again
- **THEN** each forward progression SHALL resolve its eligible owner phases exactly once
- **AND** the rewind SHALL resolve no owner phase.

### Requirement: Ordinary effect counters are persisted in parent-grouped batches

The system SHALL collect all ordinary duration changes due for one phase before writing them. For each owning [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) or [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), surviving [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) counters SHALL be submitted through at most one `updateEmbeddedDocuments("ActiveEffect", updates)` call for that phase; ordinary expiries MAY use a separate `deleteEmbeddedDocuments` call. The runtime SHALL NOT persist `_pendingExpiry` or `_pendingDurationChange` flags. An unchanged, disabled, suppressed, infinite, or ineligible effect SHALL NOT receive a duration write.

#### Scenario: Many Actor-owned effects tick together

- **WHEN** ten eligible owner-turn effects on one Actor survive the same phase
- **THEN** each remaining duration SHALL decrease exactly once and the Actor SHALL receive one grouped ActiveEffect update request for them.

#### Scenario: Actor and Item effects remain correctly parented

- **WHEN** one Actor-owned and two effects owned by different Items advance in one phase
- **THEN** updates SHALL be grouped by their actual parent Document without moving an Item effect to the Actor.

#### Scenario: No persisted intermediate countdown

- **WHEN** an owner-turn-end effect advances from three remaining phases to two
- **THEN** its persisted timing SHALL move directly to two without a separate pending-marker update.

### Requirement: Expiry side effects retain their rule order

The transition processor SHALL apply due DOT, physical exertion, condition completion, and linked expiry cleanup once at their specified owner phase. It SHALL preserve the existing [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) relationships when an [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) expires, and SHALL create no duplicate [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) or sphere detonation.

#### Scenario: DOT and natural expiry coincide

- **WHEN** a finite DOT effect reaches its final eligible owner-turn end
- **THEN** its final DOT consequence SHALL occur once before the effect is removed
- **AND** no later transition SHALL repeat it.

#### Scenario: Summoned object expiry

- **WHEN** a timed summon marker expires naturally
- **THEN** its linked Item or Token SHALL be cleaned up in the existing rule order before the marker is removed.

#### Scenario: Final exertion phase

- **WHEN** Corpofesso reaches an exhaustion interval on the final eligible phase of its source effect
- **THEN** the exhaustion consequence SHALL be applied once before that effect's natural expiry suppresses further phases.

#### Scenario: Retry after a later exertion write fails

- **WHEN** a Corpofesso phase persists its exhaustion consequence but fails to persist the effect's progress counter
- **THEN** retrying that transition SHALL finish the counter update without applying a second exhaustion point.

### Requirement: Effect-heavy transition performance is evidenced without a clock-sensitive rule

For an isolated Foundry v14 Encounter, validation SHALL record Document write counts, Actor preparation counts, open-sheet render counts, and transition-to-stable-counter timings for equivalent small and effect-heavy fixtures before and after the change. Correct duration and consequence results SHALL remain the acceptance gate; elapsed time SHALL be reported as comparative evidence rather than used as a nondeterministic E2E pass threshold.

#### Scenario: Ten ordinary effects

- **WHEN** the same ten-effect fixture is advanced before and after implementation
- **THEN** the record SHALL show fewer ordinary write requests after batching, the same final counters, and the observed timing and render counts.
