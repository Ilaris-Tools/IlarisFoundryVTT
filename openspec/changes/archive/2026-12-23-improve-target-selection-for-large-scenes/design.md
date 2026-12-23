## Context

`TargetSelectionDialog` renders the current scene's eligible tokens in a single unbounded list. It keeps a selected set, but currently reads selected rows from the DOM when confirming. Filtering rows without revising this contract would silently lose hidden selections. The current eligibility check excludes hidden token documents; it is not a general line-of-sight test.

## Goals / Non-Goals

**Goals:** Keep controls reachable on small screens; support name search, encounter and disposition filters, sorting, multi-selection and self-targeting; retain the existing target synchronization and eligibility.

**Non-Goals:** A new targeting system, automated combat participation, persisted filter preferences, changed single-target rules, a compendium migration, or a new line-of-sight policy.

## Decisions

1. Use a viewport-bounded AppV2 layout with a flexible, scrollable list and a persistent action footer. Search and filter controls precede the list, selected count remains visible, and selection and cancellation actions remain available. Native controls and labels support keyboard and screen-reader access. Merely resizing the whole Foundry window would still allow actions to scroll out of reach.
2. Show all existing eligible scene targets by default. Search token display names case-insensitively as the user types. Provide independent encounter and disposition filters and distance/name sorting; use stable tie-breaking. Combine active filters. Display an actionable no-results state. Preserve the existing self-target option independently of encounter/disposition; text search can temporarily hide it.
3. Treat Foundry's currently viewed combat tracker encounter as the encounter filter source, including a not-yet-started encounter and combatants without initiative. Match combatants by token in the current scene, not actor name or actor ID. If there is no suitable viewed encounter, disable the filter and explain why; do not silently select a different encounter. Respect Foundry visibility and do not expose hidden combatant membership to players. Filtering operates only on the existing eligible candidate set and does not expand token visibility.
4. Keep selected token identities and their target data in application state independent of rendered rows. Filtering, sorting or rerendering must not discard a selection; selection status includes filtered-out selections. Revalidate eligibility on confirmation so removed or newly hidden tokens are not targeted. A duplicate actor or name remains independently selectable per scene token. Apply Foundry target changes only when confirmed; cancellation retains existing behavior. Keep the existing Ilaris hook signatures and callback payload, including token, actor, actor-link, scene and distance information.

## API Surface

- [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) and its Handlebars mixin for rendering and application state.
- [CombatTracker.viewed](https://foundryvtt.com/api/v14/classes/foundry.applications.sidebar.tabs.CombatTracker.html) for the viewed encounter; [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) and [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html) for token membership and visibility. `game.combat` can fall back to an active combat before the tracker renders, so it is deliberately not used to select an arbitrary encounter.
- [Token](https://foundryvtt.com/api/v14/classes/foundry.canvas.placeables.Token.html) / [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) for the existing candidates, identities, target synchronization and disposition. Preserve existing distance calculation.
- Preserve system hooks `Ilaris.preTargetSelection` and `Ilaris.targetSelectionComplete`; check their actual call sites and argument order. No new Foundry hook is required.
- No particular `foundry.utils.*` helper is assumed; inspect the [community API guide](https://foundryvtt.wiki/en/development/api) and official API before adding helpers.

## Risks / Trade-offs

- [A hidden selection is unexpectedly lost] → Own selection state outside the rendered list, show its count and test filtering and confirmation.
- [A filter reveals a hidden token or hidden combatant] → Apply the existing candidate eligibility and Foundry visibility rules first; test player and GM independently.
- [Multiple encounters or identical actor IDs cause incorrect matches] → Use the viewed encounter and scene/token identity, not actor identity or an arbitrary active encounter.
- [An oversized dialog still hides buttons] → Verify actual viewport geometry and list scrolling at a small screen size in Foundry.

## Testing Strategy

Unit-test filtering, stable ordering, identity, selection retention and cancellation through observable behavior. Add deterministic E2E cases with enough test-created tokens to overflow, both GM and player clients, multiple scenes/encounters, hidden tokens, duplicate actors, self-target and no encounter. Verify action visibility, scroll and Foundry target synchronization. Run existing target-selection and combat regressions without weakening assertions.

## Migration Plan

No persisted data is added or migrated. Reverting the code and templates restores the old dialog; no data rollback is required.

## Open Questions

During implementation verify the exact v14 behavior for viewed encounters linked to other scenes and combatant visibility; an unsuitable encounter must never widen the candidate list or leak membership.
