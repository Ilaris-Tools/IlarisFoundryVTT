## Purpose

Caster-owned spell spheres that detonate into distance-scaled circular damage.

## Requirements

### Requirement: A caster-owned spell sphere can detonate once

The sphere owner SHALL expose a controlled detonation that applies authored radial damage and then removes the sphere. When the sphere's owner-turn [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) timer naturally reaches zero in [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), or when the matching concentrated application is interrupted, the system SHALL invoke that same explosion once at the linked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html)'s current position before removing the sphere [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), Token, and marker. A player-originated interruption SHALL preserve GM-authoritative damage and SHALL NOT delete the sphere Token before the blast resolves.

#### Scenario: Ignisphaero detonates with distance scaling

- **WHEN** its caster selects Detonieren
- **THEN** the configured circular area SHALL receive distance-reduced fire damage and Nachbrennen

#### Scenario: Sphere detonates at normal duration end

- **WHEN** an undetonated sphere marker reaches zero at the end of its caster's second owner turn
- **THEN** the same authored radial explosion SHALL resolve from the sphere Token's current location exactly once
- **AND** its sphere Actor, Token, and timer marker SHALL be removed

#### Scenario: Sphere detonates when concentration is interrupted

- **WHEN** an undetonated sphere's matching concentration application ends through an ordinary skill roll, a new cast, or a failed configured concentration disturbance check
- **THEN** the same authored radial explosion and elemental side effect SHALL resolve from the sphere Token's current location exactly once before the application artifacts are removed
- **AND** the sphere Actor, Token, timer marker, and other artifacts belonging to that concentrated application SHALL be removed
- **AND** unrelated concentration applications SHALL remain intact

#### Scenario: Prior or competing triggers cannot duplicate the blast

- **WHEN** deliberate detonation, duration-end expiry, and concentration interruption overlap, or the sphere was already spent or its linked Token is missing
- **THEN** at most one damage and elemental-side-effect event SHALL occur for that sphere
- **AND** any surviving linked Actor, Token, or timer marker SHALL be cleaned up without deleting unrelated artifacts

#### Scenario: Other timed summons retain their expiry semantics

- **WHEN** an ordinary summoned Actor or Item marker expires
- **THEN** its existing cleanup SHALL run without a spell-sphere explosion

### Requirement: Player-created spell spheres require authenticated cast provenance

The active GM SHALL create an [`Actor`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) spell sphere only for the authenticated user supplied by the Foundry [`updateActor` hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), after verifying owner permission on the caster Actor, the source [`Item`](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) parent, an enabled spell-sphere Pre-Effect from that Item, and a successful unused cast message for the same source. Player-controlled user IDs and Pre-Effect definitions SHALL not authorize GM creation.

#### Scenario: Owned successful sphere cast

- **WHEN** the owning player successfully casts a spell with an enabled spell-sphere Pre-Effect
- **THEN** the active GM SHALL create exactly one sphere using the Pre-Effect read from the source Item

#### Scenario: Foreign or replayed sphere request

- **WHEN** a player references an unowned caster, another spell Item, a failed cast, or consumed cast evidence
- **THEN** the active GM SHALL create no sphere

#### Scenario: Legacy sphere socket payload

- **WHEN** a client emits `createSpellSphere` on the system socket with forged fields
- **THEN** the active GM SHALL not create a sphere

### Requirement: Sphere sheet presents the actionable blast

A spell-sphere [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) SHALL present a compact sphere-specific sheet rather than generic creature statistics. The sheet SHALL show Detonieren, authored damage type and dice count, the effective blast radius, and the current center derived from its linked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html). Detonieren SHALL expose the center and radius in a pointer tooltip; the same information SHALL be visible without hover. Ordinary creature sheets SHALL retain their normal layout.

#### Scenario: Player inspects a moved Ignisphaero sphere

- **WHEN** the sphere Token has moved and the owner opens its sheet
- **THEN** the current Token position and configured explosion radius SHALL be visible with the Detonieren action
- **AND** irrelevant creature health, energy, attributes, and attacks SHALL be absent

#### Scenario: Linked Token is missing

- **WHEN** the sphere's linked TokenDocument is no longer present
- **THEN** the sheet SHALL state that the current center is unavailable and SHALL not present stale coordinates as current

### Requirement: Grid-aware sphere blast targeting and falloff

A gridded spell sphere SHALL use native circular Region containment and planar Foundry grid-path distance between the nearest occupied origin and target spaces. Damage SHALL lose one die per complete configured step in scene units. Gridless targeting SHALL retain the existing Euclidean center distance and strict radius. Existing detonation and cleanup lifecycle SHALL be preserved. Foundry's containment test points govern membership; arbitrary occupied-cell overlap is not guaranteed.

#### Scenario: Four-dice sphere uses grid-step damage bands

- **WHEN** a 4W6 sphere has a step distance equal to one cell and detonates on a free square or hex grid
- **THEN** aligned one-cell targets at 0, 1, 2, and 3 measured steps receive 4W6, 3W6, 2W6, and 1W6
- **AND** targets at 4 or more measured steps receive no sphere damage

#### Scenario: Larger eligible Token

- **WHEN** Foundry determines a multi-cell Token is inside the Region
- **THEN** damage uses the nearest occupied origin and target spaces

#### Scenario: Gridless spheres retain continuous behavior

- **WHEN** a sphere detonates on a gridless scene
- **THEN** the existing Euclidean center distance and strict radius are used

#### Scenario: Native circle containment

- **WHEN** a sphere and ordinary circular Zone share the same origin and radius
- **THEN** both use native Region geometry and Token containment semantics

### Requirement: Spell sphere damage messages show the number of dice used

For each spell-sphere damage result, the [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) SHALL identify the spell, the number of dice used after distance reduction and the total dice rolled for the blast. The original damage total SHALL come from those same retained dice. The breakdown SHALL also be present when positive damage causes no wounds. Relevant Foundry v14 integration uses [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html).

#### Scenario: Different distance bands

- **WHEN** one four-die blast applies damage to a near target with four retained dice and a farther target with two
- **THEN** their respective damage messages report 4 of 4 and 2 of 4 dice and the corresponding damage totals

#### Scenario: Reduced damage below the wound threshold

- **WHEN** the blast retains dice but causes no wounds against a target
- **THEN** the same damage message still displays the dice breakdown

#### Scenario: Outside the damage bands

- **WHEN** distance removes every die
- **THEN** no target damage result is produced
