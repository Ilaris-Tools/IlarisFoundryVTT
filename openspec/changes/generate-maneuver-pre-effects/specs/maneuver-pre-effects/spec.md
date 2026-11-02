## ADDED Requirements

### Requirement: Generated maneuver effects respect activation and target direction

A proposed maneuver Pre-Effect on an [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL specify a supported activation and an effect target supported by the existing maneuver runtime. The generator SHALL not treat a successful defense as a confirmed hit or assign an opponent penalty to the defender.

#### Scenario: Confirmed-hit maneuver

- **WHEN** the rule explicitly applies an effect after a confirmed hit
- **THEN** an accepted proposal uses `onConfirmedHit` and the existing hit-resolution path applies it to the specified target.

#### Scenario: Successful-defense maneuver

- **WHEN** the rule explicitly penalizes the attacker after a successful Binden-style defense
- **THEN** an accepted proposal uses `onSuccessfulDefense`, and the existing defense-resolution path applies the penalty to the attacker only after a winning defense.

#### Scenario: Trigger or target unknown

- **WHEN** the rule text does not identify a supported trigger or target direction
- **THEN** no automatic Pre-Effect is proposed and the missing decision is shown as manual.
