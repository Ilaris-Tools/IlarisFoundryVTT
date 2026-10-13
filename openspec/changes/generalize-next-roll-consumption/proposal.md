## Why

The current effect model can consume a charge after a matching weapon attack, but a timed bonus to the next relevant _skill, attribute, MR, spell, or attack roll_ stays active after that roll. This leaves all 32 Mirakel and spells such as Aufpeitschender Klang without their central rule, despite the roll modifiers themselves already existing.

## What Changes

- Add a declarative one-shot roll condition to Active Effects. The matching roll receives its modifier once; the effect is consumed only after that roll was actually made, whether it succeeded or failed. Preview, cancellation, and unrelated rolls do not consume it.
- Support selectors for roll kind, named skill, attribute, situation, and attack kind using the existing semantic modifier context. Keep the Falkenauge/Neun Streiche charged-attack behavior compatible.
- Author all 32 Mirakel as +4 bonuses to the next matching roll and author Aufpeitschender Klang for the next physical activity roll. Variable Mirakel choices must be selected at casting time, with a visible marker until consumption.
- Update documentation that still describes every next-roll effect as deferred. This is an additive capability that changes the runtime behavior of newly authored effects; it does not migrate or remove existing effects.

## Capabilities

### New Capabilities

- `consumable-roll-effects`: One-shot semantic roll modifiers and deterministic post-roll consumption across supported roll dialogs.

### Modified Capabilities

- `spell-pre-effect-quick-reference`: Document the new authoring shape and supported roll boundaries.
- `supported-spell-pre-effects`: Remove the blanket deferral of next-roll-only effects for the supported cases.

## Impact

- Source code: semantic modifier resolution, pre-effect materialization, skill/attribute, supernatural, and attack roll completion, plus any shared roll-consumption helper. Existing armed-attack tests remain regression coverage.
- Data: `_source/` entries for 32 Mirakel and Aufpeitschender Klang; pack rebuild required.
- Foundry VTT v14 API: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), including `Actor.updateEmbeddedDocuments`, `Actor.deleteEmbeddedDocuments`, and `ActiveEffect.update`. No new Foundry Hook event is required. Existing `Ilaris.preSkillRoll` and `Ilaris.postSkillRoll` system hooks remain in use. The design will check whether `foundry.utils.deepClone` or another documented helper is useful; no new dependency is planned.

## Testing Impact

- New unit tests: matching versus unrelated rolls, preview/cancel behavior, success and failure consumption, charge count, simultaneous effects, selector handling, spell/attack/skill boundaries, and all 32 Mirakel data mappings.
- Existing unit tests: preserve armed-attack consumption tests; update only a test whose intended expectation changes. No blanket snapshot refresh.
- E2E: cast a Mirakel in the local `ilaris-e2e-world-v14363-r1`, verify one matching roll receives +4 and removes its marker, while an unrelated roll leaves it intact. Repeat for Aufpeitschender Klang across skill and attack rolls. Use the lifecycle helper for pack/restart and existing world test fixtures; restore any modified Actor state.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES.** Scope is one-shot roll modifiers plus the two concrete data families; other spell classifications remain a separate documentation audit. Affected requirements are the new consumption contract and the two existing guidance specs. The Actor/Item/ActiveEffect API and embedded-document methods are documented in Foundry v14; existing Ilaris hooks are internal rather than Foundry events. Unit, data, and runtime testing are required. Existing effects need no migration; rollback is removal of the new data and handler. UI ordering applies to the two skill-choice Mirakel: the required skill choice belongs in the cast dialog's existing modification area, before the cast action; the physical situation remains in the skill dialog's existing situation control. The exact representation of user-selected Mirakel skill choices must be checked against the current dialog before implementation.
