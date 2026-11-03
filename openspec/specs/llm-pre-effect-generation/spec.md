## Purpose

LLM-assisted generation of pre-effect configurations for übernatürlich (Zauber/Liturgie/Anrufung) items, using an OpenAI-compatible chat completions API configured via client-scoped GM settings.

## Requirements

### Requirement: Client-scoped LLM API settings

Three client-scoped settings SHALL be available for configuring the LLM API: `llmApiUrl` (string, default empty), `llmApiKey` (string, default empty), and `llmModel` (string, default empty). All SHALL use `scope: "client"` to store values in the GM's browser `localStorage` only.

#### Scenario: API key is password-masked in settings UI

- **WHEN** the IlarisSettingsDialog renders the General tab for a GM
- **THEN** the `llmApiKey` input SHALL use `type="password"` to mask the value
- **AND** the `llmApiUrl` and `llmModel` inputs SHALL use `type="text"`

#### Scenario: Settings hidden from non-GMs

- **WHEN** a non-GM user opens the IlarisSettingsDialog
- **THEN** the LLM settings section SHALL NOT be rendered

#### Scenario: Client scope keeps key out of world data

- **WHEN** the GM configures the API key
- **THEN** the value SHALL be stored in `localStorage` only
- **AND** the value SHALL NOT be synced to other clients or stored in the world database

### Requirement: LLM prompt builder utility

A pure `buildPreEffectPrompt()` function SHALL construct system and user messages for the OpenAI-compatible chat completions API from the supernatural Item's current rule text and relevant structured fields. It SHALL describe only currently validated beta authoring shapes and SHALL request a JSON proposal with a classification, source-grounded rule assessment, and explicit `updates` for applicable Item system fields. Duration guidance SHALL use the beta's owner-turn/Initiativephase semantics, including 16 Initiativephasen per minute, rather than label the value as combat rounds. It SHALL not claim that narrative text is a mechanical rule or that a mechanism requiring new runtime logic is already automated.

#### Scenario: System message includes available keys

- **WHEN** `buildPreEffectPrompt()` is called with available `system.*` key paths
- **THEN** the system message SHALL list the eligible paths relevant to supported changes
- **AND** it SHALL not authorize an arbitrary unknown path

#### Scenario: System message includes available damage types

- **WHEN** `buildPreEffectPrompt()` is called with configured damage types
- **THEN** the system message SHALL list the available damage type values and labels

#### Scenario: System message describes the proposal contract

- **WHEN** `buildPreEffectPrompt()` is called
- **THEN** the system message SHALL describe the allowed response keys, classifications, rule-assessment statuses, and currently supported update fields and constraints
- **AND** it SHALL instruct the provider to return one JSON object without markdown fences

#### Scenario: User message contains current Item context

- **WHEN** `buildPreEffectPrompt()` is called for a Zauber, Liturgie, or Anrufung
- **THEN** the user message SHALL include its name, rule text, amplification text, duration, target, range, relevant structured spell modifications, and the existing `preEffects` and zone as structured context
- **AND** it SHALL preserve the distinction between source rules, source flavor, and existing authoring data

#### Scenario: Current beta shape guidance

- **WHEN** the source describes an individual marker, a genuine area, an owned-Item effect, a selectable spell form, or consumption on a qualifying roll
- **THEN** the prompt SHALL describe the corresponding supported authoring shape if that shape is present in the validator catalog
- **AND** it SHALL direct the provider to report any unsupported remainder as manual or needing runtime work

#### Scenario: House rule is outside the validated catalog

- **WHEN** the source rule cannot be expressed with the validated beta shapes
- **THEN** the prompt SHALL instruct the provider to classify it as manual-only or needs-runtime without inventing an update

### Requirement: Generate button on übernatürlich item sheet

