import { LLM_PRE_EFFECT_CAPABILITIES as C } from './llm-pre-effect-capabilities.js'

const MAX_RESPONSE_LENGTH = 100_000
const RESIST_ATTRIBUTES = ['MU', 'KL', 'IN', 'CH', 'FF', 'GE', 'KO', 'KK']
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key)

function assertRecord(value, label, keys) {
    if (!isRecord(value)) throw new Error(`${label}: Objekt erwartet.`)
    const unknown = Object.keys(value).find((key) => !keys.includes(key))
    if (unknown) throw new Error(`${label}: Unbekanntes Feld ${unknown}.`)
}

function assertString(value, label, allowEmpty = false) {
    if (typeof value !== 'string' || (!allowEmpty && !value.trim())) {
        throw new Error(`${label}: Text erwartet.`)
    }
}

function assertEnum(value, label, values) {
    if (!values.includes(value))
        throw new Error(`${label}: Nicht unterstützter Wert ${String(value)}.`)
}

function assertOptionalBoolean(value, label) {
    if (value !== undefined && typeof value !== 'boolean')
        throw new Error(`${label}: Wahrheitswert erwartet.`)
}

function assertFiniteNumber(value, label, minimum = 0) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum) {
        throw new Error(`${label}: Zahl ab ${minimum} erwartet.`)
    }
}

function validateChange(change, options, item = false) {
    assertRecord(change, 'Änderung', C.changeFields)
    assertString(change.key, 'Änderung.key')
    const paths = item ? C.itemPaths : options.systemKeys || []
    if (!paths.includes(change.key))
        throw new Error(`Nicht unterstützter Systempfad: ${change.key}.`)
    if (!item && /^system\.attribute\.(MU|KL|IN|CH|FF|GE|KO|KK)\.wert$/i.test(change.key)) {
        throw new Error('Hauptattribute benötigen roll-phase Ilaris-Modifikatoren.')
    }
    assertEnum(change.type, 'Änderung.type', C.changeTypes)
    assertString(change.value, 'Änderung.value')
    if (change.damageType !== undefined) {
        assertEnum(
            change.damageType,
            'Schadensart',
            (options.damageTypes || []).map((type) => type.value),
        )
    }
    for (const key of ['amplifiedByMaechtigeMagie']) assertOptionalBoolean(change[key], key)
    for (const key of ['maechtigBonus', 'diminishedValue', 'diminishedMaechtigBonus']) {
        if (change[key] !== undefined) assertString(change[key], key, true)
    }
    if (change.priority !== undefined && change.priority !== null)
        assertFiniteNumber(change.priority, 'priority', -1000)
    if (change.maechtigEvery !== undefined)
        assertFiniteNumber(change.maechtigEvery, 'maechtigEvery', 1)
    if (change.forTypes !== undefined) {
        if (
            !Array.isArray(change.forTypes) ||
            change.forTypes.some((type) => !C.itemTypes.includes(type))
        ) {
            throw new Error('Änderung.forTypes: Nicht unterstützter Item-Typ.')
        }
    }
}

function validateModifier(modifier) {
    assertRecord(modifier, 'Ilaris-Modifikator', C.modifierFields)
    assertEnum(modifier.target, 'Modifikator.target', C.modifierTargets)
    assertString(modifier.value, 'Modifikator.value')
    if (modifier.phase !== undefined)
        assertEnum(modifier.phase, 'Modifikator.phase', C.modifierPhases)
    if (
        ['mu', 'kl', 'in', 'ch', 'ff', 'ge', 'ko', 'kk'].includes(modifier.target) &&
        modifier.phase !== 'roll'
    ) {
        throw new Error('Hauptattribute benötigen roll-phase Modifikatoren.')
    }
    if (modifier.operation !== undefined)
        assertEnum(modifier.operation, 'Modifikator.operation', C.modifierOperations)
    if (modifier.selector !== undefined) {
        assertRecord(modifier.selector, 'Modifikator.selector', C.modifierSelectorFields)
        for (const value of Object.values(modifier.selector)) {
            if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string')) {
                throw new Error('Modifikator.selector: Textliste erwartet.')
            }
        }
        if (modifier.selector.probeKind?.some((kind) => !C.probeKinds.includes(kind))) {
            throw new Error('Modifikator.selector.probeKind: attribut oder fertigkeit erwartet.')
        }
    }
    assertOptionalBoolean(
        modifier.amplifiedByMaechtigeMagie,
        'Modifikator.amplifiedByMaechtigeMagie',
    )
    for (const key of [
        'maechtigBonus',
        'diminishedValue',
        'diminishedMaechtigBonus',
        'comparisonValue',
    ]) {
        if (modifier[key] !== undefined) assertString(modifier[key], key, true)
    }
}

