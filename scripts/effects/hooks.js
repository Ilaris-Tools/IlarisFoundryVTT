/**
 * Effects feature hooks.
 * Consolidates Active Effect duration management and DOT effect handling.
 */

import './combat-turn-hooks.js'
import { registerSummonedItemEnding } from './combat-turn-hooks.js'
import { registerItemBindingLifecycle } from './pre-effects/item-target-effects.js'
import {
    registerResistHandler,
    registerResistResolutionListener,
} from './pre-effects/resist-handler.js'
import { registerOpposedEscapeHandler } from './opposed-escape.js'
import { registerStatusConditionLifecycle } from './status-conditions.js'
import { registerNachbrennenEffect } from './nachbrennen-effect.js'
import { registerConcentrationLifecycle } from './concentration-lifecycle.js'
import { registerZoneLifecycleHooks } from '../combat/zones/zone-lifecycle.js'
import { registerZoneAdministrationHooks } from '../combat/zones/zone-administration-hooks.js'
import { registerZoneInspectionHooks } from '../combat/zones/zone-inspection.js'
import { registerZoneCircleOutlineHooks } from '../combat/zones/zone-circle-outline.js'
import {
    registerSummonDominationResolutionListener,
    releaseSummonedCreatureBoundResource,
} from './pre-effects/summoned-creatures.js'
import {
    cleanupSpellSphereActor,
    registerSpellSphereDetonation,
} from './pre-effects/spell-spheres.js'

// A completed token deletion needs no persistent marker: the released
// TokenDocument stays available to this hook while its Actor reservation is
// returned. Register at module load so the lifecycle is available to the
// first world document operation.
Hooks.on('deleteToken', async (tokenDocument) => {
    try {
        await releaseSummonedCreatureBoundResource(tokenDocument)
        await cleanupSpellSphereActor(tokenDocument)
    } catch (error) {
        console.error('Ilaris | Failed to clean up a summoned Token resource:', error)
    }
})

Hooks.once('init', () => {
    registerSummonedItemEnding()
    registerItemBindingLifecycle()
    registerResistHandler()
    registerResistResolutionListener()
    registerOpposedEscapeHandler()
    registerStatusConditionLifecycle()
    registerNachbrennenEffect()
    registerConcentrationLifecycle()
    registerZoneLifecycleHooks()
    registerZoneAdministrationHooks()
    registerZoneInspectionHooks()
    registerZoneCircleOutlineHooks()
    registerSummonDominationResolutionListener()
    registerSpellSphereDetonation()
})
