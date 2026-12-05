## ADDED Requirements

### Requirement: Sphere sheet presents the actionable blast

A spell-sphere [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) SHALL present a compact sphere-specific sheet rather than generic creature statistics. The sheet SHALL show Detonieren, authored damage type and dice count, the effective blast radius, and the current center derived from its linked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html). Detonieren SHALL expose the center and radius in a pointer tooltip; the same information SHALL be visible without hover. Ordinary creature sheets SHALL retain their normal layout.

#### Scenario: Player inspects a moved Ignisphaero sphere

- **WHEN** the sphere Token has moved and the owner opens its sheet
- **THEN** the current Token position and configured explosion radius SHALL be visible with the Detonieren action
- **AND** irrelevant creature health, energy, attributes, and attacks SHALL be absent

#### Scenario: Linked Token is missing

- **WHEN** the sphere's linked TokenDocument is no longer present
- **THEN** the sheet SHALL state that the current center is unavailable and SHALL not present stale coordinates as current