function validateResistanceOutcome(outcomes, options) {
    assertRecord(outcomes, 'resistanceOutcomes', ['failure', 'success'])
    let meaningful = false
    for (const [name, outcome] of Object.entries(outcomes)) {
        assertRecord(outcome, `resistanceOutcomes.${name}`, [
            'enabled',
            'changes',
            'ilarisModifiers',
            'marker',
            'condition',
            'tableManagedDisplacement',
        ])
        if (outcome.enabled !== true)
            throw new Error(`resistanceOutcomes.${name}.enabled muss wahr sein.`)
        let branchMeaningful = false
        if (outcome.changes !== undefined) {
            if (!Array.isArray(outcome.changes))
                throw new Error(`resistanceOutcomes.${name}.changes: Liste erwartet.`)
            outcome.changes.forEach((change) => validateChange(change, options))
            branchMeaningful ||= outcome.changes.length > 0
        }
        if (outcome.ilarisModifiers !== undefined) {
            if (!Array.isArray(outcome.ilarisModifiers))
                throw new Error(`resistanceOutcomes.${name}.ilarisModifiers: Liste erwartet.`)
            outcome.ilarisModifiers.forEach(validateModifier)
            branchMeaningful ||= outcome.ilarisModifiers.length > 0
        }
        if (outcome.marker !== undefined) {
            assertRecord(outcome.marker, `resistanceOutcomes.${name}.marker`, [
                'enabled',
                'id',
                'label',
            ])
            if (outcome.marker.enabled !== true)
                throw new Error(`resistanceOutcomes.${name}.marker.enabled muss wahr sein.`)
            assertString(outcome.marker.id, `resistanceOutcomes.${name}.marker.id`)
            assertString(outcome.marker.label, `resistanceOutcomes.${name}.marker.label`)
            branchMeaningful = true
        }
        if (outcome.condition !== undefined) {
            assertRecord(outcome.condition, `resistanceOutcomes.${name}.condition`, [
                'enabled',
                'statusId',
            ])
            if (outcome.condition.enabled !== true)
                throw new Error(`resistanceOutcomes.${name}.condition.enabled muss wahr sein.`)
            assertString(
                outcome.condition.statusId,
                `resistanceOutcomes.${name}.condition.statusId`,
            )
            branchMeaningful = true
        }
        if (outcome.tableManagedDisplacement !== undefined) {
            assertRecord(
                outcome.tableManagedDisplacement,
                `resistanceOutcomes.${name}.tableManagedDisplacement`,
                ['enabled'],
            )
            if (outcome.tableManagedDisplacement.enabled !== true)
                throw new Error(
                    `resistanceOutcomes.${name}.tableManagedDisplacement.enabled muss wahr sein.`,
                )
            branchMeaningful = true
        }
        if (!branchMeaningful)
            throw new Error(`resistanceOutcomes.${name}: wirksame Folge erwartet.`)
        meaningful = true
    }
    if (!meaningful) throw new Error('resistanceOutcomes ohne aktivierte Folge.')
}

function invalidResistanceChoice(message) {
    const error = new Error(message)
    error.code = 'UNSAFE_RESISTANCE_CHOICE'
    throw error
}

