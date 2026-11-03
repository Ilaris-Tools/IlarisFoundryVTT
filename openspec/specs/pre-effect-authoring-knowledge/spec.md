## Purpose

Shared, versioned guidance for authoring supported Ilaris Pre-Effects for spells, liturgies, and maneuvers across manual and LLM-assisted workflows.

## Requirements

### Requirement: Authoring guidance has one maintained domain source

The repository SHALL contain one versioned source of Ilaris Pre-Effect authoring patterns and examples. The `ilaris-pre-effect-authoring` skill SHALL reference that source for agent work, and the in-game generator SHALL consume applicable entries from the same source. Agent-only workflow text SHALL NOT be treated as runtime rules.

#### Scenario: Agent authors a spell

- **WHEN** an agent uses the skill for a spell with damage and an independent resistance
- **THEN** it reads the shared patterns, separates the two rule clauses, and records unsupported consequences as manual.

#### Scenario: Generator authors a maneuver

- **WHEN** the in-game generator receives a maneuver Item after maneuver support is enabled
- **THEN** its prompt includes relevant maneuver patterns from the same source and excludes spell-only examples.

### Requirement: Shared examples track supported behavior

Each example marked supported SHALL remain valid under the production proposal validator; examples marked unsupported SHALL not become automatically accepted merely because they appear in guidance.

#### Scenario: Capability changes

- **WHEN** a capability or schema change makes a supported example invalid
- **THEN** a test fails until the shared example or implementation contract is reconciled.
