## Context

_Bannschwert_ enchants one already-owned weapon. The current armed-combat
pre-effect is deliberately transient and caster/next-attack scoped, so it
cannot accurately represent a sword that remains magical for a duration or
until the caster releases a ritual. The enchantment must follow the weapon Item
through ordinary combat without overwriting its base statistics.

## Goals / Non-Goals

**Goals:** select an eligible owned weapon, store inspectable enchantment
provenance on that Item, expose `magisch`, support temporary and release-ended
lifecycles, and apply `+2` only in an explicit banishment-versus-summoned
context.

**Non-Goals:** modifying the weapon's permanent source data, converting every
attack into a magic attack globally, replacing armed-combat charges, or
inventing a generic item-crafting system.

## Decisions

### Bind the effect to one embedded weapon Item

The cast uses the existing Item-selection interaction filtered to weapons owned
by the target/caster as the spell requires. It adds an `ilaris` enchantment
payload with application id, source spell UUID, caster provenance, calculated
bonus, `magisch` flag, and lifecycle metadata to the selected embedded Item.
The Item's native data remains unchanged, and deleting the payload cleanly
returns it to its prior behavior.

### Keep temporary and persistent lifecycles explicit

Temporary Bannschwert data uses the normal duration lifecycle. The permanent
form has no artificial expiry but exposes an owner-authorized release control
which removes exactly the matching application id. Recasting or dispelling must
not remove an unrelated enchantment from the same Item.

### Consume metadata at the correct combat boundary

Weapon and combat consumers read the enchantment when determining whether an
attack is magical and whether the special `+2` applies. The bonus is gated by a
structured "banishment of summoned entity" context, not by the mere presence of
a creature target. During implementation the existing resolver must be audited;
if it has no structured context, a small explicit context field is preferable to
heuristics based on names or Actor types.

### Keep source scaling declarative

The spell source declares the duration/range scaling and bonus parameters. The
pre-effect materializes a complete item payload at cast time, so combat does not
need to inspect spell source or repeat a Mächtige-Magie calculation.

### UI acceptance contract

The concrete selection surface is the left column of the existing
`UebernatuerlichDialog`. A weapon-enchantment selector is rendered after the
existing armed-combat inputs and before creature-summoning selectors. It is
shown only when an effective pre-effect requires a weapon, lists only the
caster's embedded melee and ranged weapons, and is required before the cast
can resolve. Existing spell-modification, target-selection, and manoeuvre
sections retain their relative order.

The concrete lifecycle surface is the existing melee or ranged weapon Item
sheet. An `Aktive Verzauberungen` section is rendered after the weapon's
properties and before `Eigene Mod.`. It lists the source, magic classification,
bonus, and lifecycle. A persistent entry has a `Bindung lösen` control only
for an authorized owner; temporary entries display their remaining duration
but have no release control. The implementation must not add a new global
weapons-list column or change the existing attack-dialog layout beyond the
explicit banishment control below.

The combat boundary receives one opt-in checkbox, `Bannung beschworener
Wesenheit`, in the attack dialog's existing pre-manoeuvre controls. It is
unchecked by default, makes no inference from the target, and is the sole
condition under which a weapon enchantment may add its banishment bonus.

## API Surface

- [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html)
  is the persistent owner of an enchantment on an existing weapon.
- [Actor embedded-document APIs](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  update the selected Item and remove only matching lifecycle data.
- Existing weapon/combat resolution consumes prepared Item metadata before a
  roll is built, preserving normal dialog and chat ordering.
- `foundry.utils.deepClone` isolates source-derived payloads from compendium
  objects before updating an embedded Item.

## Testing Strategy

- Unit-test eligible selection, wrong/foreign Item rejection, payload
  provenance, and preservation of original weapon fields.
- Test temporary expiry, persistent release, recast, and dispel behavior with
  two independently enchanted Items.
- Test `magisch` classification and prove that the `+2` appears only with the
  explicit summoned-entity banishment context.
- Add an E2E flow selecting a weapon, inspecting its active enchantment,
  performing the relevant combat/banishment roll, and releasing the effect.

## Risks / Trade-offs

Item-bound state is more involved than a caster effect but accurately survives
multiple attacks and makes provenance visible. The special bonus is the main
risk: applying it without a structured context would be a silent rules error,
so the proposal refuses a heuristic fallback.

## Migration Plan

No migration is required because the payload is additive and this feature is
unreleased. Repack the spell source before E2E. Rollback removes only
`ilaris` enchantment payloads introduced by the feature; base weapon Items and
the legacy armed-combat effect are preserved.

## Open Questions

The exact existing resolver for a "Bannung beschworener Wesen" must be confirmed
during implementation. Its absence is an implementation discovery task, not
permission to broaden the `+2` to ordinary attacks.
