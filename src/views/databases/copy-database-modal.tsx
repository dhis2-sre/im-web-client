import { InputField, SingleSelectField, SingleSelectOption } from '@dhis2/ui'
import { FC, useEffect, useState } from 'react'
import { FormModal, useActionAlert } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import { Group } from '../../types/index.ts'

type CopyDatabaseModalProps = {
    onClose: () => void
    onComplete: () => void
    databaseId: number
    currentName: string
    currentGroup: string
}

/* "-copy" goes before the extension, so the copy keeps the format the name says it has. */
const copyName = (name: string) => name.replace(/(\.sql\.gz|\.pgc)?$/, (extension) => `-copy${extension}`)

export const CopyDatabaseModal: FC<CopyDatabaseModalProps> = ({ onClose, onComplete, databaseId, currentName, currentGroup }) => {
    const [newName, setNewName] = useState(copyName(currentName))
    const [group, setGroup] = useState(currentGroup)
    const alert = useActionAlert()
    /* Names only need to be unique within a group. */
    const sameName = newName.trim() === currentName && group === currentGroup

    const [{ data: groups, loading: groupsLoading }] = useAuthAxios<Group[]>({ method: 'GET', url: '/groups' })
    const [, copyDatabase] = useAuthAxios({ url: `/databases/${databaseId}/copy`, method: 'POST' }, { manual: true })

    useEffect(() => {
        if (groups && !groups.some(({ name }) => name === group)) {
            setGroup(groups[0]?.name ?? '')
        }
    }, [groups, group])

    const onCopy = async () => {
        await copyDatabase({ data: { group, name: newName.trim() } })
        alert.success(`Copied to ${group}/${newName.trim()}`)
        onComplete()
        onClose()
    }

    return (
        <FormModal
            title={`Copy ${currentName}`}
            submitLabel="Copy"
            submitDisabled={!newName.trim() || sameName || !group}
            errorTitle={`Couldn't copy ${currentName}`}
            onSubmit={onCopy}
            onCancel={onClose}
        >
            {(busy) => (
                <>
                    <InputField
                        name="newName"
                        label="Name of the copy"
                        value={newName}
                        onChange={({ value }) => setNewName(value ?? '')}
                        required
                        disabled={busy}
                        error={sameName}
                        validationText={sameName ? 'The original is already in this group. Choose another name or group.' : undefined}
                    />
                    <SingleSelectField
                        label="Copy to group"
                        selected={groups?.some(({ name }) => name === group) ? group : undefined}
                        onChange={({ selected }) => setGroup(selected)}
                        loading={groupsLoading}
                        disabled={busy}
                        filterable
                        noMatchText="No group matches"
                        required
                    >
                        {(groups ?? []).map(({ name }) => (
                            <SingleSelectOption key={name} label={name} value={name} />
                        ))}
                    </SingleSelectField>
                </>
            )}
        </FormModal>
    )
}
