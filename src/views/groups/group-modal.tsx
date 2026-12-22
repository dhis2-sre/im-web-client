import { CheckboxField, InputField, SingleSelectField, SingleSelectOption } from '@dhis2/ui'
import type { FC } from 'react'
import { useState } from 'react'
import { FormModal, useActionAlert } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import type { Cluster, Group } from '../../types/index.ts'

/* Creates a group, or edits the one given. A group's name is its identity, so it can't be edited. */
export const GroupModal: FC<{ group?: Group; onComplete: () => void; onCancel: () => void }> = ({ group, onComplete, onCancel }) => {
    const alert = useActionAlert()
    const [name, setName] = useState(group?.name ?? '')
    const [namespace, setNamespace] = useState(group?.namespace ?? '')
    const [hostname, setHostname] = useState(group?.hostname ?? '')
    const [description, setDescription] = useState(group?.description ?? '')
    const [deployable, setDeployable] = useState(group ? (group.deployable ?? false) : true)
    const [clusterId, setClusterId] = useState<string | undefined>(group?.clusterId != null ? String(group.clusterId) : undefined)

    // An edit must offer the clusters as they are now, since saving sends the choice back
    const [{ data: clusters }] = useAuthAxios<Cluster[]>('/clusters', { useCache: !group })
    /* The select throws on a value none of its options has, which is every value until the clusters arrive. */
    const knownClusterId = clusters?.some((cluster) => String(cluster.id) === clusterId) ? clusterId : undefined
    const [, save] = useAuthAxios<Group>(group ? { url: `/groups/${group.name}`, method: 'PUT' } : { url: '/groups', method: 'POST' }, { manual: true })

    const onSubmit = async () => {
        const shared = { namespace, hostname, description, deployable }
        // A new group leaves the cluster out when none is chosen; an edit says null, which clears it. A cleared
        // select holds an empty string, so truthiness rather than a null check
        const cluster = clusterId ? Number(clusterId) : undefined
        const data = group ? { ...shared, clusterId: cluster ?? null } : { ...shared, name, ...(cluster !== undefined && { clusterId: cluster }) }
        await save({ data })
        alert.success(group ? `Saved ${group.name}` : `Created ${name}`)
        onComplete()
    }

    return (
        <FormModal
            title={group ? `Edit ${group.name}` : 'New group'}
            submitLabel={group ? 'Save' : 'Create group'}
            submitDisabled={!name.trim() || !namespace.trim() || !hostname.trim() || !description.trim()}
            errorTitle={group ? `Couldn't save ${group.name}` : "Couldn't create the group"}
            onSubmit={onSubmit}
            onCancel={onCancel}
        >
            {(busy) => (
                <>
                    {!group && <InputField label="Name" value={name} onChange={({ value }) => setName(value)} required disabled={busy} />}
                    <InputField label="Description" value={description} onChange={({ value }) => setDescription(value)} required disabled={busy} />
                    <InputField label="Namespace" value={namespace} onChange={({ value }) => setNamespace(value)} required disabled={busy} />
                    <InputField label="Hostname" value={hostname} onChange={({ value }) => setHostname(value)} required disabled={busy} />
                    <SingleSelectField label="Cluster" selected={knownClusterId} onChange={({ selected }) => setClusterId(selected)} clearable disabled={busy}>
                        {(clusters ?? []).map((cluster) => (
                            <SingleSelectOption key={cluster.id} label={cluster.name} value={String(cluster.id)} />
                        ))}
                    </SingleSelectField>
                    <CheckboxField label="Members can create instances" checked={deployable} onChange={({ checked }) => setDeployable(checked)} disabled={busy} />
                </>
            )}
        </FormModal>
    )
}
