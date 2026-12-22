import type { FC } from 'react'
import { ListPage, MomentFromNow } from '../../components/index.ts'
import type { ListColumn } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import type { Cluster } from '../../types/index.ts'
import { NewClusterButton } from './new-cluster-button.tsx'

const columns: ListColumn<Cluster>[] = [
    { key: 'name', label: 'Name', render: (cluster) => cluster.name, detail: (cluster) => cluster.description, sortValue: (cluster) => cluster.name },
    { key: 'groups', label: 'Groups', render: (cluster) => cluster.groups?.map((group) => group.name).join(', ') },
    { key: 'created', label: 'Created', render: (cluster) => <MomentFromNow date={cluster.createdAt} />, sortValue: (cluster) => cluster.createdAt, nowrap: true },
    { key: 'updated', label: 'Updated', render: (cluster) => <MomentFromNow date={cluster.updatedAt} />, sortValue: (cluster) => cluster.updatedAt, nowrap: true },
]

export const ClustersList: FC = () => {
    const [{ data, loading, error }, refetch] = useAuthAxios<Cluster[]>('/clusters', { useCache: false })

    return (
        <ListPage
            title="Clusters"
            actions={<NewClusterButton onComplete={refetch} />}
            columns={columns}
            rows={data}
            rowKey={(cluster) => cluster.id}
            rowHref={(cluster) => `/clusters/${cluster.id}`}
            loading={loading}
            error={error ? { title: "Couldn't load clusters", description: error.message } : undefined}
            empty={{ title: 'No clusters', description: 'Create one with New cluster.' }}
        />
    )
}
