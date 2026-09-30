## Purpose

Source-defined scaling for persistent spell zones and their fire effects.

## Requirements

### Requirement: Source zones scale geometry and fire effects

Persistent source zones SHALL materialize configured dimension increments per Mächtige-Magie QS.

#### Scenario: Wand aus Flammen is a scaled traversal wall

- **WHEN** Wand aus Flammen is cast with Mächtige Magie
- **THEN** its rectangle scales as authored, deals `4W6+2W6` per QS on traversal, and requests KO 12 Nachbrennen on entry
