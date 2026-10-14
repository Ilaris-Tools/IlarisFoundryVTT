# Spell and liturgy effect inventory

This inventory highlights representative compendium effects with authored `system.preEffects` or `system.zone` data. The [item-level coverage ledger](../../openspec/changes/author-feasible-spell-liturgy-pre-effects/coverage-ledger.md) is the exhaustive review of all 814 spell and liturgy sources. A listed effect may cover only part of its rule text; the Item's German `Automatisierung:` paragraph and the ledger name what remains manual.

## Structured direct damage

- **Aquafaxius** — `4W6` WASSER damage
- **Archofaxius** — `4W6` ERZ damage
- **Frigifaxius** — `4W6` EIS damage
- **Fulminictus Donnerkeil** — `2W6` TRUE_DAMAGE; Mächtige Magie `+4`
- **Hexengalle** — `2W6` TRUE_DAMAGE; Mächtige Magie `+1W6`; failed Zähigkeit resistance applies the timed `Handlungsunfähig — Hexengalle` marker
- **Humofaxius** — `4W6` HUMUS damage
- **Ignifaxius Flammenstrahl** — `4W6` FEUER damage
- **Orcanofaxius** — `4W6` LUFT damage
- **Pandämonium** — persistent passive Zone: `2W6` PROFAN DOT at the affected actor's turn end; Mächtige Magie `+1W6`; `+4 Schritt` radius per QS; GE 16 movement resistance and _Unheilig_ source filter. Failed movement still needs GM adjudication.
- **Seelenfeuer** — `2W6` TRUE_DAMAGE; Mächtige Magie `+4`; one-time approximation only
- **Igniplano Flächenbrand** — an instant four-step FEUER damage area with Mächtige scaling; the fire spread and environmental consequences remain manual
- **Tlalucs Odem Pestgestank** — `2W6` TRUE_DAMAGE; Mächtige Magie `+1W6`; separate timed global `-4` after failed Zähigkeit resistance
- **Wand aus Flammen** — persistent rectangular Zone, length `4+2/QS` and height `3+1/QS`; crossing causes `4W6` SP (`+2W6` per Mächtige-Magie QS). Entering is the beta interpretation of „Annähern“ and requests KO 12, with Nachbrennen on failure. No automatic Token blockade.
- **Zorn der Elemente** — `2W6` PROFAN damage

## Structured simple buffs and debuffs

- **Axxeleratus Blitzgeschwind** — GS `+4`, AT/VT `+2`, and Mächtige Magie GS `+2`
- **Axxeleratus Blitzgeschwind (Tiergeist)** — same effect as Axxeleratus Blitzgeschwind
- **Fluch des Gewürms** and **Krabbelnder Schrecken** — failed Willenskraft resistance applies the timed `Handlungsunfähig` marker; successful resistance applies a timed global `-4` modifier. Both results retain the source spell and concrete casting skill in their effect provenance.
- **Plumbumbarum schwerer Arm** — timed Nahkampf modifier `-4`; Mächtige Magie `-2`
- **Tanz der Schwerter** — 16 Initiativephasen; GS `+4`, AT/VT `+2`; Mächtige Liturgie GS `+2`
- **Adlerauge Luchsenohr** and **Adlerauge Luchsenohr (Tiergeist)** — 64 Initiativephasen; Sinnenschärfe/Wachsamkeit `+4`; Mächtige Magie `+2`
- **Innere Ruhe** — 7,680 Initiativephasen; Selbstbeherrschung `+4`; Mächtige Liturgie `+2`
- **Mondsilberzunge** — 960 Initiativephasen; Überreden `+4`; Mächtige Liturgie `+2`
- **Rahjas Wohlgefallen** — 960 Initiativephasen; Menschenkenntnis/Betören `+4`; Mächtige Liturgie `+2`
- **Psychostabilis** and **Psychostabilis (Tiergeist)** — 960 Initiativephasen; MR `+4`; Mächtige Magie `+2`
- **Tanz des Ungehorsams** — 23,040 Initiativephasen; MR `+4`; Mächtige Magie `+2`

## Structured persistent zones and spell spheres

