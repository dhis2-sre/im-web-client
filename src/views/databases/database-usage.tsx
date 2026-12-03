import { DataTable, DataTableBody, DataTableCell, DataTableColumnHeader, DataTableHead, DataTableRow, Tag } from '@dhis2/ui'
import { Fragment } from 'react'
import type { FC } from 'react'
import { Link } from 'react-router-dom'
import { MomentFromNow, NonIdealState, Panel } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import styles from './database-management.module.css'
import { instanceCount } from './managed-database.ts'
import type { DatabaseUsage } from './managed-database.ts'

const useDatabaseUsage = (databaseId: number) => {
    const [{ data, loading }] = useAuthAxios<DatabaseUsage>(`/databases/${databaseId}/usage`, { useCache: false, autoCatch: true })
    return { usage: data, loading }
}

/* Who uses a database, as one sentence for the dialogs that change or delete it. It is a fragment, so
 * it can sit inside a sentence or a list item. */
export const UsageSentence: FC<{ databaseId: number; consequence?: string }> = ({ databaseId, consequence }) => {
    const { usage } = useDatabaseUsage(databaseId)

    if (!usage) {
        return null
    }

    const { instances, hidden } = usage
    if (instances.length === 0 && hidden === 0) {
        return <>No instance uses it.</>
    }

    return (
        <>
            Used by{' '}
            {instances.map((instance, index) => (
                <Fragment key={instance.instanceId}>
                    {index > 0 && ', '}
                    <strong>{instance.name}</strong>
                </Fragment>
            ))}
            {hidden > 0 && (instances.length > 0 ? ` and ${instanceCount(hidden)} in other groups` : `${instanceCount(hidden)} in other groups`)}.{consequence && ` ${consequence}`}
        </>
    )
}

/* A database serves instances its maintainer may not own or even see, so the page names the ones the
 * viewer may see and counts the rest. */
export const DatabaseUsagePanel: FC<{ databaseId: number }> = ({ databaseId }) => {
    const { usage, loading } = useDatabaseUsage(databaseId)

    if (!usage) {
        return loading ? (
            <Panel title="Used by">
                <NonIdealState variant="loading" title="Loading…" />
            </Panel>
        ) : null
    }

    const { instances, hidden } = usage
    if (instances.length === 0 && hidden === 0) {
        return (
            <Panel title="Used by">
                <NonIdealState variant="empty" title="Not used by any instance" />
            </Panel>
        )
    }

    return (
        <Panel title="Used by" flush>
            {instances.length > 0 && (
                <DataTable>
                    <DataTableHead>
                        <DataTableRow>
                            <DataTableColumnHeader>Instance</DataTableColumnHeader>
                            <DataTableColumnHeader>Group</DataTableColumnHeader>
                            <DataTableColumnHeader>Owner</DataTableColumnHeader>
                            <DataTableColumnHeader>Its data</DataTableColumnHeader>
                        </DataTableRow>
                    </DataTableHead>
                    <DataTableBody>
                        {instances.map((instance) => (
                            <DataTableRow key={instance.instanceId}>
                                <DataTableCell staticStyle>
                                    <Link to={`/instances/${instance.deploymentId}/details`}>{instance.name}</Link>
                                    {instance.editing && (
                                        <>
                                            {' '}
                                            <Tag neutral>Editing</Tag>
                                        </>
                                    )}
                                </DataTableCell>
                                <DataTableCell staticStyle>{instance.groupName}</DataTableCell>
                                <DataTableCell staticStyle>{instance.owner}</DataTableCell>
                                <DataTableCell staticStyle>
                                    Matched <MomentFromNow date={instance.seededAt} />
                                    {instance.stale && <span className={styles.stale}>, before the last change</span>}
                                </DataTableCell>
                            </DataTableRow>
                        ))}
                    </DataTableBody>
                </DataTable>
            )}
            {hidden > 0 && <p className={styles.footnote}>And {instanceCount(hidden)} in groups you can&apos;t see.</p>}
        </Panel>
    )
}
