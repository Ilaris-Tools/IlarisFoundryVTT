# structured-spell-modifications Specification

## Purpose

Canonical requirements synchronized from completed OpenSpec changes.

## Requirements

### Requirement: Supernatural Items persist structured spell modifications

Zauber, Liturgien, and Anrufungen SHALL support `system.spellModifications` and `system.spellModificationGroups`. A modification SHALL have a stable id, German display name/description, optional group id, profile overrides, optional `effectMode`, and a pre-effect array. A group SHALL define its id, label, and whether exactly one member is required. Missing data SHALL retain current Item behavior.

#### Scenario: Existing source remains valid

- **WHEN** a supernatural Item has no structured form data
- **THEN** it SHALL retain its current cast behavior and legacy text-modification fallback

#### Scenario: Form data persists

- **WHEN** a GM saves a form with id `miasmafaxius`
- **THEN** reopening the [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL retain its id, profile, group, and pre-effects

### Requirement: Structured forms are selected independently of maneuvers

The [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) supernatural dialog SHALL render structured forms in a dedicated Zaubermodifikationen section. Ungrouped forms SHALL be independently optional; group members SHALL be mutually exclusive; a required group SHALL contain exactly one choice before casting. A required group with a valid configured `defaultFormId` SHALL select that form on a fresh dialog, while a group without a configured default SHALL still require an explicit user choice. A later user selection SHALL override the default. Choices SHALL be dialog-local and SHALL NOT update the source [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html).

#### Scenario: Anti-magic permits one form

- **WHEN** Gegenzauber is selected in an anti-magic form group
- **THEN** Magie unterdruecken, Zauber aufheben, and Wesenheit bannen SHALL not also be selected.

#### Scenario: Configured Attributo form is preselected

- **WHEN** a player opens Attributo and its required attribute group declares MU as default
- **THEN** MU SHALL be selected before the first cast attempt
- **AND** a later selection of KL SHALL replace MU for that dialog.

#### Scenario: Required group without a default still blocks a cast

- **WHEN** a player attempts a required form group with no choice and no valid default
- **THEN** the dialog SHALL show a German validation message and SHALL not roll or spend energy.

#### Scenario: Form has no maneuver identity

- **WHEN** a structured form and ordinary maneuvers are selected together
- **THEN** the form SHALL not affect maneuver count or maneuver-only bonuses.

### Requirement: Effective cast profiles are resolved before rolling

The system SHALL create a non-persistent effective profile from the source Item and selected forms before calculating the cast. Difficulty contributions SHALL adjust base difficulty; cost rules SHALL apply before ordinary cost modifiers; target, range, duration, and permanent-cost text SHALL appear in the effective profile and cast summary. Invalid/conflicting selections SHALL block the cast.

#### Scenario: Miasmafaxius changes casting profile

- **WHEN** Miasmafaxius is selected for Tlalucs Odem
- **THEN** its authored difficulty, energy cost, and Einzelperson profile SHALL be used
- **AND** the source Item's persisted profile SHALL remain unchanged

### Requirement: Form effect modes compose pre-effects deterministically

An omitted `effectMode` SHALL mean `inherit`. `inherit` SHALL preserve the effective pre-effect list. `extend` SHALL append the form's entries. `replace` SHALL replace it with the form's entries. A successful cast SHALL apply only the resolved effective list.

#### Scenario: Default inherit preserves base outcomes

- **WHEN** a selected form omits `effectMode`
- **THEN** the effective pre-effect list SHALL remain the source Item's list

#### Scenario: Replacement excludes base outcomes

- **WHEN** a selected form has `effectMode: "replace"`
- **THEN** a successful cast SHALL apply only that form's pre-effects

#### Scenario: Extend appends an outcome

- **WHEN** a selected form has `effectMode: "extend"`
- **THEN** a successful cast SHALL apply source entries followed by its own entries

### Requirement: Forms are authorable through the Item sheet

The [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html) supernatural Item sheet SHALL allow a GM to add, edit, order, and remove form groups/forms, profiles, modes, and nested pre-effects using `Item#update`.

#### Scenario: Replacement summon form persists

- **WHEN** a GM saves a replacement form with a `summonItem` pre-effect
- **THEN** reopening its sheet SHALL show the same source kind, UUID, overrides, and mode

### Requirement: Text modifications have a progressive legacy fallback

The system SHALL generate the current parser maneuver controls from free-text `system.modifikationen` only when `system.spellModifications` is empty. When structured forms exist, text remains rules prose but SHALL not create duplicate temporary maneuvers.

#### Scenario: Legacy text still generates a maneuver

- **WHEN** a spell has text modifications and no structured forms
- **THEN** `CombatItem.setManoevers()` SHALL retain current generated-maneuver behavior

#### Scenario: Structured form suppresses duplicate parser controls

- **WHEN** a spell has text modifications and at least one structured form
- **THEN** the dialog SHALL show the structured section and no text-parser duplicate

### Requirement: Structured forms can override complete Zone lifecycle data

The effective-form resolver SHALL merge a selected form's Zone lifecycle, duration-source, and trigger values with the source Item's Zone profile before normalization. A form that omits these values SHALL retain the base Zone values. Form selection SHALL remain dialog-local.

#### Scenario: Langer Atem overrides only ongoing Zone behavior

- **WHEN** an instant base Zone selects a form that overrides lifecycle, duration, and triggers but uses `effectMode: "inherit"`
- **THEN** the resolved Zone SHALL use the form's persistent behavior
- **AND** the resolved Pre-Effect list SHALL remain the base list

### Requirement: Structured spell profiles preserve target-Magieresistenz

The system SHALL retain valid target-Magieresistenz data through structured spell-modification normalization and effective-profile resolution.

Structured spell-modification normalization and effective-profile resolution
SHALL retain the optional `magicResistance` data. A selected form with an
explicit valid target-MR value SHALL replace the base profile's target-MR
value using the same deterministic override policy as other profile fields.

#### Scenario: Base profile exposes automatic MR

- **WHEN** a supernatural Item authors valid base `magicResistance.enabled: true`
- **THEN** its resolved effective profile SHALL expose the same enabled
  target-MR requirement

#### Scenario: Selected form replaces base MR behavior

- **WHEN** a selected structured spell modification authors a valid explicit
  target-MR profile value
- **THEN** the resolved effective profile SHALL use that form's value
- **AND** its casting dialog SHALL follow the resulting automatic or manual
  behavior

#### Scenario: Invalid form data does not enable automation

- **WHEN** base or selected form target-MR data is absent, malformed, or disabled
- **THEN** effective-profile resolution SHALL treat it as disabled
- **AND** it SHALL not create a target-MR challenge

### Requirement: Structured spell modifications persist through auto-submit

A structured spell modification SHALL retain its full form state — including nested `preEffects` and their nested arrays — when the supernatural [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sheet auto-submits on a control change, without duplicating or corrupting Pre-Effects.

#### Scenario: Toggling a resistance checkbox does not add a pre-effect

- **WHEN** a GM toggles the "Widerstandsprobe aktiv" checkbox of a spell-modification Pre-Effect on or off
- **THEN** the Item SHALL persist the same number of Pre-Effects in that modification
- **AND** reopening the sheet SHALL show the same Pre-Effect list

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

### Requirement: Tlalucs forms are exclusive and legible

Miasmasphaero and Miasmafaxius SHALL be in one exclusive group on the Tlalucs [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html). The cast dialog SHALL show forms in a dedicated expandable row before maneuvers with readable descriptions and effective profiles. UI and programmatic selection SHALL reject both at once.

#### Scenario: Select Miasmafaxius

- **WHEN** the player selects Miasmafaxius
- **THEN** Miasmasphaero is unselected and the effective single-target profile is visible

#### Scenario: Invalid dual selection

- **WHEN** both IDs are supplied
- **THEN** the resolver rejects the combination without casting

### Requirement: Aimed-strike form controls its own attack and hit zone

An [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) spell form SHALL be allowed to contain a validated -4 difficulty and an aimed-hit-zone choice without a Pre-Effect. In the supernatural [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), those rules SHALL apply only while the form is selected, and the chosen zone SHALL remain associated with the selected [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)/[TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) target and be visible in the resolved cast/defense summary.

#### Scenario: Selected Gezielter Strahl

- **WHEN** the caster selects Gezielter Strahl and a hit zone
- **THEN** the spell roll SHALL include -4 and the resolved attack SHALL carry that hit zone.

#### Scenario: Form not selected

- **WHEN** the caster leaves Gezielter Strahl unselected
- **THEN** no aimed-strike penalty or zone override SHALL apply.
