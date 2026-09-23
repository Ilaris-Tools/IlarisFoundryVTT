## MODIFIED Requirements

### Requirement: Debuff spells have duration-based pre-effects

Movement-aware debuff source data SHALL use structured speed and roll-context components rather than a global Athletik modifier.

#### Scenario: Corpofrigo is movement-scoped

- **WHEN** Corpofrigo is examined
- **THEN** it SHALL retain target MR and author the reviewed eight-phase GS multiplier, movement-only Athletik malus, and configured Erfrieren effect
