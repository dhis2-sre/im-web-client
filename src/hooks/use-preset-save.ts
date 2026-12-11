import type { AnyObject } from 'final-form'
import { useCallback } from 'react'
import type { Deployment, SavePresetRequest } from '../types/index.ts'
import { errorMessage } from '../utils/error-message.ts'
import { nameRefusal } from '../utils/name-reason.ts'
import { buildEditPresetRequest } from './preset-payloads.ts'
import { useAuthAxios } from './use-auth-axios.ts'
import { deploymentFields, useInstanceBuilder } from './use-instance-builder.ts'
import type { StackSelection } from './use-instance-builder.ts'

type Saved = { id?: number; error?: string }

const failure = (error: unknown): Saved => {
    console.error(error)
    return { error: nameRefusal(errorMessage(error)) }
}

/* Saves a preset: the instances a deployment would be created with, stored under /presets instead. An edit
 * sends only what changed, since the preset's sensitive values are only ever read back masked. */
export const usePresetSave = (selection: StackSelection) => {
    const { stackName, getIncludedParameters } = selection
    const { activeStacks, buildInstances } = useInstanceBuilder(selection)
    const [, execute] = useAuthAxios({ method: 'POST' }, { manual: true })

    const savePreset = useCallback(
        async (values: AnyObject): Promise<Saved> => {
            const data: SavePresetRequest = { ...deploymentFields(values), instances: buildInstances(values) }
            try {
                const { data: preset } = await execute({ url: '/presets', data })
                return { id: preset.id }
            } catch (error) {
                return failure(error)
            }
        },
        [execute, buildInstances]
    )

    const updatePreset = useCallback(
        async (source: Deployment, values: AnyObject, dirtyFields: Record<string, boolean>): Promise<Saved> => {
            const data = buildEditPresetRequest({ values, dirtyFields, includedParameters: new Set(getIncludedParameters(values)), stackName, source })
            try {
                await execute({ url: `/presets/${source.id}`, method: 'PATCH', data })
                return { id: source.id }
            } catch (error) {
                return failure(error)
            }
        },
        [execute, getIncludedParameters, stackName]
    )

    return { savePreset, updatePreset, activeStacks }
}
