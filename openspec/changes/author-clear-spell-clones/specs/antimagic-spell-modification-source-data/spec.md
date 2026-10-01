## ADDED Requirements

### Requirement: Every reviewed Magie unterdrücken form has a skill-scoped Zone effect

The nine antimagical [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sources other than _Dämonenbann_ SHALL define the existing persistent one-hour, 16-step-radius Zone and a Zone-owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) in their mutually exclusive `magie-unterdruecken` form. The effect SHALL modify only rolls using the affected spell Fertigkeit named in that source by `-8`, with `-4` additional penalty per Mächtige-Magie QS. _Elementarbann_ SHALL include Eis, Erz, Feuer, Humus, Luft, and Wasser in its affected-skill selector. All other form IDs and their manual outcomes SHALL remain unchanged.

#### Scenario: Single-skill antimagical suppression

- **WHEN** a contained Actor makes a roll using the source's named affected Fertigkeit
- **THEN** that form's `-8` penalty and Mächtige-Magie scaling SHALL apply
- **AND** a roll using unrelated Fertigkeiten, including `Antimagie` unless explicitly listed as affected, SHALL not receive it

#### Scenario: Elementarbann matches exactly its six elements

- **WHEN** _Elementarbann: Magie unterdrücken_ is examined or applied to a contained caster
- **THEN** its selector SHALL match Eis, Erz, Feuer, Humus, Luft, and Wasser
- **AND** it SHALL not match a seventh unrelated Fertigkeit

#### Scenario: Other forms do not inherit suppression

- **WHEN** _Gegenzauber_, _Zauber aufheben_, or _Wesenheit bannen_ is selected on any of these Items
- **THEN** that form SHALL retain its existing profile and manual outcome
- **AND** it SHALL not create the _Magie unterdrücken_ Zone or roll modifier
