## ADDED Requirements

### Requirement: Every audited spell and liturgy source has a reviewed beta disposition

The system's coverage ledger SHALL identify every non-Zaubertrick [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) in the `zauberspruche-und-rituale` and `liturgien-und-mirakel` compendium sources by pack and stable `_id`. Every in-scope row SHALL record the reviewed rule, supported effect, manual remainder, source state, and validation evidence. The 75 entries classified as requiring new runtime logic SHALL be marked excluded and their source JSON SHALL remain unchanged. A change in classification from the 13 October 2026 feasibility audit for an in-scope entry SHALL include a rule and runtime justification. An entry SHALL NOT be marked complete solely because it was classified as feasible.

#### Scenario: Full source inventory is reconciled

- **WHEN** the two compendium `_source/` directories are inspected after the data pass
- **THEN** every non-Zaubertrick source Item SHALL have exactly one ledger row
- **AND** no ledger row SHALL refer to a missing or duplicate pack/ID
- **AND** the 75 excluded runtime-dependent source files SHALL remain unchanged

#### Scenario: A preliminary feasibility judgment changes

- **WHEN** full source wording or current runtime behavior disproves a preliminary ledger treatment
- **THEN** the reviewed treatment SHALL be updated with the exact rule and runtime evidence
- **AND** the source SHALL NOT receive an unsupported approximation merely to preserve the initial category count

### Requirement: Fully representable sources author their complete current-beta rule effect

Every ledger entry reviewed as `complete` SHALL author existing `system.preEffects`, `system.zone`, or both on its [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source as needed to deliver its full mechanical rule through the existing [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), selected Item, summon, or zone path. The authored data SHALL preserve the source's target kind, duration, resistance, and Mächtige scaling where applicable. Equal-looking variants SHALL be reviewed independently.

#### Scenario: An unconfigured complete candidate is cast

- **WHEN** a reviewed complete source such as _Attributo (Tiergeist)_ or _Rondras wundersame Rüstung_ succeeds against its selected target
- **THEN** its authored effect SHALL produce the rule's numeric outcome using the existing target and lifetime behavior
- **AND** no material rule clause SHALL be represented only by a misleading marker

#### Scenario: A source has a selected owned Item target

- **WHEN** a reviewed Item enchantment such as _Waffenweihe_ succeeds on a selected owned Item
- **THEN** the effect SHALL use the existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) target and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) path
- **AND** it SHALL NOT apply a global Actor bonus to unrelated Items

### Requirement: Partially representable sources expose only supported behavior

A `bounded-partial` source SHALL author only effects already expressible by the beta. The ledger and a concise German `Automatisierung:` paragraph appended to the source [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) `system.text` SHALL name every material omitted rule and its manual handling while preserving the original rule wording. A single direct-damage effect SHALL NOT stand in for periodic damage; a global modifier SHALL NOT stand in for a conditional one; a marker SHALL NOT claim to enforce an action restriction. The existing Item and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) flow SHALL remain the delivery path for supported target effects.

#### Scenario: A mixed mechanical source is reviewed

- **WHEN** the source has one supported numeric clause and one unsupported conditional or timed clause
- **THEN** only the supported clause SHALL be automated
- **AND** the manual clause SHALL be visible in the source's `system.text` `Automatisierung:` paragraph and ledger

#### Scenario: No safe numeric slice exists

- **WHEN** a partial source's numerical effect cannot be scoped correctly with the current beta
- **THEN** it SHALL receive only an appropriate visible marker, or remain deferred with evidence if even a marker would misrepresent the rule

### Requirement: Narrative targets and areas receive truthful visible markers

Each reviewed narrative source with a persistent selected [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) target SHALL create a marker-only [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) on that Actor. An object-only source SHALL NOT claim an owned [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) marker where the current Item-target processor has no supported change or modifier to materialize; the ledger SHALL record it as manual. A narrative source with a persistent area SHALL use the existing [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) zone path when the rules describe an actual area; zone data SHALL NOT be inferred from casting range or descriptive radius alone. If the source's target is not selectable as a supported document, the ledger SHALL record the limitation and the source SHALL remain manual rather than placing a false marker. Marker-free or hint-only narrative sources SHALL remain without a persistent effect unless an item-level review establishes a rule-bearing target or area.

#### Scenario: Narrative effect has one chosen target

- **WHEN** a source such as _Bannbaladin_ succeeds on one selected Actor
- **THEN** that Actor SHALL receive a visible spell-named marker for the authored duration
- **AND** no numeric modifier or Zone SHALL be created solely from narrative wording

#### Scenario: Narrative effect is an area

- **WHEN** a reviewed persistent narrative area source succeeds and the user places its area
- **THEN** a visible [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) marker SHALL represent that area for the authored duration
- **AND** the marker SHALL not enforce behavior that the rules leave to the table

#### Scenario: Purely narrative source needs no marker

- **WHEN** a reviewed source such as _Rahjas geheiligter Wein_ has no rule-bearing target or persistent area
- **THEN** it SHALL remain without a Pre-Effect or Zone marker

### Requirement: Existing authored sources are preserved unless an evidenced gap is found

The reviewed `verify-existing` sources SHALL retain correct current behavior. Their [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source data SHALL change only for a documented, currently supportable rule gap; missing runtime behavior SHALL be recorded as manual or deferred. Existing source-data and E2E regression expectations SHALL be preserved unless the source rule or specification proves them incorrect.

#### Scenario: Existing source already matches the rule

- **WHEN** an authored source's Pre-Effect or Zone is correct for the current beta
- **THEN** its payload SHALL remain unchanged and the ledger SHALL reference validation evidence

#### Scenario: Existing source omits unsupported behavior

- **WHEN** an authored source has a remaining rule that needs new runtime logic
- **THEN** that behavior SHALL remain explicitly deferred rather than being simulated with an unrelated current effect
