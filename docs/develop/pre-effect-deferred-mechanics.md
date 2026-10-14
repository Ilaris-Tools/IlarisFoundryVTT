# Deferred pre-effect mechanics

This note records spell and liturgy effects that are intentionally outside the current `preEffects` scope. It is a design boundary, not an implementation plan. For the current spell-family comparison and beta limits, see [pre-effect-family-audit.md](pre-effect-family-audit.md).

## Reviewed numeric coverage

`Tanz der Schwerter`, both `Adlerauge Luchsenohr` variants, `Innere Ruhe`, `Mondsilberzunge`, `Rahjas Wohlgefallen`, both `Psychostabilis` variants, and `Tanz des Ungehorsams` are not deferred: their complete numeric modifiers are represented in the active inventory. The remaining special modifications, target rules, and non-numeric outcomes on those Items remain manual unless separately documented.

## Marker effects such as `handlungsunfähig`

Several effects need a timed, recognizable state marker without necessarily changing an actor value. This is particularly relevant for `handlungsunfähig`.

Pre-Effects now support a stable marker id and German display label. A marker-only result creates a timed ActiveEffect even with no numeric changes and is visibly named `<Marker> — <Zauber>`. Its structured Ilaris provenance retains the source Item, caster, component, application, resistance outcome, and exact casting skill. Markers remain visible and queryable without claiming that the system automatically enforces every table rule attached to them.

## Outcome-specific resistance effects

Pre-Effects now support optional explicit success and failure payloads. `Fluch des Gewürms` and `Krabbelnder Schrecken` use them: failure marks the target as handlungsunfähig, while success applies a timed global `-4` modifier. `Hexengalle` uses the same marker model after a failed Zähigkeit resistance. Existing `diminishedOnly` source data remains supported for legacy effects.

## Other deferred mechanics

The model now supports persistent and crossing-triggered Zones, non-round geometry, radial spell-sphere damage, target-category filters, owner-turn repetition, and configured elemental side effects. That does **not** imply automatic Token blocking, autonomous sphere movement, hard barriers, arbitrary contact rules, resource drains, or generic next-roll-only consumption. `Falkenauge Meisterschuss` and `Neun Streiche in einem` are the narrow charged-weapon-attack exception: their `armedCombat` payload consumes one charge for every matching attack and adds damage only on a confirmed hit.

## Deferred entries and rationale

- **Ignisphaero, Aquasphaero, Archosphaero, Frigisphaero, Humosphaero, and Orcanosphaero** have authored, concentrated spell-sphere profiles with their own elemental damage types. Deliberate detonation, natural duration-end detonation, and concentration-loss detonation use the shared runtime. Controlled movement, loss of Blickkontakt, and _Vorgegebene Bewegung_ remain manual for beta.
- **Auge des Limbus, Mahlstrom, and Sumpfstrudel** require a persistent area that makes distance-adjusted counter-rolls and moves targets before applying a centre outcome.
- **Kulminatio Kugelblitz** needs a delayed projectile that advances each Initiativephase before it can hit.
- **Windhose** is a moving, persistent contact zone with repeated damage, knockback, and a concentration requirement.
- **Igniplano Flächenbrand** now has an instant FEUER damage area with Mächtige scaling. Environmental ignition, fire spread, and consequences beyond the initial damage remain manual. **Lodernder Zorn** was reviewed and deferred: its source fire, distance-based die loss, environmental damage, and spread cannot be represented faithfully by the current Actor damage and owned-Item effect paths.
- **Fluch der Verwirrung** now has a visible area marker. Its MR 16 counter-check and the resulting penalty remain manual because the current area resistance handler does not accept MR as its counter-check attribute. **Große Verwirrung** now applies the reviewed KL/IN penalties and a target marker; concentration loss remains manual. **Melodie der Verwirrung** was reviewed and deferred: its movement and continuing musical performance cannot be represented by the current zone lifecycle.
- The 32 **Mirakel** apply to the next relevant roll only; the current timed ActiveEffect model cannot consume an effect after that one roll. This is a shared runtime gap, also relevant to `Aufpeitschender Klang`.
- **Zerschmetternder Bannstrahl** is one of the 75 excluded runtime-dependent sources. Its Astralenergie drain and targeting need a separate design; the generic target-category filter alone does not implement the liturgy.

These entries remain in the compendium. A family name or shared geometry does not by itself prove that every rule effect is automated; see the family audit for the current split between authored base effects, planned data work, and manual beta rules.
