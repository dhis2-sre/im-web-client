import { Button, ButtonStrip, InputField, Modal, ModalActions, ModalContent, ModalTitle, NoticeBox, SingleSelectField, SingleSelectOption } from '@dhis2/ui'
import { useState } from 'react'
import type { FC } from 'react'
import { useActionAlert } from '../../../../components/index.ts'
import { useAuthAxios } from '../../../../hooks/index.ts'
import type { Database } from '../../../../types/index.ts'
import { errorMessage } from '../../../../utils/error-message.ts'
import type { ManagedDatabase } from '../../../databases/managed-database.ts'
import styles from './instance-database.module.css'

type SaveAsNewDatabaseModalProps = {
    instanceId: number
    instanceName: string
    groupName?: string
    /* The database the instance uses now, which stays as it is. */
    database: ManagedDatabase
    /* This instance is editing that database, which ends once it moves to the new one. */
    editing: boolean
    onClose: () => void
    onDone: () => void
}

const formats = new Map<string, { label: string; extension: string }>([
    ['custom', { label: 'Custom format (.pgc)', extension: '.pgc' }],
    ['plain', { label: 'Plain SQL (.sql.gz)', extension: '.sql.gz' }],
])

/* As in a document editor, saving as something new means carrying on in the new thing: the instance
 * uses the new database from then on. Unlike one, it doesn't get to save over it, since editing is
 * only taken when an instance is created. The dialog says so, and that the old one is left alone. */
export const SaveAsNewDatabaseModal: FC<SaveAsNewDatabaseModalProps> = ({ instanceId, instanceName, groupName, database, editing, onClose, onDone }) => {
    const [name, setName] = useState(instanceName)
    const [format, setFormat] = useState('custom')
    const [error, setError] = useState<string>()
    const extension = formats.get(format)?.extension ?? ''
    const alert = useActionAlert()
    const [{ loading }, saveAs] = useAuthAxios<Database>({ url: `/databases/save-as/${instanceId}`, method: 'post' }, { manual: true, autoCancel: false })

    const submit = async () => {
        setError(undefined)
        try {
            await saveAs({ data: { name: name.trim() + extension, format, moveInstance: true } })
            alert.success(`Saving as ${name.trim()}${extension}…`)
            onDone()
            onClose()
        } catch (caught) {
            console.error(caught)
            setError(errorMessage(caught))
        }
    }

    return (
        <Modal onClose={loading ? undefined : onClose}>
            <ModalTitle>Save instance data as new database</ModalTitle>
            <ModalContent>
                <div className={styles.dialog}>
                    <p>
                        Saves this instance&apos;s data as a new database
                        {groupName && (
                            <>
                                {' '}
                                in <strong>{groupName}</strong>
                            </>
                        )}
                        . This instance uses the new database from now on, but can&apos;t save over it. <strong>{database.name}</strong> isn&apos;t changed
                        {editing ? ', and your editing of it ends' : ''}.
                    </p>
                    <div className={styles.nameAndExtension}>
                        <InputField
                            className={styles.name}
                            label="Database name"
                            value={name}
                            onChange={({ value }) => setName(value ?? '')}
                            required
                            disabled={loading}
                            initialFocus
                        />
                        <span className={styles.extension}>{extension}</span>
                    </div>
                    <SingleSelectField selected={format} onChange={({ selected }) => setFormat(selected)} label="Format" disabled={loading}>
                        {Array.from(formats.entries()).map(([key, { label }]) => (
                            <SingleSelectOption key={key} label={label} value={key} />
                        ))}
                    </SingleSelectField>
                    {error && (
                        <NoticeBox error title="Couldn't save the database">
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
                    <Button primary onClick={() => void submit()} disabled={!name.trim()} loading={loading}>
                        Save as new database
                    </Button>
                </ButtonStrip>
            </ModalActions>
        </Modal>
    )
}
