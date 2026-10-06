import { prepareItemTargetEffects } from '../../effects/pre-effects/item-target-effects.js'

export class IlarisItem extends Item {
    applyIlarisItemEffects() {
        prepareItemTargetEffects(this)
    }
}
