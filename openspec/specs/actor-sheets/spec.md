## Purpose

Actor sheets (Held, Kreatur, NSC) with AppV2 architecture and TypeDataModel-backed data models.

## Requirements

### Requirement: Held (Hero) sheet

The system SHALL provide a Held actor sheet (AppV2 via `HandlebarsApplicationMixin(ActorSheetV2)`) with tabs for attributes, skills, combat, inventory, talents, supernatural abilities, effects, notes, and biography.

#### Scenario: Sheet renders with all tabs

- **WHEN** a Held actor sheet is opened
- **THEN** all configured tabs SHALL render with their respective Handlebars templates and data

#### Scenario: Attribute changes update derived values

- **WHEN** a base attribute (e.g., Körperkraft) is modified
- **THEN** derived values (e.g., attack, defense, HP) SHALL be recalculated

#### Scenario: WS change triggers HP recalculation

- **WHEN** Willenskraft (WS) is modified
- **THEN** the actor's HP total SHALL be recalculated

### Requirement: Kreatur (Creature) sheet

The system SHALL provide a Kreatur actor sheet (AppV2) with creature-specific fields and a simplified tab structure compared to Held.

#### Scenario: Creature sheet renders creature-specific data

- **WHEN** a Kreatur actor sheet is opened
- **THEN** it SHALL display creature-specific fields such as size category, type, and simplified stats

### Requirement: NSC (NPC) sheet

The system SHALL provide an NSC actor sheet (AppV2) for non-player characters with a simplified view.

#### Scenario: NPC sheet renders with NPC context

- **WHEN** an NSC actor sheet is opened
- **THEN** it SHALL display appropriate NPC fields and tabs

### Requirement: Actor data models

Each actor type SHALL have a TypeDataModel registered in `scripts/core/model-data/type-data-models.js` with `static defineSchema()` defining all data fields.

#### Scenario: Held data model defines attributes

- **WHEN** a Held actor is created
- **THEN** its data model SHALL include `system.attribute` (8 base attributes), `system.abgeleitete` (derived values), `system.gesundheit` (health), and `system.energie` (energy pools)

#### Scenario: Kreatur data model extends shared template

- **WHEN** a Kreatur actor is created
- **THEN** its data model SHALL share common templates (gesundheit, energie) with Held but with creature-specific fields

### Requirement: Held effect rows display remaining duration and armed charges

The Held Effekte tab SHALL render every applied effect as its own row in a single list and SHALL display the authoritative remaining duration and, for armed effects, `Ladungen: <remaining>`. Owner-turn effects use `system.ilarisTiming.remaining`; other timed effects use the prepared native duration. Each row SHALL expose the effect name, its lifetime kind, the remaining duration, armed charges and its origin in separate columns, and SHALL keep the sheet's `data-action` contract used by [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html) action handlers (`data-action` together with `data-itemid` and `data-itemclass="effect"`).

#### Scenario: Timed owner-turn effect shows its remaining duration

- **WHEN** an applied [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) has `system.ilarisTiming.durationType` equal to `ownerTurns`
- **THEN** its row SHALL show the remaining initiative phases taken from `system.ilarisTiming.remaining`

#### Scenario: Armed effect shows its charges

- **WHEN** an applied effect has a remaining charge count in `system.ilarisArmedCombat.remainingCharges`
- **THEN** its row SHALL show `Ladungen: <remaining>`

#### Scenario: Permanent effect shows no duration text

- **WHEN** an applied effect has neither a remaining duration nor armed charges
- **THEN** its row SHALL NOT contain any duration text

#### Scenario: Vorteil-sourced effect offers no delete action

- **WHEN** an applied effect has `flags.ilaris.sourceType` equal to `vorteil`
- **THEN** the row SHALL NOT render a delete control for that effect
- **AND** the row SHALL render a non-interactive lock indicator whose tooltip states that the effect is inherited from a Vorteil

#### Scenario: Escape action stays available

- **WHEN** an applied effect has `system.ilarisEnding.type` equal to `opposedEscape`
- **THEN** the row SHALL offer the Befreiungsprobe control carrying `data-action="escapeEffect"` and the effect id

#### Scenario: Row actions dispatch to the existing handlers

- **WHEN** a row action for editing or deleting an effect is activated
- **THEN** it SHALL carry `data-action`, `data-itemid` and `data-itemclass="effect"` so the existing sheet handlers resolve it without a signature change

#### Scenario: Columns remain readable at the default Held sheet width

- **WHEN** the Effekte tab displays applied effects at the default Held sheet width
- **THEN** the name, lifetime badge, duration, charges, origin and actions SHALL remain inside their respective columns without overlapping adjacent content
- **AND** long effect names SHALL wrap within the name column instead of covering the lifetime badge

### Requirement: Effect rows distinguish permanent from temporary effects

The Held Effekte tab SHALL classify each applied effect from its counters, not from its origin. An effect SHALL be presented as permanent exactly when it has neither a remaining duration nor armed charges; every other effect SHALL be presented as temporary. Temporary rows SHALL be listed before permanent rows, and the incoming `actor.appliedEffects` order SHALL be preserved within each group.

#### Scenario: Timed effect is temporary and sorts first

- **WHEN** an applied [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) has a remaining duration
- **THEN** its row SHALL be marked as temporary
- **AND** it SHALL be listed before every permanent row

