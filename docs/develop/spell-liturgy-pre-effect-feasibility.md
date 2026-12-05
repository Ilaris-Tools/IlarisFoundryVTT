# Spell and liturgy pre-effect feasibility

**Reviewed:** 14 October 2026. **Scope:** 814 non-Zaubertrick sources from the spell and liturgy compendiums, including each variant as a distinct source. The [coverage ledger](../../openspec/changes/author-feasible-spell-liturgy-pre-effects/coverage-ledger.md) lists every name and stable pack/ID, the source rule assessment, the actual supported effect, the manual remainder, and the evidence for the reviewed decision. It supersedes the preliminary feasibility labels used to start this change.

Die [deutsche Beta-Liste](../pre-effect-beta.md) zeigt Spielern und Spielleitern den geprüften Stand. Für teilweise umgesetzte Wirkungen und reine Marker übernimmt sie den genauen `Automatisierung:`-Hinweis aus dem Item. Der geprüfte Stand umfasst 7 `complete`, 10 `verified-existing`, 282 `bounded-partial`, 93 `marker-only`, 71 `manual-only`, 269 `deferred-after-review`, 75 `excluded` und 7 `no-effect`. Gezählt werden einzelne Quell-Items, nicht unterschiedliche Zaubernamen; die Zahlen bedeuten keine Vollautomatisierung aller Einträge.

## Decision model

| Reviewed decision       | Meaning                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `complete`              | The full relevant mechanical effect can be represented with the current beta and has been authored.                                               |
| `bounded-partial`       | A supported numeric effect, target marker, or area marker is authored; the Item text names the remaining manual clauses under `Automatisierung:`. |
| `marker-only`           | A real selected target or area has a visible marker; the narrative or adjudication stays with the table.                                          |
| `verified-existing`     | Previously authored source data was checked against the rule and kept.                                                                            |
| `manual-only`           | The rule is instantaneous, object-only, or otherwise has no truthful persistent beta effect to author.                                            |
| `deferred-after-review` | Source review found that even the proposed marker would misrepresent the rule or needs a missing beta path.                                       |
| `no-effect`             | The source has no useful target/area effect in this beta.                                                                                         |
| `excluded`              | The core rule needs new runtime logic. These 75 source JSON files are outside the change and byte-for-byte pinned by the coverage test.           |

The baseline audit grouped 43 candidates as complete, 346 as partial, 251 as narrative/marker, 92 with existing data, seven as no-effect, and 75 as requiring new runtime logic. These were review queues, not claims of implementation. The reviewed decision in each ledger row is authoritative.

## Rule boundaries

A visible marker records a selected Actor or genuine persistent area. It does not enforce an action prohibition, change scene lighting, move a Token, or decide narrative consequences. A radius in a spell's range or target wording does not by itself make the spell a Zone. Instantaneous narrative outcomes generally need no timed marker. Marker-only Item targets cannot be represented safely through the present owned-Item target path and remain manual where applicable.

Numeric modifiers, healing, damage, owned-Item changes, summon selection, and static zones are used only where their current processor supports the stated rule. For partial entries, the original German rule text remains intact and a concise German `Automatisierung:` paragraph tells players and GMs exactly which clauses require manual handling. Source-specific conclusions and evidence live in the ledger; representative effect families are described in the [effect inventory](spell-liturgy-effect-inventory.md), and missing shared mechanisms in [deferred mechanics](pre-effect-deferred-mechanics.md).

Timed owner-turn effects and persistent Regions advance only during a Foundry Encounter. Outside an Encounter, the GM must determine and remove expired effects manually. A source's stated number of initiative phases does not imply an out-of-combat clock.

## Applying this coverage

Repack the changed `_source/` JSON and reimport compendium Items into a world to receive revised effects and notes. Review custom Hausregeln before replacing local Items. The project breaking-change dialog should announce the reimport and Hausregel check. This data pass makes no persistent schema migration.
