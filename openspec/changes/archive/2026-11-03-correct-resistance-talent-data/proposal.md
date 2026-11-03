## Why

Four shipped spell resistance checks store `Willenskraft` or `Zähigkeit` as a skill even though both are talents of `Selbstbeherrschung`. The runtime resolves the skill field literally, so these checks cannot select the intended skill/talent pair reliably.

## What Changes

- **Modifies existing data:** Configure `Selbstbeherrschung` as `avoidTest.fertigkeit` and the corresponding talent as `avoidTest.talent` in Fluch des Gewürms, Krabbelnder Schrecken, Hexengalle, and Tlalucs Odem Pestgestank.
- Audit every explicitly enabled spell/liturgy resistance configuration against configured skill/talent compendiums and preserve the correct Aeolitus attribute check.
- Communicate that owned copies in worlds need a spell update/reimport; do not silently overwrite user-customized spells.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `supported-spell-pre-effects`: Correct shipped resistance skill/talent pairs.

## Impact

Four `_source/` files and source-data tests change; the runtime resolver should be reused. Foundry APIs touched: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), and [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html). Hook events: none added or changed. Check `foundry.utils` collection helpers before adding any audit utility.

## Testing Impact

Unit scenarios: source-data membership for all enabled checks; correct `Selbstbeherrschung`/talent pair; retain Aeolitus. Correct the existing `supported-spell-data.spec.js` assertion because it encodes the bad field. E2E: extend a shipped-spell resistance case such as `e2e-044` or `e2e-026` to verify the selected talent and actual outcome, including a creature missing that skill. World: `ilaris-e2e-world-v14363-r1`, GM/source pack and player defender; use existing compendium-import helpers. Run `npm run pack-all` before E2E.

## Proposal Self-Review

Decision: **PASS**. Scope is C08's four malformed shipped checks; the delta specifies exact skill/talent pairs and preserves Aeolitus. Item/Actor/Compendium API evidence is linked; no Hooks change. The wrong existing test assertion is identified for justified correction, with shipped-data E2E coverage. Pack rebuild and owned-copy reimport are required; world backup is rollback. UI ordering is not applicable because the existing resistance editor already has separate skill and talent controls.
