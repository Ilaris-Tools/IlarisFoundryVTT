## ADDED Requirements

### Requirement: Accepted generated resistance branches use existing runtime semantics

An accepted generated [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) Pre-Effect SHALL use the same `avoidTest` and `resistanceOutcomes` representation as manual authoring. The resistance prompt SHALL resolve only the linked branch effects; unrelated instant damage SHALL not be gated by that prompt.

#### Scenario: Target succeeds

- **WHEN** the target succeeds at the independent resistance check
- **THEN** only the configured success branch runs and the separate instant damage follows its ordinary hit resolution.

#### Scenario: Target fails

- **WHEN** the target fails at the independent resistance check
- **THEN** only the configured failure branch runs and the separate instant damage remains independently resolved.
