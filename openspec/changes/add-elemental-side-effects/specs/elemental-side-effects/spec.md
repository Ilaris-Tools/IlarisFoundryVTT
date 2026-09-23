## ADDED Requirements

### Requirement: Configured damage types resolve default elemental side effects

The configured side-effect id on a positive damage application SHALL initiate the documented target-owned countercheck and outcome.

#### Scenario: Elemental defaults retain their rule boundaries

- **WHEN** EIS, WASSER, HUMUS, ERZ, or LUFT is configured with its default effect
- **THEN** Erfrieren, Ertränken, Fesseln, Niederschmettern, or Zurückstoßen SHALL resolve its documented outcome
- **AND** action denial and Token relocation SHALL remain marker/GM-managed where unsupported
