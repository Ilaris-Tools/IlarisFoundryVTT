# creature-summoning-permission-guidance Specification

## Purpose

Specify creature summoning permission guidance behavior.

## Requirements

### Requirement: Creature summoning explains Foundry permissions

The system SHALL provide discoverable German in-game guidance and beta documentation describing the permissions needed by its current creature-summoning path.

#### Scenario: New reusable creature Actor

- **WHEN** a player is preparing a creature summon that requires importing its reusable world Actor
- **THEN** the guidance states that Actor creation and Token creation permissions are needed for that operation

#### Scenario: Reusing an existing Actor

- **WHEN** a matching reusable Actor already exists
- **THEN** the guidance explains that Token creation is still required and does not falsely claim a new Actor must always be created

#### Scenario: GM present or Item summon

- **WHEN** users consult the guidance
- **THEN** it states that an online GM does not currently perform creature creation on the player's behalf
- **AND** it distinguishes embedded Item summons and the permissions to modify their recipient from creature Actor and Token creation
