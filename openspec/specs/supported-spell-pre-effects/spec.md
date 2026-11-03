## Purpose

Structured pre-effect coverage for reviewed spell compendium source entries, including explicitly bounded damage-only approximations and the documented deferred-mechanics boundary.

## Requirements

### Requirement: Reviewed supported spells provide structured pre-effects

The compendium source Items for Axxeleratus Blitzgeschwind (Tiergeist), Fulminictus Donnerkeil, Plumbumbarum schwerer Arm, Tlalucs Odem Pestgestank, Hexengalle, and Fluch des Gewürms SHALL define `system.preEffects` matching their reviewed immediate-damage, timed-modifier, and resistance behavior.

#### Scenario: Direct damage uses the shared damage pipeline

- **WHEN** Fulminictus Donnerkeil, Hexengalle, or Tlalucs Odem Pestgestank succeeds against a selected target
- **THEN** its direct damage pre-effect SHALL use `TRUE_DAMAGE`
- **AND** its Mächtige Magie bonus SHALL be configured per QS where the spell text grants one

#### Scenario: Timed modifiers use the spell duration

- **WHEN** Axxeleratus Blitzgeschwind (Tiergeist) or Plumbumbarum schwerer Arm succeeds
- **THEN** its pre-effect SHALL create the reviewed modifier changes for its stated Initiativephase duration

#### Scenario: Explicit profane resistance guards the reviewed branch

- **WHEN** Tlalucs Odem Pestgestank, Hexengalle, or Fluch des Gewürms requires its stated profane resistance
- **THEN** the relevant pre-effect SHALL use the existing avoid-test configuration
- **AND** damage that is not contingent on that resistance SHALL remain a separate immediate pre-effect

### Requirement: Spell-named marker convention remains data-only

The failed-resistance handlungsunfähig outcomes for Hexengalle and Fluch des Gewürms SHALL be represented by timed spell-named ActiveEffects with no numeric modifier, using a zero-value change solely because the current processor requires at least one change.

#### Scenario: Marker has no numeric effect

- **WHEN** a target fails the configured resistance for Hexengalle or Fluch des Gewürms
- **THEN** the created ActiveEffect SHALL retain the spell name as the table-visible marker
- **AND** its zero-value change SHALL not alter the actor's global modifier

#### Scenario: Fluch des Gewürms successful resistance uses its alternate modifier

- **WHEN** a target succeeds the configured Willenskraft resistance against Fluch des Gewürms
- **THEN** the diminished-only branch SHALL apply a timed global `-4` modifier instead of the marker-only branch

### Requirement: Accepted partial damage remains explicitly bounded

_Seelenfeuer_ SHALL define a one-time direct-damage Pre-Effect only; its omitted ongoing mechanics SHALL remain documented as manual/deferred. _Wand aus Flammen_ SHALL instead use the reviewed persistent rectangular Zone lifecycle, applying its configured damage on eligible traversal and KO 12 _Nachbrennen_ check on entry. _Pandämonium_ SHALL use the reviewed persistent passive-Zone lifecycle defined by the `pandemonium-zone-spell` capability; its _Unheilig_ exception SHALL remain explicitly documented as manual until generic Vorteil applicability exists.

#### Scenario: Remaining damage-only approximation is applied once

- **WHEN** _Seelenfeuer_ succeeds against selected targets
- **THEN** its configured direct damage SHALL be applied once through the shared damage pipeline
- **AND** the system SHALL not claim to automate its omitted repeating behavior

#### Scenario: Pandämonium is no longer a one-time approximation

- **WHEN** a contributor reviews the supported spell inventory after this change
- **THEN** _Pandämonium_ SHALL be identified as a persistent passive Zone
- **AND** it SHALL not be described as a one-time damage-only approximation

#### Scenario: Flammenwand is no longer a one-time approximation

- **WHEN** a contributor reviews _Wand aus Flammen_ after this change
- **THEN** it SHALL be identified as a persistent traversal Zone with an entry-side KO 12 check
- **AND** it SHALL not be described as a one-time direct-damage-only approximation

### Requirement: Deferred candidates are separated from active inventory