- **Gletscherwand** — persistent rectangular Zone, length `4+2/QS` and height `3+1/QS`; entering requests KO 12, with Erfrieren on failure. Hardness `16+8/QS` and movement enforcement stay manual.
- **Orkanwand** — persistent rectangular Zone, length `4+2/QS` and height `8+4/QS`; entering requests KK 16, with Zurückstoßen on failure. Each eligible traversal directly adds `2+QS` exhaustion points. The GM handles physical displacement.
- **Wasserwand** — persistent rectangular Zone, length `4+2/QS` and height `3+1/QS`; only initial entry requests KO 16 and can create a neutral failure marker. The KO 16 exit attempts every two initiative phases and their one exhaustion point per attempt remain manual. An ordinary exit does not trigger them.
- **Wand aus Erz** — persistent rectangular Zone, length `4+2/QS` and height `3+1/QS`, used as a position and duration marker. Hardness `32+16/QS`, climbing at 20 over eight actions, and movement enforcement remain manual.
- **Wand aus Dornen** — persistent rectangular Zone, length `4+2/QS` and height `3+1/QS`; existing GE-16 traversal check, neutral failure marker, and movement-triggered `2W6` TP remain. Hardness, regeneration, prolonged entrapment, and four-phase exit timing remain manual.
- **Schutzkreis gegen Daimonide, Dämonen, Elementare und Untote** — four persistent Zone markers with a `system.kreaturentyp` filter. Beschwörungsschwierigkeit, actual entry prohibition, and the _Bannkreis_ modification stay manual for beta.
- **Ignisphaero, Aquasphaero, Archosphaero, Frigisphaero, Humosphaero, and Orcanosphaero** — caster-owned spell spheres with their respective FEUER, WASSER, ERZ, EIS, HUMUS, and LUFT damage types. They detonate on deliberate activation, natural duration expiry, or concentration loss; damage decreases with distance and configured elemental side effects apply. Controlled movement, Blickkontakt loss, and _Vorgegebene Bewegung_ remain manual.

- **Aeolitus Windgebraus** — instant 16-step, 45-degree caster cone. Each non-caster target receives KK 16; a failed resistance applies the canonical `Position4` condition. **Langer Atem** changes this into a persistent cone for the caster's KO captured as Scene rounds and triggers on creation, entry, and round start; concentration remains a GM-managed early dismissal. **Sturm** additionally creates a traceable `Zurückgestoßen` marker and private manual-reposition instruction after a failed resistance. **Winde der anderen Art** is a narrative `-4` form.

- **Dunkelheit** — stationary 4-step circle for 64 Initiativephasen; applies a visible, marker-only Active Effect to non-caster occupants. It does not alter Foundry scene lighting or token vision. The moving _Begleiter_ variant remains manual.

## Healing (intentionally excluded from the damage list)

- **Balsam Salabunde** — `2W6+4` HEALING_WOUND
- **Geistheilung** — `2W6+4` HEALING_WOUND
- **Hexenspeichel** — `2W6+4` HEALING_WOUND
- **Lach dich gesund** — `2W6+4` HEALING_WOUND
- **Tiere besprechen** — `4W6+8` HEALING_WOUND

## Intentional approximation and deferral boundaries

_Seelenfeuer_ currently damages only the selected target once. Its free area shape, other humanoids, and repeated damage are manual. _Wand aus Flammen_ and _Pandämonium_ have authored persistent Zone behavior; their separate manual beta boundaries are listed above and in the [family audit](pre-effect-family-audit.md).

The current coverage pass also adds complete effects, bounded partial effects, and narrative markers beyond this selection. For example, _Brazoraghs Hieb_ changes the selected owned weapon's magical damage type and damage bonus, while its knockdown remains manual; _Fluch der Verwirrung_ creates only a visible area, while MR 16 and the penalty remain manual. _Große Verwirrung_ has numeric KL/IN penalties and a target marker, while concentration loss remains manual. The ledger records the supported slice of each source.

The following examples need new runtime logic and their `_source` JSON is outside this coverage change. The complete excluded set is identified by stable IDs in the ledger and pinned by `excluded-source-hashes.json`:

- Auge des Limbus, Kulminatio Kugelblitz, Mahlstrom, Sumpfstrudel, and Windhose
- Mirakel: CH, FF, GE, IN, KK, KL, KO, MR, and MU
- Zerschmetternder Bannstrahl