function validateAvoidTest(avoidTest, options) {
    assertRecord(avoidTest, 'avoidTest', [
        'enabled',
        'fertigkeit',
        'talent',
        'attribut',
        'diminishedOnly',
        'resistDifficulty',
        'resistDifficultySource',
    ])
    if (avoidTest.enabled !== true) throw new Error('avoidTest.enabled muss wahr sein.')
    for (const key of ['fertigkeit', 'talent', 'attribut']) {
        if (avoidTest[key] !== undefined) assertString(avoidTest[key], `avoidTest.${key}`)
    }
    assertOptionalBoolean(avoidTest.diminishedOnly, 'avoidTest.diminishedOnly')
    if (avoidTest.resistDifficulty !== undefined)
        assertFiniteNumber(avoidTest.resistDifficulty, 'avoidTest.resistDifficulty')
    if (avoidTest.resistDifficultySource !== undefined)
        assertEnum(avoidTest.resistDifficultySource, 'avoidTest.resistDifficultySource', [
            'fixed',
            'magicResistance',
        ])
    const hasSkill = Boolean(avoidTest.fertigkeit || avoidTest.talent)
    const hasAttribute = Boolean(avoidTest.attribut)
    if (hasSkill === hasAttribute)
        invalidResistanceChoice(
            'Widerstandsprobe benötigt genau ein gültiges Fertigkeit-Talent-Paar oder Attribut.',
        )
    if (hasAttribute && !RESIST_ATTRIBUTES.includes(avoidTest.attribut))
        invalidResistanceChoice(
            `Widerstandsprobe: Attribut „${avoidTest.attribut}“ ist nicht verfügbar.`,
        )
    if (avoidTest.fertigkeit || avoidTest.talent) {
        if (!avoidTest.fertigkeit || !avoidTest.talent)
            invalidResistanceChoice(
                'Widerstandsprobe benötigt Fertigkeit und Talent aus dem konfigurierten Katalog.',
            )
        const catalog = options.skillCatalog
        if (!Array.isArray(catalog))
            invalidResistanceChoice(
                'Fertigkeitenkatalog fehlt; Widerstandsprobe kann nicht geprüft werden.',
            )
        const skill = catalog.find((entry) => entry?.fertigkeit === avoidTest.fertigkeit)
        if (!skill)
            invalidResistanceChoice(
                `Widerstandsprobe: Fertigkeit „${avoidTest.fertigkeit}“ fehlt im konfigurierten Katalog.`,
            )
        if (!Array.isArray(skill.talente) || !skill.talente.includes(avoidTest.talent))
            invalidResistanceChoice(
                `Widerstandsprobe: Talent „${avoidTest.talent}“ gehört nicht zu „${avoidTest.fertigkeit}“ oder ist nicht verfügbar.`,
            )
    }
}

