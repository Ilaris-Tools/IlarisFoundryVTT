## ADDED Requirements

### Requirement: Ranged attack preview reflects armed attack bonuses

The ranged attack summary SHALL represent the same armed attack bonus used by the ranged attack roll. It SHALL identify the armed contribution separately from ordinary modifiers and include it exactly once in the computed preview total.

#### Scenario: Falkenauge bonus is included in ranged preview

- **WHEN** an Actor with a matching Falkenauge Tiergeist +4 armed effect previews a longbow attack with Basis FK 28
- **THEN** the preview SHALL retain `Basis FK 28` and show the armed +4 separately
- **AND** the displayed total and actual attack roll SHALL include the +4
- **AND** resolving the attack SHALL consume one charge, as before
