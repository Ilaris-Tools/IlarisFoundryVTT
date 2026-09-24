## Context

RS is calculated from worn armor and contributes to the derived Wundschwelle
and damage resolution. It is not a safe persisted `system.abgeleitete.rs` path.
_Armatrutz_ must temporarily contribute `+1 RS` for four minutes, increasing by
one for each two Mächtige-Magie QS, without rewriting a character's equipment.

## Goals / Non-Goals

**Goals:** add a semantic temporary protection contribution before existing
derived calculations, preserve normal armor data, support duration and QS
scaling, and make the effect observable in normal damage results.

**Non-Goals:** edits to armor Items, permanent character-sheet changes, a new
body-location system, or the hit-zone-only Körperschild variant.

## Decisions

### Contribute to effective RS, never to a derived storage path

Active Effects declare a narrow semantic `armorProtection` contribution. During
Actor preparation the system combines worn-armor RS with active semantic
contributions, then runs the existing WS\*/damage calculation from that effective
value. The effect does not persist a calculated number on the Actor and cannot
drift when armor is equipped, removed, or recalculated.

### Keep source scaling declarative

Armatrutz source data declares the four-minute duration, base `+1`, and
Mächtige-Magie rate of one extra RS per two QS. The generic resolver materializes
the final contribution at cast time, so source packs do not require a
spell-specific calculation path.

### Preserve ordinary stacking rules visibly

All active semantic contributions are combined in one documented preparation
step. Tests will establish the intended additive stacking behavior and ensure
expiry immediately removes only its own contribution. No mutation of equipped
Items means dispelling or deletion has a simple, local lifecycle.

## API Surface

- [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  holds duration and the semantic contribution.
- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  preparation calculates effective RS and downstream derived values.
- The existing shared damage resolver consumes the prepared protection/WS\*
  result rather than receiving a special Armatrutz branch.
- `foundry.utils.deepClone` protects the spell's source-derived effect object
  before embedding it on a target.

## Testing Strategy

- Unit-test base and multiple QS levels, normal armor plus Armatrutz, two
  contributions, and each expiry/deletion order.
- Assert the resulting derived WS\* and actual wound/damage threshold changes,
  not only the stored Active Effect flags.
- Verify that modifying/removing an armor Item while the effect exists is
  recalculated correctly.
- Add an E2E target selection, cast, observed protection, and expiry/removal
  scenario in the local world.

## Risks / Trade-offs

The semantic path adds one preparation concern but avoids corrupting source
armor data. Limiting this proposal to whole-Actor RS is deliberate; a location-
specific effect would need an explicit hit-zone boundary and separate tests.

## Migration Plan

No migration is required. Existing Actors have no semantic contributions and
derive identical values. Rollback deletes the contribution resolver and source
data; equipment remains untouched. Repack edited compendium data before E2E.

## Open Questions

None. Körperschild is explicitly outside this proposal rather than an implicit
partial implementation.
