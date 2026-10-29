## MODIFIED Requirements

### Requirement: Casting dialog presents and uses the resolved difficulty

The existing supernatural casting [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) SHALL visibly present and use the current target-Magieresistenz difficulty. It SHALL display the selected target and a target-MR subsection after target selection and before maneuvers. Once resolved, the default display SHALL state “Magieresistenz des Ziels: <difficulty>” without the component breakdown. The caster's existing spell roll SHALL use that numeric difficulty before energy and Pre-Effect resolution.

#### Scenario: Pending challenge is visible

- **WHEN** one target is selected but its D20 has not been accepted
- **THEN** the dialog SHALL visibly show the target, its MR snapshot, and the action needed to request the target roll
- **AND** its spell roll SHALL remain disabled.

#### Scenario: Resolved challenge supplies numeric difficulty

- **WHEN** the target D20 is accepted for the current challenge
- **THEN** the normal roll summary SHALL show only the final target-owned MR difficulty by default
- **AND** the caster's spell evaluator SHALL receive the same total as its numeric difficulty.

#### Scenario: Manual path remains unchanged

- **WHEN** target selection automation is disabled or the effective profile is not marked for automatic single-Actor Magieresistenz
- **THEN** existing numeric and manual casting flows SHALL remain available
- **AND** no target-MR request SHALL be created.