function validatePreEffect(effect, options, form = false) {
    assertRecord(effect, 'Pre-Effect', C.preEffectFields)
    if (effect.baseDuration !== undefined) assertFiniteNumber(effect.baseDuration, 'baseDuration')
    if (effect.durationType !== undefined)
        assertEnum(effect.durationType, 'durationType', ['ownerTurns', 'infinite'])
    assertOptionalBoolean(effect.instant, 'instant')
    let meaningful = false
    if (effect.changes !== undefined) {
        if (form && effect.changes.length)
            throw new Error('Form: direkte Änderungen sind nicht unterstützt.')
        if (!Array.isArray(effect.changes)) throw new Error('changes: Liste erwartet.')
        effect.changes.forEach((change) => validateChange(change, options))
        meaningful ||= effect.changes.length > 0
    }
    if (effect.ilarisModifiers !== undefined) {
        if (!Array.isArray(effect.ilarisModifiers))
            throw new Error('ilarisModifiers: Liste erwartet.')
        effect.ilarisModifiers.forEach(validateModifier)
        meaningful ||= effect.ilarisModifiers.length > 0
    }
    if (effect.marker !== undefined) {
        if (form) throw new Error('Form: Marker sind nicht unterstützt.')
        assertRecord(effect.marker, 'marker', ['enabled', 'id', 'label'])
        if (effect.marker.enabled !== true) throw new Error('marker.enabled muss wahr sein.')
        for (const key of ['id', 'label'])
            if (effect.marker[key] !== undefined)
                assertString(effect.marker[key], `marker.${key}`, true)
        meaningful = true
    }
    if (effect.itemTarget !== undefined) {
        if (form) throw new Error('Form: Item-Ziele sind nicht unterstützt.')
        const target = effect.itemTarget
        assertRecord(target, 'itemTarget', [
            'enabled',
            'types',
            'maxWeight',
            'lifecycle',
            'changes',
            'ilarisModifiers',
        ])
        if (
            target.enabled !== true ||
            !Array.isArray(target.types) ||
            !target.types.length ||
            target.types.some((type) => !C.itemTypes.includes(type))
        ) {
            throw new Error('itemTarget: Aktiviertes Ziel mit unterstützten Item-Typen erwartet.')
        }
        if (target.maxWeight !== undefined)
            assertFiniteNumber(target.maxWeight, 'itemTarget.maxWeight')
        if (target.lifecycle !== undefined) {
            assertRecord(target.lifecycle, 'itemTarget.lifecycle', ['type'])
            assertEnum(target.lifecycle.type, 'itemTarget.lifecycle.type', [
                'ownerTurns',
                'infinite',
            ])
        }
        if (!Array.isArray(target.changes) || !target.changes.length)
            throw new Error('itemTarget: wirksame Änderungen erwartet.')
        target.changes.forEach((change) => validateChange(change, options, true))
        if (
            target.ilarisModifiers !== undefined &&
            (!Array.isArray(target.ilarisModifiers) || target.ilarisModifiers.length)
        ) {
            throw new Error('itemTarget.ilarisModifiers sind nicht unterstützt.')
        }
        meaningful = true
    }
    if (effect.avoidTest !== undefined) {
        validateAvoidTest(effect.avoidTest, options)
        if (
            effect.instant === true &&
            effect.changes?.some(
                (change) =>
                    change.damageType ||
                    /^system\.gesundheit\.(wunden|erschoepfung)$/.test(change.key),
            )
        ) {
            throw new Error(
                'Eigenständiger Sofortschaden und Widerstandsprobe benötigen getrennte Pre-Effects.',
            )
        }
    }
    if (effect.resistanceOutcomes !== undefined) {
        if (!effect.avoidTest)
            throw new Error('resistanceOutcomes benötigt eine eigenständige avoidTest-Probe.')
        if (effect.durationType !== 'infinite' && !(effect.baseDuration > 0))
            throw new Error('resistanceOutcomes benötigt eine wirksame Dauer.')
        validateResistanceOutcome(effect.resistanceOutcomes, options)
        meaningful = true
    }
    if (
        effect.avoidTest &&
        !effect.changes?.length &&
        !effect.ilarisModifiers?.length &&
        !effect.resistanceOutcomes
    )
        throw new Error('Widerstandsprobe ohne unterstützte Wirkung oder Folge.')
    if (effect.instant === true && !effect.changes?.length)
        throw new Error('Sofortiger Effekt ohne Änderung.')
    if (!meaningful) throw new Error('Pre-Effect ohne unterstützte Wirkung.')
}

