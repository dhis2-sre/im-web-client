import { Button, ButtonStrip, Modal, ModalActions, ModalContent, ModalTitle, NoticeBox } from '@dhis2/ui'
import { useState } from 'react'
import type { FC } from 'react'
import { useActionAlert } from '../../../components/index.ts'
import { useAuthAxios, useDatabaseLabel } from '../../../hooks/index.ts'
import type { Deployment } from '../../../types/index.ts'
import { errorMessage } from '../../../utils/error-message.ts'
import type { ManagedDatabase, SeededInstance } from '../../databases/managed-database.ts'
import { BackupFirst } from '../details/database/backup-first.tsx'
import styles from '../details/database/instance-database.module.css'
import { databaseInstance } from '../details/database/use-instance-database.ts'
import { DATABASE_ID } from '../parameters.ts'

type RebuildInstanceModalProps = {
    deployment: Deployment
    onClose: () => void
    onDone: () => void
}

/* A rebuild is the backend's reset of every stack with no selector, which destroys each one and deploys
 * it again, so it loses more than the Database panel's reset and is named apart from it. It loads the
 * database as it is now, which may not be what the instance started from. */
export const RebuildInstanceModal: FC<RebuildInstanceModalProps> = ({ deployment, onClose, onDone }) => {
    const instances = deployment.instances ?? []
    const withDatabase = databaseInstance(instances as SeededInstance[])
    const databaseId = withDatabase?.parameters?.[DATABASE_ID]?.value
    const { label, loading } = useDatabaseLabel(databaseId)
    const named = !loading && label && label !== databaseId
    const [{ data: backups }] = useAuthAxios<ManagedDatabase[]>(`/instances/${withDatabase?.id}/backups`, { manual: !withDatabase, useCache: false, autoCatch: true })
    const [backupFirst, setBackupFirst] = useState(true)
    const [error, setError] = useState<string>()
    const [working, setWorking] = useState(false)
    const alert = useActionAlert()
    const [, execute] = useAuthAxios({ method: 'PUT', url: '' }, { manual: true, autoCancel: false })

    const submit = async () => {
        setError(undefined)
        setWorking(true)
        try {
            for (const instance of instances) {
                await execute({ url: `/instances/${instance.id}/reset`, params: instance.id === withDatabase?.id && backupFirst ? { backupFirst: true } : undefined })
            }
            alert.success(withDatabase && backupFirst ? `Backing up ${deployment.name}, then rebuilding it…` : `Rebuilding ${deployment.name}…`)
            onDone()
            onClose()
        } catch (caught) {
            console.error(caught)
            setError(errorMessage(caught))
            setWorking(false)
        }
    }

    return (
        <Modal small onClose={working ? undefined : onClose}>
            <ModalTitle>Rebuild {deployment.name}?</ModalTitle>
            <ModalContent>
                <div className={styles.dialog}>
                    <p>
                        Destroys every component of this instance and deploys it again with the same settings. Everything stored in it is lost: its database, its files and its
                        other components&apos; data.
                    </p>
                    {withDatabase && (
                        <p>
                            {named ? (
                                <>
                                    The database is loaded again from <strong>{label}</strong> as it is now.
                                </>
                            ) : (
                                <>The database is loaded again from the instance&apos;s database as it is now.</>
                            )}
                        </p>
                    )}
                    <p>This can&apos;t be undone.</p>
                    {withDatabase && <BackupFirst checked={backupFirst} onChange={setBackupFirst} backups={backups} disabled={working} />}
                    {error && (
                        <NoticeBox error title="Couldn't rebuild the instance">
                            {error}
                        </NoticeBox>
                    )}
                </div>
            </ModalContent>
            <ModalActions>
                <ButtonStrip end>
                    <Button secondary onClick={onClose} disabled={working}>
                        Cancel
                    </Button>
                    <Button destructive onClick={() => void submit()} loading={working}>
                        Rebuild instance
                    </Button>
                </ButtonStrip>
            </ModalActions>
        </Modal>
    )
}
