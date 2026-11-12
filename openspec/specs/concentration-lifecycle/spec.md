## Purpose

Cleanup of all artifacts belonging to an interrupted concentrated cast.

## Requirements

### Requirement: Concentrated applications end atomically on agreed interruption

`requiresConcentration` applications SHALL end when their caster starts another spell, makes another skill roll, or fails the documented damage disturbance check. Each positive incoming damage roll delivered to the system damage application SHALL request exactly one configured concentration check at difficulty 16, even when WS\* prevents a wound or the event causes no health-pool update. WS/WS\* and armor-bypass rules SHALL determine wound count and therefore difficulty only: add +4 for each wound calculated before LEP conversion. This applies to damage targeting Wunden or Erschöpfung. Zero damage and healing SHALL NOT request a check. One damage event SHALL produce no more than one disturbance request; distinct damage events SHALL be evaluated independently. Damage itself SHALL NOT end concentration. On failure, the existing sphere detonation and exact-application cleanup SHALL occur; success SHALL preserve concentration. Persistent updates continue to use the documented [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) document API.

The configured check SHALL use standard Willenskraft when no alternative is selected. A selected skill SHALL use that Actor skill's ordinary PW and modifiers; a selected talent SHALL use its associated skill and the ordinary owned/unowned talent rules. The dialog and GM fallback SHALL identify the actual configured check. If a selected reference, its required Actor skill, or its association is unavailable or ambiguous, the GM SHALL be asked for the Probenwert through the existing authorized fallback; the system SHALL NOT silently switch to Willenskraft. A valid unowned talent with an available parent skill SHALL use the ordinary skill PW and SHALL NOT trigger fallback merely because it is unowned.

#### Scenario: One interrupted cast cleans only its own artifacts

- **WHEN** a caster interrupts one concentration application
- **THEN** its effects, summons, Items, Tokens, and Regions SHALL be removed without affecting another cast

#### Scenario: Selected skill

- **WHEN** an Actor with the configured alternative skill suffers positive damage
- **THEN** the disturbance dialog SHALL use that skill's PW and modifiers and display its name

#### Scenario: Selected talent is owned or unowned

- **WHEN** the configured alternative is a talent with an available Actor parent skill
- **THEN** the check SHALL identify that talent and use PWT if owned or the skill PW if unowned

#### Scenario: Selected entry cannot be resolved

- **WHEN** the configured compendium reference, its parent association or the Actor's corresponding skill is missing or ambiguous
- **THEN** the system SHALL use the GM-provided-value fallback and SHALL NOT substitute Willenskraft

#### Scenario: Default check

- **WHEN** no alternative is configured
- **THEN** the system SHALL retain the existing Willenskraft talent and legacy skill lookup

#### Scenario: Missing configured check requires a GM-provided value

- **GIVEN** a concentrating actor lacks the configured check data and a GM is active
- **WHEN** positive damage triggers a disturbance
- **THEN** the active GM is asked for a Probenwert and can roll the normal disturbance check at the wound-derived difficulty
- **AND** success and failure use the existing concentration resolution
- **AND** separate damage events produce separate requests

#### Scenario: Fallback cannot be completed

- **GIVEN** the actor lacks the configured check data
- **WHEN** no GM is active or the GM closes the value input
- **THEN** the system reports that the check was not rolled and requires manual handling
- **AND** does not treat it as a success or failure

#### Scenario: Positive subthreshold damage disturbs concentration

- **WHEN** a concentrating Actor receives a positive incoming damage roll and WS\* prevents it from causing a wound
- **THEN** exactly one configured concentration check SHALL be requested at difficulty 16, even if no health-pool update occurs

#### Scenario: Damage check difficulty uses wounds calculated before LEP conversion

- **WHEN** a positive damage event calculates one wound using the applicable WS/WS\* threshold before LEP mode converts it to residual LEP damage
- **THEN** exactly one configured concentration check SHALL be requested at difficulty 20
- **AND** the residual LEP amount SHALL NOT replace the threshold-derived wound count

#### Scenario: Multiple wounds increase the difficulty

- **WHEN** a positive damage event calculates two wounds
- **THEN** exactly one configured concentration check SHALL be requested at difficulty 24

#### Scenario: Damage behavior targeting Erschöpfung disturbs concentration

- **WHEN** a concentrating Actor receives positive non-healing damage through the system damage application and its configured behavior targets Erschöpfung
- **THEN** exactly one configured concentration check SHALL be requested using the wound count calculated for that event

#### Scenario: Zero damage and healing do not disturb concentration

- **WHEN** the damage application receives a zero damage roll or a healing operation is applied
- **THEN** no configured concentration check SHALL be requested

#### Scenario: Separate positive damage events remain independent

- **WHEN** two distinct positive damage events are applied to a concentrating Actor
- **THEN** each event SHALL request its own configured concentration check, even if either event calculates zero wounds

#### Scenario: Duplicate delivery of one owner damage event does not duplicate its check

- **WHEN** the same owner-authorized damage event is delivered more than once
- **THEN** it SHALL produce no more than one configured concentration check

#### Scenario: Successful disturbance preserves concentration

- **WHEN** the caster succeeds at the configured concentration check
- **THEN** the concentrated application and its artifacts SHALL remain

#### Scenario: Failed disturbance detonates and cleans only its own artifacts

- **WHEN** the caster fails the configured concentration check for one concentrated application
- **THEN** its sphere SHALL detonate before cleanup when applicable
- **AND** its effects, summons, Items, Tokens, and Regions SHALL be removed without affecting another application

#### Scenario: Unowned target receives instant spell damage

- **GIVEN** a spell or resistance outcome inflicts positive instant damage on a target the acting client cannot update
- **WHEN** the damage is applied
- **THEN** each hit is routed to an authorized target owner or GM, preserving an unlinked target token and the damage's elemental-side-effect setting
- **AND** concentration is checked under the same rules as other damage

#### Scenario: Unlinked target is on another scene

- **GIVEN** a routed hit targets an unlinked Token on a scene other than the executor's current scene
- **WHEN** the executor resolves the target
- **THEN** it uses the Token Actor from the specified scene
- **AND** if the Token is missing it does not apply damage to the world Actor instead

#### Scenario: Legacy resistance card references an off-scene Token

- **GIVEN** a resistance card contains a Token ID and Actor UUID but no scene ID
- **WHEN** the Token is not on the current canvas
- **THEN** an unlinked Actor UUID is accepted only if its Token ID matches the card
- **AND** an explicitly linked world Actor UUID is accepted only if its Actor ID matches the card
- **AND** a mismatched or missing unlinked Token never falls back to a world Actor ID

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
