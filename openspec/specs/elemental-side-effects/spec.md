## Purpose

Configurable elemental side effects from damage and explicit no-damage sources.

## Requirements

### Requirement: Configured damage types resolve default elemental side effects

The configured side-effect id on a damage application that inflicts at least two wounds in one attack, or on an explicitly no-damage elemental source, SHALL initiate the documented target-owned check and outcome. The six supported behavior kinds SHALL be `nachbrennen`, `erfrieren`, `ertraenken`, `fesseln`, `niederschmettern`, and `zurueckstossen`; a configured side-effect ID SHALL map to one of those kinds. The six historical IDs SHALL remain defaults. The corresponding damage-type mappings SHALL be defaults; existing GM-configured world mappings SHALL remain authoritative.

#### Scenario: Elemental defaults retain their rule boundaries

- **WHEN** FEUER, EIS, WASSER, HUMUS, ERZ, or LUFT is configured with its default effect
- **THEN** Nachbrennen, Erfrieren, Ertränken, Fesseln, Niederschmettern, or Zurückstoßen SHALL resolve its documented outcome when the trigger threshold is met
- **AND** the default damage-check attributes SHALL be KO for FEUER/EIS, GE for WASSER/HUMUS, and KK for ERZ/LUFT
- **AND** action denial and Token relocation SHALL remain marker/GM-managed where unsupported

#### Scenario: Damage-triggered difficulty scales with wounds from one attack

- **WHEN** one attack inflicts at least two wounds and triggers any of the six default elemental effects
- **THEN** the target SHALL roll an attribute check at difficulty `20 + 4 * (woundsInflictedByThisAttack - 2)` using the attribute configured on that damage type
- **AND** a missing damage-type attribute SHALL fall back to the selected effect id's default attribute, without using a skill or talent
- **AND** accumulated wounds from other attacks SHALL NOT increase this difficulty

#### Scenario: Damage below the side-effect threshold

- **WHEN** one attack inflicts fewer than two wounds
- **THEN** its configured elemental side effect SHALL NOT request a check or apply an outcome

#### Scenario: No-damage elemental source scales its countercheck with Mächtige Magie

- **WHEN** an elemental effect is triggered without damage by a source with `maechtigeQs`
- **THEN** the target SHALL roll a countercheck at the source-provided base difficulty plus `4 * maechtigeQs`
- **AND** wound-based difficulty scaling SHALL NOT apply to that countercheck

#### Scenario: Explicit no-damage countercheck overrides damage-type attribute

- **WHEN** a no-damage elemental source specifies a Fertigkeit with optional Talent or an Attribut for its countercheck
- **THEN** the target SHALL use that source-defined check instead of the associated damage type's configured attribute
- **AND** the same trigger SHALL NOT request a second elemental side-effect check

#### Scenario: No-damage countercheck without a source-defined check type

- **WHEN** a no-damage elemental source specifies no countercheck Fertigkeit, Talent, or Attribut
- **THEN** the target SHALL use the associated damage type's configured attribute if present
- **AND** if that attribute or the associated damage type is absent, the target SHALL use the selected effect id's default attribute

#### Scenario: A Pre-Effect explicitly causes a no-damage elemental side effect

- **WHEN** a no-damage Pre-Effect lists a supported id in `elementalSideEffectIds` and has no damage type
- **THEN** the id SHALL trigger its outcome after one failed target-owned countercheck, using the Pre-Effect's configured check where present
- **AND** the spell's descriptive text alone SHALL NOT be interpreted as a mechanical side-effect id
- **AND** an equivalent legacy condition or marker SHALL NOT apply the same outcome a second time

#### Scenario: Several side effects share one Pre-Effect countercheck

- **WHEN** a Pre-Effect lists more than one supported id and its configured countercheck fails
- **THEN** each listed outcome SHALL apply once from the single check result
- **AND** a successful check SHALL apply none of those outcomes
- **AND** ids whose fallback attributes differ SHALL require an explicit source check type rather than choosing one implicitly

#### Scenario: Configured side-effect alias

- **WHEN** a valid configured ID maps to one of the six behavior kinds and its triggering rule condition is met
- **THEN** the mapped behavior SHALL execute using the configured label and fallback check attribute
- **AND** an unknown ID SHALL execute no side-effect behavior while remaining stored for repair
