## ADDED Requirements

### Requirement: Melee and ranged AT use one armed-aware modifier result

Melee and ranged attack dialogs SHALL resolve ordinary Ilaris modifiers and eligible armed attack snapshot contributions in one AT resolver result with explicit attack-type context. The displayed formula and total SHALL be derived from the same resolved value. Every selected or suppressed contribution SHALL be shown once with the source naming used by the normal modifier ledger; the total SHALL not double-count an armed contribution. A matching armed effect's charge lifecycle SHALL remain independent of whether its numeric contribution was selected.

#### Scenario: Melee preview and roll agree

- **WHEN** a melee attack has matching armed and ordinary AT modifiers
- **THEN** its modifier breakdown SHALL show each applied and suppressed candidate once
- **AND** the single displayed subtotal and roll formula SHALL agree with the unified resolver result

#### Scenario: Ranged preview and roll agree

- **WHEN** a ranged attack has matching armed and ordinary AT modifiers
- **THEN** its modifier breakdown SHALL show each applied and suppressed candidate once
- **AND** the single displayed subtotal and roll formula SHALL agree with the unified resolver result

#### Scenario: Suppressed armed contribution is consumed after resolution

- **WHEN** a matching armed contribution is suppressed in the attack ledger
- **THEN** the combat flow SHALL still resolve its attack-start snapshot once after the final outcome
- **AND** it SHALL consume one charge regardless of hit, miss, or successful defense
- **AND** it SHALL add snapshot damage only on a confirmed hit
