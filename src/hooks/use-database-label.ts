import { useMemo } from 'react'
import type { Database, GroupsWithDatabases } from '../types/index.ts'
import { useAuthAxios } from './use-auth-axios.ts'

/* An instance stores its database as an id, so anything showing that parameter back has to resolve
 * it to the name the form offered when it was picked. The id is the fallback while the request is in
 * flight and when the database has since been deleted, since it is still something a user can look
 * up. */
export const useDatabaseLabel = (databaseId?: string) => {
    const id = (databaseId ?? '').trim()
    const resolvable = id !== '' && id !== '0'
    const [{ data, loading }] = useAuthAxios<Database>(`/databases/${id}`, { manual: !resolvable, autoCatch: true })

    /* axios-hooks keeps the previous response while the next request is in flight and when it fails,
     * so a resolved label is only this id's while nothing is loading. Otherwise it could be the name
     * of the database asked about before this one. */
    if (loading || !resolvable || !data?.name) {
        return { label: id, loading: resolvable && loading }
    }

    return { label: data.groupName ? `${data.groupName}/${data.name}` : data.name, loading: false }
}

/* The same labels for a whole list at once, from one request rather than one per row. Keyed by id as the
 * parameter holds it, a string. An id the map doesn't have is shown as it is, like the fallback above, but
 * not while pending, when every id would be missing and the list would flash numbers. */
export const useDatabaseLabels = (enabled = true) => {
    const [{ data, error }] = useAuthAxios<GroupsWithDatabases[]>('/databases', { manual: !enabled, autoCatch: true })

    const labels = useMemo(
        () => new Map((data ?? []).flatMap(({ name: group, databases = [] }) => databases.map(({ id, name }) => [String(id), group ? `${group}/${name}` : (name ?? '')]))),
        [data]
    )
    return { labels, pending: enabled && !data && !error }
}
