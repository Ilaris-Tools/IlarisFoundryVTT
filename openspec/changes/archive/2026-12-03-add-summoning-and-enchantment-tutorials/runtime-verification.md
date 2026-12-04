# Runtime verification

## Editor and illustration evidence

- `summoning-and-enchantment-authoring.spec.ts` passed against Foundry v14 in the isolated E2E world on port 30152. It created editable copies, opened the actual editor cards, checked the expected field values and deleted the copies. All three PNGs came from this run.
- The first attempt exposed the missing `summonItem.enabled` flag in Ardare's source. The UI showed a generic Pre-Effect card even though the summon worked. The explicit flag made the configured weapon and 16-phase duration visible on a new imported copy.
- The outcome captures are from the verified isolated E2E-035 Feuerdschinn picker and summoned Actor, E2E-034 Ardare companion main-hand case, and the Bannschwert E2E-049 evidence in `2026-11-03-expose-item-enchantment-authoring`. The current editor captures were inspected against their matching instructions.

## Packed journal acceptance

- Expected order is overview, seven exercises, resistance reference and creature reference. The latter shows both the authoring card and the picker. The exercise outcomes and configuration settings have separate illustrations.
- `PackAndRestart` rebuilt the isolated system packs before the reader and Ardare regression tests. No user world documents were changed.
- Both final Playwright cases passed. The journal test opened all seven exercises and the reference pages and verified 34 loaded local images with alt text. The creature reference capture showed the authoring card and picker in the expected order. E2E-034 verified that the adjusted Ardare source still creates Armalion and its linked duration marker in the target inventory.
- The 52-case supported spell source suite, generator consistency check and strict OpenSpec validation passed.
