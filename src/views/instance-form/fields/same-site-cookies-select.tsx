import { hasValue, SingleSelectField, SingleSelectOption } from '@dhis2/ui'
import { FC, useMemo } from 'react'
import { useField } from 'react-final-form'
import { mapStringToValueLabel } from './map-string-to-value-label.tsx'
import type { ParameterFieldProps } from './parameter-field-props.ts'

const NONE: string[] = []

export const SameSiteCookiesSelect: FC<ParameterFieldProps> = ({ displayName, parameterName, stackId, allowedValues = NONE }) => {
    const fieldName = `${stackId}.${parameterName}`
    const { meta, input } = useField(fieldName, {
        subscription: { initial: true, value: true },
        validate: hasValue,
    })
    const options = useMemo(() => (meta.initial ? allowedValues.map(mapStringToValueLabel) : []), [meta.initial, allowedValues])
    const isAllowed = (value: unknown): value is string => typeof value === 'string' && allowedValues.includes(value)
    const selected = isAllowed(input.value) ? input.value : isAllowed(meta.initial) ? meta.initial : ''
    const showWarning = selected === 'none'

    return (
        <SingleSelectField
            onChange={({ selected }) => input.onChange(selected)}
            selected={selected}
            required
            loading={false}
            error={null}
            label={displayName}
            filterable={false}
            tabIndex="0"
            helpText="If custom dhis.conf sets session.cookie.samesite, use the same value here."
            warning={showWarning}
            validationText={showWarning ? 'Not secure. Use only for local development.' : undefined}
        >
            {options.map((option) => (
                <SingleSelectOption key={option.value} {...option} />
            ))}
        </SingleSelectField>
    )
}
