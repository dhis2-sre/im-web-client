import type { FC } from 'react'
import { ListPage, MomentFromNow } from '../../components/index.ts'
import type { ListColumn } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import type { Group, User } from '../../types/index.ts'

const names = (groups?: Group[]) => groups?.map((group) => group.name).join(', ')

const columns: ListColumn<User>[] = [
    { key: 'email', label: 'Email', render: (user) => user.email, sortValue: (user) => user.email, breakAnywhere: true },
    { key: 'validated', label: 'Email confirmed', render: (user) => (user.validated ? 'Yes' : 'No'), sortValue: (user) => (user.validated ? 1 : 0), nowrap: true },
    { key: 'created', label: 'Joined', render: (user) => <MomentFromNow date={user.createdAt} />, sortValue: (user) => user.createdAt, nowrap: true },
    { key: 'updated', label: 'Updated', render: (user) => <MomentFromNow date={user.updatedAt} />, sortValue: (user) => user.updatedAt, nowrap: true },
    { key: 'groups', label: 'Member of', render: (user) => names(user.groups) },
    { key: 'adminGroups', label: 'Admin of', render: (user) => names(user.adminGroups) },
]

export const UsersList: FC = () => {
    const [{ data, loading, error }] = useAuthAxios<User[]>('/users', { useCache: false })

    return (
        <ListPage
            title="Users"
            columns={columns}
            rows={data}
            rowKey={(user) => user.id}
            rowHref={(user) => `/users/${user.id}`}
            loading={loading}
            error={error ? { title: "Couldn't load users", description: error.message } : undefined}
            empty={{ title: 'No users' }}
        />
    )
}
