## Why

The generated armed-combat summary currently appears on unrelated ActiveEffects, and a ranged attack preview can disagree with the actual roll by omitting a consumed armed bonus. The Pre-Effect accordion also places its open/close control before the effect name, making the title harder to scan.

## What Changes

- Show the armed-combat summary on an ActiveEffect only when its armed-combat payload contains meaningful armed-effect data.
- Include the resolved armed attack bonus as a separate, labeled contribution in the ranged attack preview and its total.
- Place the Pre-Effect accordion disclosure control after the effect name while preserving keyboard access and wrapping.
- Preserve existing armed bonus application and charge consumption behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `armed-combat-effects`: Clarify when the ActiveEffect summary is shown and make the armed bonus visible in ranged attack preview.
- `combat`: Require the ranged preview to reflect the bonus used by the roll.
- `pre-effect-item-sheet-base`: Clarify the Pre-Effect title and disclosure control order.

## Impact

Affected code includes `scripts/effects/ilaris-effect-config.js`, `scripts/effects/templates/ilaris-modifiers-tab.hbs`, `scripts/combat/dialogs/fernkampf-angriff.js`, and the Pre-Effect card template and styles. No compendium data or persisted schema changes are required.

Foundry API surface: `ActiveEffectConfig` (via the system's existing `IlarisActiveEffectConfig` subclass) is involved: [ActiveEffectConfig v14](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html). The isolated E2E fixture creates and removes its test-owned effect through [Actor v14 embedded-document APIs](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html). No Hooks or `foundry.utils.*` helpers are added or changed. This modifies existing behavior and presentation; it is not purely additive.

## Testing Impact

- Unit tests: add coverage that an empty default armed payload produces no summary and meaningful armed payloads do; add ranged summary coverage for an armed +4 contribution and an accurate total.
- Existing unit tests: update `scripts/combat/_spec/fernkampf_angriff.spec.js` as needed.
- E2E: extend E2E-033 to make a Tiergeist Falkenauge ranged attack and assert that the visible preview shows the separate +4 armed contribution, the computed total matches the roll, and exactly one charge is consumed. Check the generated ActiveEffect summary in that case; add a visible check for an unrelated effect without the armed section if the existing fixture supports it.
- Environment: use the existing E2E-033 world fixtures and player-visible dialog flow; no new shared helper or second player is needed for preview presentation. Do not run browser E2E against the user's active world.

## Proposal Self-Review

**Decision: PASS**

- **Scope:** The proposal covers the three reported presentation mismatches and preserves the already implemented attack and charge lifecycle.
- **Affected requirements:** It changes the `armed-combat-effects`, `combat`, and `pre-effect-item-sheet-base` user-visible requirements; corresponding delta scenarios are included.
- **API evidence:** The only Foundry class involved is the existing `ActiveEffectConfig` subclass; no Hook, Foundry utility, or new API call is introduced. The v14 API reference is linked above.
- **Testing impact:** Unit coverage targets payload recognition and ranged preview arithmetic; E2E-033 checks the visible preview and charge consumption.
- **Migration / rollback:** No stored data or schema changes; reverting code and template changes restores the prior behavior without migration.
- **UI ordering:** The Pre-Effekt title precedes the open/close control; the control remains keyboard accessible and the title, disclosure, and summary chips remain readable when wrapping.
