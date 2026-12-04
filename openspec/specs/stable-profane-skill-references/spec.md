## Purpose

Stable embedded Item references for profane skill checks from the hero sheet and in FertigkeitDialog.

## Requirements

### Requirement: Profane skill dialog uses embedded Item IDs

Normal profane skill rolls SHALL pass the selected skill's stable embedded Item ID from the hero sheet to `FertigkeitDialog`. The dialog SHALL retrieve the selected skill from the owning [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) through its [EmbeddedCollection#get](https://foundryvtt.com/api/classes/foundry.abstract.EmbeddedCollection.html) ID lookup when calculating PW and PWT.

#### Scenario: Hero-sheet roll control carries a profane skill Item ID

- **WHEN** a hero sheet renders a profane skill row
- **THEN** its normal-skill roll control SHALL contain that row's `profert.id` as its skill reference

#### Scenario: Dialog calculates PW for no-talent skill roll

- **WHEN** a profane skill dialog is opened with a valid skill Item ID and `ohne Talent` is selected
- **THEN** the dialog SHALL use the current selected Item's `system.pw`

#### Scenario: Dialog calculates PWT for talent skill roll

- **WHEN** a profane skill dialog is opened with a valid skill Item ID and an owned talent is selected
- **THEN** the dialog SHALL use the current selected Item's `system.pwt`

#### Scenario: An associated talent is selected but has not been purchased

- **WHEN** a profane skill dialog is opened with a valid skill Item ID and an associated unowned talent is selected
- **THEN** the dialog SHALL use the selected Item's `system.pw` and apply the context of the selected talent

#### Scenario: An automated effect opens a profane skill check

- **WHEN** a resistance, concentration, or summoning domination check resolves a profane skill on the rolling Actor
- **THEN** the check SHALL pass the resolved skill's embedded Item ID to `FertigkeitDialog`

#### Scenario: Non-profane dialog types retain their references

- **WHEN** an attribute, free-skill, or simple dialog is opened
- **THEN** its existing attribute key or null reference behavior SHALL remain unchanged
