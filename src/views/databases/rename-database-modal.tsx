import { InputField } from '@dhis2/ui'
import { FC, useState } from 'react'
import { FormModal, useActionAlert } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import { Database, UpdateDatabaseRequest } from '../../types/index.ts'

type RenameDatabaseModalProps = {
    onClose: () => void
    onComplete: () => void
    databaseId: number
    currentName: string
    currentDescription: string
}

/* Edits the name and the description together, so it is titled and saved as an edit. */
export const RenameDatabaseModal: FC<RenameDatabaseModalProps> = ({ onClose, onComplete, databaseId, currentName, currentDescription }) => {
    const [newName, setNewName] = useState<string>(currentName)
    const [newDescription, setNewDescription] = useState<string>(currentDescription)
    const alert = useActionAlert()
    const unchanged = newName === currentName && newDescription === currentDescription

    const [, renameDatabase] = useAuthAxios<Database>({ url: `/databases/${databaseId}`, method: 'PUT' }, { manual: true })

    const onSave = async () => {
        await renameDatabase({ data: { name: newName, description: newDescription } as UpdateDatabaseRequest })
        alert.success(newName === currentName ? `Saved ${newName}` : `Renamed to ${newName}`)
        onComplete()
        onClose()
    }

    return (
        <FormModal
            title={`Edit ${currentName}`}
            submitLabel="Save"
            submitDisabled={unchanged || !newName.trim()}
            errorTitle={`Couldn't save ${currentName}`}
            onSubmit={onSave}
            onCancel={onClose}
        >
            {(busy) => (
                <>
                    <InputField label="Name" value={newName} onChange={({ value }) => setNewName(value ?? '')} required disabled={busy} />
                    <InputField label="Description" value={newDescription} onChange={({ value }) => setNewDescription(value ?? '')} disabled={busy} />
                </>
            )}
        </FormModal>
    )
}
