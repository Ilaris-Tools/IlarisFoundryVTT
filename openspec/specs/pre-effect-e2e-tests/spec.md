## Purpose

End-to-end (Playwright) test coverage for the pre-effect feature, including instant damage chains, the resist flow, sheet configuration, buff ActiveEffect creation, and Actor summoning.

## Requirements

### Requirement: E2E coverage verifies creature Actor summoning

The E2E suite SHALL verify _Krähenruf_ and _Skelettarius Totenherr_ against a running Foundry v14 world with an active Scene and Combat. It SHALL cover a GM cast and a player-owned-caster cast with an active GM, canvas placement, persisted provenance, Krähenschwarm Mächtige-Magie values, timed cleanup, and the two-phase readiness notification.

#### Scenario: Reviewed creature summons are visible and lifecycle-correct

- **WHEN** the E2E scenario casts both reviewed spells successfully
- **THEN** it SHALL observe their created Actor and Token documents on the Scene with their expected placement and provenance
- **AND** it SHALL observe Krähenruf cleanup and Skelettarius readiness after two forward global phases

### Requirement: E2E test verifies instant damage pre-effect chain

An E2E test SHALL verify that casting a spell with an instant damage pre-effect correctly updates the target actor's wounds by the computed amount and creates the expected chat message.

#### Scenario: Cast instant damage spell updates target wounds

- **WHEN** a spell with `instant: true` and a deterministic damage formula is cast successfully against a target
- **THEN** the target actor's `system.gesundheit.wunden` SHALL increase by the computed damage amount
- **AND** a ChatMessage SHALL be created with content describing the damage

#### Scenario: Instant damage respects WS threshold

- **WHEN** deterministic instant damage is below the target's WS threshold
- **THEN** wounds SHALL increase by 0 (no damage)
- **AND** a ChatMessage SHALL indicate no damage was dealt

### Requirement: E2E test verifies resist flow end-to-end

An E2E test SHALL verify the complete resist flow: whisper with resist button → button click → FertigkeitDialog with correct parameters → deterministic roll → hook processes result. It SHALL cover attribute resistance and profane skill resistance with an optional configured talent.

#### Scenario: Resist whisper sent to target

- **WHEN** a spell with `avoidTest.enabled: true` is successfully cast
- **THEN** a whisper ChatMessage SHALL be created containing a `.resist-button` element

#### Scenario: Resist button click opens FertigkeitDialog

- **WHEN** the `.resist-button` in the resist whisper is clicked
- **THEN** a `FertigkeitDialog` SHALL open with the dialog title containing "Widerstandsprobe"

#### Scenario: Resist dialog displays correct Erschwernis

- **WHEN** the FertigkeitDialog opens for a resist test
- **THEN** the difficulty ("Erschwernis") SHALL be displayed as `resistDifficulty + maechtigeQs * 4`

#### Scenario: Configured possessed profane talent is preselected

- **WHEN** a target receives a resistance prompt configured with a profane skill and one of that target's profane talents
- **THEN** the Widerstandsprobe SHALL open for the configured skill
- **AND** the configured talent SHALL be the selected talent option
- **AND** the preview SHALL use PWT

#### Scenario: Missing configured profane talent uses PW

- **WHEN** a target receives a resistance prompt configured with a profane skill and a talent the target does not own
- **THEN** the Widerstandsprobe SHALL open for the configured skill with ohne Talent selected
- **AND** the preview SHALL use PW

#### Scenario: Successful resist prevents effect application

- **WHEN** the target succeeds their resist roll and `diminishedOnly` is `false`
- **THEN** the pre-effect SHALL NOT be applied to the target

#### Scenario: Failed resist applies full effect

- **WHEN** the target fails their resist roll
- **THEN** the pre-effect SHALL be applied in full (instant damage or ActiveEffect creation)

#### Scenario: Diminished resist applies reduced effect

- **WHEN** the target succeeds their resist roll and `diminishedOnly` is `true`
- **THEN** the diminished value SHALL be applied instead of the full value

### Requirement: E2E test verifies pre-effect sheet configuration

An E2E test SHALL verify that the GM can configure pre-effects on an übernatürlich item sheet, including adding/deleting pre-effect entries, selecting only profane avoidTest skills and talents from compendium data, selecting damage types, and persisting data.

