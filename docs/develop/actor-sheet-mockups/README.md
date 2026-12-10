# Held sheet mockups

Open [index.html](index.html) directly in a modern browser. Choose a sample hero, light or dark, and a standard (950 px) or compact (600 px) sheet. The seven sheet links switch between views. The action buttons acknowledge the selected workflow in the gallery, and all values are illustrative fixtures. The portraits come from the [pre-effect showcase](../../../showcase/pre-effect-beta-story/assets/).

## What to review

- **Übersicht and Kampf** show attack, defense, and damage on the melee weapon row. Its shared **Würfeln** button represents the existing melee dialog for all three rolls. The combat view also demonstrates equipment details and editing.
- **Hand selection** uses HW and NW toggles in each weapon's details. The current loadout appears under **In der Hand** in Kampf and as labeled badges on the relevant weapon rows. Mira starts with a Kurzschwert and Holzschild. Leomar starts with the two-handed Langbogen. Übersicht shows the distinct equipped weapons for the selected hero, while the Kampf lists show the full set.
- **Gesundheit** combines wounds and exhaustion in one track. The inline plus and minus buttons update the breakdown, total restrictions, and mock penalty immediately. Switch heroes to review a starting state without exhaustion. The preview checkbox controls the portrait ring independently of the health track and its text.
- **AsP, KaP, and GuP** use the same row template: editable current pool / calculated maximum / bound points. Each row has a disclosure for manual bound and purchased points. Mira's sample data shows all three pools together for comparison. The demo recalculates capacity on confirmation and keeps the current pool at or below it.
- **Zauber & Liturgien** demonstrates search, type filters, a spell row, a liturgy row, and expanded rules. Switch to Leomar to see the empty view and a header with profane resources only.
- **Fertigkeiten** shows all associated talents from the default profane talent packs on the collapsed skill rows. Acquired talents are grouped and retain their quick-roll control. The ordinary skill-roll action is the entry point to the existing talent selection dialog for all associated talents.
- **Inventar, Effekte, and Charakter** show representative entries. Filter effects and find the attributes and notes.
- **Item images** sit beside the written names for weapons, skills and talents, and supernatural entries. The sample skills and spells use the artwork referenced by their compendium items. The example weapons use distinct fixture images because their compendium entries use the same bag icon.

The browser review exercised all seven views in both themes at 950 and 600 pixels, plus a 390-pixel viewport. It covered theme and fixture switching, keyboard focus, collapsed and expanded details, disabled controls, search and filters, effect counters, and horizontal overflow. It also checked that the dark sheet retained its styling after removing the preview stylesheet.

## CSS handoff

Use [actor-sheet.css](actor-sheet.css) and the component markup inside `.ilaris-actor-sheet` as the starting point for the Handlebars parts. [preview.css](preview.css) and [preview.js](preview.js) belong to the standalone gallery.

| Class                                                                 | Role                                              |
| --------------------------------------------------------------------- | ------------------------------------------------- |
| `.ilaris-actor-sheet`                                                 | Theme scope and container sizing                  |
| `.ilaris-actor-sheet__health`, `__health-track`, `__health-control`   | Combined health summary and direct controls       |
| `.ilaris-actor-sheet__header`, `__identity`, `__resources`            | Actor identity and current resources              |
| `.ilaris-actor-sheet__nav`, `__tab`, `__view`                         | Navigation and the active content region          |
| `.ilaris-actor-sheet__split`, `__section`, `__section-header`         | Responsive columns and grouped content            |
| `.ilaris-actor-sheet__action-row`, `__entry`, `__button`, `__details` | Roll or cast controls and expandable item details |
| `.ilaris-actor-sheet__entry--with-icon`, `__item-icon`                | Item thumbnail beside the written entry name      |
| `.ilaris-actor-sheet__facts`, `__badge`, `__filters`, `__field`       | Values, duration or charges, and list filtering   |

Use the full `.ilaris-actor-sheet` prefix for the abbreviated class suffixes above. CSS custom properties with the `--ilaris-actor-sheet-*` prefix cover surfaces, foregrounds, borders, accent, focus, selection, warning, and disabled states. The mockup sets `data-ilaris-theme` on the sheet root so the same markup works in both themes. The Foundry integration should map these properties to verified native theme variables and apply theme selection from the enclosing Foundry application.

Map the preview's links and buttons to the system's existing tab groups, roll handlers, item actions, and effect controls when moving the markup into Handlebars. Check native button and field styles, the application frame, scrolling, focus restoration, and both themes in the deployed Foundry version. [Foundry v14 ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html)

The melee weapon's dice action uses `angriff_diag` and the weapon item ID. It opens the existing melee dialog with attack, defense, and damage. Preserve the current quick rolls on the AT, VT, and damage values when adapting the live combat tab. [Held combat template](../../../scripts/actors/templates/held/tabs/kampf.hbs) · [Roll dispatch](../../../scripts/dice/wuerfel.js) · [Melee dialog](../../../scripts/combat/dialogs/angriff.js)

The per-weapon HW and NW buttons represent the existing `toggleItem` actions for `hauptwaffe` and `nebenwaffe`. In the runtime integration, use the existing hand update logic so selection conflicts and two-handed wielding are resolved by the actor's current rules. A two-handed bow appears as one overview row even though its item occupies both hands. [Held hand actions](../../../scripts/actors/sheets/held.js) · [Equip helper](../../../scripts/actors/data/actor-weapon-utils.js)

For the live skill list, derive coverage and acquisition state from the same associations used by the regular skill dialog, including the world's configured talent packs. Use one row group for acquired talents with PW(T) and another for the remaining talents with PW. The existing skill dice action opens the dialog for either group and owned talent quick rolls remain available through `profan_talent`. [Talent resolver](../../../scripts/dice/skill-dialog-options.js) · [Skill dialog](../../../scripts/skills/dialogs/fertigkeit.js)

The fixture uses the default wound penalty thresholds. The live health block should read the prepared health values and penalty from the actor so that world settings and ignored wound penalties are reflected in the sheet. The sheet root exposes the portrait ring through `data-ilaris-portrait-health` and its color through `data-health-severity`. The checkbox demonstrates a per-view presentation choice in the gallery.

Use one Handlebars partial for the three live energy rows. The markup in `#preview-energy-pool` is the handoff for that partial. Populate it with the actor's `getEnergyState` values and paths for each supported pool. Show rows for the actor's applicable energies. Item-linked bindings remain managed by the associated enchantment.

Use the displayed Item's `img` for the live thumbnail, including custom images on embedded items. Render it beside the name with empty alternative text. The name and its text actions carry the accessible labels.

The weapon fixture artwork is licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Lorc created [Pocket bow](https://game-icons.net/1x1/lorc/pocket-bow.html), [Broadsword](https://game-icons.net/1x1/lorc/broadsword.html), [Plain dagger](https://game-icons.net/1x1/lorc/plain-dagger.html), [Thrown knife](https://game-icons.net/1x1/lorc/thrown-knife.html), and [Thrown spear](https://game-icons.net/1x1/lorc/thrown-spear.html). Delapouite created [Wood club](https://game-icons.net/1x1/delapouite/wood-club.html) and sbed created [Shield](https://game-icons.net/1x1/sbed/shield.html).
