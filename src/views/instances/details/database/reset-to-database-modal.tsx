import { Button, ButtonStrip, Modal, ModalActions, ModalContent, ModalTitle, NoticeBox } from '@dhis2/ui'
import moment from 'moment'
import { useState } from 'react'
import type { FC } from 'react'
import { useActionAlert } from '../../../../components/index.ts'
import { useAuthAxios } from '../../../../hooks/index.ts'
import { errorMessage } from '../../../../utils/error-message.ts'
import type { ManagedDatabase } from '../../../databases/managed-database.ts'
import { BackupFirst } from './backup-first.tsx'
import styles from './instance-database.module.css'

type ResetToDatabaseModalProps = {
    instanceId: number
    instanceName: string
    database: ManagedDatabase
    /* The database has changed since the instance last took its contents, so a reset loads something new. */
    changed: boolean
    /* The component that holds the data, so only it is reset and the rest keep theirs. */
    selector?: string
    backups?: ManagedDatabase[]
    onClose: () => void
    onDone: () => void
}

/* A reset loads the database as it is now, which may not be what the instance started from, so the
 * dialog says which database, when it last changed and who changed it. */
export const ResetToDatabaseModal: FC<ResetToDatabaseModalProps> = ({ instanceId, instanceName, database, changed, selector, backups, onClose, onDone }) => {
    const [backupFirst, setBackupFirst] = useState(true)
    const [error, setError] = useState<string>()
    const alert = useActionAlert()
    const [{ loading }, reset] = useAuthAxios({ url: `/instances/${instanceId}/reset`, method: 'PUT' }, { manual: true, autoCancel: false })

    const submit = async () => {
        setError(undefined)
        try {
            await reset({ params: { ...(selector ? { selector } : {}), backupFirst } })
            alert.success(backupFirst ? `Backing up ${instanceName}, then resetting it…` : `Resetting ${instanceName}…`)
            onDone()
            onClose()
        } catch (caught) {
            console.error(caught)
            setError(errorMessage(caught))
        }
    }

    return (
        <Modal small onClose={loading ? undefined : onClose}>
            <ModalTitle>Reset from {database.name}?</ModalTitle>
            <ModalContent>
                <div className={styles.dialog}>
                    <p>
                        Replaces this instance&apos;s data with{' '}
                        <strong>
                            {database.groupName}/{database.name}
                        </strong>{' '}
                        as it is now: last changed {moment(database.contentUpdatedAt).fromNow()}
                        {database.contentUpdatedBy ? ` by ${database.contentUpdatedBy}` : ''}. This can&apos;t be undone.
                    </p>
                    {changed && <p>The source has changed since this instance last matched it, so the data will differ from what you started with.</p>}
                    <BackupFirst checked={backupFirst} onChange={setBackupFirst} backups={backups} disabled={loading} />
                    {error && (
                        <NoticeBox error title="Couldn't reset the instance">
                            {error}
                        </NoticeBox>
                    )}
                </div>
            </ModalContent>
            <ModalActions>
                <ButtonStrip end>
                    <Button secondary onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button destructive onClick={() => void submit()} loading={loading}>
                        Reset from source
                    </Button>
                </ButtonStrip>
            </ModalActions>
        </Modal>
    )
}
