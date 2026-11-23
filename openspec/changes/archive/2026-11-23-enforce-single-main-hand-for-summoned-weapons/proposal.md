## Why

Summoning a weapon currently clears `hauptwaffe` only on items of the same weapon type. A melee and ranged weapon can therefore both occupy the single main-hand slot, contrary to the normal weapon-selection behavior and FAQ.

## What Changes

- Make a successful summoned weapon occupy the single Actor main-weapon slot across melee and ranged types, using or extending the existing hand-selection behavior where feasible.
- Preserve independent summoned Items, markers, charge consumption and expiry: the newest summon becomes the main weapon; previous summons remain until their own lifecycle ends; expiry does not reactivate an earlier selection.
- Respect existing off-hand and two-handed rules, including any currently supported one-handed handling, without inventing new weapon rules.
- Prevent a failed summon from silently leaving the previous weapon selection damaged; handle relevant concurrent summons without losing the invariant.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `summoned-items`: Replace the same-type main-weapon rule with a shared main slot for both weapon types.

## Impact

Summoned Item creation, existing Actor weapon selection, and corresponding unit and E2E tests. Consult [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), embedded-document update APIs and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html); no new Hook is anticipated. No compendium source migration is assumed; existing double-selected Actors remain repairable through normal weapon selection.

## Testing Impact

Extend summoned-item and hand-selection regression tests for melee-to-ranged and ranged-to-melee summons, same-type recasts, relevant off-hand/two-handed behavior, failure rollback and expiry. Extend E2E-034 through real liturgy/weapon UI with owned fixtures, restoration of prior hand flags and independent markers/charges. Existing tests must not be weakened.

## Proposal Self-Review

**PASS_WITH_NOTES** — The change intentionally modifies an existing spec which previously required same-type clearing; lifecycle and charge requirements remain intact. Existing sheet selection and FAQ are the reference for off-hand behavior. Linked Foundry document APIs must be confirmed at apply time. Unit, E2E and failure cases are identified. No mass migration is planned; rollback is reverting the behavior and users can repair old hand flags manually. UI ordering is not applicable because the existing weapon lists and controls remain in place.
