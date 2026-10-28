## ADDED Requirements

### Requirement: On-hit maneuver effects use the confirmed combat outcome

After an attack and defense comparison, the system SHALL dispatch on-hit maneuver Pre-Effects according to the confirmed hit, independent of the generic attack roll's unbounded success flag. It SHALL retain the original roll total for resistance difficulty and SHALL not dispatch on-hit effects after successful defense. Target conditions use [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) embedded [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) documents.

#### Scenario: Niederwerfen after failed defense

- **WHEN** an attacker selects Niederwerfen, rolls a normal attack, and the target's defense fails
- **THEN** the target receives the configured resistance prompt and, on failed resistance, Liegend

#### Scenario: Defense succeeds

- **WHEN** the target successfully defends the same attack
- **THEN** no Niederwerfen resistance or Liegend effect occurs
