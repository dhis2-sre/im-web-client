import { FileInputField, FileListItem, InputField } from '@dhis2/ui'
import type { FC } from 'react'
import { useState } from 'react'
import { FormModal, useActionAlert } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import type { Cluster } from '../../types/index.ts'
import styles from './cluster-modal.module.css'

/* Creates a cluster, or edits the one given. A new cluster needs its kubeconfig; an edit keeps the current
 * one unless another is chosen. */
export const ClusterModal: FC<{ cluster?: Cluster; onComplete: () => void; onCancel: () => void }> = ({ cluster, onComplete, onCancel }) => {
    const alert = useActionAlert()
    const [name, setName] = useState(cluster?.name ?? '')
    const [description, setDescription] = useState(cluster?.description ?? '')
    const [kubernetesConfiguration, setKubernetesConfiguration] = useState<File | null>(null)

    const [, save] = useAuthAxios<Cluster>(cluster ? { url: `/clusters/${cluster.id}`, method: 'PUT' } : { url: '/clusters', method: 'POST' }, { manual: true })

    const onSubmit = async () => {
        const data = new FormData()
        data.append('name', name)
        data.append('description', description)
        if (kubernetesConfiguration) {
            data.append('kubernetesConfiguration', kubernetesConfiguration)
        }
        await save({ data })
        alert.success(cluster ? `Saved ${name}` : `Created ${name}`)
        onComplete()
    }

    return (
        <FormModal
            title={cluster ? `Edit ${cluster.name}` : 'New cluster'}
            submitLabel={cluster ? 'Save' : 'Create cluster'}
            submitDisabled={!name.trim() || !description.trim() || (!cluster && !kubernetesConfiguration)}
            errorTitle={cluster ? `Couldn't save ${cluster.name}` : "Couldn't create the cluster"}
            onSubmit={onSubmit}
            onCancel={onCancel}
        >
            {(busy) => (
                <div className={styles.container}>
                    <InputField className={styles.field} label="Name" value={name} onChange={({ value }) => setName(value)} required disabled={busy} />
                    <InputField className={styles.field} label="Description" value={description} onChange={({ value }) => setDescription(value)} required disabled={busy} />
                    <FileInputField
                        className={styles.field}
                        label="Kubeconfig file"
                        buttonLabel={cluster ? 'Replace file' : 'Choose file'}
                        placeholder={cluster ? 'No new file chosen' : 'No file chosen'}
                        helpText={cluster ? 'Leave empty to keep the current file.' : undefined}
                        onChange={({ files }) => setKubernetesConfiguration(files[0] ?? null)}
                        required={!cluster}
                        disabled={busy}
                    >
                        {kubernetesConfiguration && <FileListItem label={kubernetesConfiguration.name} onRemove={() => setKubernetesConfiguration(null)} removeText="Remove" />}
                    </FileInputField>
                </div>
            )}
        </FormModal>
    )
}
