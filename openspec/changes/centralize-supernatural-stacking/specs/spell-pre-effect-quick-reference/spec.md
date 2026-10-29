## ADDED Requirements

### Requirement: The guide explains world-only supernatural stacking

The quick-reference guide SHALL explain that the [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) world mode alone controls whether applicable supernatural modifiers compete or add, while ordinary and Vorteil contributions always add. It SHALL explain that legacy per-modifier `stacking` values no longer change the result.

#### Scenario: GM reviews an old add modifier

- **WHEN** a GM reads about a saved supernatural modifier with `stacking: add`
- **THEN** the guide SHALL state that Ilaris mode compares it with other supernatural components and Foundry mode adds it.
