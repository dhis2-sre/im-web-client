import { FORM_ERROR, setIn } from 'final-form'
import type { AnyObject } from 'final-form'
import type { FC } from 'react'
import { useCallback, useMemo } from 'react'
import { Form } from 'react-final-form'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Page, useActionAlert } from '../../components/index.ts'
import { useAuthAxios, useUncopyable } from '../../hooks/index.ts'
import { missingUncopyable } from '../../hooks/preset-payloads.ts'
import { useGroupedStackParameters } from '../../hooks/use-grouped-stack-parameters.ts'
import { usePresetSave } from '../../hooks/use-preset-save.ts'
import type { Deployment } from '../../types/index.ts'
import { initialValuesFor, useCompanionRemovalConfirm } from '../instance-form/companion-removal.tsx'
import { deploymentHasInstanceOf } from '../instance-form/deployment-instances.ts'
import { Dhis2V2Form, STACK_ID } from '../instance-form/dhis2-v2-form.tsx'
import { DEFAULT_TTL_SECONDS } from '../instance-form/fields/ttl-presets.ts'
import formStyles from '../instance-form/form.module.css'
import { presetFormValues } from '../instance-form/preset-values.ts'
import { CopyNotice } from './copy-notice.tsx'

type Kind = 'new' | 'edit' | 'duplicate' | 'instance'

const kindOf = ({ id, from, instanceId }: { id?: string; from: string | null; instanceId: string | null }): Kind => {
    if (id) {
        return 'edit'
    }
    if (from) {
        return 'duplicate'
    }
    return instanceId ? 'instance' : 'new'
}

/* New, edit, duplicate and save-from-an-instance share one page. Only edit changes the preset it
 * read; the others copy their source into a new preset, which can't carry its sensitive values. */
export const PresetForm: FC = () => {
    const navigate = useNavigate()
    const alert = useActionAlert()
    const { id } = useParams()
    const [searchParams] = useSearchParams()
    const from = searchParams.get('from')
    const instanceId = searchParams.get('instance')
    const kind = kindOf({ id, from, instanceId })
    const sourceUrl = { new: undefined, edit: `/presets/${id}`, duplicate: `/presets/${from}`, instance: `/deployments/${instanceId}` }[kind]
    const [{ data: source, error }] = useAuthAxios<Deployment>({ url: sourceUrl }, { manual: !sourceUrl, useCache: false })

    const { companions, stackDefaults, getIncludedParameters, loading: stacksLoading } = useGroupedStackParameters(STACK_ID)
    const { savePreset, updatePreset, activeStacks } = usePresetSave({ stackName: STACK_ID, getIncludedParameters, companions })
    const uncopyable = useUncopyable([STACK_ID, ...companions.map((companion) => companion.name)])

    const parent =
        kind === 'new' || !source
            ? { label: 'Presets', to: '/presets' }
            : { label: source.name ?? '', to: kind === 'instance' ? `/instances/${source.id}/details` : `/presets/${source.id}` }
    const cancel = useCallback(() => navigate(parent.to), [navigate, parent.to])

    const saved = useCallback(
        ({ id, error }: { id?: number; error?: string }, name: string) => {
            if (error) {
                return { [FORM_ERROR]: error }
            }
            alert.success(`Saved preset ${name}`)
            navigate(`/presets/${id}`)
            return undefined
        },
        [alert, navigate]
    )

    const saveEdit = useCallback(
        async (values: AnyObject, dirtyFields: Record<string, boolean>) => (source ? saved(await updatePreset(source, values, dirtyFields), values.name) : undefined),
        [saved, updatePreset, source]
    )
    const { submit: submitEdit, modal } = useCompanionRemovalConfirm({ deployment: kind === 'edit' ? source : undefined, companions, save: saveEdit, noun: 'preset' })
    const submitNew = useCallback(async (values: AnyObject) => saved(await savePreset(values), values.name), [saved, savePreset])

    /* The pgAdmin login and the like are required with no default, so a copy that can't carry them
     * has to ask for them again. */
    const isCopy = kind === 'duplicate' || kind === 'instance'
    const validate = useCallback(
        (values: AnyObject) =>
            isCopy ? Object.entries(missingUncopyable(values, uncopyable, activeStacks(values))).reduce((errors, [field, message]) => setIn(errors, field, message), {}) : {},
        [isCopy, uncopyable, activeStacks]
    )

    /* An edit starts from the preset alone. Everything else starts from the stack defaults, with the source
     * laid over them, so it waits for the stacks. */
    const initialValues = useMemo(() => {
        if (kind === 'edit') {
            return source && { ...initialValuesFor(source), name: source.name, groupName: source.groupName }
        }
        if (stacksLoading) {
            return undefined
        }
        const blank = { ttl: DEFAULT_TTL_SECONDS, ...stackDefaults }
        if (kind === 'new') {
            return blank
        }
        return source && { ...presetFormValues(source, { mainStackName: STACK_ID, initialValues: blank }), name: kind === 'duplicate' ? `${source.name}-copy` : source.name }
    }, [kind, source, stacksLoading, stackDefaults])

    const loadError =
        kind === 'instance'
            ? (error || (source && !deploymentHasInstanceOf(source, STACK_ID))) && {
                  title: "Couldn't load the instance",
                  description: error ? error.message : 'Only DHIS2 instances can be saved as presets.',
              }
            : error && { title: "Couldn't load the preset", description: error.message }

    /* The fetch starts in an effect, so the first render has neither data nor error and isn't loading yet. */
    if (!initialValues || loadError) {
        return <Page parent={parent} loading={!loadError} error={loadError || undefined} />
    }

    const title = { new: 'New preset', edit: `Edit ${source?.name}`, duplicate: `Duplicate ${source?.name}`, instance: `New preset from ${source?.name}` }[kind]

    return (
        <Page parent={parent} title={title} description={kind === 'new' ? 'A saved configuration to start new instances from. Nothing is deployed.' : undefined}>
            <div className={formStyles.form}>
                {isCopy && source && <CopyNotice source={source.name ?? ''} />}
                <Form onSubmit={kind === 'edit' ? submitEdit : submitNew} initialValues={initialValues} validate={validate} keepDirtyOnReinitialize>
                    {({ handleSubmit }) => (
                        <Dhis2V2Form
                            handleSubmit={handleSubmit}
                            handleCancel={cancel}
                            mode={kind === 'edit' ? 'edit-preset' : 'new-preset'}
                            deployment={kind === 'edit' ? source : undefined}
                        />
                    )}
                </Form>
            </div>
            {modal}
        </Page>
    )
}
