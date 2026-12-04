## ADDED Requirements

### Requirement: Reviewed DH\* spells author limited duration buffs

The `_source/` [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) data for `Movimento Dauerlauf`, `Movimento Dauerlauf (Tiergeist)`, `Weg des Windes`, and `Lied des Wanderers` SHALL create duration-based [ActiveEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) with a semantic prepare-phase DH* multiplier. These data SHALL automate only the DH* bonus; their described general physical-exertion interval, obstacle bonus, listener eligibility, and other rules remain table-managed. Lied des Wanderers SHALL use `system.ziel: "Einzelperson"` and ordinary target selection rather than zone placement. Its visible `system.text` SHALL explain that it is treated as a single-target spell with no zone, that the GM decides which listener within four Schritt has the lowest DH including any tie, and that the spell benefits the one selected listener.

#### Scenario: Movimento variants and Weg des Windes

- **WHEN** either Movimento variant or Weg des Windes succeeds on one selected target
- **THEN** it SHALL grant factor 2 DH\*, factor 3 from two QS Mächtige Magie, and factor 4 from four or more QS
- **AND** the Movimento variants SHALL each use `baseDuration: 7680`, while Weg des Windes SHALL use `baseDuration: 23040`, all with owner-turn timing

#### Scenario: Lied des Wanderers

- **WHEN** Lied des Wanderers succeeds and the caster has selected one listener using ordinary target selection
- **THEN** that listener SHALL receive factor 2 DH\* for `baseDuration: 7680` with owner-turn timing
- **AND** no Mächtige-Magie-QS SHALL increase that factor
- **AND** the source Item SHALL have `system.ziel: "Einzelperson"` and a player-visible German rule note stating that no zone is created and assigning listener eligibility, lowest DH, and ties to the GM
- **AND** casting SHALL NOT create or resolve a zone

#### Scenario: No implicit secondary automation

- **WHEN** any of the four DH\* spells creates its bonus effect
- **THEN** that effect SHALL NOT create a generic physical-exertion counter, an obstacle-check modifier, or a zone effect
