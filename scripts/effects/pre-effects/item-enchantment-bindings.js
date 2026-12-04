import { boundResourcePool, readBoundResourceCost } from './bound-resources.js'

const LEDGER = 'flags.ilaris.itemEnchantmentBindings'
export const BINDING_QUERY = 'Ilaris.itemEnchantmentBinding'
let queue

export function bindingWriter(caster) {
    return (
        game.users.activeGM ||
        game.users.getDesignatedUser(
            (user) => user.active && caster.testUserPermission(user, 'OWNER'),
        )
    )
}

export function requireBindingOwner(document, user) {
    if (!document?.testUserPermission(user, 'OWNER'))
        throw new Error('Für diese Bindung fehlt die Besitzberechtigung.')
}

export function serializeBinding(work) {
    queue ??= new foundry.utils.Semaphore(1)
    return queue.add(work)
}

export function requireBindingCaster(uuid) {
    const caster = uuid && fromUuidSync(uuid)
    if (!caster || caster.documentName !== 'Actor' || caster.inCompendium)
        throw new Error(
            `Der Zaubernde (${uuid}) ist nicht erreichbar. Bitte die Bindung mit der Spielleitung prüfen.`,
        )
    return caster
}

export function getItemBindings(item, effects) {
    const bindings = new Map()
    for (const effect of effects) {
        const flags = effect.flags?.ilaris
        const binding = flags?.boundResource
        // A copy of an enchanted Item or effect has no claim on the original reservation.
        if (
            !binding?.reservationId ||
            binding.targetItemUuid !== item.uuid ||
            !flags.itemEffectKind
        )
            continue
        bindings.set(binding.reservationId, binding)
    }
    return Array.from(bindings.values())
}

export function makeItemBinding(caster, item, config, applicationId) {
    if (!config?.enabled) return null
    const cost = readBoundResourceCost(config)
    if (!cost || !Number.isInteger(cost.amount))
        throw new Error(
            'Für die Bindung ist eine positive ganze Zahl in gAsP oder gKaP erforderlich.',
        )
    return {
        ...cost,
        applicationId,
        casterUuid: caster.uuid,
        casterName: caster.name,
        targetItemUuid: item.uuid,
        reservationId: foundry.utils.randomID(),
    }
}

/**
 * Build one Actor update per caster. Its receipt and the actual bound points
 * change together. Only the Actor's own receipt authorizes a subtraction.
 */
function getReceipt(binding) {
    return requireBindingCaster(binding.casterUuid).flags?.ilaris?.itemEnchantmentBindings?.[
        binding.reservationId
    ]
}

function bindingUpdates(removed, additions = []) {
    const changes = new Map()
    function changeFor(caster) {
        if (caster.type !== 'held')
            throw new Error(
                'Gebundene Energie wird nur für Helden unterstützt. Bitte manuell prüfen.',
            )
        if (bindingWriter(caster)?.id !== game.user.id)
            throw new Error(
                'Zum Ändern dieser Bindungen wird eine gemeinsame aktive Spielleitung benötigt.',
            )
        if (!changes.has(caster))
            changes.set(caster, { update: { _id: caster.id }, deltas: new Map() })
        return changes.get(caster)
    }
    function addDelta(change, binding, sign) {
        change.deltas.set(
            binding.resource,
            (change.deltas.get(binding.resource) || 0) + sign * binding.amount,
        )
    }
    for (const binding of removed) {
        const caster = requireBindingCaster(binding.casterUuid)
        const receipt = getReceipt(binding)
        if (!receipt) continue // A completed release can also arrive through multiple deletion hooks.
        if (
            receipt.targetItemUuid !== binding.targetItemUuid ||
            receipt.applicationId !== binding.applicationId
        )
            throw new Error(
                'Der Bindungsbeleg passt nicht zur Verzauberung. Bitte die Spielleitung hinzuziehen.',
            )
        const change = changeFor(caster)
        change.update[`${LEDGER}.${binding.reservationId}`] =
            new foundry.data.operators.ForcedDeletion()
        addDelta(change, receipt, -1)
    }
    for (const added of additions) {
        const change = changeFor(requireBindingCaster(added.casterUuid))
        change.update[`${LEDGER}.${added.reservationId}`] = added
        addDelta(change, added, 1)
    }
    const operations = []
    for (const [caster, { update, deltas }] of changes) {
        for (const [resource, delta] of deltas) {
            const pool = boundResourcePool(caster, resource)
            if (!Number.isFinite(pool.bound) || !Number.isFinite(pool.available))
                throw new Error(
                    'Beim Zaubernden fehlen die Werte für gebundene Energie. Bitte manuell prüfen.',
                )
            if (delta > 0 && delta > pool.available)
                throw new Error(
                    `Nicht genügend freie Kapazität für die Bindung (${resource === 'gasp' ? 'gAsP' : 'gKaP'}).`,
                )
            if (pool.bound + delta < 0)
                throw new Error(
                    'Die gebuchte Bindung übersteigt die gebundene Energie. Bitte den Beleg mit der Spielleitung prüfen.',
                )
            update[pool.path] = pool.bound + delta
        }
        operations.push({
            action: 'update',
            documentName: 'Actor',
            parent: caster.parent,
            updates: [update],
        })
    }
    return operations
}

