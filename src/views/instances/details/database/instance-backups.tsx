import { Button, IconChevronRight16 } from '@dhis2/ui'
import prettyBytes from 'pretty-bytes'
import { useState } from 'react'
import type { FC } from 'react'
import { ActionsMenu, MomentFromNow, useActionAlert } from '../../../../components/index.ts'
import { useAuthAxios } from '../../../../hooks/index.ts'
import { baseURL } from '../../../../hooks/use-auth-axios.ts'
import type { ExternalDownload } from '../../../../types/index.ts'
import { backupLabel, hasFile } from '../../../databases/managed-database.ts'
import type { ManagedDatabase } from '../../../databases/managed-database.ts'
import styles from './instance-database.module.css'
import { RestoreBackupModal } from './restore-backup-modal.tsx'

type InstanceBackupsProps = {
    instanceId: number
    instanceName: string
    database: ManagedDatabase
    backups: ManagedDatabase[]
    /* Show only a count and the latest backup until opened, with each backup led by how long ago it was taken. */
    folded?: boolean
    /* A panel of its own under the database's: open, with Back up now in its heading. */
    card?: boolean
    /* The instance also runs CHAP, whose own database a backup leaves out. */
    withChap?: boolean
    onChanged: () => void
}

/* The lower part of the Data panel: the instance's backups, newest first, shown by when they were
 * taken. Folded, it is one line (how many, how recent) until opened. Backing up asks nothing: the name and the place are chosen for you. Restoring sits on the
 * backup it restores. */
