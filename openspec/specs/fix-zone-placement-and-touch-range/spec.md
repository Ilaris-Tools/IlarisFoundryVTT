# fix-zone-placement-and-touch-range Specification

## Purpose

Specify fix zone placement and touch range behavior.

## Requirements

### Requirement: fix zone placement and touch range

The system SHALL preserve a confirmed edited zone's actual position, shape and rotation through a successful cast, and SHALL allow a touch-range zone to be placed within the applicable touch range.

#### Scenario: Edited wall

- **WHEN** a player edits and confirms a wall then successfully casts without invalidating its preview
- **THEN** the final region has the confirmed geometry after reload

#### Scenario: Touch and range maneuver

- **WHEN** a caster places a touch-range protective circle, with or without the range-increase maneuver
- **THEN** valid touch placements work and the maneuver permits its documented increased range while out-of-range placements fail

#### Scenario: Invalidated or rejected preview

- **WHEN** a form change or rejected GM request occurs
- **THEN** the interface communicates the result and does not silently cast using stale or different geometry