The spell/liturgy effect inventory SHALL distinguish unsupported full mechanics from supported partial source data. A source whose core requires unavailable runtime logic SHALL remain outside the active implementation set and point to the deferred-mechanics documentation; its compendium `_source` [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL remain unchanged by this data pass. A source with a safely authorable partial effect or marker SHALL appear in the active set only when its omitted mechanics and manual handling are explicitly recorded. Deferred mechanics SHALL NOT be described as automated merely because the same source has a marker or a supported numeric slice.

#### Scenario: Deferred mechanics remain discoverable

- **WHEN** a contributor reviews the inventory after this change
- **THEN** it SHALL identify moving zones, delayed triggers, repeated damage, conditional modifiers, resource drains, and next-roll-only effects as deferred where no current profile covers them
- **AND** it SHALL link to the deferred-mechanics note
- **AND** source Items whose core is unsupported SHALL remain present and unchanged

#### Scenario: Supported slice does not erase a deferred rule

- **WHEN** a partially authored source is listed as active because it has a supported marker or numeric effect
- **THEN** the inventory SHALL also name the unsupported rule and its manual handling
- **AND** the source SHALL NOT be counted as fully automated

### Requirement: Selected numeric spell and liturgy effects receive complete coverage

The nine reviewed source Items in seven effect families SHALL receive one complete non-instant pre-effect each. Their numeric changes SHALL be limited to mechanics already supported by native ActiveEffects or semantic Ilaris modifiers; no partial, contact, zone, or ambiguous mechanics shall be implied.

Each selected source Item's stated Mächtige Magie/Liturgie increase SHALL be represented through the existing `amplifiedByMaechtigeMagie` and `maechtigBonus: "+2"` fields on its affected change or Ilaris modifier.

#### Scenario: Tanz der Schwerter applies its complete combat modifier

- **WHEN** Tanz der Schwerter succeeds against a selected target
- **THEN** it SHALL create one 16-owner-turn übernatürlicher ActiveEffect containing +4 GS, +2 AT, and +2 VT semantic Ilaris modifiers
- **AND** each semantic modifier SHALL use `strongest-supernatural` stacking

#### Scenario: Named-skill effects use exact talent selectors and converted duration

- **WHEN** Adlerauge Luchsenohr, Innere Ruhe, Mondsilberzunge, or Rahjas Wohlgefallen succeeds against a selected target
- **THEN** it SHALL create one owner-turn ActiveEffect with +4 `talent` Ilaris modifiers restricted respectively to `Sinnenschärfe`/`Wachsamkeit`, `Selbstbeherrschung`, `Überreden`, or `Menschenkenntnis`/`Betören`
- **AND** the effect duration SHALL be respectively 64, 7,680, 960, or 960 Initiativephasen

#### Scenario: MR effects use the native MR path and converted duration

- **WHEN** Psychostabilis, Psychostabilis (Tiergeist), or Tanz des Ungehorsams succeeds against a selected target
- **THEN** it SHALL create one owner-turn ActiveEffect with a +4 additive `system.abgeleitete.mr` native change
- **AND** the effect duration SHALL be 960 Initiativephasen for either Psychostabilis source Item and 23,040 Initiativephasen for Tanz des Ungehorsams

#### Scenario: Deferred mechanics remain out of selected coverage

- **WHEN** a contributor reviews this coverage set
- **THEN** source Items requiring contact/crossing triggers, zones, repeated damage, resource changes, next-roll consumption, direct main-attribute changes, derived armor protection, condition enforcement, or ambiguous blessings SHALL remain without a new pre-effect from this change
- **AND** the inventory documentation SHALL identify those categories as deferred or manual

### Requirement: Armed source Items are configured declaratively

Falkenauge Meisterschuss SHALL arm one ranged attack of its selected person with +4 AT and +2 additional AT per purchased Mächtige Magie QS, and consume on that person's next matching attack. Neun Streiche in einem SHALL collect `Bisherige Treffer auf Ziel` (`0..8`) manually at cast time, add one W6 per stored hit only when its next matching attack hits, add +2 AT per purchased Mächtige Liturgie QS, and consume its one charge on that attack. Both shall use the existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) pre-effect and [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) path.

#### Scenario: Falkenauge applies to selected person and ranged attack

- **WHEN** Falkenauge is cast with one purchased Mächtige QS on a selected other Actor
- **THEN** that Actor SHALL receive a one-charge effect granting +6 AT to its next ranged attack
- **AND** a melee attack SHALL leave that charge untouched

#### Scenario: Falkenauge charge is spent on a miss

- **WHEN** the selected Actor makes the next ranged attack and misses
- **THEN** its one-charge effect SHALL disappear after that attack

#### Scenario: Neun Streiche uses manual bounded prior hits

- **WHEN** Neun Streiche is cast with a manually entered prior-hit count above eight and one purchased Mächtige QS
- **THEN** its next matching attack SHALL receive +2 AT and at most 8W6 additional damage on a confirmed hit
- **AND** the one-charge effect SHALL disappear after that attack, including on a miss without extra damage

#### Scenario: Mächtige Liturgie supplies purchased QS

- **WHEN** the Mächtige Liturgie maneuver is selected with a numeric input of one during a cast
- **THEN** the shared cast pipeline SHALL supply one Mächtige QS to Neun Streiche's pre-effect
- **AND** the maneuver's existing -4 attack contribution SHALL still apply

### Requirement: Required spell forms are validated when casting

A spell dialog with a required form group SHALL allow the player to view and choose a form without emitting an error during initial render or modifier-summary preview. Attributo SHALL declare a valid default attribute form and SHALL apply it when the dialog opens unless the player chooses another attribute. An attempted cast with no valid form in a group lacking a default SHALL retain the visible validation error and SHALL NOT apply the spell. The dialog SHALL apply the effective chosen form after a valid cast.

#### Scenario: Player opens Attributo

- **WHEN** the player opens Attributo with no prior attribute selection
- **THEN** the dialog SHALL show MU selected without an error notification
- **AND WHEN** the player chooses another attribute and casts successfully
- **THEN** the newly chosen form SHALL apply instead of MU.

#### Scenario: Player tries to cast a required group without a default

- **WHEN** a required form group has no valid default and the player casts without selecting a form
- **THEN** the dialog SHALL show the required-form validation error
- **AND** no spell effect SHALL be applied.

### Requirement: Persistent-zone draft cleanup is idempotent during dialog close

When a successful persistent-zone cast and a near-simultaneous dialog close both request deletion of the same placement draft, the system SHALL issue one draft deletion and retain the final Region. Closing the dialog SHALL NOT produce a missing-Region error notification.

#### Scenario: Player closes the Solidirid dialog immediately after casting

- **WHEN** a player places the _Solidirid_ zone, casts successfully, and immediately closes the dialog
- **THEN** the final Region SHALL remain on the Scene
- **AND** the placement draft SHALL be deleted once
- **AND** no missing-Region notification SHALL appear

### Requirement: Attributo separates attribute and related-skill bonuses

Each Attributo form on a shipped [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL grant +2 to direct probes of its chosen attribute and +1 to all Fertigkeit probes whose base attributes include it. A single roll SHALL NOT receive both contributions. The rule SHALL remain true under Ilaris and Foundry world stacking modes and under Mächtige Magie scaling.

#### Scenario: MU and related skill

- **WHEN** MU is selected and the target makes a direct MU probe followed by a skill probe whose base attributes include MU
- **THEN** the direct MU probe SHALL receive +2 and the skill probe SHALL receive +1, before any Mächtige scaling.

#### Scenario: Unrelated skill

- **WHEN** the same effect is active and a skill probe has no MU base attribute
- **THEN** neither Attributo modifier SHALL apply.

### Requirement: Shipped resistance entries identify skills and talents correctly

Every explicitly enabled avoid test on a supported spell or liturgy [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL identify a skill in `avoidTest.fertigkeit` and an associated talent in `avoidTest.talent` when the rule names a talent. Fluch des Gewürms and Krabbelnder Schrecken SHALL use Selbstbeherrschung/Willenskraft; Hexengalle and Tlalucs Odem Pestgestank SHALL use Selbstbeherrschung/Zähigkeit. Attribute-only resistance such as Aeolitus SHALL retain its configured attribute. The shared [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) resistance flow SHALL consume these values without spell-specific remapping.

#### Scenario: Fluch des Gewürms resistance

- **WHEN** a target receives Fluch des Gewürms's resistance request from the shipped Item
- **THEN** the request SHALL select Selbstbeherrschung and Willenskraft
- **AND** the appropriate success/failure branch SHALL resolve.

#### Scenario: Zähigkeit resistance

- **WHEN** Hexengalle or Tlalucs Odem Pestgestank requests a resistance check
- **THEN** the check SHALL select Selbstbeherrschung and Zähigkeit.

#### Scenario: Attribute-only resistance remains unchanged

- **WHEN** Aeolitus requests its configured resistance
- **THEN** the check SHALL use KK without requiring a skill or talent.