export const InstanceBackups: FC<InstanceBackupsProps> = ({ instanceId, instanceName, database, backups, folded, card, withChap, onChanged }) => {
    const [restoring, setRestoring] = useState<ManagedDatabase>()
    const [open, setOpen] = useState(false)
    const alert = useActionAlert()
    const [{ loading: backingUp }, execute] = useAuthAxios<ExternalDownload>({ url: '', method: 'POST' }, { manual: true, autoCancel: false })
    const total = backups.reduce((sum, backup) => sum + (backup.size ?? 0), 0)

    const backUp = async () => {
        try {
            await execute({ url: `/instances/${instanceId}/backups` })
            alert.success(`Backing up ${instanceName}…`)
            onChanged()
        } catch (error) {
            console.error(error)
            alert.error(`Couldn't back up ${instanceName}`)
        }
    }

    const download = (backup: ManagedDatabase) => async () => {
        try {
            const { data } = await execute({ url: `/databases/${backup.id}/external`, data: { expiration: 60 } })
            window.open(`${baseURL}/databases/external/${data.uuid}`, '_blank', 'noopener,noreferrer')
        } catch (error) {
            console.error(error)
            alert.error("Couldn't download the backup")
        }
    }

    const remove = (backup: ManagedDatabase) => async () => {
        try {
            await execute({ url: `/databases/${backup.id}`, method: 'DELETE' })
            alert.success(`Deleted the backup of ${backupLabel(backup)}`)
            onChanged()
        } catch (error) {
            console.error(error)
            alert.error("Couldn't delete the backup")
        }
    }

    const items = backups.map((backup) => (
        <li key={backup.id} className={styles.backup}>
            {folded || card ? (
                /* When it was taken reads first; the exact time and its size share the quieter line under it. */
                <span className={styles.date}>
                    <span className={styles.ago}>
                        <MomentFromNow date={backup.createdAt ?? ''} />
                    </span>
                    <span className={styles.exact}>
                        {backupLabel(backup)} · {hasFile(backup) ? prettyBytes(backup.size ?? 0, { binary: true }) : 'Backing up…'}
                    </span>
                </span>
            ) : (
                <>
                    <span className={styles.date}>
                        {backupLabel(backup)}{' '}
                        <span className={styles.muted}>
                            (<MomentFromNow date={backup.createdAt ?? ''} />)
                        </span>
                    </span>
                    <span className={styles.size}>{hasFile(backup) ? prettyBytes(backup.size ?? 0, { binary: true }) : <span className={styles.muted}>Backing up…</span>}</span>
                </>
            )}
            <span className={styles.rowActions}>
                <Button small secondary disabled={!hasFile(backup)} onClick={() => setRestoring(backup)}>
                    Restore…
                </Button>
                <ActionsMenu
                    label={`Actions for the backup of ${backupLabel(backup)}`}
                    items={[
                        { label: 'Download', unavailable: hasFile(backup) ? undefined : 'Still backing up', onClick: download(backup) },
                        {
                            label: 'Delete',
                            destructive: true,
                            confirm: {
                                title: `Delete the backup of ${backupLabel(backup)}?`,
                                message: "This can't be undone.",
                                confirmLabel: 'Delete backup',
                                destructive: true,
                            },
                            onClick: remove(backup),
                        },
                    ]}
                />
            </span>
        </li>
    ))

    const restoreModal = restoring && (
        <RestoreBackupModal
            instanceId={instanceId}
            instanceName={instanceName}
            backup={restoring}
            database={database}
            backups={backups}
            onClose={() => setRestoring(undefined)}
            onDone={onChanged}
        />
    )

    /* A panel of its own: an action row like the ones above it, then the backups, newest first, under a rule. */
    if (card) {
        return (
            <>
                <div className={styles.actionRow}>
                    <div className={styles.actionTitle}>Backups</div>
                    <p className={styles.actionNote}>
                        Saves a copy of this instance&apos;s data that you can restore later. Backups are kept after the instance is deleted.
                        {withChap && <> CHAP&apos;s database isn&apos;t included.</>}
                    </p>
                    <div className={styles.actionButton}>
                        <Button small onClick={() => void backUp()} loading={backingUp}>
                            Back up now
                        </Button>
                    </div>
                </div>
                {backups.length > 0 && <ul className={`${styles.backupList} ${styles.cardBackupList}`}>{items}</ul>}
                {restoreModal}
            </>
        )
    }

    /* Folded, the backups are one more action row: what backing up does, Back up now, and a toggle
     * that only shows or hides the list beneath. */
    if (folded) {
        return (
            <div className={styles.backupsAsRow}>
                <div className={styles.actionRow}>
                    <div className={styles.actionText}>
                        <div className={styles.actionTitle}>Back up</div>
                        <p className={styles.actionNote}>Saves a copy of this instance&apos;s data that you can restore later. Backups are kept after the instance is deleted.</p>
                    </div>
                    <div className={styles.actionButton}>
                        <Button small onClick={() => void backUp()} loading={backingUp}>
                            Back up now
                        </Button>
                        {backups.length > 0 && (
                            <button type="button" className={styles.listToggle} aria-expanded={open} onClick={() => setOpen(!open)}>
                                <span className={styles.chevron} data-open={open ? '' : undefined}>
                                    <IconChevronRight16 />
                                </span>
                                {open ? 'Hide' : 'Show'} {backups.length} {backups.length === 1 ? 'backup' : 'backups'}
                            </button>
                        )}
                    </div>
                    {open && backups.length > 0 && <ul className={`${styles.backupList} ${styles.backupListInRow}`}>{items}</ul>}
                </div>
                {restoreModal}
            </div>
        )
    }

    return (
        <div className={styles.backups}>
            <div className={styles.backupsHeader}>
                <h3 className={styles.title}>
                    Backups
                    {backups.length > 0 && (
                        <span className={styles.count}>
                            {backups.length} · {prettyBytes(total, { binary: true })}
                        </span>
                    )}
                </h3>
                <Button small onClick={() => void backUp()} loading={backingUp}>
                    Back up now
                </Button>
            </div>
            {backups.length === 0 ? (
                <p className={styles.empty}>
                    No backups yet. A backup is a copy of this instance&apos;s data that you can restore later, and it stays after the instance is deleted.
                </p>
            ) : (
                <ul className={styles.backupList}>{items}</ul>
            )}
            {restoreModal}
        </div>
    )
}
