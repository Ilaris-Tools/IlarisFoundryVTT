## Context

The General settings tab already presents a world-scoped `defaultRangedDodgeTalent` choice from configured compendiums, with GM-only editing and centralized settings/reset handling. Concentration disturbances instead search the affected Actor's prepared profane skills for the Willenskraft talent, with a legacy Willenskraft skill fallback. Missing data invokes a GM-entered Probenwert and the existing normal roll lifecycle. The completed but not yet synced `trigger-concentration-check-on-any-damage` delta is the baseline for this design.

## Goals / Non-Goals

**Goals:** Allow the GM to choose a concentration skill or a specific talent, retain standard Willenskraft by default, use the Actor's actual check data and preserve the manual fallback and concentration outcomes.

**Non-Goals:** Change damage, difficulty, interruption, other Willenskraft rolls, ranged dodge, source compendiums or actor data; infer a replacement when the chosen entry is missing.

## Decisions

1. Register a hidden world-scoped string setting with an empty default, include it in `DIALOG_EDITABLE_SETTINGS` and the existing General tab and reset flows. Present a clearly labeled default option and distinguish skill and talent choices; use the existing compendium-index/UUID approach from the ranged-dodge control. A UUID identifies the type and compendium entry without treating a localized display name as the persisted key. Show a saved but unavailable selection as unavailable rather than silently clearing it. The control is GM-editable and read-only or absent for players consistent with existing dialog conventions.
2. Offer profane skills and talents from the configured skill/talent compendiums, not just the current Actor's owned documents. For a selected talent, resolve its parent skill from the compendium document's `system.fertigkeit` and find the corresponding Actor skill and talent. For a selected skill, roll that skill without imposing an unrelated talent. Reuse existing profane-dialog behavior: an owned matching talent uses PWT; a valid but unowned talent uses the base skill PW, as in normal profane checks. If duplicate names, unsupported types or references cannot be resolved unambiguously, invoke the explicit fallback. An empty value is the explicit standard and retains the existing Willenskraft/legacy-skill lookup, not an unresolvable UUID.
3. Resolve the effective selection at each disturbance; pass the real skill/talent name and identity through the existing skill dialog, modifiers and `_concentrationDisturbanceContext`. Do not mutate stored concentration provenance or re-resolve a different selection when the roll concludes. All positive damage events, distinct event routing, wound-based difficulty 16 + 4 per wound, success/failure behavior and failure detonation remain as in the completed concentration change.
4. If the chosen compendium entry, matching parent skill, required Actor data or reference is missing, request a GM-entered Probenwert using the established authorized route, labeled with the selected name when available and a clear unavailable-selection label otherwise. Do not silently switch back to Willenskraft. Cancellation or no active GM keeps the current warning and leaves the check unresolved. Do not persist a zero or infer a skill value. The configured talent being unowned alone is not a missing-data condition if its parent skill exists.

## UI Acceptance

In **Allgemein**, place **Konzentrationsprobe** immediately after the alternative ranged-dodge control, within the same label/control row pattern. The visible hint explains that the default is Selbstbeherrschung (Willenskraft) and the GM provides a value if the configured entry cannot be used. Options identify skills versus talents and show names; the stored unavailable option remains visible. Reset-to-default removes the alternative. Players cannot edit this world setting. No new theme styling is required.

## API Surface

- [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) `register`, `get`, and `set` persist the world setting. [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) `getIndex` and `getDocument`, [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), and the existing UUID resolver identify choices. [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) provides actor data and its existing authorized update path.
- Existing Foundry `updateActor(actor, changes, options, userId)` and system `Ilaris.postSkillRoll` hooks remain in use; no new Hook is planned. Confirm the exact [Hook events](https://foundryvtt.com/api/v14/modules/hookEvents.html) signature and current system hook contract during implementation. Existing [DialogV2.input](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) handles GM input.
- No new `foundry.utils.*` helper is assumed. Review the [utilities API](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [community API guidance](https://foundryvtt.wiki/en/development/api); reuse existing settings and resolver helpers before adding code. The community index was unavailable as readable text during proposal review.

## Testing Strategy

- Extend `scripts/effects/_spec/concentration-lifecycle.spec.js` and settings-dialog tests with actual setting resolution and observable roll options, using boundary spies rather than mocks of internal modules. Cover standard, alternative skill, owned/unowned talent, missing UUID/parent/Actor skill, no GM and cancel. Preserve existing positive damage, separate event and cleanup regressions.
- Extend settings E2E with GM select/save/reload/reset and player permissions; extend E2E-051 in an isolated world with a configured skill and talent, an owned and unowned example, and the missing-entry manual fallback. Assert displayed choice, difficulty, roll value and actual success/failure effects. One player and one GM are needed for routing and permission checks; use existing fixtures and restore settings/documents.

## Risks / Trade-offs

- [Duplicate localized names or changed compendium entries] → persist document identity and require unambiguous Actor matching; otherwise explicit GM fallback.
- [A configuration is deleted after selection] → retain and display the stale value with a warning and allow correction; never silently change rules.
- [Settings or compendium data changes while a prompt is pending] → retain the resolved check identity and concentration context for that prompt.

## Migration Plan

Registering an empty world setting preserves Willenskraft in existing worlds; no actor/compendium migration is required. Rollback is code/template removal and leaves any stored setting unused. No automatic conversion of existing settings is needed.

## Open Questions

None. This proposal treats the requested alternative as allowing either a skill or a talent, matching normal profane rolls; it does not introduce attribute checks as an additional setting type.
