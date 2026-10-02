## ADDED Requirements

### Requirement: Elemental Sphaero variants author the existing sphere profile

The five named elemental [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sources SHALL each define `requiresConcentration: true` and one non-instant `spellSphere` Pre-Effect with base 4W6, +1W6 per Mächtige-Magie QS, one-Schritt die falloff, and two-owner-turn duration. Their damage types SHALL be `Aquasphaero: WASSER`, `Archosphaero: ERZ`, `Frigisphaero: EIS`, `Humosphaero: HUMUS`, and `Orcanosphaero: LUFT`. The existing caster-owned sphere [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) lifecycle SHALL be used without name-specific runtime branches.

#### Scenario: Each element uses its configured damage-type side effect

- **WHEN** each of the five source Items is examined
- **THEN** its `spellSphere` SHALL have the shared numeric profile and its own exact elemental damage type
- **AND** its source SHALL not directly hard-code an elemental side-effect ID or instant target damage

#### Scenario: Sphere source retains manual beta boundaries

- **WHEN** a caster uses one of the newly authored sphere sources
- **THEN** deliberate detonation SHALL use the existing sphere ability
- **AND** source data SHALL not falsely claim automated movement, Blickkontakt, or _Vorgegebene Bewegung_

### Requirement: Direct summon counterparts reuse reviewed creature profiles

_Krähenruf (Tiergeist)_ SHALL use the same fixed Krähenschwarm source [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), 16-owner-turn lifetime, and +1 WS/AT/TP per Mächtige-Magie QS as _Krähenruf_. _Tairachs Krieger_ SHALL use the same `untot` `summonCreature` selection and resource/domination defaults as _Skelettarius Totenherr_. Neither source SHALL imply that corpse placement or delayed readiness is automatically enforced.

#### Scenario: Tiergeist Krähenruf creates its source swarm

- **WHEN** _Krähenruf (Tiergeist)_ is examined in `_source`
- **THEN** it SHALL contain the reviewed timed fixed-source `summonCreature` payload and amplification

#### Scenario: Tairachs Krieger selects an undead creature

- **WHEN** _Tairachs Krieger_ is examined in `_source`
- **THEN** it SHALL contain a `summonCreature` payload restricted to `system.kreaturentyp: untot`
- **AND** its source SHALL retain the Skelettarius-equivalent manual beta limits
