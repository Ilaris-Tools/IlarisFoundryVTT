# resistance-outcome-chat Specification

## Purpose

Describe configured resistance consequences and report resolved outcomes accurately to the appropriate chat recipients.

## Requirements

### Requirement: Resistance prompts describe configured outcomes

The system SHALL show clear German success and failure consequences in each target-owned resistance [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) before the resistance button. It SHALL derive each line from the effective Pre-Effect and the existing outcome-branch precedence, selected spell forms, and configured side-effect labels. An explicit enabled success payload SHALL take precedence over diminished-only behavior. Unknown or unrepresentable content SHALL use a truthful general description and SHALL NOT be invented or identified as no effect. User-configured labels SHALL be safely escaped.

#### Scenario: Wall of flames entry

- **WHEN** _Wand aus Flammen_ asks a target for its configured KO proximity resistance
- **THEN** the prompt SHALL show that failure causes the configured `Nachbrennen` side effect and that success avoids it
- **AND** it SHALL preserve the single existing KO check, damage and recipient routing

#### Scenario: Base Aeolitus

- **WHEN** base _Aeolitus Windgebraus_ reaches a target's KK resistance after its applicable defense
- **THEN** the prompt SHALL identify `Niederschmettern` as the configured consequence of failure
- **AND** it SHALL not describe a _Sturm_-only consequence

#### Scenario: Aeolitus Sturm

- **WHEN** _Sturm_ is selected and its target receives the KK resistance prompt
- **THEN** failure SHALL be described as both `Niederschmettern` and `Zurückstoßen`
- **AND** the prompt SHALL identify that positioning the Token is managed by the GM rather than automatically performed

#### Scenario: Configured side-effect label

- **WHEN** an effect refers to a supported custom side-effect definition with a user-chosen label
- **THEN** the prompt SHALL display that configured label as safe text and SHALL not assume the default label from the behavior kind

#### Scenario: Explicit success overrides diminished behavior

- **WHEN** the effective Pre-Effect has an enabled explicit success result
- **THEN** the prompt SHALL describe that result instead of claiming that success has no effect or using an incompatible diminished-only summary

#### Scenario: Missing or unknown result

- **WHEN** an outcome cannot be identified from supported effective payload data
- **THEN** the prompt SHALL make the limitation clear without inventing an effect or falsely promising no effect

### Requirement: Resolved resistance consequences are visible and truthful

After the target or authorized GM resolves a resistance check, the system SHALL communicate the actual selected result and its successfully handled consequences through the established [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) visibility/routing. A failed or cancelled application SHALL NOT be reported as applied. Repeated processing of the same resistance event SHALL NOT create duplicate outcome messages or duplicate effects.

#### Scenario: Failed wall resistance applies Nachbrennen

- **WHEN** a target fails the wall's KO check and the configured side effect is successfully applied
- **THEN** the chat SHALL make the resulting `Nachbrennen` clear immediately, without waiting until its eventual wound
- **AND** the target SHALL receive exactly one side-effect source

#### Scenario: Successful resistance

- **WHEN** a target succeeds a check whose configured success result is no effect
- **THEN** the result SHALL communicate success and SHALL not state that the failure consequence was applied

#### Scenario: Table-managed displacement

- **WHEN** _Sturm_ resolves its failed resistance
- **THEN** the communication SHALL distinguish the resulting configured condition from Token positioning that requires the GM
- **AND** no automatic Token movement SHALL be claimed or introduced

#### Scenario: Application failure or duplicate event

- **WHEN** an effect application fails or its resistance event is replayed
- **THEN** the chat SHALL NOT falsely report application or duplicate the result message
- **AND** existing permission and event-id protections SHALL remain in force
