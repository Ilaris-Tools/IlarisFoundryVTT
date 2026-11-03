## MODIFIED Requirements

### Requirement: World configures supernatural effect stacking

`registerIlarisGameSettings()` SHALL register the world-scoped `supernaturalEffectStacking` setting through [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), managed through IlarisSettingsDialog and named through central constants. It SHALL offer `ilaris` as default and `foundry` as alternative. Its German text SHALL explain that `ilaris` retains effects and compares matching supernatural components solely by the world policy, while `foundry` adds distinct effects and replaces earlier ActiveEffects from the same supernatural source on recast. Neither editor SHALL expose a second per-modifier stacking policy.

#### Scenario: Default follows the Ilaris rule

- **WHEN** a world has no saved stacking value
- **THEN** the resolver SHALL use Ilaris mode, including for effects with legacy local flags
- **AND** same-spell recast SHALL retain the existing effect document.

#### Scenario: GM selects Foundry behavior

- **WHEN** a GM saves `foundry`
- **THEN** subsequent resolution SHALL add distinct matching effects normally
- **AND** recasting a spell or liturgy SHALL replace all earlier ActiveEffects from the same supernatural source
- **AND** the setting SHALL persist with world scope.
