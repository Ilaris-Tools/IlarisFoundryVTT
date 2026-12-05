## Purpose

Declarative consequences for failed opposed escape attempts.

## Requirements

### Requirement: Opposed escapes support a declarative failed consequence

An `opposedEscape` ending SHALL apply its configured failure damage only after the target loses the caster's countercheck.

#### Scenario: Dornenfessel damages a failed escape

- **WHEN** the target loses the Fesselranken countercheck with Dornenfessel selected
- **THEN** it SHALL receive `2W6` damage and remain bound
