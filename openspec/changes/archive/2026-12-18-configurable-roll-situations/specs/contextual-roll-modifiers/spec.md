## MODIFIED Requirements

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
