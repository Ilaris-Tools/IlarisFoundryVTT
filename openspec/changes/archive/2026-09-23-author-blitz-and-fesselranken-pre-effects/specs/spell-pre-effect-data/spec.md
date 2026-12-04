## MODIFIED Requirements

### Requirement: Debuff spells have duration-based pre-effects

Simple debuff spells (single-target, non-instant duration, stat penalty or condition) SHALL include pre-effect configurations that create
[ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
documents with Ilaris turn timing through the established
[Actor embedded-document API](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#creatembeddeddocuments).
Avoid/resist tests are deferred — they depend on whether the spell text
describes the effect as avoidable, not on `system.schwierigkeit`.

#### Scenario: Blitz dich find applies its reviewed timed malus

- **WHEN** a GM casts _Blitz dich find_ successfully against its selected
  target after the existing target-Magieresistenz flow
- **THEN** the target SHALL receive a four-owner-turn ActiveEffect with one
  global `-2` roll modifier using `strongest-supernatural` stacking
- **AND** each Mächtige-Magie QS SHALL add the configured `-1` modifier value
- **AND** the source's existing automatic target-Magieresistenz marker SHALL
  remain enabled

#### Scenario: Fesselranken uses the agreed Umklammern effect shape

- **WHEN** a GM casts _Fesselranken_ successfully against a selected target
- **THEN** the target SHALL receive a four-owner-turn ActiveEffect with GS
  overridden to `0` and an additive global `-4` roll modifier
- **AND** the effect SHALL expose the existing `opposedEscape` ending for the
  target's GE/KK `Befreiungsprobe`
- **AND** the source SHALL not author _Dornenfessel_ damage or a new
  fixed-difficulty escape mode

#### Scenario: Debuff duration uses Initiativephasen

- **WHEN** _Blitz dich find_ or _Fesselranken_ has
  `wirkungsdauer: "4 Initiativphasen"`
- **THEN** its Pre-Effect `baseDuration` SHALL be `4`