A `🤖 Generieren` button SHALL be present in the shared Pre-Effects section only when rendered by an übernatürlich Item sheet for a GM with configured API URL and key. Request handling and availability SHALL remain owned by `UebernatuerlichTalentSheet`; inheriting the shared Pre-Effect editor SHALL not give another Item sheet spell-generation behavior. A generated proposal SHALL be previewed and explicitly accepted before [`foundry.documents.Item.update()`](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) changes the Item. The review UI SHALL follow the existing [`foundry.applications.sheets.ItemSheetV2`](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) sheet integration.

#### Scenario: Button visible to GMs

- **WHEN** a GM opens a Zauber/Liturgie/Anrufung Item sheet with a Pre-Effects section and configured API
- **THEN** a `🤖 Generieren` button SHALL be rendered in that section

#### Scenario: Button hidden from non-GMs

- **WHEN** a non-GM user opens the same sheet
- **THEN** the `🤖 Generieren` button SHALL NOT be rendered

#### Scenario: Button hidden when API not configured

- **WHEN** the sheet renders and `llmApiUrl` or `llmApiKey` is empty
- **THEN** the `🤖 Generieren` button SHALL NOT be rendered, even for GMs

#### Scenario: Button visible when API is configured

- **WHEN** a GM opens the sheet and both `llmApiUrl` and `llmApiKey` are non-empty
- **THEN** the `🤖 Generieren` button SHALL be rendered

#### Scenario: Button hidden on a maneuver sheet

- **WHEN** a GM opens a maneuver Item sheet while the LLM API is configured
- **THEN** the shared Pre-Effect section SHALL NOT render a `🤖 Generieren` button

#### Scenario: Button shows loading state during request

- **WHEN** the GM clicks `🤖 Generieren`
- **THEN** the button SHALL show a loading state and be disabled until the request produces a reviewable proposal or an error
- **AND** a second request SHALL NOT start from the same sheet while the first is pending

#### Scenario: Invalid JSON response shows error

- **WHEN** the API response is not valid JSON
- **THEN** the GM SHALL receive a sanitized error with a bounded response excerpt
- **AND** the button SHALL return to its original enabled state
- **AND** the Item SHALL remain unchanged

#### Scenario: Successful generation opens review

- **WHEN** the API returns a valid proposal with at least one applicable update
- **THEN** the GM SHALL see classification, assessed mechanical clauses, any manual remainder, and old/new values for every proposed Item field
- **AND** the Item SHALL remain unchanged until the GM explicitly accepts
- **AND** existing nonempty fields proposed for replacement SHALL require explicit field opt-in

#### Scenario: GM accepts a fresh preview

- **WHEN** the GM accepts selected, validated field replacements and the reviewed Item source fields are unchanged
- **THEN** exactly those selected fields SHALL be persisted by [`Item.update()`](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html)
- **AND** the sheet SHALL show the resulting data
- **AND** omitted and unselected fields SHALL retain their prior values

#### Scenario: GM cancels or Item changes during review

- **WHEN** the GM cancels, or the reviewed Item fields change before acceptance
- **THEN** no generated update SHALL be persisted
- **AND** a stale preview SHALL require regeneration before acceptance

#### Scenario: Network or timeout error shows notification

- **WHEN** the request fails, times out, or receives a non-success HTTP response
- **THEN** the GM SHALL receive a sanitized, actionable error without the API key or Authorization header
- **AND** the button SHALL return to its original enabled state
- **AND** the Item SHALL remain unchanged

#### Scenario: Completed review re-enables button

- **WHEN** the GM accepts, cancels, or dismisses a proposal
- **THEN** the `🤖 Generieren` button SHALL be available again when its ordinary visibility conditions still hold

### Requirement: LLM settings documented in user documentation

The LLM API settings and reviewed proposal workflow SHALL be documented both in `docs/einstellungen.md` and in the in-game quick-reference journal `Welteinstellungen_Quick_Reference` in the `kurzuebersichten` compendium. Documentation SHALL distinguish proposed automation from manual rules and SHALL state that generated values affect the Item only after GM acceptance.

