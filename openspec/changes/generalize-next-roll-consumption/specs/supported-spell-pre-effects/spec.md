## ADDED Requirements

### Requirement: Next-roll compendium coverage uses the shared consumption path

The 32 Mirakel and Aufpeitschender Klang SHALL be authored in their compendium `_source/` [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) data using a common one-shot ActiveEffect payload, rather than one custom handler per spell. This coverage is additive to the earlier selected numeric spell inventory; its earlier deferral applied to that earlier selection and SHALL no longer be described as a current global limitation.

#### Scenario: Source audit after the change

- **WHEN** a contributor inspects the 32 Mirakel and Aufpeitschender Klang source Items
- **THEN** each SHALL declare a one-shot rule profile with the intended target, selector, and visible marker
- **AND** the deferred-mechanics documentation SHALL describe only unsupported cases as deferred
