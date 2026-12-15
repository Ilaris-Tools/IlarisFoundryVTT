## Context

Spell and maneuver sheets already provide an AI request, capability validation and explicit review workflow. Vorteile use transferred ActiveEffects and semantic Ilaris modifiers.

## Goals / Non-Goals

Support both unconditional and situational Vorteil effects with reviewable proposals. Rules requiring unsupported calculation are reported as manual, without inventing automation.

## Decisions

Reuse existing client-local AI settings, request transport and review UI. Adapt prompts and validation to the Vorteil data model and ordinary transferable effects. Include currently configured situation, skill and talent options, preserving meaningful labels and stable IDs. Support the present static catalogue when the configurable catalogue change is absent. Treat unknown or ambiguous conditions as unresolved, offer selection or creation through the authoring workflow and never silently create settings or attach an arbitrary ID. Clearly describe the text sent to the configured provider and preserve existing credential handling.

Place the generator control after the Vorteil description and before effects. The review shows automated components and their target, value, condition and source, then unsupported/manual text and selectable acceptance controls. Cancel, malformed responses, retry, repeated clicks and failed saves preserve existing effects. Accepted changes use the item's ActiveEffect lifecycle, remain editable and do not duplicate or overwrite existing effects without explicit user choice.

## API Surface

Use [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) and documented foundry.utils helpers. Check the v14 API and community wiki for existing helpers.

## Testing Strategy

Use validation unit tests and deterministic external API boundary mocks, with the real internal validation and editor. E2E covers GM authoring, review, rejection and acceptance, then a player roll showing the resulting source. Regress spell and maneuver generation. Add a discoverable German in-game journal tutorial with real screenshots, callouts and an exercise, explaining manual limitations and review.

## Risks / Trade-offs

AI interpretation can be incorrect, so review remains explicit. Runtime capability and catalogue validation determine what can be accepted. Preserve partial rules as visible manual guidance.
