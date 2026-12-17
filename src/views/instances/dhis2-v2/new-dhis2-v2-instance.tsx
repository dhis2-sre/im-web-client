import type { FC } from 'react'
import { useCallback, useMemo, useState } from 'react'
import { Form } from 'react-final-form'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Page } from '../../../components/index.ts'
import { useAuthAxios } from '../../../hooks/index.ts'
import { useBulkDeploy } from '../../../hooks/use-bulk-deploy.ts'
import { useDeploymentCreation } from '../../../hooks/use-deployment-creation.ts'
import { useGroupedStackParameters } from '../../../hooks/use-grouped-stack-parameters.ts'
import { usePresetSave } from '../../../hooks/use-preset-save.ts'
import type { Deployment } from '../../../types/index.ts'
import { BulkDeployModal } from '../../instance-form/bulk-deploy-modal.tsx'
import { Dhis2V2Form, STACK_ID } from '../../instance-form/dhis2-v2-form.tsx'
import { KEEP_PRESET_VALUE, SensitiveFieldHintContext } from '../../instance-form/fields/sensitive-field-hint.ts'
import { DEFAULT_TTL_SECONDS } from '../../instance-form/fields/ttl-presets.ts'
import formStyles from '../../instance-form/form.module.css'
import { FillFromPreset } from './preset-picker.tsx'
import { PresetSection } from './preset-section.tsx'
import { useNewInstanceSubmit } from './use-new-instance-submit.ts'

export const NewDhis2V2Instance: FC = () => {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const navigateToInstanceList = useCallback(() => {
        navigate('/instances')
    }, [navigate])

    const { companions, stackDefaults, getIncludedParameters, loading: stacksLoading } = useGroupedStackParameters(STACK_ID)
    const selection = { stackName: STACK_ID, getIncludedParameters, companions }
    const { createDeployment, createFromPreset, steps } = useDeploymentCreation(selection)
    const { bulkDeploy } = useBulkDeploy(selection)
    const { savePreset } = usePresetSave(selection)

    const [{ data: allPresets }, refetchPresets] = useAuthAxios<Deployment[]>('/presets', { autoCancel: false })
    const presets = useMemo(() => allPresets?.filter((preset) => preset.instances?.some((instance) => instance.stackName === STACK_ID)), [allPresets])
    const [sourcePreset, setSourcePreset] = useState<Deployment>()
    const { submit, bulk, openBulk, closeBulk, startBulk } = useNewInstanceSubmit({ createDeployment, createFromPreset, savePreset, bulkDeploy }, sourcePreset, refetchPresets)

    /* The form as it opens, and what Blank form goes back to: every stack's defaults, the companions' as well. */
    const blankValues = useMemo(() => ({ ttl: DEFAULT_TTL_SECONDS, ...stackDefaults }), [stackDefaults])

    /* The defaults are the form's initial values, so it waits for the stacks. Arriving later they would
     * re-initialise it, over a preset the address asked for if that answered first. */
    if (stacksLoading) {
        return <Page parent={{ label: 'Instances', to: '/instances' }} title="New instance" loading />
    }

    return (
        <Page parent={{ label: 'Instances', to: '/instances' }} title="New instance">
            <Form onSubmit={submit} keepDirtyOnReinitialize initialValues={blankValues}>
                {({ handleSubmit, values, form }) => (
                    <div className={formStyles.form}>
                        <FillFromPreset
                            presets={presets}
                            mainStackName={STACK_ID}
                            initialPresetId={searchParams.get('preset') ?? undefined}
                            blankValues={blankValues}
                            onLoaded={setSourcePreset}
                        />
                        {/* Blank sensitive fields stand for the preset's values when creating from one. */}
                        <SensitiveFieldHintContext.Provider value={sourcePreset ? KEEP_PRESET_VALUE : undefined}>
                            <Dhis2V2Form
                                handleCancel={navigateToInstanceList}
                                handleSubmit={handleSubmit}
                                name={values.name}
                                steps={steps}
                                mode="create"
                                deployment={sourcePreset}
                                footer={sourcePreset ? undefined : <PresetSection />}
                                onCreateSeveral={() => openBulk(form)}
                            />
                        </SensitiveFieldHintContext.Provider>
                    </div>
                )}
            </Form>
            {bulk && <BulkDeployModal group={bulk.values.groupName} values={bulk.values} initialPrefix={bulk.values.name ?? ''} onCancel={closeBulk} onDeploy={startBulk} />}
        </Page>
    )
}
