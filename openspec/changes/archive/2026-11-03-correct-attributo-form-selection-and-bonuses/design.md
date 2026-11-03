## Context

Attributo's required form group starts empty. Each form currently stores a +2 main-attribute modifier and a +1 generic Probe modifier selected by the same attribute. The skill dialog supplies both `probe` and relevant attribute targets, so the components overlap; the global stacking policy then selects +2 or adds +3 rather than the intended +1 on related skill checks.

## Goals / Non-Goals

**Goals:** One visible default Attributo form, +2 only for a direct selected-attribute check, +1 for every skill whose base attributes include it, in either stacking mode.

**Non-Goals:** Change the general meaning of an unrestricted main-attribute modifier or auto-select forms for every required group.

## Decisions

1. Add optional `defaultFormId` to a structured form group; set Attributo's attribute group to `mu`. On opening a fresh dialog, select that form unless a user/session choice already exists. Validate that the ID belongs to the group. Alternative: select the first rendered radio; rejected because display order is not a rule datum and could change.
2. Add optional `selector.probeKind` (`attribut`, `fertigkeit`) to semantic modifiers. Pass the current roll kind from the existing dialog options into the resolver. Attributo's +2 uses `attribut`; its +1 uses `fertigkeit` plus the selected attribute. Existing modifiers without this selector retain prior matching semantics. Alternative: list every skill name in source data; rejected because custom skills and pack changes would be missed.
3. In the Item editor, derive a read-only preview of skills whose base-attribute metadata contains the selected attribute. The runtime uses the attribute selector, not this display list, so configured packs remain authoritative.

## API Surface

- Classes: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) form data, [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) `allApplicableEffects`, and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) semantic modifiers.
- Hooks: none added, listened to, or triggered explicitly.
- Utilities: reuse `foundry.utils.deepClone` for dialog-local form state and existing compendium index/collection helpers; check [community API guidance](https://foundryvtt.wiki/en/development/api) before adding utility code.

## Risks / Trade-offs

- New selector data requires schema and importer preservation. Invalid `defaultFormId` is ignored with a validation warning; it SHALL not cause an automatic arbitrary choice.
- Under the separate world-stacking proposal, eligible supernatural components compare globally. The two Attributo components no longer overlap by roll kind, so order of implementing the changes does not change Attributo's intended result.

## Migration Plan

Add the group default and probe-kind selectors in Attributo `_source` entries; pack and reimport/update owned Items for the new default and corrected bonuses. Old Items remain loadable with old behavior until updated. Rollback restores previous pack data and system version from backup.

## Testing Strategy

Pure tests cover group default validation, dialog selection preservation, and modifier matching by `probeKind`. E2E imports Attributo, confirms MU preselection, changes to another attribute, rolls direct attribute and related/unrelated skills in both world modes, and checks Mächtige scaling. Use `PackAndRestart` before E2E.
