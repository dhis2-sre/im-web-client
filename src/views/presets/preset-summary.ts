import { DHIS2_STACK } from '../../constants.ts'
import type { Deployment, Stack } from '../../types/index.ts'

export const presetMainInstance = (preset: Deployment, mainStackName = DHIS2_STACK) => preset.instances?.find((instance) => instance.stackName === mainStackName)

/* The settings that tell presets apart at a glance: the DHIS2 version, the database it starts from and where files are kept. */
export const presetSummary = (preset: Deployment, mainStackName = DHIS2_STACK) => {
    const parameters = presetMainInstance(preset, mainStackName)?.parameters ?? {}
    const valueOf = (name: string) => parameters[name]?.value ?? ''

    return {
        version: valueOf('IMAGE_TAG'),
        databaseId: valueOf('DATABASE_ID'),
        storage: valueOf('STORAGE_TYPE'),
    }
}

/* The add-ons a preset switches on, named as the main stack names them and in its order. */
export const presetAddOns = (preset: Deployment, mainStack: Stack | undefined) => {
    const parameters = presetMainInstance(preset, mainStack?.name)?.parameters ?? {}
    return (mainStack?.parameters ?? [])
        .filter((parameter) => parameter.addOn && parameters[parameter.parameterName ?? '']?.value === 'true')
        .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
        .map((parameter) => parameter.displayName ?? parameter.parameterName ?? '')
}
