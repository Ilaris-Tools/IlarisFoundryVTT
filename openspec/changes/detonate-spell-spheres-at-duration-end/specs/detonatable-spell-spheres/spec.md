## MODIFIED Requirements

### Requirement: A caster-owned spell sphere can detonate once

The sphere owner SHALL expose a controlled detonation that applies authored radial damage and then removes the sphere. When the sphere's owner-turn [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) timer naturally reaches zero in [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), the system SHALL invoke that same explosion once at the linked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html)'s current position and remove the sphere [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), Token, and marker. Cleanup caused by a separate concentration interruption SHALL NOT use this natural-expiry detonation path.

#### Scenario: Ignisphaero detonates with distance scaling

- **WHEN** its caster selects Detonieren
- **THEN** the configured circular area SHALL receive distance-reduced fire damage and Nachbrennen

#### Scenario: Sphere detonates at normal duration end

- **WHEN** an undetonated sphere marker reaches zero at the end of its caster's second owner turn
- **THEN** the same authored radial explosion SHALL resolve from the sphere Token's current location exactly once
- **AND** its sphere Actor, Token, and timer marker SHALL be removed

#### Scenario: Prior detonation or concentration cleanup cannot duplicate the blast

- **WHEN** the sphere was already detonated, its linked Token is missing, or concentration cleanup removed it before natural timer expiry
- **THEN** the timer path SHALL not apply another damage or elemental-side-effect event
- **AND** any surviving timer marker SHALL be cleaned up

#### Scenario: Other timed summons retain their expiry semantics

- **WHEN** an ordinary summoned Actor or Item marker expires
- **THEN** its existing cleanup SHALL run without a spell-sphere explosion
