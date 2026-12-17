import type { FC } from 'react'
import {
    CUSTOM_DHIS2_CONFIG,
    DATABASE_ID,
    IMAGE_REPOSITORY,
    IMAGE_TAG,
    WORKER_IMAGE_TAG,
    PARAMETER_LABELS,
    PGADMIN_PASSWORD,
    PGADMIN_USERNAME,
    SAME_SITE_COOKIES,
} from '../parameters.ts'
import { AllowedValuesSelect } from './allowed-values-select.tsx'
import { BooleanParameterCheckbox } from './boolean-parameter-checkbox.tsx'
import { ImageRepositorySelect } from './image-repository-select.tsx'
import { ImageTagSelect } from './image-tag-select.tsx'
import { ImmutableDatabaseField } from './immutable-database-field.tsx'
import { ImmutableParameterField } from './immutable-parameter-field.tsx'
import { IntergrationParameterSelect } from './intergration-parameter-select.tsx'
import type { ParameterFieldProps } from './parameter-field-props.ts'
import { SameSiteCookiesSelect } from './same-site-cookies-select.tsx'
import { TextParameterInput } from './text-parameter-input.tsx'
import { TextareaParameter } from './textarea-parameter.tsx'

export const ParameterField: FC<ParameterFieldProps> = ({ stackId, displayName, parameterName, valueType, allowedValues, sensitive, required, formMode, immutableReason }) => {
    if (immutableReason) {
        if (parameterName === DATABASE_ID) {
            return <ImmutableDatabaseField stackId={stackId} parameterName={parameterName} displayName={displayName} reason={immutableReason} />
        }
        return <ImmutableParameterField stackId={stackId} parameterName={parameterName} displayName={displayName} reason={immutableReason} />
    }

    if (valueType === 'boolean') {
        return <BooleanParameterCheckbox stackId={stackId} parameterName={parameterName} displayName={displayName} />
    }

    switch (parameterName) {
        case IMAGE_TAG:
            if (stackId === 'chap') {
                return <ImageTagSelect displayName={displayName} stackId={stackId} organization="dhis2-chap" repository="chap-core" registry="ghcr" />
            }
            return <ImageTagSelect displayName={displayName} stackId={stackId} />
        // The chap worker runs its own image, so it carries its own tag rather than sharing the api's.
        case WORKER_IMAGE_TAG:
            return <ImageTagSelect displayName={displayName} stackId={stackId} parameterName={parameterName} organization="dhis2-chap" repository="chap-worker" registry="ghcr" />
        case IMAGE_REPOSITORY:
            return <ImageRepositorySelect displayName={displayName} stackId={stackId} />
        case DATABASE_ID:
            return <IntergrationParameterSelect stackId={stackId} parameterName={parameterName} displayName={displayName} />
        case SAME_SITE_COOKIES:
            if (!allowedValues?.length) {
                return (
                    <TextParameterInput stackId={stackId} parameterName={parameterName} displayName={displayName} sensitive={sensitive} required={required} formMode={formMode} />
                )
            }
            return <SameSiteCookiesSelect stackId={stackId} parameterName={parameterName} displayName={displayName} allowedValues={allowedValues} />
        case PGADMIN_USERNAME:
            return (
                <TextParameterInput
                    stackId={stackId}
                    parameterName={parameterName}
                    displayName={PARAMETER_LABELS[PGADMIN_USERNAME]}
                    type="email"
                    sensitive={sensitive}
                    required={required}
                    formMode={formMode}
                />
            )
        case PGADMIN_PASSWORD:
            return (
                <TextParameterInput
                    stackId={stackId}
                    parameterName={parameterName}
                    displayName={displayName}
                    type="password"
                    sensitive={sensitive}
                    required={required}
                    formMode={formMode}
                />
            )
        case CUSTOM_DHIS2_CONFIG:
            return <TextareaParameter stackId={stackId} parameterName={parameterName} displayName={displayName} sensitive={sensitive} formMode={formMode} />
        default:
            if (allowedValues?.length) {
                return <AllowedValuesSelect stackId={stackId} parameterName={parameterName} displayName={displayName} allowedValues={allowedValues} required={required} />
            }
            return <TextParameterInput stackId={stackId} parameterName={parameterName} displayName={displayName} sensitive={sensitive} required={required} formMode={formMode} />
    }
}
