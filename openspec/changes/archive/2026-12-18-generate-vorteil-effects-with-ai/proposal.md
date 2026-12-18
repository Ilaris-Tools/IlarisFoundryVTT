## Why

Authors can request AI proposals for spells and maneuvers but must create Vorteil effects manually, including situational modifiers.

## What Changes

- Offer AI-assisted proposals for transferable Vorteil ActiveEffects using existing request, capability and review infrastructure.
- Let authors inspect supported effects, individual selections and explicit manual or unsupported rules before accepting. Keep existing effects unless the author explicitly chooses an action.
- Supply configured situation and skill catalogues and validate proposed references. Integrate with configurable-roll-situations when available while supporting the existing catalogue independently.
- Add an illustrated in-game tutorial and a disposable manual test protocol.

## Capabilities

### New Capabilities

- `ai-vorteil-effect-authoring`: Reviewable AI proposals for Vorteil effects.

### Modified Capabilities

None.

## Impact

Affects Vorteil sheet, AI request, prompt, review and validation, ActiveEffect documents, and tutorial journal. Foundry v14 APIs include [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), and [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html). No new hooks are planned. Confirm foundry.utils helpers during implementation. The feature is additive.

## Testing Impact

Unit-test valid and malformed responses, unsupported rules, configured catalogues, review, accept, cancel, preservation of existing effects and failure paths. Regress existing spell and maneuver AI tests. Add a deterministic GM browser test using a mocked external API response and a player roll verification in an isolated test world. Reuse existing AI and Foundry fixtures.

## Proposal Self-Review

PASS. Scope covers Vorteil authoring and illustrated tutorial, with independent operation before the situation catalogue change and integration afterwards. API evidence is linked above. Tests cover validation and preservation; migration requires no destructive replacement and rollback preserves existing effects. UI order and review behavior are defined in design.