#### Scenario: MkDocs settings page documents LLM fields and review

- **WHEN** a GM reads `docs/einstellungen.md`
- **THEN** the `llmApiUrl`, `llmApiKey`, and `llmModel` settings SHALL be explained with supported OpenAI-compatible providers and client-side key storage
- **AND** the page SHALL explain the preview, explicit acceptance, and manual-remainder display

#### Scenario: In-game journal documents LLM fields and review

- **WHEN** a GM opens the `Übersicht: Welteinstellungen` journal entry in Foundry
- **THEN** its LLM/KI section SHALL present the same setting and review-flow information

### Requirement: LLM prompt distinguishes Foundry changes and Ilaris modifiers

`buildPreEffectPrompt()` SHALL document native `changes` and semantic
`ilarisModifiers` as separate parts of the generated pre-effect JSON schema.
It SHALL describe the Ilaris modifier fields, supported selectors, and the
rule that context-sensitive or übernatürlich non-stacking bonuses belong in
`ilarisModifiers` rather than duplicated actor-path changes. It SHALL describe
the semantic equivalents of native Mächtige Magie/Liturgie and diminished-resist
fields, and SHALL require main-attribute effects to use roll-phase semantic
modifiers rather than native Actor paths.

#### Scenario: Generated spell can describe a weapon-scoped bonus

- **WHEN** an LLM is asked to generate a pre-effect for a spell that grants
  AT only with Klingenwaffen
- **THEN** the prompt SHALL provide an `ilarisModifiers` representation with
  a Klingenwaffen selector

#### Scenario: LLM retains ordinary native change option

- **WHEN** an LLM is asked to generate an unconditional actor-path change
- **THEN** the prompt SHALL still document the existing native `changes`
  representation

#### Scenario: LLM receives main-attribute and amplification guidance

- **WHEN** `buildPreEffectPrompt()` describes the pre-effect schema
- **THEN** it SHALL direct a GE or KK change to `ilarisModifiers`
- **AND** it SHALL document the modifier fields used for Mächtige
  Magie/Liturgie and diminished-resist value materialization

### Requirement: Capability-aware proposal validation

The system SHALL parse provider output as untrusted data and validate the proposal envelope and each applicable update against a maintained catalog of supported beta shapes before offering persistence. Validation SHALL reject unknown fields and enum values, unsupported paths or operations, contradictory classifications, and updates without meaningful supported behavior. A `manual-only` or `needs-runtime` assessment SHALL be viewable as guidance but SHALL have no accept action. Validation SHALL occur before any [`foundry.documents.Item.update()`](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) call.

#### Scenario: Syntactically valid but ineffective effect

- **WHEN** the provider returns `preEffects: [{}]` or another shape that would create no marker, change, modifier, or supported operation
- **THEN** the candidate SHALL be rejected as an applicable update
- **AND** the Item SHALL remain unchanged

#### Scenario: Unsupported mechanism or invented key

- **WHEN** an update contains an unknown actor path, unsupported operation, invalid damage type, or unsupported target/zone combination
- **THEN** the update SHALL not be offered for acceptance
- **AND** the GM SHALL see which rule clause remains manual or needs runtime support

#### Scenario: Bounded partial proposal

- **WHEN** only a subset of the source's mechanical rules can be represented
- **THEN** the proposal SHALL classify itself as bounded-partial or marker-only as appropriate
- **AND** it SHALL explicitly list the mechanical clauses that remain manual
- **AND** any validated supported update SHALL be offered for acceptance

#### Scenario: Complete proposal claim

- **WHEN** the proposal claims complete automation
- **THEN** every identified mechanical clause SHALL be associated with a supported update
- **AND** no identified mechanical clause SHALL be marked manual or needs-runtime

#### Scenario: Empty or malformed proposal

- **WHEN** the response has an empty update set, missing required assessment, unknown top-level key, or invalid classification
- **THEN** it SHALL not be treated as successful automatic generation
- **AND** no Item field SHALL be changed