#### Scenario: Charge-only effect is temporary

- **WHEN** an applied effect has armed charges but no remaining duration
- **THEN** its row SHALL be marked as temporary

#### Scenario: Passive effect without a Vorteil origin is permanent

- **WHEN** an applied effect has no remaining duration and no armed charges and its `flags.ilaris.sourceType` is not `vorteil`
- **THEN** its row SHALL be marked as permanent

#### Scenario: Relative order within a group is preserved

- **WHEN** two effects of the same lifetime kind are applied in a known order
- **THEN** their rows SHALL keep that relative order

### Requirement: Held Effekte tab filters rows by lifetime kind, origin and name

The Held Effekte tab SHALL provide a filter bar with segmented lifetime controls (`Alle`, `Temporär`, `Dauerhaft`), an origin selector and a free-text search over the effect name and origin label. The initial filter state SHALL show every effect. The filter state SHALL NOT be persisted to the Actor or to any effect document. Whenever the active filter hides rows, the tab SHALL state how many rows are hidden.

#### Scenario: Default view lists every effect

- **WHEN** the Effekte tab is opened before any filter interaction
- **THEN** every applied [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL be listed
- **AND** the lifetime control `Alle` SHALL be active

#### Scenario: Filtering to temporary hides permanent rows

- **WHEN** the lifetime control `Temporär` is activated
- **THEN** only temporary rows SHALL remain visible
- **AND** the tab SHALL state how many permanent rows are hidden

#### Scenario: Lifetime controls show counts from the unfiltered set

- **WHEN** a lifetime filter is active
- **THEN** each lifetime control SHALL show how many effects of that kind exist in the unfiltered set

#### Scenario: Search narrows the list by name or origin

- **WHEN** a substring of an effect name or of an origin label is entered into the search field
- **THEN** only rows whose name or origin label contains that substring SHALL remain visible, ignoring letter case

#### Scenario: Reset restores the default view

- **WHEN** the reset control is activated while a filter is active
- **THEN** the filter state SHALL return to the default
- **AND** every row SHALL be visible again

#### Scenario: Filtering does not change stored data

- **WHEN** any filter or search interaction occurs
- **THEN** no update SHALL be written to the Actor or to its effects

### Requirement: Supernatural compendium synchronization

The actor sheet synchronization action SHALL compare and update compendium-owned rule and automation fields of embedded spells, liturgies, and invocations using [Actor.updateEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html). It SHALL preserve actor-local selected skill, `pw`, and `gruppe` on existing embedded Items.

#### Scenario: Restore automation from compendium

- **WHEN** an embedded spell, liturgy, or invocation differs from its unique matching compendium Item in `preEffects`, `zone`, `spellModifications`, `spellModificationGroups`, `magicResistance`, `ballistic`, or `requiresConcentration`
- **THEN** the action SHALL update the changed compendium-owned fields, including empty arrays or null values, while keeping actor-local fields unchanged

#### Scenario: Structurally equal automation

- **WHEN** nested automation values in the actor and compendium Items have equal content but different object references
- **THEN** the action SHALL not report or write a spurious update

#### Scenario: Ambiguous source name

- **WHEN** multiple compendium Items have the same name and type and the actor Item has no usable recorded source
- **THEN** the action SHALL not select a source or update that actor Item silently

#### Scenario: Recorded compendium source

- **WHEN** the actor Item has a usable recorded source and another pack contains an Item with the same name
- **THEN** the action SHALL use the recorded source and update the actor Item no more than once

## Data Model

### Held/NSC Actor (`held`, `nsc` types)

| Field                               | Type        | Description                              |
| ----------------------------------- | ----------- | ---------------------------------------- |
| `system.attribute.mut`              | NumberField | Mut (Courage)                            |
| `system.attribute.klugheit`         | NumberField | Klugheit (Intelligence)                  |
| `system.attribute.intuition`        | NumberField | Intuition                                |
| `system.attribute.charisma`         | NumberField | Charisma                                 |
| `system.attribute.fingerfertigkeit` | NumberField | Fingerfertigkeit (Dexterity)             |
| `system.attribute.gewandtheit`      | NumberField | Gewandtheit (Agility)                    |
| `system.attribute.konstitution`     | NumberField | Konstitution (Constitution)              |
| `system.attribute.koerperkraft`     | NumberField | Körperkraft (Strength)                   |
| `system.abgeleitete.*`              | Various     | Derived combat values (AT, VT, FK, etc.) |
| `system.gesundheit.wunden`          | NumberField | Current wounds                           |
| `system.gesundheit.erschoepfungen`  | NumberField | Current exhaustion                       |
| `system.gesundheit.leP`             | NumberField | Current life points                      |
| `system.energie.astralenergie`      | NumberField | Current astral energy                    |
| `system.energie.karmaenergie`       | NumberField | Current karma energy                     |

### Kreatur Actor (`kreatur` type)

Inherits `gesundheit` and `energie` templates from Held, adds creature-specific fields for type, size, and simplified combat stats.

## Cross-References

- [active-effects](../active-effects/spec.md) — Effects applied to actors, attribute key autocomplete
- [weapons](../weapons/spec.md) — `actorModifiers` applied to wielder stats
- [item-sheets](../item-sheets/spec.md) — Item sheets embedded in actor sheet inventory tabs
