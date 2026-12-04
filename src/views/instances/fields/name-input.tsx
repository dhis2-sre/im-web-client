import { InputFieldFF } from '@dhis2/ui'
import { useCallback, useMemo, useState } from 'react'
import { Field, useField } from 'react-final-form'
import { useAuthAxios } from '../../../hooks/index.ts'
import type { DeploymentNameAvailability } from '../../../types/index.ts'
import { allowOwnName, createDeploymentNameValidator } from './validate-deployment-name.ts'

export const NameInput = ({
    fieldName = 'name',
    availabilityUrl = '/deployments/availability',
    label = 'Name',
    helpText = 'Shown in the instance URL',
    own,
}: {
    fieldName?: string
    availabilityUrl?: string
    label?: string
    helpText?: string
    own?: { name?: string; group?: string }
}) => {
    const [, fetchAvailability] = useAuthAxios<DeploymentNameAvailability>({ method: 'GET', url: availabilityUrl }, { manual: true, autoCancel: false })
    const [maxLengths, setMaxLengths] = useState<Record<string, number>>({})
    const rememberMaxLength = useCallback(
        (group: string, maxLength: number) => setMaxLengths((known) => (known[group] === maxLength ? known : { ...known, [group]: maxLength })),
        []
    )
    const validate = useMemo(() => {
        const checkAvailability = createDeploymentNameValidator(async (group, name) => (await fetchAvailability({ params: { group, name } })).data, 300, rememberMaxLength)
        return own ? allowOwnName(checkAvailability, own) : checkAvailability
    }, [fetchAvailability, own, rememberMaxLength])
    const {
        input: { value: group },
    } = useField<string>('groupName', { subscription: { value: true } })
    const maxLength = maxLengths[group]

    return (
        <Field name={fieldName} validate={validate}>
            {({ input, meta }) => {
                const settled = !meta.validating && !!input.value
                const count = maxLength && input.value ? `${input.value.length} / ${maxLength}` : undefined
                return (
                    <InputFieldFF
                        input={input}
                        meta={meta}
                        required
                        label={label}
                        helpText={[helpText, count].filter(Boolean).join(' · ') || undefined}
                        loading={meta.validating}
                        valid={settled && meta.valid}
                        error={settled && meta.invalid}
                    />
                )
            }}
        </Field>
    )
}
