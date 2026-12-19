## Context

The Held sheet currently opens on Fertigkeiten, reserves a fixed sidebar, and places spells and liturgies below supernatural skill management. The existing Held Effekte tab provides a useful model for duration, charges, origin, and effect actions. This preview targets the sheet registered for `held`.

## Goals and Scope

- Make the most common tasks for players using the Held sheet visible and easy to recognize in a static review.
- Produce portable Ilaris markup patterns and component CSS, with equal review coverage for light and dark themes.
- Limit this change to browser-openable HTML, CSS, local fixtures, and preview navigation or theme controls. The runtime sheet, data models, actions, and system settings are outside this change's scope.

## Decisions

### Layout and interaction hierarchy

| View                    | Order and example content                                                                                                                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Held overview           | Compact identity and current resources, tab navigation, equipped weapon rows, then active effects with remaining phases or charges. At compact widths, the action block precedes effects in a single column.                       |
| Held combat             | Current hand assignments first, then Nahkampfwaffen and Fernkampfwaffen with roll actions, combat values, and expandable details containing HW and NW buttons. Rüstung and Kampfstil follow.                                       |
| Held Zauber & Liturgien | Name search and type filters, then entries with name, cost, PW, and a visible action to cast. Expanded rows show preparation, range, duration, and rules text. Supernatural skills and traditions follow the casting list.         |
| Held secondary views    | Include Fertigkeiten, Inventar, Effekte, and Charakter in the preview navigation and show representative content. Demonstrate PW and PW(T), a visible effect search and duration or charge, and where attributes and notes belong. |

Use the same visible controls across views for rolling, opening details, and item actions. Native links, buttons, and disclosure elements should make the affordances clear without hover. Mockup actions may demonstrate local UI states using fixture data. The review should include an actor without supernatural abilities, long German names, and a temporary effect with a charge alongside a timed effect.

Each melee weapon has one row with AT, VT, and damage and one **Würfeln** entry to the existing melee dialog, which contains all three roll actions. The live combat tab also has quick rolls on the three individual values. Preserve those existing actions when integrating the layout. [Combat tab](../../../scripts/actors/templates/held/tabs/kampf.hbs) · [Melee dialog](../../../scripts/combat/dialogs/angriff.js)

The per-weapon HW and NW buttons represent the actor's shared main and off hand slots across melee and ranged weapons. In Kampf, the current assignments are visible above the weapon groups and as labeled badges on the weapon rows. Übersicht shows the distinct equipped weapons. Kampf shows the full set in separate melee and ranged groups, side by side at standard width and stacked at compact width. Reuse the actor's hand assignment logic during integration. [Equip helper](../../../scripts/actors/data/actor-weapon-utils.js)

The collapsed profane skill row shows the complete set of talents in two groups. Acquired talents use the existing direct talent roll and PW(T). Other associated talents remain available at PW through the existing skill dialog. The preview uses names from the default packs. The live sheet should share the dialog's association and ownership rules, including configured talent packs. Skill details add information about the skill itself. [Talent resolver](../../../scripts/dice/skill-dialog-options.js)

Tidy's play view informs the entry point, DSA5's sheet informs casting and probe row labels, and PF2e informs inline roll placement. The Ilaris view order follows its own play tasks. [Tidy 5e Sheets](https://github.com/kgar/foundry-vtt-tidy-5e-sheets#character-sheets) · [DSA5 character sheet](https://plushtoast.github.io/dsa5-foundryVTT-wiki/de/de-Charakterbogen/) · [PF2e actions](https://github.com/foundryvtt/pf2e/wiki/Making-a-PC#actions)

### Portable Ilaris CSS

- Scope the component stylesheet to an Ilaris-owned root, for example `.ilaris-actor-sheet`. Use component classes such as `.ilaris-actor-sheet__header`, `.ilaris-actor-sheet__resources`, and `.ilaris-actor-sheet__action-row` consistently across fixtures. Agree the final names during mockup review and record their roles in the preview README.
- Keep layout, typography, spacing, and interaction styles in the component stylesheet. Put the preview frame, width controls, and demonstration-only styles in a separate preview stylesheet. The component stylesheet should apply to a standalone sheet subtree without a preview wrapper or global resets.
- Assign semantic `--ilaris-actor-sheet-*` custom properties for surfaces, text, borders, accents, focus, selection, warnings, and disabled states. Define light and dark values at the sheet root and keep both themes on the same markup and component rules. Use a scope-local theme switch in the gallery so each view can be inspected in either theme. Include state cues beyond color and check visible keyboard focus in both themes.
- Use actual Ilaris classes even where Foundry will later supply its own class, action, or custom property. Document those integration points for a later Foundry mapping of the semantic variables and native controls.

## Risks and Trade-offs

- Live Foundry chrome, inherited styles, and module CSS can change rendering. Keep the portable rules sheet-scoped and document where native controls or theme variables should be mapped during integration.
- A sparse fixture can make a design appear more compact than it is in play. Include both short and dense examples and review near the current 950 px width and a compact 600 px width.
- Moving controls changes muscle memory. Review task paths from the first view and preserve familiar Ilaris names and distinctions, especially for profane talents, combat values, and effect status.

## API Surface

The preview calls no Foundry classes, hooks, or `foundry.utils.*` helpers. The existing live entry point is [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html). Use the [Foundry development wiki](https://foundryvtt.wiki/en/development/api) during the future integration to check native theming and utility conventions.

## Testing Strategy

Open the static gallery locally. Walk the player path from Übersicht to combat and spellcasting, and check where effect duration and charges appear. Check both themes and widths, keyboard focus, selected and disabled controls, expanded rows, long names, and empty states. Browser inspection suffices for static fixtures and theme controls in this phase. Existing Foundry E2E cases remain the regression baseline for a future runtime change.

## Migration and Rollback

The artifacts are local static documentation. They need no release migration. Removing the preview folder removes the mockups from the workspace.
