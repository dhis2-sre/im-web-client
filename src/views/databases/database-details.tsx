import { Button, IconArchive16, IconAttachment16, IconClockHistory16, IconFolder16, IconUser16 } from '@dhis2/ui'
import prettyBytes from 'pretty-bytes'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { DetailsTable, MetaFact, MetaLine, MomentFromNow, Mono, Page, Panel, useActionAlert, useConfirmedAction } from '../../components/index.ts'
import { useAuth, useAuthAxios } from '../../hooks/index.ts'
import { DatabaseActionsMenu } from './database-actions-menu.tsx'
import styles from './database-management.module.css'
import { DatabaseUsagePanel } from './database-usage.tsx'
import type { ManagedDatabase } from './managed-database.ts'

/* Who owns it, when it last changed and where it lives, in the instance page's order, then the files
 * saved with it. */
const databaseFacts = (db: ManagedDatabase): Record<string, ReactNode> => ({
    backup: db.backupOf && (
        <MetaFact icon={<IconArchive16 />}>
            Backup of {db.backupOf.instanceName}
            {db.backupOf.exists ? '' : ', which no longer exists'}
        </MetaFact>
    ),
    owner: db.user?.email && <MetaFact icon={<IconUser16 />}>Owned by {db.user.email}</MetaFact>,
    updated: db.updatedAt && (
        <MetaFact icon={<IconClockHistory16 />}>
            Changed <MomentFromNow date={db.contentUpdatedAt ?? db.updatedAt} />
            {db.contentUpdatedBy ? ` by ${db.contentUpdatedBy}` : ''}
        </MetaFact>
    ),
    group: db.groupName && <MetaFact icon={<IconFolder16 />}>{db.groupName}</MetaFact>,
    files: db.filestoreId && (
        <MetaFact icon={<IconAttachment16 />}>
            Files: <Link to={`/databases/${db.filestoreId}`}>{db.filestore?.name ?? `Filestore ${db.filestoreId}`}</Link>
            {db.filestore?.size ? ` (${prettyBytes(db.filestore.size)})` : ''}
        </MetaFact>
    ),
})

/* Everything else the database record holds, for whoever needs to find or refer to the dump itself.
 * Ids and paths are literal values, so they are set in monospace. */
const databaseDetails = (db: ManagedDatabase): Record<string, ReactNode> => ({
    'Type': db.type === 'fs' ? 'Filestore' : 'Database',
    'Size': db.size ? <span title={`${db.size.toLocaleString()} bytes`}>{prettyBytes(db.size)}</span> : 'Unknown',
    'Created': db.createdAt ? <MomentFromNow date={db.createdAt} /> : 'Unknown',
    'Storage path': db.url ? <Mono>{db.url}</Mono> : 'No file',
    'Slug': <Mono>{db.slug}</Mono>,
    'ID': <Mono>{db.id}</Mono>,
    'Download links': db.externalDownloads?.length ? `${db.externalDownloads.length} open` : undefined,
})

/* The details with who is editing the database, which the page builds itself because it needs hooks.
 * It sits where the record's other states are, before the dates. */
const detailsRows = (db: ManagedDatabase, editedBy: ReactNode): Record<string, ReactNode> => {
    const { Type, Size, ...rest } = databaseDetails(db)
    return { Type, Size, 'Being edited by': editedBy, ...rest }
}

export const DatabaseDetails = () => {
    const navigate = useNavigate()
    const { id } = useParams()
    const [{ data: db, loading, error }, refetch] = useAuthAxios<ManagedDatabase>(`databases/${id}`)
    const { currentUser, isAdministrator } = useAuth()
    const alert = useActionAlert()
    const { confirm, modal: confirmation } = useConfirmedAction()
    const [{ loading: ending }, endEditing] = useAuthAxios({ url: `/databases/${id}/lock`, method: 'DELETE' }, { manual: true })

    const end = async (name: string, own: boolean) => {
        try {
            await endEditing()
            alert.success(own ? `Stopped editing ${name}` : `Ended the editing of ${name}`)
            void refetch()
        } catch (caught) {
            console.error(caught)
            alert.error(own ? "Couldn't stop editing" : "Couldn't end the editing")
        }
    }

    /* Whoever is editing can end it, and so can the group's administrators, so a forgotten session
     * doesn't hold the database for good. */
    const lock = db?.lock
    const own = Boolean(lock && lock.userId === currentUser?.id)
    const mayEnd = Boolean(lock && (isAdministrator || currentUser?.adminGroups?.some((group) => group.name === db?.groupName) || own))
    const editedBy: ReactNode =
        db && lock ? (
            <span className={styles.inline}>
                <span>
                    {own ? 'You' : lock.user?.email || 'Someone'}, from <Link to={`/instances/${lock.instance?.deploymentId}/details`}>{lock.instance?.name || 'an instance'}</Link>
                    {lock.createdAt && (
                        <>
                            , since <MomentFromNow date={lock.createdAt} />
                        </>
                    )}
                </span>
                {mayEnd && (
                    <Button
                        small
                        secondary
                        disabled={ending}
                        onClick={() =>
                            confirm(
                                own
                                    ? {
                                          title: `Stop editing ${db.name}?`,
                                          message: "Anything you changed since your last save stays in the instance, but isn't in the database. Others can then edit it.",
                                          confirmLabel: 'Stop editing',
                                      }
                                    : {
                                          title: `End the editing of ${db.name}?`,
                                          message: `${lock.user?.email || 'They'} keeps the instance and its data, but can no longer save over this database. Others can then edit it.`,
                                          confirmLabel: 'End editing',
                                      },
                                () => void end(db.name, own)
                            )
                        }
                    >
                        {own ? 'Stop editing' : 'End editing'}
                    </Button>
                )}
            </span>
        ) : (
            'Nobody'
        )

    return (
        <Page
            parent={{ label: 'Databases', to: '/databases' }}
            title={db?.name}
            description={db?.description || undefined}
            band
            actions={db && <DatabaseActionsMenu database={db} buttons refetch={() => void refetch()} onDeleted={() => navigate('/databases')} />}
            loading={loading && !db}
            error={error && !db ? { title: "Couldn't load the database", description: error.message } : undefined}
            summary={db && <MetaLine items={databaseFacts(db)} />}
        >
            {db && db.type !== 'fs' && <DatabaseUsagePanel key={`${db.contentUpdatedAt}-${db.lock?.instanceId ?? ''}`} databaseId={Number(db.id)} />}
            {db && (
                <Panel title="Details" flush>
                    <DetailsTable rows={detailsRows(db, editedBy)} />
                </Panel>
            )}
            {confirmation}
        </Page>
    )
}
