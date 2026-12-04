## ADDED Requirements

### Requirement: E2E covers the authorable Blitz and Fesselranken results

The Playwright suite SHALL verify the two newly authored spell sources through
the existing [Actor embedded-document API](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#creatembeddeddocuments)
and the resulting
[ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
documents in a running Foundry v14 world.

#### Scenario: Target-MR-gated Blitz materializes its malus

- **WHEN** the selected target's controller resolves _Blitz dich find_'s
  existing target-Magieresistenz request and the caster succeeds
- **THEN** the target SHALL receive the authored four-owner-turn global `-2`
  ActiveEffect
- **AND** the test SHALL retain the existing assertion that the target's MR
  plus its own `1W20` forms the casting difficulty

#### Scenario: Fesselranken materializes its hold effect

- **WHEN** a GM successfully casts _Fesselranken_ against one selected target
- **THEN** the target SHALL receive the authored four-owner-turn GS `0` and
  global `-4` ActiveEffect
- **AND** the target's effect row SHALL expose `Befreiungsprobe`
