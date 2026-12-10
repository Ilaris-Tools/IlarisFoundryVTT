## ADDED Requirements

### Requirement: The effective spell target determines the recipient

With automated targeting enabled, a spell with an effective single-target profile SHALL require exactly one valid selected recipient before committing the cast, including non-ballistic profiles. The caster SHALL be eligible as an explicit selection when allowed by the spell. Recipient resolution SHALL preserve the selected [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) identity where applicable. When automated targeting is disabled, externally targeted casts SHALL allow manual resolution without applying automatic target effects.

#### Scenario: Non-ballistic single-target cast with no selection

- **WHEN** a player attempts a non-ballistic single-target cast with automated targeting and no valid selection
- **THEN** the dialog SHALL ask for a valid target before posting the roll, spending resources or altering concentration

#### Scenario: Explicitly selected caster

- **WHEN** a player selects the caster for an automated non-ballistic single-target spell whose rules allow that recipient
- **THEN** the cast SHALL apply to the caster through the normal application path, including any configured resistance

#### Scenario: Self spell

- **WHEN** the effective spell profile targets `selbst`
- **THEN** the caster SHALL be the recipient regardless of the scene selection and no selection SHALL be required

#### Scenario: Form changes the target profile

- **WHEN** a selected spell form changes the base target mode
- **THEN** the system SHALL use the effective form to determine whether the caster, an explicit single recipient or the placed Zone supplies the target
