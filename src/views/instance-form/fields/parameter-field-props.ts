import type { Dhis2StackName } from '../parameters.ts'

export type ParameterFieldProps = {
    displayName: string
    parameterName: string
    stackId: Dhis2StackName
    // Used by other components that use ParameterFieldProps

    type?: string
    /* What the stack says the value stands for: 'boolean' is a 'true'/'false' switch. */
    valueType?: string
    /* The only values the stack accepts, when it limits the parameter to a list. */
    allowedValues?: string[]
    sensitive?: boolean
    required?: boolean
    formMode?: 'create' | 'update'
    /* Set while editing a deployed instance whose stack says this parameter can no longer change. */
    immutableReason?: string
}
