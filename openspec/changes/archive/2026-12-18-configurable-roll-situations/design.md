## Context

The static situation registry feeds the ActiveEffect editor and roll resolver. Skill dialogs use one selection, supernatural dialogs discover Vorteil-only controls, and weapon dialogs have special Bannschwert handling. The resolver already applies matching and stacking.

## Goals / Non-Goals

Provide a world-editable catalogue and shared multi-selection for relevant fixed-value probe, AT, VT and damage modifiers. Dynamic wound formulas, post-roll Precision and per-target hit tracking require separate work.

## Decisions

Persist catalogue definitions in world settings with stable immutable IDs, labels, optional categories, directed parents and exclusive groups. Seed existing IDs and groups; preserve unknown references and show them as repairable. Validate uniqueness, missing parents and cycles. Categories do not imply conditions. Reuse existing settings draft, reset and autocomplete patterns. Allow authorized users to create missing conditions from authoring, preserving unsaved effect edits. Changes become available to open dialogs without losing selection.

Discover candidate effects without filtering out their situation first, then apply all other resolver selectors. Include transferable and actor effects, direct attributes and skill/talent overlaps. Deduplicate by condition ID and show affected value and source names. Expand selected parents as a set, avoid applying a modifier twice, and delegate all numeric, dice and stacking calculation to the existing resolver. Show exclusive choices together and independent conditions as checkboxes. Retain active selections when talent or action changes if still relevant. Preserve Corpofesso hook payload and Bannschwert's current manual path without double application.

UI order: settings list and search precede create/edit controls; effect editor places situation selector beside the existing target/value controls. Roll dialogs show applicable situation controls before their result preview and execution buttons. Source contributions and suppression remain in the normal breakdown. AT, VT and TP use their respective context, and attack-to-damage handoff preserves selected conditions for the same attack.

Preserve the existing Bedächtig effect for every probe while waiting in a Rededuell. Its condition has no MU-only selector. Preserve explicit default IDs during migration. Rollback restores the catalogue setting and prior effect definitions from a snapshot. Deletion or reset cannot silently change existing modifier meaning.

## API Surface

Use Foundry [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), and [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html). Preserve the existing system hook. Check documented foundry.utils helpers and the community wiki before implementation.

## Testing Strategy

Test catalogue validation and implication with pure unit cases and existing resolver tests. Exercise real editing, multiple selection, source breakdown, preview and submitted roll using GM and player E2E clients. Preserve existing behavior tests for Corpofesso, Corpofrigo, Bannschwert, supernatural stacking and Kraftlinie. Update existing tests only when the UI contract changed, retaining equivalent assertions. Build an illustrated tutorial in the existing journal with real screenshots, numbered callouts and practical exercises, and verify images and labels in Foundry.

## Risks / Trade-offs

Reusing IDs avoids migration breakage. Overlapping parent and child selectors must not double count. Values displayed before a roll must respect supernatural stacking and distinguish dice formulas. Existing copies of changed compendium entries need explicit synchronization.
