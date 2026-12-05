## Purpose

Timed speed factors and roll-context selectors for movement-scoped penalties.

## Requirements

### Requirement: Speed modifiers can multiply only movement-scoped rolls

Timed effects SHALL apply source-configured GS multipliers after normal GS
preparation and selectors matching the stable movement situation tag. The
effective GS SHALL not fall below 1.

#### Scenario: Corpofrigo halves speed per reviewed QS

- **WHEN** Corpofrigo succeeds after target MR
- **THEN** it SHALL halve GS for eight phases and apply its Athletik penalty only to movement rolls

#### Scenario: Mächtige Magie compounds the GS factor

- **WHEN** Corpofrigo is cast with each additional Mächtige-Magie increment
- **THEN** the existing factor SHALL be multiplied by one additional `1/2`
