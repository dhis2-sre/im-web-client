import { useEffect, useMemo } from 'react'
import type { FC } from 'react'
import { useNavigate } from 'react-router-dom'
import { useActionAlert } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import { useBulkDeploy } from '../../hooks/use-bulk-deploy.ts'
import { useGroupedStackParameters } from '../../hooks/use-grouped-stack-parameters.ts'
import type { Deployment } from '../../types/index.ts'
import { BulkDeployModal } from '../instance-form/bulk-deploy-modal.tsx'
import { STACK_ID } from '../instance-form/dhis2-v2-form.tsx'
import { DEFAULT_TTL_SECONDS } from '../instance-form/fields/ttl-presets.ts'
import { presetFormValues } from '../instance-form/preset-values.ts'

/* Creates several instances from a preset without passing through the form. The list rows may be stale, so the
 * preset is read again; the dialog opens on the row meanwhile and can create once the fresh values are in. */
export const CreateSeveralFromPreset: FC<{ preset: Deployment; onClose: () => void }> = ({ preset, onClose }) => {
    const navigate = useNavigate()
    const alert = useActionAlert()
    const [{ data: fresh, error }] = useAuthAxios<Deployment>(`/presets/${preset.id}`, { useCache: false })
    const { companions, stackDefaults, getIncludedParameters, loading: parametersLoading, error: parametersError } = useGroupedStackParameters(STACK_ID)
    const { bulkDeploy } = useBulkDeploy({ stackName: STACK_ID, getIncludedParameters, companions })

    useEffect(() => {
        const failed = error ?? parametersError
        if (failed) {
            alert.error(`Couldn't read ${preset.name}: ${failed.message}`)
            onClose()
        }
    }, [error, parametersError, alert, preset.name, onClose])

    /* Until the stacks are in, the resource totals would be missing. */
    const values = useMemo(
        () => (fresh && !parametersLoading ? presetFormValues(fresh, { mainStackName: STACK_ID, initialValues: { ttl: DEFAULT_TTL_SECONDS, ...stackDefaults } }) : undefined),
        [fresh, parametersLoading, stackDefaults]
    )

    return (
        <BulkDeployModal
            group={fresh?.groupName ?? preset.groupName}
            values={values}
            initialPrefix={fresh?.name ?? preset.name}
            onCancel={onClose}
            onDeploy={async (prefix, count) => {
                if (!values) {
                    return undefined
                }
                const { deployments, error: deployError } = await bulkDeploy(values, { prefix, count, fromPreset: { id: Number(preset.id), dirtyFields: {} } })
                if (deployError) {
                    return deployError
                }
                const created = deployments?.length ?? count
                alert.success(`Deploying ${created} ${created === 1 ? 'instance' : 'instances'}…`)
                onClose()
                navigate('/instances')
                return undefined
            }}
        />
    )
}
