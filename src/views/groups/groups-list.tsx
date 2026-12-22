import { IconCheckmark16 } from '@dhis2/ui'
import type { FC } from 'react'
import { ListPage, MomentFromNow } from '../../components/index.ts'
import type { ListColumn } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import type { Group } from '../../types/index.ts'
import { NewGroupButton } from './new-group-button.tsx'

const columns: ListColumn<Group>[] = [
    { key: 'name', label: 'Name', render: (group) => group.name, detail: (group) => group.description, sortValue: (group) => group.name },
    { key: 'namespace', label: 'Namespace', render: (group) => group.namespace, sortValue: (group) => group.namespace },
    { key: 'hostname', label: 'Hostname', render: (group) => group.hostname, sortValue: (group) => group.hostname, breakAnywhere: true },
    { key: 'cluster', label: 'Cluster', render: (group) => group.cluster?.name, sortValue: (group) => group.cluster?.name ?? '' },
    { key: 'deployable', label: 'Can create instances', render: (group) => (group.deployable ? <IconCheckmark16 /> : null), align: 'center' },
    { key: 'created', label: 'Created', render: (group) => <MomentFromNow date={group.createdAt} />, sortValue: (group) => group.createdAt, nowrap: true },
    { key: 'updated', label: 'Updated', render: (group) => <MomentFromNow date={group.updatedAt} />, sortValue: (group) => group.updatedAt, nowrap: true },
]

export const GroupsList: FC = () => {
    const [{ data, loading, error }, refetch] = useAuthAxios<Group[]>('/groups', { useCache: false })

    return (
        <ListPage
            title="Groups"
            actions={<NewGroupButton onComplete={refetch} />}
            columns={columns}
            rows={data}
            rowKey={(group) => group.name}
            rowHref={(group) => `/groups/${group.name}`}
            loading={loading}
            error={error ? { title: "Couldn't load groups", description: error.message } : undefined}
            empty={{ title: 'No groups', description: 'Create one with New group.' }}
        />
    )
}
