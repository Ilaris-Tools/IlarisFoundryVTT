## ADDED Requirements

### Requirement: Armed combat summary is limited to meaningful armed effects

The ActiveEffect configuration sheet SHALL show the armed-combat summary only when `system.ilarisArmedCombat` contains meaningful armed-effect data. An empty default payload SHALL NOT cause the summary to appear. When a matching armed effect contributes to a ranged attack, the ranged preview SHALL show that contribution as a separate labeled row and include it exactly once in the preview total.

#### Scenario: Ordinary effect hides the armed summary

- **WHEN** an ActiveEffect has the default empty `system.ilarisArmedCombat` object
- **THEN** its configuration sheet SHALL NOT show the `Bewaffneter Kampfeffekt` summary

#### Scenario: Armed effect summary remains available

- **WHEN** an ActiveEffect contains a configured armed trigger, scope, bonus, charge, or damage contribution
- **THEN** its configuration sheet SHALL show the armed-combat summary with the resolved fields

#### Scenario: Armed ranged bonus is visible in preview

- **WHEN** an Actor with a matching armed +4 ranged attack bonus opens a ranged attack preview
- **THEN** the preview SHALL show a separate `Bewaffneter Kampfeffekt` +4 row
- **AND** its preview total and displayed roll formula SHALL include that +4 exactly once
