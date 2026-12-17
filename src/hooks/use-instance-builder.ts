import type { AnyObject } from 'final-form'
import { useCallback } from 'react'
import type { SaveInstanceRequest, StackCompanion } from '../types/index.ts'
import { creationParameters } from './preset-payloads.ts'
import { useStacks } from './use-stacks.ts'

export type StackSelection = {
    stackName: string
    getIncludedParameters: (values: AnyObject) => string[]
    companions?: StackCompanion[]
}

export const deploymentFields = (values: AnyObject) => ({ name: values.name, group: values.groupName, description: values.description, ttl: values.ttl })

/* Turns the form's values into the instances a request carries: one of the given stack plus any opted-in
 * companion stacks. Creating, bulk deploying and saving a preset all send these. Only the listed parameters
 * are sent for the main stack, so values entered in sections that a visibility condition later hid never
 * reach the backend. A companion is included while the condition the stack gates it on holds, since that
 * condition is the opt-in, and a companion declared without one is always included, the same reading the
 * form renders by. Only parameters the stack declares are sent, never its consumed ones (see
 * creationParameters). */
export const useInstanceBuilder = ({ stackName, getIncludedParameters, companions }: StackSelection) => {
    const { stacks } = useStacks()

    const includedCompanionsOf = useCallback(
        (values: AnyObject) => {
            const stackValues: AnyObject = values[stackName] ?? {}
            return (companions ?? []).filter((companion) => !companion.when || stackValues[companion.when.parameter] === companion.when.equals)
        },
        [stackName, companions]
    )

    const activeStacks = useCallback((values: AnyObject) => [stackName, ...includedCompanionsOf(values).map((companion) => companion.name)], [stackName, includedCompanionsOf])

    const buildInstances = useCallback(
        (values: AnyObject): SaveInstanceRequest[] => {
            const included = new Set(getIncludedParameters(values))
            const stackOf = (name: string) => stacks.find((stack) => stack.name === name)
            const parameters = creationParameters(values[stackName] ?? {}, stackOf(stackName), (parameterName) => included.has(parameterName))
            const companionInstances = includedCompanionsOf(values).map(
                (companion): SaveInstanceRequest => ({ stackName: companion.name, parameters: creationParameters(values[companion.name] ?? {}, stackOf(companion.name)) })
            )
            return [{ stackName, parameters, public: values.public }, ...companionInstances]
        },
        [stackName, getIncludedParameters, includedCompanionsOf, stacks]
    )

    return { activeStacks, buildInstances }
}