function validateZone(zone) {
    assertRecord(zone, 'Zone', [
        'shape',
        'distance',
        'scaling',
        'placement',
        'lifecycle',
        'effectMode',
        'duration',
        'trigger',
    ])
    assertEnum(zone.shape, 'Zone.shape', C.zoneShapes)
    assertFiniteNumber(zone.distance, 'Zone.distance', 0.01)
    if (zone.scaling !== undefined) {
        assertRecord(zone.scaling, 'Zone.scaling', ['distancePerQs'])
        assertFiniteNumber(zone.scaling.distancePerQs, 'Zone.scaling.distancePerQs')
    }
    if (zone.placement !== undefined) {
        assertRecord(zone.placement, 'Zone.placement', ['anchor', 'range', 'pivot'])
        assertEnum(zone.placement.anchor, 'Zone.placement.anchor', ['caster', 'free', 'target'])
        if (zone.placement.range !== undefined)
            assertFiniteNumber(zone.placement.range, 'Zone.placement.range')
        if (zone.placement.pivot !== undefined)
            assertEnum(zone.placement.pivot, 'Zone.placement.pivot', ['center', 'edge'])
    }
    if (zone.lifecycle !== undefined)
        assertEnum(zone.lifecycle, 'Zone.lifecycle', ['instant', 'persistent'])
    if (zone.effectMode !== undefined)
        assertEnum(zone.effectMode, 'Zone.effectMode', ['passive', 'trigger'])
    if (zone.duration !== undefined) {
        assertRecord(zone.duration, 'Zone.duration', [
            'source',
            'remaining',
            'originalValue',
            'attribute',
        ])
        if (zone.duration.remaining !== undefined)
            assertFiniteNumber(zone.duration.remaining, 'Zone.duration.remaining')
        if (zone.duration.originalValue !== undefined)
            assertFiniteNumber(zone.duration.originalValue, 'Zone.duration.originalValue')
        if (zone.duration.source !== undefined)
            assertEnum(zone.duration.source, 'Zone.duration.source', ['fixed', 'attribute'])
        if (zone.duration.attribute !== undefined)
            assertString(zone.duration.attribute, 'Zone.duration.attribute', true)
    }
    if (zone.trigger !== undefined) {
        assertRecord(zone.trigger, 'Zone.trigger', ['triggerOnCreate', 'onEnter', 'onRoundStart'])
        for (const [key, value] of Object.entries(zone.trigger))
            assertOptionalBoolean(value, `Zone.trigger.${key}`)
    }
}

function validateForms(forms, options) {
    if (!Array.isArray(forms) || !forms.length)
        throw new Error('spellModifications: Nichtleere Liste erwartet.')
    const ids = new Set()
    for (const form of forms) {
        assertRecord(form, 'Form', ['id', 'name', 'group', 'effectMode', 'profile', 'preEffects'])
        assertString(form.id, 'Form.id')
        if (ids.has(form.id)) throw new Error(`Form.id doppelt: ${form.id}.`)
        ids.add(form.id)
        assertString(form.name, 'Form.name')
        if (form.group !== undefined) assertString(form.group, 'Form.group', true)
        if (form.effectMode !== undefined)
            assertEnum(form.effectMode, 'Form.effectMode', C.formModes)
        let profileMeaningful = false
        if (form.profile !== undefined) {
            assertRecord(form.profile, 'Form.profile', ['difficulty', 'aimedHitZone'])
            if (form.profile.difficulty !== undefined) {
                const difficulty = form.profile.difficulty
                if (!Number.isInteger(difficulty) || difficulty < -12 || difficulty > 0)
                    throw new Error(
                        'Form.profile.difficulty: Ganzzahl zwischen -12 und 0 erwartet.',
                    )
                profileMeaningful = true
            }
            if (form.profile.aimedHitZone !== undefined) {
                assertRecord(form.profile.aimedHitZone, 'Form.profile.aimedHitZone', ['enabled'])
                if (form.profile.aimedHitZone.enabled !== true)
                    throw new Error('Form.profile.aimedHitZone.enabled muss wahr sein.')
                profileMeaningful = true
            }
            if (form.profile.aimedHitZone?.enabled && form.profile.difficulty !== -4)
                throw new Error(
                    'Gezielter Strahl benötigt genau die unterstützte Schwierigkeit -4.',
                )
        }
        const preEffects = form.preEffects === undefined ? [] : form.preEffects
        if (!Array.isArray(preEffects)) throw new Error('Form.preEffects: Liste erwartet.')
        preEffects.forEach((effect) => validatePreEffect(effect, options, true))
        if (!profileMeaningful && !preEffects.length)
            throw new Error('Form ohne unterstützte Wirkung.')
    }
}

function validateBallistic(value) {
    assertRecord(value, 'ballistic', ['enabled'])
    if (value.enabled !== true) throw new Error('ballistic.enabled muss wahr sein.')
}