function effectWrites(item, create, remove) {
    const operations = []
    if (create.length)
        operations.push({
            action: 'create',
            documentName: 'ActiveEffect',
            parent: item,
            keepId: true,
            data: foundry.utils.deepClone(create),
        })
    if (remove.length)
        operations.push({
            action: 'delete',
            documentName: 'ActiveEffect',
            parent: item,
            ids: [...remove],
        })
    return operations
}

/** Commit effects, superseded groups and their caster receipts in one v14 database batch. */
export async function commitItemBinding(item, previous, data = [], binding = null) {
    const oldBindings = getItemBindings(item, previous)
    const oldReceipts = oldBindings.map(getReceipt).filter(Boolean)
    const additions = binding ? [binding] : []
    const updates = bindingUpdates(oldBindings, additions)
    const before = previous.map((effect) => effect.toObject())
    const after = data.map((source) => ({ ...source, _id: foundry.utils.randomID() }))
    const lookup = (id) => Array.from(item.effects.values()).find((effect) => effect.id === id)
    try {
        await foundry.documents.modifyBatch([
            ...effectWrites(
                item,
                after,
                before.map((effect) => effect._id),
            ),
            ...updates,
        ])
        const created = after.map((effect) => lookup(effect._id))
        if (
            created.some((effect) => !effect) ||
            before.some((effect) => lookup(effect._id)) ||
            additions.some((entry) => !getReceipt(entry)) ||
            oldReceipts.some(getReceipt)
        )
            throw new Error('Die Verzauberung oder Energiebuchung wurde abgebrochen.')
        return created
    } catch (error) {
        // A pre-document Hook may veto an individual component before the server
        // sees the batch. Reverse only that application's observed differences.
        const restore = before.filter((effect) => !lookup(effect._id))
        const discard = after.filter((effect) => lookup(effect._id)).map((effect) => effect._id)
        const rollback = [
            ...effectWrites(item, restore, discard),
            ...bindingUpdates(
                additions.filter(getReceipt),
                oldReceipts.filter((entry) => !getReceipt(entry)),
            ),
        ]
        if (rollback.length) await foundry.documents.modifyBatch(rollback)
        if (
            restore.some((effect) => !lookup(effect._id)) ||
            discard.some(lookup) ||
            additions.some(getReceipt) ||
            oldReceipts.some((entry) => !getReceipt(entry))
        )
            throw new Error(
                'Die Bindung konnte nicht wiederhergestellt werden. Bitte Gegenstand und Bindungsbeleg am Zaubernden mit der Spielleitung prüfen.',
            )
        throw error
    }
}

export function guardBindingDeletion(item, effects) {
    try {
        for (const binding of getItemBindings(item, effects)) {
            const caster = requireBindingCaster(binding.casterUuid)
            if (!bindingWriter(caster))
                throw new Error(
                    'Zum Lösen der Bindung muss die Spielleitung oder ein Besitzer des Zaubernden angemeldet sein.',
                )
        }
    } catch (error) {
        ui.notifications.error(error.message)
        return false
    }
}

export async function afterBindingDeletion(item, deletedEffects, itemDeleted = false) {
    try {
        const removed = getItemBindings(item, deletedEffects)
        const pending = removed.filter(
            (binding) =>
                bindingWriter(requireBindingCaster(binding.casterUuid))?.id === game.user.id,
        )
        if (!pending.length) return
        await serializeBinding(async () => {
            const survivingIds = new Set(
                itemDeleted
                    ? []
                    : getItemBindings(item, item.effects).map((binding) => binding.reservationId),
            )
            const ended = pending.filter((binding) => !survivingIds.has(binding.reservationId))
            const operations = bindingUpdates(ended)
            if (operations.length) await foundry.documents.modifyBatch(operations)
            if (ended.some(getReceipt))
                throw new Error('Die Freigabe der gebundenen Energie wurde abgebrochen.')
        })
    } catch (error) {
        ui.notifications.error(
            `${error.message} Der Bindungsbeleg am Zaubernden bleibt zur Prüfung erhalten.`,
        )
    }
}
