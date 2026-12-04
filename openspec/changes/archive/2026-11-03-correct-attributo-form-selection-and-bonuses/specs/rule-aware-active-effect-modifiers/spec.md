## ADDED Requirements

### Requirement: Semantic selectors distinguish direct attributes from skills

The shared resolver over [Actor#allApplicableEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#allApplicableEffects) SHALL allow an optional `selector.probeKind` restricting a modifier to direct attribute checks or Fertigkeit checks. Dialogs SHALL pass the actual roll kind. An absent selector SHALL retain existing matching behavior. This filter SHALL apply before supernatural competition in either world mode.

#### Scenario: Attributo MU components do not overlap

- **WHEN** one ActiveEffect has a +2 MU modifier selected for direct attribute checks and a +1 Probe modifier selected for MU-based Fertigkeit checks
- **THEN** a direct MU check SHALL match only +2 and a matching Fertigkeit check SHALL match only +1.

#### Scenario: Existing unrestricted modifier still matches

- **WHEN** an existing modifier has no `probeKind` selector
- **THEN** its matching behavior SHALL remain unchanged.
