import type { Deployment, Stack } from '../../types/index.ts'
import { presetAddOns } from './preset-summary.ts'

const stack: Stack = {
    name: 'dhis2-v2',
    parameters: [
        { parameterName: 'DEPLOY_GLOWROOT', displayName: 'Glowroot', addOn: true, priority: 58 },
        { parameterName: 'DEPLOY_CHAP', displayName: 'CHAP', addOn: true, priority: 39 },
        { parameterName: 'ENABLE_DORIS', displayName: 'Doris', addOn: true, priority: 40 },
        { parameterName: 'ALLOW_SUSPEND', displayName: 'Allow suspend', priority: 57 },
    ],
}

const preset = (values: Record<string, string>): Deployment => ({
    instances: [{ stackName: 'dhis2-v2', parameters: Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }])) }],
})

describe('presetAddOns', () => {
    test('names the add-ons switched on, in the stack order', () => {
        expect(presetAddOns(preset({ DEPLOY_GLOWROOT: 'true', DEPLOY_CHAP: 'true', ENABLE_DORIS: 'false', ALLOW_SUSPEND: 'true' }), stack)).toEqual(['CHAP', 'Glowroot'])
    })

    test('names none until the stack has loaded', () => {
        expect(presetAddOns(preset({ DEPLOY_CHAP: 'true' }), undefined)).toEqual([])
    })
})