#### Scenario: Add and delete pre-effect entry

- **WHEN** the GM opens an item sheet and navigates to the pre-effects tab
- **THEN** they SHALL be able to add a new pre-effect entry and delete an existing one

#### Scenario: AvoidTest selects contain only profane compatible entries

- **WHEN** the avoidTest section is enabled and the GM opens the skill and talent selects
- **THEN** the skill dropdown SHALL contain profane skill names from configured compendium packs
- **AND** it SHALL NOT contain uebernatuerlicheFertigkeit entries
- **AND** the talent dropdown SHALL contain only profane talents compatible with the selected skill

#### Scenario: Damage type select populated from settings

- **WHEN** the GM clicks the damage type select
- **THEN** the dropdown SHALL contain damage types from the world setting `damageTypes`

#### Scenario: Pre-effect talent data persists after save and reopen

- **WHEN** the GM configures an avoidTest skill and optional talent, saves the item, closes the sheet, and reopens it
- **THEN** all configured pre-effect fields, including avoidTest.talent, SHALL retain their values

### Requirement: E2E test verifies buff ActiveEffect creation

An E2E test SHALL verify that casting a spell with a non-instant pre-effect correctly creates an ActiveEffect on the target actor with its configured native changes, semantic Ilaris modifiers, source classification, and duration.

#### Scenario: Buff spell creates ActiveEffect on target

- **WHEN** a spell with `instant: false` and one or more changes or Ilaris modifiers is cast successfully
- **THEN** an ActiveEffect SHALL be created on the target with `system.ilarisTiming.durationType: "ownerTurns"`

#### Scenario: ActiveEffect preserves configured native changes

- **WHEN** the ActiveEffect is created from a pre-effect with native changes
- **THEN** its `changes` array SHALL contain all configured native change entries

#### Scenario: ActiveEffect preserves configured semantic modifiers

- **WHEN** the ActiveEffect is created from a pre-effect with Ilaris modifiers
- **THEN** its `system.ilarisModifiers` array SHALL contain all configured semantic modifier entries
- **AND** it SHALL carry the übernatürlich source classification

#### Scenario: Semantic modifier is materialized at application time

- **WHEN** a semantic pre-effect modifier is amplified by Mächtige Magie/Liturgie or reduced by a diminished-only resist result
- **THEN** the created ActiveEffect SHALL contain the corresponding applied amplified or diminished modifier value

#### Scenario: ActiveEffect has correct base duration

- **WHEN** the ActiveEffect is created
- **THEN** its duration SHALL match the pre-effect's `baseDuration` (in turns)

### Requirement: E2E test verifies competing supernatural buffs

An E2E test SHALL verify that two active spell buffs with an overlapping context use only the stronger contribution in Ilaris rule mode and both contributions in Foundry stack mode.

#### Scenario: Stronger spell bonus wins in Ilaris mode

- **WHEN** a GM creates two active competing übernatürliche modifiers for the same combat context in a world using Ilaris rule mode
- **THEN** the combat or probe result SHALL include only the stronger übernatürliche contribution

#### Scenario: World mode restores additive behavior

- **WHEN** the GM changes the world setting to Foundry stack mode
- **THEN** the same two active modifiers SHALL both contribute without recreating either effect

### Requirement: E2E coverage verifies reviewed compendium pre-effect data

The E2E suite SHALL verify representative reviewed compendium pre-effects through the existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) flows.

#### Scenario: Reviewed direct damage is applied

- **WHEN** a test casts a reviewed direct-damage spell against a selected target
- **THEN** the target's health state SHALL change by the configured deterministic damage result

#### Scenario: Reviewed marker and alternate resistance branch are visible

- **WHEN** a test resolves the reviewed marker spell through failed and successful resistance branches
- **THEN** the failure branch SHALL create the spell-named marker without a numeric modifier
- **AND** the success branch SHALL create the documented alternate modifier

#### Scenario: Damage-only approximation does not repeat automatically

- **WHEN** a test casts a reviewed damage-only approximation
- **THEN** it SHALL observe one direct-damage application
- **AND** it SHALL not assert unsupported zone, contact, or repeating behavior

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
