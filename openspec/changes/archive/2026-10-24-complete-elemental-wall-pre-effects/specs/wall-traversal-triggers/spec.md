## MODIFIED Requirements

### Requirement: Persistent wall Zones detect movement-based traversal attempts

A persistent, triggered rectangular Zone SHALL support the optional `trigger.onTraverse` flag, which defaults to `false`. A traversal profile SHALL require `trigger.triggerOnCreate: false` and `trigger.onEnter: false`. When it is true, the active GM SHALL use the processed movement data from Foundry v14's [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) and `segmentizeRegionMovementPath` to identify a real movement path that contains a non-teleport `ENTER` or `EXIT` segment for that [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). It SHALL not infer traversal from final Region membership alone. Teleport movement, initial occupancy, document changes without a processed movement path, Region-boundary edits, and MOVE-only paths SHALL NOT be traversal attempts. A normal x/y [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) update that produces such a path is movement in Foundry v14 and remains eligible. An optional traversal event filter SHALL allow `enter` only; absent/legacy profiles SHALL continue to accept both `ENTER` and `EXIT`.

#### Scenario: A Token moves through a wall in one normal movement

- **WHEN** a Token normally moves from one side of an eligible wall Region to the other
- **THEN** its processed Region path SHALL contain an `ENTER` or `EXIT` segment
- **AND** the system SHALL resolve exactly one traversal attempt for that Region and Token

#### Scenario: A Token enters but stops within a wall

- **WHEN** a Token normally moves from outside an eligible wall Region into it and ends within it
- **THEN** the `ENTER` segment SHALL be treated as one traversal attempt

#### Scenario: A Token leaves a wall through normal movement

- **WHEN** a Token normally moves from inside a wall Region with a default traversal profile to outside it
- **THEN** the `EXIT` segment SHALL be treated as one traversal attempt
- **AND** the system SHALL use the same unconditional consequence and resistance flow as an inbound attempt

#### Scenario: Entry-only Wasserwand ignores ordinary exit

- **WHEN** a Token starts inside a Wasserwand Region configured with the `enter` filter and moves out without a new `ENTER` segment
- **THEN** the Zone SHALL NOT dispatch a traversal resistance or consequence

#### Scenario: A Token starts within a newly placed wall

- **WHEN** an eligible wall Region is created or placed over a Token already contained by it
- **THEN** the system SHALL create no traversal prompt, damage, exhaustion, or marker
- **AND** a later normal `EXIT` movement SHALL remain eligible for a default-profile wall but not for an entry-only wall

#### Scenario: Parallel or internal movement does not attempt traversal

- **WHEN** a Token's normal movement yields only MOVE segments for a wall Region or no Region segment
- **THEN** the system SHALL NOT create a traversal prompt, damage, exhaustion, or marker

#### Scenario: Teleporting across a wall does not trigger traversal

- **WHEN** a Token movement across a wall is identified by Foundry as teleport movement
- **THEN** the system SHALL NOT resolve a traversal attempt

### Requirement: Failed traversal is a visible, table-managed state

On failed traversal resistance, the system SHALL create or retain one visible, mechanically neutral [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) owned by the Region and Token. It SHALL record the Region ID, Zone application ID, Token ID, and source spell UUID in dedicated Ilaris flags. It SHALL send a German chat instruction through [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) to the affected target owner and active GM(s) stating that the GM must place the Token back before the wall and that a later eligible movement can be checked again. The notice SHALL NOT hard-code another wall's attribute, difficulty, or damage. The system SHALL NOT automatically block, revert, reposition, or otherwise constrain the Token.

#### Scenario: Failed traversal creates one reminder

- **WHEN** a Token fails a traversal resistance twice for the same wall Region
- **THEN** it SHALL have exactly one matching failed-traversal marker
- **AND** neither marker nor chat instruction SHALL modify the Token's statistics or movement

#### Scenario: Manual reset permits a later attempt

- **WHEN** the GM manually places a Token back before a wall after a failed traversal
- **AND** the Token next moves into that wall through the normal map movement path
- **THEN** the system SHALL resolve a fresh traversal attempt

#### Scenario: Wasserwand notice does not say GE 16 or 2W6

- **WHEN** Wasserwand's KO 16 entry check fails
- **THEN** its failure notice SHALL identify the table-managed reset without claiming GE 16, 2W6 TP, or an automatic timed exit check

## ADDED Requirements

### Requirement: Traversal may add fixed exhaustion points

An optional normalized traversal profile SHALL declare finite, nonnegative integer flat exhaustion base and per-purchased-Mächtige-QS increments. On an eligible movement the active GM SHALL update the triggering [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) at `system.gesundheit.erschoepfung` by the exact materialized point count once per Region, Token, and movement window, independently of resistance outcome. The points SHALL NOT be passed through damage types, armor, or wound-threshold conversion. Profiles without this field SHALL retain their existing behavior.

#### Scenario: Two QS increase fixed exhaustion without threshold conversion

- **WHEN** a traversal profile has a base of 2 exhaustion points and 1 point per purchased QS and is cast with two purchased QS
- **THEN** one eligible traversal SHALL add exactly four exhaustion points even if the Actor's Wundenschwelle exceeds four

#### Scenario: Duplicate dispatch does not add twice

- **WHEN** the same eligible Region, Token, and movement window is dispatched twice
- **THEN** the Actor SHALL gain the fixed exhaustion only once

#### Scenario: Old traversal profile stays unchanged

- **WHEN** an already-authored thorn or fire wall has no flat-exhaustion profile or event filter
- **THEN** its existing incoming/outgoing traversal effects SHALL remain unchanged

#### Scenario: Invalid amount is rejected

- **WHEN** a source profile provides a negative, fractional, or nonfinite fixed exhaustion amount
- **THEN** profile normalization SHALL reject the invalid Zone profile instead of applying an unintended value
