## Purpose

Define the shared roll-condition catalogue and dialog controls that let
ordinary, contextual Vorteil effects resolve through the Ilaris modifier
lifecycle.

## Requirements

### Requirement: Central roll-condition catalogue

The system SHALL define one central, localized catalogue of stable condition
IDs that is shared by dialog controls and `selector.situation` authoring. It
SHALL define the parent relation for `sozialesDuellAbwartend` to
`sozialesDuell`, and it SHALL define mutually exclusive Kraftlinie strength
conditions for +2, +3, and +4.

#### Scenario: Waiting in a social duel retains the general context

- **WHEN** a roll selects `sozialesDuellAbwartend`
- **THEN** its resolver context SHALL contain both `sozialesDuellAbwartend` and
  `sozialesDuell`

#### Scenario: Kraftlinie strength is exclusive

- **WHEN** a supernatural roll selects the Kraftlinie +3 tier
- **THEN** its resolver context SHALL contain the +3 condition only
- **AND** it SHALL NOT contain the +2 or +4 condition

### Requirement: FertigkeitDialog selects a primary roll situation

The skill and attribute dialog SHALL allow multiple independent relevant situations and preserve configured exclusive groups, initial caller-supplied situations and existing contextual integrations. It SHALL refresh the modifier preview and use the same context in the final roll.

#### Scenario: Changing the situations updates the visible probe result

- **WHEN** a user selects or clears relevant conditions
- **THEN** the dialog SHALL re-resolve matching modifiers and show their applied sources before the roll

#### Scenario: No special situation has no contextual tags

- **WHEN** no situation is selected
- **THEN** no manually selected situation tag SHALL be applied

### Requirement: Supernatural roll conditions are player/GM managed

The supernatural dialog SHALL discover relevant conditions from applicable effects and offer independent checkboxes and exclusive groups. The session-local selection SHALL feed the same modifier resolver used by the final roll.

#### Scenario: Applicable effect condition

- **WHEN** the user selects a relevant condition from a Vorteil or other applicable effect
- **THEN** matching effects SHALL contribute according to the active stacking mode in the preview and final roll

#### Scenario: Unselected condition does not apply

- **WHEN** a relevant condition is not selected or implied
- **THEN** its situation-bound modifier SHALL not apply

#### Scenario: Unrelated conditions are not globally enabled

- **WHEN** a user selects one condition
- **THEN** another condition SHALL NOT match unless it is selected or implied by a selected condition

### Requirement: Initial contextual Vorteil effects use ordinary additive modifiers

The selected Vorteil compendium sources SHALL use transferred ActiveEffects
with ordinary, roll-phase `Probe` Ilaris modifiers and selectors appropriate
to their textual rule. Their active effects are consumed through
`Actor.allApplicableEffects()` and SHALL not participate in supernatural
strongest-effect selection.

#### Scenario: Social-duel Vorteil effects add when their skills match

- **WHEN** an actor owns Eindrucksvoll I/II or Vorausschauend I/II and makes a
  matching skill roll in a social duel
- **THEN** each owned matching effect SHALL add its +2 contribution

#### Scenario: Investigation and object-destruction effects remain contextual

- **WHEN** an actor owns Scharfsinnig I/II or Zerstörerisch I/II
- **THEN** its +2 or +4 contribution SHALL apply only to its documented
  investigation/research or object-destruction situation
- **AND** it SHALL not apply to an ordinary roll outside that situation
