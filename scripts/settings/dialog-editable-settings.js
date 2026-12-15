import {
    ConfigureGameSettingsCategories,
    IlarisAutomatisierungSettingNames,
    IlarisGameSettingNames,
} from './configure-game-settings.model.js'

const packKeys = [
    ['fertigkeiten', IlarisGameSettingNames.fertigkeitenPacks],
    ['waffen', IlarisGameSettingNames.waffenPacks],
    ['gegenstande', IlarisGameSettingNames.gegenstandPacks],
    ['kreaturen', IlarisGameSettingNames.kreaturenPacks],
    ['talente', IlarisGameSettingNames.talentePacks],
    ['manoever', IlarisGameSettingNames.manoeverPacks],
    ['vorteile', IlarisGameSettingNames.vorteilePacks],
    ['waffeneigenschaften', IlarisGameSettingNames.waffeneigenschaftenPacks],
    ['abgeleiteteWerte', IlarisGameSettingNames.abgeleiteteWertePacks],
]

const worldGeneralKeys = [
    'weaponSpaceRequirement',
    'realFumbleCrits',
    'expandWeaponDamageMultipliers',
    'renameTriumphWithCrit',
    'restrictEnergyCostSetting',
    'hexTokenShapes',
    'defaultRangedDodgeTalent',
    'defaultConcentrationCheck',
    'lepSystem',
    'supernaturalEffectStacking',
]

const localGeneralKeys = [
    'hideSyncKampfstileButton',
    'enableTabbingCharacterSheet',
    'showDiceRollInChat',
]

const gmLocalGeneralKeys = ['llmApiUrl', 'llmApiKey', 'llmModel']

export const DIALOG_EDITABLE_SETTINGS = Object.freeze([
    ...packKeys.map(([key, name]) => ({
        name,
        group: 'compendien',
        key,
        kind: 'packs',
        gmOnly: true,
    })),
    ...Object.keys(IlarisAutomatisierungSettingNames).map((key) => ({
        name: IlarisAutomatisierungSettingNames[key],
        group: 'automation',
        key,
        kind: 'checkbox',
        gmOnly: true,
    })),
    ...worldGeneralKeys.map((key) => ({
        name: IlarisGameSettingNames[key],
        group: 'general',
        key,
        kind: [
            'defaultRangedDodgeTalent',
            'defaultConcentrationCheck',
            'supernaturalEffectStacking',
        ].includes(key)
            ? 'value'
            : 'checkbox',
        gmOnly: true,
    })),
    ...localGeneralKeys.map((key) => ({
        name: IlarisGameSettingNames[key],
        group: 'general',
        key,
        kind: 'checkbox',
        gmOnly: false,
    })),
    ...gmLocalGeneralKeys.map((key) => ({
        name: IlarisGameSettingNames[key],
        group: 'general',
        key,
        kind: 'value',
        gmOnly: true,
    })),
    {
        name: IlarisGameSettingNames.sideEffectDefinitions,
        group: 'registry',
        key: 'sideEffectDefinitions',
        kind: 'registry',
        gmOnly: true,
    },
    {
        name: IlarisGameSettingNames.rollSituations,
        group: 'registry',
        key: 'rollSituations',
        kind: 'registry',
        gmOnly: true,
    },
    {
        name: IlarisGameSettingNames.damageTypes,
        group: 'registry',
        key: 'damageTypes',
        kind: 'registry',
        gmOnly: true,
    },
])

export function editableSettingsForUser(isGM, settings = game.settings) {
    return DIALOG_EDITABLE_SETTINGS.filter((field) => {
        if (field.gmOnly && !isGM) return false
        const config = settings.settings?.get(
            `${ConfigureGameSettingsCategories.Ilaris}.${field.name}`,
        )
        if (!config) return true // Registration is guaranteed at runtime; keep dialog unit fixtures simple.
        return config.scope !== 'world' || isGM
    })
}

export function registeredDefault(settings, name) {
    const config = settings.settings?.get(`${ConfigureGameSettingsCategories.Ilaris}.${name}`)
    if (!config) throw new Error(`Ilaris-Einstellung ${name} ist nicht registriert.`)
    if (config.default === undefined)
        throw new Error(`Ilaris-Einstellung ${name} hat keinen Standardwert.`)
    return structuredClone(config.default)
}

export function createSettingsDraft(settings, isGM) {
    return Object.fromEntries(
        editableSettingsForUser(isGM, settings).map(({ name }) => [
            name,
            structuredClone(settings.get(ConfigureGameSettingsCategories.Ilaris, name)),
        ]),
    )
}

export function resetSettingsDraft(draft, settings, isGM) {
    const next = { ...draft }
    for (const { name } of editableSettingsForUser(isGM, settings)) {
        next[name] = registeredDefault(settings, name)
    }
    return next
}
