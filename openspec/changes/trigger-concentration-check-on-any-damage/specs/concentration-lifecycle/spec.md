## MODIFIED Requirements

### Requirement: Concentrated applications end atomically on agreed interruption

`requiresConcentration` applications SHALL end when their caster starts another spell, makes another skill roll, or fails the documented damage disturbance check. Each positive damage event delivered to the system damage application after attack armor mitigation SHALL request exactly one Willenskraft check at difficulty 16, even when it calculates zero wounds or causes no health-pool update. Damage fully absorbed before entering the system damage application, zero damage, and healing SHALL NOT request a check. Wound count SHALL affect difficulty only: add +4 for each wound calculated from that event using the applicable WS or WS\* and armor-bypass rules, before LEP conversion. This applies to damage targeting Wunden or Erschöpfung. One damage event SHALL produce no more than one disturbance request; distinct damage events SHALL be evaluated independently. Damage itself SHALL NOT end concentration. On failure, the existing sphere detonation and exact-application cleanup SHALL occur; success SHALL preserve concentration. Persistent updates continue to use the documented [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) document API.

#### Scenario: Positive subthreshold damage disturbs concentration

- **WHEN** a concentrating Actor receives positive damage through the system damage application after armor mitigation and the event calculates zero wounds
- **THEN** exactly one Willenskraft check SHALL be requested at difficulty 16, even if no health-pool update occurs

#### Scenario: Damage check difficulty uses wounds calculated before LEP conversion

- **WHEN** a positive damage event calculates one wound using the applicable WS/WS\* threshold before LEP mode converts it to residual LEP damage
- **THEN** exactly one Willenskraft check SHALL be requested at difficulty 20
- **AND** the residual LEP amount SHALL NOT replace the threshold-derived wound count

#### Scenario: Multiple wounds increase the difficulty

- **WHEN** a positive damage event calculates two wounds
- **THEN** exactly one Willenskraft check SHALL be requested at difficulty 24

#### Scenario: Damage behavior targeting Erschöpfung disturbs concentration

- **WHEN** a concentrating Actor receives positive non-healing damage through the system damage application and its configured behavior targets Erschöpfung
- **THEN** exactly one Willenskraft check SHALL be requested using the wound count calculated for that event

#### Scenario: Zero, healing, and fully armor-absorbed damage do not disturb concentration

- **WHEN** the damage application receives zero damage or a healing operation is applied, or an attack is fully absorbed before positive damage is delivered to the system damage application
- **THEN** no Willenskraft check SHALL be requested

#### Scenario: Separate positive damage events remain independent

- **WHEN** two distinct positive damage events are applied to a concentrating Actor
- **THEN** each event SHALL request its own Willenskraft check, even if either event calculates zero wounds

#### Scenario: Duplicate delivery of one owner damage event does not duplicate its check

- **WHEN** the same owner-authorized damage event is delivered more than once
- **THEN** it SHALL produce no more than one Willenskraft check

#### Scenario: Successful disturbance preserves concentration

- **WHEN** the caster succeeds at the Willenskraft check
- **THEN** the concentrated application and its artifacts SHALL remain

#### Scenario: Failed disturbance detonates and cleans only its own artifacts

- **WHEN** the caster fails the Willenskraft check for one concentrated application
- **THEN** its sphere SHALL detonate before cleanup when applicable
- **AND** its effects, summons, Items, Tokens, and Regions SHALL be removed without affecting another application

### Requirement: Concentration discovery and cleanup include Item-owned effects

The system SHALL treat an [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) embedded in an existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) owned by a world or Scene-token [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) as a concentration artifact when its provenance exactly matches the caster UUID and application ID. The established interruption paths SHALL delete only matching Item effects through the owning Item's embedded-document API and SHALL preserve the Item and every unrelated effect. This SHALL apply to transferred and non-transferred Item effects.

#### Scenario: Item effect is the only artifact

- **WHEN** a concentrated application has only one Item-owned ActiveEffect and its caster starts another spell or skill roll
- **THEN** the application SHALL be discovered and that Item effect SHALL be removed
- **AND** its owning Item SHALL remain

#### Scenario: Damage disturbance interrupts an Item application

- **WHEN** a caster fails the established concentration disturbance check for an Item-only application
- **THEN** the matching Item-owned ActiveEffect SHALL be removed and the Item's prepared value SHALL return to its source-derived value

#### Scenario: Multiple casts share an Item

- **WHEN** one Item carries effects from two concentration applications and only one application is interrupted
- **THEN** only effects with the interrupted caster/application pair SHALL be deleted
- **AND** effects from the other application SHALL remain

#### Scenario: Mixed artifacts and repeated interruption

- **WHEN** an interrupted application has Actor and Item effects and its cleanup is requested twice
- **THEN** each matching artifact SHALL be removed at most once without deleting unrelated documents or failing the second request
