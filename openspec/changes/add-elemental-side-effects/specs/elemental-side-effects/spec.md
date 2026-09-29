## ADDED Requirements

### Requirement: Configured damage types resolve default elemental side effects

The configured side-effect id on a damage application that inflicts at least two wounds in one attack, or on an explicitly no-damage elemental source, SHALL initiate the documented target-owned check and outcome. The six supported ids SHALL be `nachbrennen`, `erfrieren`, `ertraenken`, `fesseln`, `niederschmettern`, and `zurueckstossen`. The corresponding damage-type mappings SHALL be defaults; existing GM-configured world mappings SHALL remain authoritative.

#### Scenario: Elemental defaults retain their rule boundaries

- **WHEN** FEUER, EIS, WASSER, HUMUS, ERZ, or LUFT is configured with its default effect
- **THEN** Nachbrennen, Erfrieren, Ertränken, Fesseln, Niederschmettern, or Zurückstoßen SHALL resolve its documented outcome when the trigger threshold is met
- **AND** action denial and Token relocation SHALL remain marker/GM-managed where unsupported

#### Scenario: Damage-triggered difficulty scales with wounds from one attack

- **WHEN** one attack inflicts at least two wounds and triggers any of the six default elemental effects
- **THEN** the target SHALL roll the effect's attribute check at difficulty `20 + 4 * (woundsInflictedByThisAttack - 2)`
- **AND** accumulated wounds from other attacks SHALL NOT increase this difficulty

#### Scenario: Damage below the side-effect threshold

- **WHEN** one attack inflicts fewer than two wounds
- **THEN** its configured elemental side effect SHALL NOT request a check or apply an outcome

#### Scenario: No-damage elemental source scales its countercheck with Mächtige Magie

- **WHEN** an elemental effect is triggered without damage by a source with `maechtigeQs`
- **THEN** the target SHALL roll a countercheck at the source-provided base difficulty plus `4 * maechtigeQs`
- **AND** wound-based difficulty scaling SHALL NOT apply to that countercheck
