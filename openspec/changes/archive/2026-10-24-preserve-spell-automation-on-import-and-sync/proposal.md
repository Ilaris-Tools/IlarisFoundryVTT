## Why

The actor-sheet compendium update omits the beta automation fields of spells, liturgies, and invocations. An XML rule refresh can also replace Foundry-authored automation notes and actor-local defaults. Both paths need explicit field ownership so the published compendium configuration reaches characters without being erased by a later XML import.

## What Changes

- Modify existing behavior: the actor update button compares and copies all compendium-owned supernatural rule and automation fields, including nested values and arrays, while preserving character-local skill selection, `pw`, and `gruppe`.
- Modify existing behavior: the XML rule updater updates only XML-owned fields on existing supernatural entries. It retains Foundry-authored automation fields, Active Effects, and the `Automatisierung:` suffix of the description while refreshing the XML rule text.
- Match actor items to same-type compendium entries; prefer their recorded compendium source when present, and update an actor item at most once per click.
- Update user documentation and manual beta checks for the corrected workflows. No compendium `_source/` changes or data migration are required.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `actor-sheets`: Embedded supernatural items synchronize compendium-owned automation and rule fields through the sheet update action.
- `importer`: XML rule refresh preserves Foundry-owned automation while changing only XML-owned fields on existing supernatural compendium items.

## Impact

- `scripts/actors/sheets/actor.js` and a shared supernatural field policy/helper; `scripts/importer/xml_rule_importer/utils/compendium-updater.js`.
- Foundry v14 APIs: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) embedded Item updates, [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) updates, [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) document reads, and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) retention. No new Hook event is used. Check `foundry.utils.deepClone` and `foundry.utils.isObjectEqual` in the [v14 utility API](https://foundryvtt.com/api/v14/modules/foundry.utils.html) before using them.
- Existing compendium documents and embedded character items are updated in place; user-authored variants with the same name must not be selected merely because another pack contains that name.

## Testing Impact

- New unit cases: missing or changed automation fields trigger actor sync; arrays and nested fields compare by value; actor-local values stay intact; XML refresh preserves automation and notes while changing XML-owned rules; creation remains an XML conversion.
- Existing unit cases: check any importer and actor-sheet expectations affected by the field policy; retain unrelated coverage.
- New E2E cases: click the actor update action on a disposable actor item copied from a system compendium and verify automation restored; run XML rule refresh against a disposable pack and verify preserved automation.
- Existing E2E cases: regression-check actor sheet sync and XML import where covered. One GM in the local beta test world is sufficient; create and clean up test actor/pack data deterministically. Shared world helpers may be reused from `e2e/shared/`.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to supernatural update paths and documentation; `actor-sheets` and `importer` requirements are affected. Foundry Actor/Item/Compendium/ActiveEffect APIs are identified above; exact helper signatures require verification in design and implementation. Unit and E2E impacts are specified. No migration is needed because sync repairs existing actor items and XML refresh retains existing compendium configuration; rollback is reverting the code change or restoring a backup of any manually updated pack. UI ordering is not applicable: the existing button and dialog remain in place. Note: same-name cross-pack provenance requires verification against available item flags before coding.
