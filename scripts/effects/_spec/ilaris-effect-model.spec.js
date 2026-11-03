import { createIlarisActiveEffectDataModel } from '../model-data/ilaris-effect-model.js'

test('the timing schema defines no obsolete pending fields for new effects', () => {
    const previousFoundry = global.foundry
    global.foundry = {
        data: {
            ActiveEffectTypeDataModel: class {
                static defineSchema() {
                    return {}
                }
            },
            fields: { ArrayField: class {} },
        },
    }
    try {
        const h = {
            schema: (fields) => fields,
            string: (initial) => initial,
            number: (initial) => initial,
            arrayOfObjects: () => [],
            object: (initial) => initial,
        }
        const timing = createIlarisActiveEffectDataModel(h).defineSchema().ilarisTiming
        expect(timing).toEqual({
            durationType: 'ownerTurns',
            expiresOn: 'turnStart',
            remaining: 0,
            originalValue: 0,
        })
    } finally {
        global.foundry = previousFoundry
    }
})