### Requirement: Generated output is safe to display

Provider text and Item source excerpts SHALL be rendered as text in a feature-specific Handlebars review template and SHALL not be interpreted as HTML. Errors SHALL be bounded and SHALL not reveal the client-scoped key read through [`foundry.helpers.ClientSettings`](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html).

#### Scenario: Provider embeds markup or secret-like text

- **WHEN** a model explanation contains HTML markup or a provider error includes authentication details
- **THEN** the review SHALL show the explanation as inert text and the error SHALL omit the secret details

### Requirement: Generator prompt and validator agree on optional resistance

The generator SHALL omit `avoidTest` when spell rules contain no independent resistance test, and SHALL accept only enabled, valid resistance objects when one is proposed. Prompt examples SHALL pass the production validator. The generator SHALL account for configured damage-type side effects and existing ballistic metadata without fabricating unsupported writable fields. The [Foundry Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL remain unchanged after rejection.

#### Scenario: Ignifaxius proposal

- **WHEN** a GM generates from Ignifaxius rules with Feuer and Nachbrennen
- **THEN** the proposal has no independent `avoidTest` and is not rejected merely because resistance is absent

#### Scenario: Invalid generated object

- **WHEN** the model returns `avoidTest.enabled: false`
- **THEN** the response is rejected safely and the Item remains unchanged

### Requirement: Whole-spell generation has a whole-spell entry point

The generator action SHALL appear after standard supernatural Item settings and before the Automation section in the [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), with a label that identifies its whole-spell scope.

#### Scenario: GM opens a spell

- **WHEN** the GM views a supernatural Item sheet
- **THEN** the generator appears before the Automation section and still opens the review preview

### Requirement: Generated modifiers inherit the world stacking policy

The generator SHALL describe supernatural competition as a [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) world policy and SHALL NOT request, accept, or write a per-modifier `stacking` value. No legacy proposal compatibility branch SHALL remain.

#### Scenario: New supernatural modifier proposal

- **WHEN** a GM generates a spell modifier in Ilaris mode
- **THEN** its reviewed proposal SHALL omit local `stacking`
- **AND** the resulting effect SHALL follow the world policy.

### Requirement: LLM review can write validated ballistic state

The generator SHALL accept an allowlisted `ballistic: {enabled: true}` proposal, show that [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) field independently in the GM review, and write it only after explicit acceptance through `Item.update`. It SHALL reject unknown keys, invalid values, stale source data, and unsupported interpretations. A recognized rule without a validated update SHALL be labeled manual.

#### Scenario: Ignifaxius ballistic rule is accepted

- **WHEN** the model proposes the ballistic rule from Ignifaxius and the GM selects that field
- **THEN** `system.ballistic.enabled` SHALL be true after save and reopen
- **AND** the review SHALL identify any separately manual consequences.

#### Scenario: Existing ballistic state is preserved

- **WHEN** a proposal omits `ballistic` or the GM does not select it
- **THEN** the Item's current ballistic state SHALL remain unchanged.

### Requirement: LLM review accepts supported profile-only spell forms

The generator SHALL validate an aimed-strike form with a supported attack penalty and hit-zone choice even when it has no Pre-Effect. It SHALL merge an accepted form by stable ID without deleting unrelated forms and SHALL reject conflicts or unsupported profile properties.

#### Scenario: Gezielter Strahl is generated

- **WHEN** a spell text describes “Gezielter Strahl” with -4 and player-chosen hit zone
- **THEN** the GM review SHALL show a structured form carrying both supported rules
- **AND** acceptance SHALL make that form available in the cast dialog.

#### Scenario: Existing form conflicts

- **WHEN** an Item already has a form with the proposed ID or an incompatible same-name form
- **THEN** the review SHALL require explicit resolution and SHALL NOT silently overwrite it.

### Requirement: Generated resistance names are grounded in configured rules data

The generator SHALL read configured skill and talent pack indexes and SHALL validate a proposed `avoidTest.fertigkeit` and `avoidTest.talent` against their recorded relationship before offering an [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) update. Missing, mismatched, or unavailable entries SHALL be explained in the GM review and SHALL NOT be accepted as an automatic resistance choice.

#### Scenario: Wahrnehmung and Wachsamkeit

- **WHEN** the source rule says `Wahrnehmung (Wachsamkeit)` and the configured catalog records Wachsamkeit as a talent of Wahrnehmung
- **THEN** the proposal uses `fertigkeit: Wahrnehmung` and `talent: Wachsamkeit`, and the Item editor offers both valid selections.

#### Scenario: Wrong or unavailable pair

- **WHEN** the model returns Wachsamkeit as a skill, pairs it with another skill, or the selected catalog lacks its relationship
- **THEN** the unsafe resistance field is rejected and the GM sees which name or relationship needs correction; the Item remains unchanged.

### Requirement: Generated resistance has a meaningful separate outcome

For a spell containing independent damage and an independent resistance, the generator SHALL keep damage and damage-type side effects separate from the resistance-bearing Pre-Effect. It SHALL propose `avoidTest` only with a supported effect or supported success/failure `resistanceOutcomes`. The existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) review SHALL retain explicit GM acceptance and SHALL name any manual remainder.

