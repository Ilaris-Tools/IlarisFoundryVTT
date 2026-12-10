## 1. Preview foundation

- [x] 1.1 Create a local HTML gallery in `docs/develop/actor-sheet-mockups/` with an entry page and German Held fixtures.
- [x] 1.2 Define scoped, semantic Ilaris component classes and portable CSS. Separate the preview shell and review controls from the stylesheet used by the sheet itself.
- [x] 1.3 Define light and dark values for the same semantic CSS properties and make both modes and representative sheet widths selectable in the gallery.

## 2. Sheet views

- [x] 2.1 Mock up the Held overview, combat, and Zauber & Liturgien views with the proposed order, visible primary actions, and separate detail and edit affordances.
- [x] 2.2 Show the complete proposed Held navigation and representative Fertigkeiten, Inventar, Effekte, and Charakter content. Include duration and charges, a long entry name, and a Held without supernatural abilities.

## 3. Browser review and handoff

- [x] 3.1 Open the gallery directly in a browser and review each view in both themes near 950 px and 600 px. Check wrapping, focus, active and disabled controls, expanded details, readable counters, and the order of common player tasks.
- [x] 3.2 Document how to open the gallery, representative states and widths reviewed, the reusable class names and stylesheet, and which Foundry-native controls and theme variables need to be mapped in a future integration.

Playwright opened the gallery from disk in Chromium and verified all seven views at 950 px and 600 px in both themes. The browser check also covered a 390 px viewport, both hero fixtures, filters, keyboard focus, and component CSS independence from the preview shell. See the [preview README](../../../docs/develop/actor-sheet-mockups/README.md) for the handoff.
