import { isAxiosError } from 'axios'
import type { AnyObject } from 'final-form'
import { useCallback } from 'react'
import type { BulkDeployRequest } from '../types/index.ts'
import { errorMessage } from '../utils/error-message.ts'
import { buildBulkFromPresetRequest } from './preset-payloads.ts'
import { useAuthAxios } from './use-auth-axios.ts'
import { useInstanceBuilder } from './use-instance-builder.ts'
import type { StackSelection } from './use-instance-builder.ts'

export type BulkDeployment = { id: number; name: string }
/* A refused bulk deploy created nothing. Any other failure, a lost reply or a server error, may have come after the deployments were created. */
export type BulkDeployError = { message: string; refused: boolean }

/* Creates and deploys the same instances under many names. From a preset, the server copies the preset's
 * sensitive values, which a read only ever shows masked, so only what changed is sent. */
export const useBulkDeploy = (selection: StackSelection) => {
    const { stackName, getIncludedParameters } = selection
    const { buildInstances } = useInstanceBuilder(selection)
    const [, execute] = useAuthAxios({ method: 'POST' }, { manual: true })

    const bulkDeploy = useCallback(
        async (
            values: AnyObject,
            { prefix, count, fromPreset }: { prefix: string; count: number; fromPreset?: { id: number; dirtyFields: Record<string, boolean> } }
        ): Promise<{ deployments?: BulkDeployment[]; error?: BulkDeployError }> => {
            const request = fromPreset
                ? {
                      url: `/presets/${fromPreset.id}/deployments/bulk`,
                      data: buildBulkFromPresetRequest(
                          { values, dirtyFields: fromPreset.dirtyFields, includedParameters: new Set(getIncludedParameters(values)), stackName },
                          prefix,
                          count
                      ),
                  }
                : {
                      url: '/deployments/bulk',
                      data: {
                          prefix,
                          count,
                          group: values.groupName,
                          description: values.description,
                          ttl: values.ttl,
                          instances: buildInstances(values),
                      } satisfies BulkDeployRequest,
                  }
            try {
                const { data } = await execute(request)
                return { deployments: data.deployments }
            } catch (error) {
                console.error(error)
                const status = isAxiosError(error) ? error.response?.status : undefined
                return { error: { message: errorMessage(error), refused: !!status && status >= 400 && status < 500 } }
            }
        },
        [execute, buildInstances, getIncludedParameters, stackName]
    )

    return { bulkDeploy }
}
