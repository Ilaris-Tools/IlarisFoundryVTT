## MODIFIED Requirements

### Requirement: Pre-effect schema

Each pre-effect entry SHALL contain: `baseDuration` (integer turns), `instant` (boolean: skip ActiveEffect creation), `changes` (array of change objects, each with: `key`, `type`, `value`, `amplifiedByMaechtigeMagie` boolean, `maechtigBonus` string, `damageType` string, `diminishedValue` string, `diminishedMaechtigBonus` string, `priority` number), and optional `avoidTest` (enabled, fertigkeit, talent, attribut, diminishedOnly, resistDifficulty). `avoidTest.talent` SHALL be an optional profane talent name associated with `avoidTest.fertigkeit`. `resistDifficulty` SHALL default to 12 (system default difficulty) when not explicitly set. For instant health changes, `damageType` SHALL be `"PROFAN"` (wounds) or `"STUMPF"` (Erschöpfung). A non-instant DOT change SHALL use an existing, non-healing configured damage type matching its wound or exhaustion target key, and newly authored exhaustion DOTs SHALL use `system.gesundheit.erschoepfung`.

A non-instant Pre-Effect MAY define optional `resistanceOutcomes.success` and `resistanceOutcomes.failure` payloads. An enabled payload SHALL contain replacement `changes`, `ilarisModifiers`, `marker`, and `condition` fields. A marker SHALL contain `enabled`, `id`, and `label`; new enabled marker authoring SHALL require its stable id and German label, while legacy enabled markers without them remain valid.

#### Scenario: Instant pre-effect resolves damage via existing pipeline

- **WHEN** a pre-effect has `instant: true`
- **THEN** all changes MUST target `system.gesundheit.wunden` or `system.gesundheit.erschoepfungen` (instant is only for direct damage); the damage SHALL be resolved via `_applyDamageDirectly(targetActor, damage, damageType, false, speaker)` — the same pipeline used by weapon attacks, including WS threshold calculation, PROFAN/STUMPF handling, and LEP system support

#### Scenario: Non-instant pre-effect creates one ActiveEffect with all changes

- **WHEN** a pre-effect has `instant: false` with one or more changes
- **THEN** a single IlarisActiveEffect SHALL be created on the target containing ALL changes (including stat/skill changes that cannot be instant), with `system.ilarisTiming.durationType: "ownerTurns"`

#### Scenario: Per-change amplification flag controls Mächtige Magie

- **WHEN** a change within `changes` has `amplifiedByMaechtigeMagie: true` and the caster has Mächtige Magie/Liturgie active with QS > 0
- **THEN** that change's `maechtigBonus` SHALL be appended to its `value` once per QS before evaluation via `foundry.dice.Roll` (e.g., QS=2, value="2W6", maechtigBonus="+10" → evaluates "2W6+10+10"); `maechtigBonus` without a leading sign SHALL be prefixed with `+` automatically; any formula pattern works (dice, flat, mixed); other changes are unaffected

#### Scenario: No amplification when flag is false

- **WHEN** a change has `amplifiedByMaechtigeMagie: false`
- **THEN** its `value` SHALL be used as-is regardless of Mächtige Magie

#### Scenario: Omitted talent remains a skill-only resistance check

- **WHEN** an existing pre-effect has avoidTest.fertigkeit but omits avoidTest.talent
- **THEN** the pre-effect SHALL remain valid and the resistance dialog SHALL open without a preselected talent

#### Scenario: Legacy Pre-Effect omits resistance outcomes

- **WHEN** an existing Pre-Effect has no `resistanceOutcomes` object
- **THEN** it SHALL remain valid without source migration
- **AND** the system SHALL retain its current root-result and `diminishedOnly` behavior

#### Scenario: Authored DOT keeps a valid key and type pair

- **WHEN** a non-instant DOT Pre-Effect is materialized from an [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source into an [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
- **THEN** its health target key and damage type SHALL remain paired for the same health pool
- **AND** a mismatched, unavailable, or healing type SHALL fail visibly before the effect is created

#### Scenario: Saved plural exhaustion DOT remains readable

- **WHEN** a saved Pre-Effect uses `system.gesundheit.erschoepfungen` with a matching exhaustion-targeting type
- **THEN** materialization SHALL preserve the legacy data for valid ticking without rewriting the source Item
