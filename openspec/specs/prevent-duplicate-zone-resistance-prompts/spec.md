# prevent-duplicate-zone-resistance-prompts Specification

## Purpose

Specify prevent duplicate zone resistance prompts behavior.

## Requirements

### Requirement: prevent duplicate zone resistance prompts

For one logical movement and one configured zone trigger, the system SHALL issue at most one corresponding resistance prompt per eligible token and pre-effect, regardless of client delivery duplication.

#### Scenario: Multi-client movement

- **WHEN** one token moves within or out of Pandämonium while GM and player are connected
- **THEN** each eligible configured trigger requests exactly one GE resistance, even for sequential duplicate delivery

#### Scenario: New movement

- **WHEN** the token subsequently performs a distinct eligible movement
- **THEN** the new event receives its own prompt and separately configured turn-end effects remain intact