#### Scenario: Damage and branch effects

- **WHEN** a rule includes 4W6 Feuer, Nachbrennen, and a separate Wahrnehmung/Wachsamkeit 16 check with distinct success/failure consequences
- **THEN** the damage uses its own instant effect, Nachbrennen is supplied once by the configured Feuer damage type, and any supported branch effect appears under the resistance-bearing effect rather than on the damage card.

#### Scenario: Unsupported PA consequence

- **WHEN** a branch says `-4 PA` and no explicit supported target mapping exists
- **THEN** the generator SHALL NOT silently translate PA to VT or claim complete automation; the review identifies that branch as manual.

#### Scenario: Orphan resistance

- **WHEN** the model proposes a resistance test with no supported outcome
- **THEN** the validator rejects that automatic Pre-Effect and preserves existing Item data.

### Requirement: Generator selects shared authoring guidance by context

The generator SHALL select a bounded subset of applicable patterns from the shared authoring source when building prompts for a spell, liturgy, or supported maneuver [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html). It SHALL still validate the model response against the current Item-type contract and require GM acceptance in the [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html).

#### Scenario: Spell-specific prompt

- **WHEN** the source Item is a spell with fire damage and a separate resistance
- **THEN** the prompt includes relevant damage and resistance patterns but excludes maneuver-only activation examples.

#### Scenario: Guidance conflicts with validation

- **WHEN** a model response follows an outdated example but violates the current validator
- **THEN** the response is rejected and the Item remains unchanged.

### Requirement: GM can review a maneuver Pre-Effect proposal

The [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) for `manoever` SHALL offer a GM-only generator action before Automation when LLM settings are configured. It SHALL show source-rule assessment and old/new `system.preEffects` before an explicit selective [Item.update](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) action. Cancel, unsupported output, and stale source data SHALL leave the Item unchanged.

#### Scenario: GM accepts a supported proposal

- **WHEN** a GM generates a valid confirmed-hit maneuver effect and accepts it
- **THEN** only `system.preEffects` changes and the saved effect remains visible after reopening the Item.

#### Scenario: Player or cancellation

- **WHEN** a player opens the maneuver Item or a GM closes a proposal
- **THEN** the player has no generator action and closing the proposal leaves the Item unchanged.

#### Scenario: Spell-only or ambiguous output

- **WHEN** the model proposes a zone, ballistic field, spell modification, unknown target, or unsupported trigger for a maneuver
- **THEN** the validator SHALL reject the unsafe update and the review SHALL identify the manual rule.
