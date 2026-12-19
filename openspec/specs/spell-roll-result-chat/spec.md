## Purpose

Define unified spell and liturgy roll results and optional animation-compatible chat presentation.

## Requirements

### Requirement: Unified spell and liturgy roll card

For a rolled spell or liturgy with a numeric difficulty, the system SHALL produce one [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html)-bearing [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) containing the spell or liturgy name, the evaluated roll, outcome and the actual modified energy cost. The card SHALL preserve relevant critical/fumble and modifier information, message mode, cast provenance and the message ID used by automation. Existing energy and wound updates SHALL be applied once.

#### Scenario: Successful cast

- **WHEN** a user successfully rolls a spell with an applicable energy cost
- **THEN** the roll card SHALL show success and the actual charged cost together with the roll
- **AND** no second standalone success/cost message SHALL be created for that roll

#### Scenario: Failed cast with modified cost

- **WHEN** a cast fails and an existing rule changes the energy cost
- **THEN** the card and actor resource update SHALL use the same actual cost
- **AND** failure and fumble behavior SHALL remain consistent with existing rules

#### Scenario: No numeric difficulty

- **WHEN** the current rolled-cast flow has no numeric difficulty and does not calculate a success or energy cost
- **THEN** the system SHALL preserve that behavior without inventing an outcome or cost

#### Scenario: Cast evidence and automation

- **WHEN** the rolled cast produces ballistic, zone, concentration or pre-effect follow-up work
- **THEN** the primary message SHALL retain the existing cast flags and message identity used by authorization and automation
- **AND** resource and effect operations SHALL not be repeated

#### Scenario: Restricted roll

- **WHEN** a cast is public, GM-only, blind or self-only
- **THEN** the combined card SHALL honor the same roll mode and authorized audience as the original roll
- **AND** combining costs SHALL NOT expose secret results to unauthorized users

### Requirement: Optional animation-compatible presentation

The system SHALL produce a normal [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html) message without requiring Dice So Nice. When Dice So Nice is active, its supported animation and chat-display preferences SHALL remain in control of that message's presentation. System automation SHALL NOT wait for a fixed delay or require the animation to complete.

#### Scenario: Module inactive

- **WHEN** Dice So Nice is absent or inactive
- **THEN** the combined card and spell processing SHALL work normally without module calls or added waiting

#### Scenario: Module active and delayed chat selected

- **WHEN** Dice So Nice animates the roll and its chat preference delays roll messages
- **THEN** the unified card SHALL become visible according to that client's module behavior after the animation

#### Scenario: Immediate display selected

- **WHEN** the user has selected immediate chat display in Dice So Nice
- **THEN** the system SHALL NOT override that preference

#### Scenario: Independent follow-up effects

- **WHEN** spell automation generates other messages or visible effects
- **THEN** testing SHALL identify any outcome revealed before the animation ends
- **AND** the system SHALL NOT delay game mechanics solely to synchronize a visual animation

### Requirement: Manual accounting remains available

The system SHALL retain manual success/failure accounting using [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) without requiring an evaluated Roll or Dice So Nice.

#### Scenario: Manual result without animation

- **WHEN** a user accounts for a spell result manually without rolling in Foundry
- **THEN** the result and cost SHALL be available immediately and existing cast evidence and ballistic follow-up behavior SHALL remain functional
