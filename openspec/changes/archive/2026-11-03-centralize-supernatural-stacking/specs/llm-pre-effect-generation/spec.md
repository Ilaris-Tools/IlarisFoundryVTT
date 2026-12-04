## ADDED Requirements

### Requirement: Generated modifiers inherit the world stacking policy

The generator SHALL describe supernatural competition as a [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) world policy and SHALL NOT request, accept, or write a per-modifier `stacking` value. No legacy proposal compatibility branch SHALL remain.

#### Scenario: New supernatural modifier proposal

- **WHEN** a GM generates a spell modifier in Ilaris mode
- **THEN** its reviewed proposal SHALL omit local `stacking`
- **AND** the resulting effect SHALL follow the world policy.