/** Parse and validate an untrusted OpenAI-compatible response content string. */
export function parsePreEffectProposal(raw, options = {}) {
    if (options.itemType && !['zauber', 'liturgie', 'anrufung'].includes(options.itemType)) {
        throw new Error('Dieser Item-Typ unterstützt keine KI-Vorschläge.')
    }
    if (typeof raw !== 'string' || raw.length > MAX_RESPONSE_LENGTH)
        throw new Error('LLM-Antwort ist leer oder zu lang.')
    let parsed
    try {
        parsed = JSON.parse(raw.trim())
    } catch {
        const error = new Error('LLM-Antwort ist kein gültiges JSON.')
        error.responseExcerpt = raw.slice(0, 120)
        throw error
    }
    assertRecord(parsed, 'Vorschlag', ['classification', 'ruleAssessment', 'updates'])
    assertEnum(parsed.classification, 'classification', C.classifications)
    if (!Array.isArray(parsed.ruleAssessment) || !parsed.ruleAssessment.length)
        throw new Error('Regelbewertung fehlt.')
    assertRecord(parsed.updates, 'updates', C.updateFields)
    const fields = Object.keys(parsed.updates)
    const nonApplicable = ['manual-only', 'needs-runtime'].includes(parsed.classification)
    if (nonApplicable && fields.length)
        throw new Error('Manuelle Einstufung darf keine Updates enthalten.')
    if (!nonApplicable && !fields.length) throw new Error('Vorschlag ohne automatische Änderung.')
    if (hasOwn(parsed.updates, 'preEffects')) {
        if (!Array.isArray(parsed.updates.preEffects) || !parsed.updates.preEffects.length)
            throw new Error('Leere Pre-Effects ersetzen keine bestehenden Daten.')
        parsed.updates.preEffects.forEach((effect) => validatePreEffect(effect, options))
    }
    if (hasOwn(parsed.updates, 'zone')) validateZone(parsed.updates.zone)
    if (hasOwn(parsed.updates, 'ballistic')) validateBallistic(parsed.updates.ballistic)
    if (hasOwn(parsed.updates, 'spellModifications'))
        validateForms(parsed.updates.spellModifications, options)
    let automated = 0
    let manual = 0
    for (const clause of parsed.ruleAssessment) {
        assertRecord(clause, 'Regel', ['source', 'status', 'explanation', 'updateFields'])
        assertString(clause.source, 'Regel.source')
        assertString(clause.explanation, 'Regel.explanation')
        assertEnum(clause.status, 'Regel.status', C.statuses)
        if (
            !Array.isArray(clause.updateFields) ||
            clause.updateFields.some((field) => !C.updateFields.includes(field))
        )
            throw new Error('Regel.updateFields ungültig.')
        if (clause.status === 'automated') {
            automated += 1
            if (
                !clause.updateFields.length ||
                clause.updateFields.some((field) => !fields.includes(field))
            )
                throw new Error('Automatisierte Regel ohne Update.')
        } else if (clause.updateFields.length)
            throw new Error('Nicht automatisierte Regel mit Update.')
        if (clause.status === 'manual') manual += 1
    }
    if (nonApplicable && (automated || !manual))
        throw new Error('Manuelle Einstufung widerspricht Regelbewertung.')
    if (!nonApplicable && !automated) throw new Error('Update ohne automatisierte Regel.')
    if (parsed.classification === 'complete' && manual)
        throw new Error('Vollständige Einstufung mit manueller Regel.')
    if (parsed.classification === 'bounded-partial' && !manual)
        throw new Error('Teilweise Einstufung ohne manuelle Restregel.')
    if (parsed.classification === 'marker-only') {
        const effects = parsed.updates.preEffects || []
        if (
            !effects.length ||
            fields.some((field) => field !== 'preEffects') ||
            effects.some(
                (effect) =>
                    !effect.marker?.enabled ||
                    effect.changes?.length ||
                    effect.ilarisModifiers?.length ||
                    effect.itemTarget,
            )
        ) {
            throw new Error('Marker-Einstufung darf nur Marker enthalten.')
        }
    }
    return { ...parsed, applicable: !nonApplicable }
}

