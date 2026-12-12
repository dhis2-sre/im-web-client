import { Button, ButtonStrip, Modal, ModalActions, ModalContent, ModalTitle, NoticeBox } from '@dhis2/ui'
import { useState } from 'react'
import type { FC } from 'react'
import { useActionAlert } from '../../../../components/index.ts'
import { useAuthAxios } from '../../../../hooks/index.ts'
import { errorMessage } from '../../../../utils/error-message.ts'
import { backupLabel } from '../../../databases/managed-database.ts'
import type { ManagedDatabase } from '../../../databases/managed-database.ts'
import { BackupFirst } from './backup-first.tsx'
import styles from './instance-database.module.css'

type RestoreBackupModalProps = {
    instanceId: number
    instanceName: string
    backup: ManagedDatabase
    /* The database the instance uses, which a restore leaves alone. */
    database: ManagedDatabase
    backups?: ManagedDatabase[]
    onClose: () => void
    onDone: () => void
}

/* A restore changes the instance's data and nothing else: the instance keeps using its database, and
 * the database keeps its contents. The dialog says both, since a restore is easily taken for a reset. */
export const RestoreBackupModal: FC<RestoreBackupModalProps> = ({ instanceId, instanceName, backup, database, backups, onClose, onDone }) => {
    const [backupFirst, setBackupFirst] = useState(true)
    const [error, setError] = useState<string>()
    const alert = useActionAlert()
    const [{ loading }, restore] = useAuthAxios({ url: `/instances/${instanceId}/restore`, method: 'POST' }, { manual: true, autoCancel: false })

    const submit = async () => {
        setError(undefined)
        try {
            await restore({ data: { databaseId: backup.id, backupFirst } })
            alert.success(backupFirst ? `Backing up ${instanceName}, then restoring it…` : `Restoring ${instanceName}…`)
            onDone()
            onClose()
        } catch (caught) {
            console.error(caught)
            setError(errorMessage(caught))
        }
    }

    return (
        <Modal small onClose={loading ? undefined : onClose}>
            <ModalTitle>Restore the backup of {backupLabel(backup)}?</ModalTitle>
            <ModalContent>
                <div className={styles.dialog}>
                    <p>
                        Replaces this instance&apos;s data with the backup. The instance keeps using <strong>{database.name}</strong>, which isn&apos;t changed. This can&apos;t be
                        undone.
                    </p>
                    <BackupFirst checked={backupFirst} onChange={setBackupFirst} backups={backups} disabled={loading} />
                    {error && (
                        <NoticeBox error title="Couldn't restore the backup">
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
                        Restore backup
                    </Button>
                </ButtonStrip>
            </ModalActions>
        </Modal>
    )
}
