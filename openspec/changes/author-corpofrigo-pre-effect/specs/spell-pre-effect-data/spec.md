## MODIFIED Requirements

### Requirement: Debuff spells have duration-based pre-effects

Movement-aware debuff source data SHALL use structured speed and roll-context components rather than a global Athletik modifier.

#### Scenario: Corpofrigo is movement-scoped

- **WHEN** Corpofrigo is examined
- **THEN** it SHALL retain target MR and author the reviewed eight-phase GS multiplier and movement-only Athletik malus

#### Scenario: Target MR enables the resolved cast action

- **WHEN** the target owner returns Corpofrigo's MR W20
- **THEN** the caster dialog SHALL refresh its casting summary so the cast action is available with the resolved difficulty
