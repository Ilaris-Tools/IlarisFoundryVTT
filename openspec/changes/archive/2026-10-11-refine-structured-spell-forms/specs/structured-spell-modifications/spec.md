## ADDED Requirements

### Requirement: Structured spell groups and forms are authorable by display name

The [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) editor SHALL identify group and form cards by their user-facing designation or name, label `profile.cost.value`, and offer a display-name selection of existing groups that persists the selected group ID. Technical IDs SHALL remain editable under collapsed `Erweitert`. Reorder/delete actions SHALL be accessible icon buttons located with their affected card.

#### Scenario: Existing group is selected for a form

- **WHEN** an author chooses a displayed group name, saves and reopens the form
- **THEN** that group SHALL remain selected by its stored ID and the displayed card title SHALL use its name rather than an array index

#### Scenario: Cost and technical ID are edited

- **WHEN** an author changes the labeled cost value and opens `Erweitert` to inspect the form ID
- **THEN** the cost SHALL save without altering the form's ID

#### Scenario: Actions and German labels are readable

- **WHEN** an author inspects the form controls
- **THEN** move/delete buttons SHALL have accessible names and `data-tooltip`, and labels SHALL use correct umlauts including `lässt`, `unverändert` and `Zonenüberschreibung löschen`
