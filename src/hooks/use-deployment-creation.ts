import { FORM_ERROR } from 'final-form'
import type { AnyObject } from 'final-form'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { SaveDeploymentRequest } from '../types/index.ts'
import { errorMessage } from '../utils/error-message.ts'
import { nameRefusal } from '../utils/name-reason.ts'
import { buildFromPresetRequest } from './preset-payloads.ts'
import { useAuthAxios } from './use-auth-axios.ts'
import { deploymentFields, useInstanceBuilder } from './use-instance-builder.ts'
import type { StackSelection } from './use-instance-builder.ts'

export type DeploymentStepStatus = 'pending' | 'running' | 'success' | 'error'
export type DeploymentStep = { stackName: string; status: DeploymentStepStatus }

/* Every stack counts as running while the deployment and its instances are being created, which is
 * one request, and as created once it returns. Deploying is what happens after that, asynchronously,
 * and is watched on the details page rather than here. */
const SETTLED_PAUSE_MS = 800

/* Creates a deployment and its instances in one request, so a refused instance leaves nothing behind,
 * then deploys it and opens it. From a preset, the server copies the preset's sensitive values, which a
 * read only ever shows masked, so only what changed is sent. */
export const useDeploymentCreation = (selection: StackSelection) => {
    const { stackName, getIncludedParameters } = selection
    const navigate = useNavigate()
    const { activeStacks, buildInstances } = useInstanceBuilder(selection)
    const [steps, setSteps] = useState<DeploymentStep[]>([])
    const [, execute] = useAuthAxios({ url: '/deployments', method: 'POST' }, { manual: true })

    const setStatus = useCallback((names: string[], status: DeploymentStepStatus) => {
        setSteps((current) => current.map((step) => (names.includes(step.stackName) ? { ...step, status } : step)))
    }, [])

    /* The request differs between a blank form and one filled from a preset; the steps around it don't. It is
     * built inside the try, so values it can't be built from fail the submit like a refused request does. */
    const run = useCallback(
        async (names: string[], buildRequest: () => { url?: string; data: unknown }) => {
            setSteps(names.map((name) => ({ stackName: name, status: 'pending' })))
            try {
                setStatus(names, 'running')
                const { data: deployment } = await execute(buildRequest())
                setStatus(names, 'success')
                /* Deploying is accepted rather than performed, so this returns long before anything runs in the
                 * cluster. The details page is where the deploy is watched. */
                await execute({ url: `/deployments/${deployment.id}/deploy` })
                /* Long enough for the check marks to be seen before the details page replaces them. */
                await new Promise((resolve) => setTimeout(resolve, SETTLED_PAUSE_MS))
                navigate(`/instances/${deployment.id}/details`)
                return undefined
            } catch (error) {
                console.error(error)
                setSteps((current) => current.map((step) => (step.status === 'running' ? { ...step, status: 'error' } : step)))
                return { [FORM_ERROR]: nameRefusal(errorMessage(error)) }
            }
        },
        [execute, setStatus, navigate]
    )

    const createDeployment = useCallback(
        (values: AnyObject) => {
            return run(activeStacks(values), () => {
                const data: SaveDeploymentRequest = { ...deploymentFields(values), instances: buildInstances(values) }
                return { data }
            })
        },
        [activeStacks, buildInstances, run]
    )

    const createFromPreset = useCallback(
        (presetId: number, values: AnyObject, dirtyFields: Record<string, boolean>) => {
            return run(activeStacks(values), () => ({
                url: `/presets/${presetId}/deployments`,
                data: buildFromPresetRequest({ values, dirtyFields, includedParameters: new Set(getIncludedParameters(values)), stackName }),
            }))
        },
        [activeStacks, getIncludedParameters, stackName, run]
    )

    return { createDeployment, createFromPreset, steps }
}
