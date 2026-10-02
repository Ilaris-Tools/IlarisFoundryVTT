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

- **WHEN** an undetonated sphere's matching concentration application ends through an ordinary skill roll, a new cast, or a failed Willenskraft disturbance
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
