## Purpose

Ballistic supernatural spells use the established ranged defense lifecycle.

## Requirements

### Requirement: Ballistic casts resolve before target effects

An explicitly ballistic supernatural spell SHALL, after a successful cast and before each target Pre-Effect, resolve the established ranged defense lifecycle. It SHALL apply damage and every other target Pre-Effect only for a target that does not defend successfully. The target context SHALL retain its [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) identity.

#### Scenario: Undefended target receives the spell effects

- **WHEN** a marked ballistic spell succeeds against a selected target
- **THEN** the system SHALL offer the normal ranged-defense path
- **AND** after no successful defense it SHALL apply that target's Pre-Effects exactly once

#### Scenario: Successful defense prevents all target effects

- **WHEN** the selected target successfully completes the ranged defense
- **THEN** the system SHALL apply neither damage nor any later Pre-Effect to that target

#### Scenario: Unmarked spell retains existing behavior

- **WHEN** a successful supernatural spell has no ballistic marker
- **THEN** the system SHALL retain its existing direct or zone Pre-Effect path

### Requirement: Ballistic spell configuration is visible

The supernatural [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sheet SHALL visibly state whether a spell is ballistic and show its configured defense profile. The cast dialog SHALL identify the ballistic defense flow before rolling.

#### Scenario: Ignifaxius source

- **WHEN** a player opens Ignifaxius
- **THEN** the sheet explicitly identifies it as ballistic and the cast dialog explains the target's defense opportunity

### Requirement: Ballistic single-target effects require an explicit recipient

With automatic targeting enabled, a ballistic single-target spell SHALL require exactly one valid selected recipient before a cast is committed. A successful automated cast SHALL apply target Pre-Effects only through the ballistic defense path for that explicit recipient. When automatic targeting is disabled, the system SHALL allow manual resolution and SHALL make no implicit target application. Relevant Foundry v14 integration uses [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html).

#### Scenario: Missing target before the cast

- **WHEN** a player attempts Ignifaxius or Gezielter Strahl with no valid selected target and automatic targeting enabled
- **THEN** the dialog explains that a target is needed, and no roll, cost, concentration change, defense or damage is committed

#### Scenario: Manual targeting

- **WHEN** the player casts successfully with automatic targeting disabled
- **THEN** the roll and normal cost handling are available and no automatic target effects are applied

#### Scenario: Explicit ballistic target

- **WHEN** a valid target is selected for an automated ballistic single-target cast
- **THEN** the recipient retains normal ballistic defense
