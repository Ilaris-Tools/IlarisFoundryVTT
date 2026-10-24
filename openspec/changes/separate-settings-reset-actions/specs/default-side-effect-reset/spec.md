## REMOVED Requirements

### Requirement: GM can confirm a scoped reset of built-in side effects

**Reason:** The combined **Standard-Nebeneffekte und Zuordnungen zurücksetzen** action and **Fehlende Standard-Nebeneffekte ergänzen** empty-binding repair do not match the separate reset-present and restore-missing operations agreed for each registry.

**Migration:** Remove the two old controls. Use **Standard-Nebeneffekte zurücksetzen** or **Fehlende Standard-Nebeneffekte wiederherstellen** for side-effect definitions, and the corresponding two Schadensarten actions for damage-type entries. The new damage-type confirmation explicitly warns about unresolved references rather than repairing the other registry.

### Requirement: Scoped reset preserves non-target data

**Reason:** Its preservation and mapping rules are coupled to the removed combined action.

**Migration:** Apply the independent preservation requirements in `configurable-side-effects` and `configurable-damage-types`. The global reset is governed separately by `settings` and intentionally replaces custom registry entries with defaults after confirmation and Save.
