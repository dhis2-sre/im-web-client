import { SingleSelectFieldFF, hasValue } from '@dhis2/ui'
import { FC, useMemo } from 'react'
import { Field, useField } from 'react-final-form'
import { mapStringToValueLabel } from './map-string-to-value-label.tsx'

/* A parameter the stack limits to a list of values, offered as exactly that list. */
export const AllowedValuesSelect: FC<{ displayName: string; parameterName: string; stackId: string; allowedValues: string[]; required?: boolean }> = ({
    displayName,
    parameterName,
    stackId,
    allowedValues,
    required,
}) => {
    const fieldName = `${stackId}.${parameterName}`
    const {
        input: { value },
    } = useField(fieldName, { subscription: { value: true } })

    /* The select throws, taking the whole page with it, when the selected value is not one of its
     * options, so a stored value the stack no longer lists is still offered. */
    const options = useMemo(() => {
        const listed = allowedValues.map(mapStringToValueLabel)
        return value && !allowedValues.includes(value) ? [...listed, mapStringToValueLabel(value)] : listed
    }, [allowedValues, value])

    return (
        <Field
            required={required}
            name={fieldName}
            label={displayName}
            component={SingleSelectFieldFF}
            filterable={options.length > 7}
            options={options}
            validate={required ? hasValue : undefined}
        />
    )
}
