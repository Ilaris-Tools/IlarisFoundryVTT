## ADDED Requirements

### Requirement: Nachbrennen status explains its rule and duration

An applied Nachbrennen [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL present its ongoing damage rule, extinguishing condition and remaining owner-turn window from lifecycle data to authorized viewers.

#### Scenario: Target views pending Nachbrennen

- **WHEN** Nachbrennen is active on a target
- **THEN** its effect display explains what will happen and how many owner turns remain