const fieldHasData = (value) => {
    if (value == null || value === false || value === '') return false
    if (Array.isArray(value)) return value.length > 0
    if (typeof value === 'object') return Object.values(value).some(fieldHasData)
    return true
}

function toArray(value) {
    if (Array.isArray(value)) return value
    if (value && typeof value === 'object') return Object.values(value)
    return []
}

function findFormConflicts(proposedForms, existingForms) {
    const existing = toArray(existingForms).filter((form) => form && typeof form === 'object')
    const conflicts = []
    for (const form of proposedForms || []) {
        const byId = existing.find((candidate) => candidate.id === form.id)
        const byName = existing.find(
            (candidate) =>
                String(candidate.name || '')
                    .trim()
                    .toLocaleLowerCase() === form.name.trim().toLocaleLowerCase(),
        )
        const collision = byId || byName
        if (collision)
            conflicts.push({
                id: form.id,
                name: form.name,
                existingId: collision.id || '',
                reason: byId ? 'id' : 'name',
            })
    }
    return conflicts
}

/** Capture only fields the proposal intends to replace. */
export function createPreEffectReview(proposal, item) {
    const fields = Object.entries(proposal.updates).map(([name, value]) => ({
        name,
        previous: structuredClone(item.system?.[name] ?? null),
        next: structuredClone(value),
        requiresOptIn:
            name === 'ballistic'
                ? item.system?.ballistic?.enabled === true
                : fieldHasData(item.system?.[name]),
        conflicts:
            name === 'spellModifications'
                ? findFormConflicts(value, item.system?.spellModifications)
                : [],
    }))
    const sourceKeys = [
        'text',
        'maechtig',
        'wirkungsdauer',
        'ziel',
        'reichweite',
        'fertigkeiten',
        'modifikationen',
        'schwierigkeit',
    ]
    const source = {
        name: item.name ?? null,
        ...Object.fromEntries(
            sourceKeys.map((key) => [key, structuredClone(item.system?.[key] ?? null)]),
        ),
    }
    return { itemId: item.id, proposal, fields, source }
}

/** Build a selective update only if the reviewed Item values remain current. */
export function buildAcceptedPreEffectUpdate(review, selectedFields, item) {
    if (item.id !== review.itemId)
        throw new Error('Das Item hat sich geändert; bitte erneut generieren.')
    for (const [key, value] of Object.entries(review.source)) {
        const current = key === 'name' ? item.name : item.system?.[key]
        if (JSON.stringify(current ?? null) !== JSON.stringify(value)) {
            throw new Error('Der Regeltext hat sich geändert; bitte erneut generieren.')
        }
    }
    const selected = new Set(selectedFields)
    if ([...selected].some((name) => !review.fields.some((field) => field.name === name)))
        throw new Error('Unbekanntes Übernahmefeld.')
    const update = {}
    for (const field of review.fields) {
        if (JSON.stringify(item.system?.[field.name] ?? null) !== JSON.stringify(field.previous)) {
            throw new Error('Das Item hat sich geändert; bitte erneut generieren.')
        }
        if (!selected.has(field.name)) continue
        if (field.name === 'spellModifications') {
            const conflicts = findFormConflicts(field.next, item.system?.spellModifications)
            if (conflicts.length)
                throw new Error(
                    `Zaubermodifikationen kollidieren mit bestehenden Formen (${conflicts.map(({ name }) => name).join(', ')}); bitte vor der Übernahme ausdrücklich auflösen.`,
                )
            update['system.spellModifications'] = [
                ...toArray(structuredClone(item.system?.spellModifications)),
                ...structuredClone(field.next),
            ]
        } else if (field.name === 'ballistic') {
            update['system.ballistic.enabled'] = field.next.enabled
        } else {
            update[`system.${field.name}`] = structuredClone(field.next)
        }
    }
    return update
}
