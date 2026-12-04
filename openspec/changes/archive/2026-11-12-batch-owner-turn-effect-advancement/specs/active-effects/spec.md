## MODIFIED Requirements

### Requirement: Owner-scoped turn timing

The system SHALL decrement and expire finite `ownerTurns` effects only at the owning combatant's eligible phase of a forward Encounter transition. The prior combatant's completed turn-end phase SHALL resolve before the current combatant's entering turn-start phase. The authoritative GM SHALL process each transition once after the Combat update and SHALL NOT persist `_pendingExpiry` or `_pendingDurationChange` markers. The transition processor SHALL serialize overlapping notifications and SHALL ignore rewinds and duplicate notifications.

#### Scenario: turnStart effect advances at owner entry

- **WHEN** a combatant enters its turn with an active `turnStart` effect whose `remaining` exceeds one
- **THEN** the effect's `remaining` SHALL decrease once and persist directly
- **AND** effects owned by other combatants SHALL not advance.

#### Scenario: turnStart effect expires at owner entry

- **WHEN** a combatant enters its turn with an active `turnStart` effect whose `remaining` is one
- **THEN** the effect SHALL expire at that phase after any due final-phase consequence.

#### Scenario: turnEnd effect advances at owner completion

- **WHEN** a combatant completes its turn with an active `turnEnd` effect whose `remaining` exceeds one
- **THEN** the effect's `remaining` SHALL decrease once and persist directly without an intermediate pending-marker write.

#### Scenario: turnEnd effect expires at owner completion

- **WHEN** a combatant completes its turn with an active `turnEnd` effect whose `remaining` is one
- **THEN** its final due DOT and other owner-turn-end consequences SHALL resolve once before expiry
- **AND** no other combatant's `turnEnd` effect SHALL advance.

#### Scenario: Only the authoritative GM processes timing

- **WHEN** a non-GM or a second active GM receives the same Combat notification
- **THEN** that client SHALL not process Ilaris owner-turn timing.

#### Scenario: Rewind or duplicate transition is skipped

- **WHEN** Combat moves backward or reports a completed transition again
- **THEN** no duration, damage, condition, or expiry consequence SHALL repeat.
