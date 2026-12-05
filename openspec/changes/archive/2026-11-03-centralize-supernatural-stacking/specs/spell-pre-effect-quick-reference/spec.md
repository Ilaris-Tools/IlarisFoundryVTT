## ADDED Requirements

### Requirement: The guide explains world-only supernatural stacking

The quick-reference guide SHALL explain that the [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) world mode alone controls whether applicable supernatural modifiers compete or add, while ordinary and Vorteil contributions always add. It SHALL document the pre-release migration of old spell/effect data and SHALL not describe a retained local stacking option.

#### Scenario: GM reviews the world policy

- **WHEN** a GM reads about a supernatural modifier
- **THEN** the guide SHALL state that Ilaris mode compares it with other supernatural components and Foundry mode adds it, with no local switch.
