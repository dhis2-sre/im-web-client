import { Button, ButtonStrip, InputField, Modal, ModalActions, ModalContent, ModalTitle, NoticeBox, SingleSelectField, SingleSelectOption } from '@dhis2/ui'
import { useState } from 'react'
import type { FC } from 'react'
import { useActionAlert } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import { errorMessage } from '../../utils/error-message.ts'
import styles from './database-management.module.css'
import { UsageSentence } from './database-usage.tsx'
import { backupLabel, hasFile } from './managed-database.ts'
import type { ManagedDatabase } from './managed-database.ts'

type ReplaceContentsModalProps = {
    target: ManagedDatabase
    onClose: () => void
    onComplete: () => void
}

type DatabaseGroup = { name: string; databases: ManagedDatabase[] }

const optionLabel = (db: ManagedDatabase) => (db.backupOf ? `${db.groupName}/Backup of ${db.backupOf.instanceName}, ${backupLabel(db)}` : `${db.groupName}/${db.name}`)

/* The action starts from the database being overwritten, since everything that matters about a replace
 * is about that one: who uses it, and that it keeps its identity while its contents change. */
export const ReplaceContentsModal: FC<ReplaceContentsModalProps> = ({ target, onClose, onComplete }) => {
    const [sourceId, setSourceId] = useState<string>()
    const [typed, setTyped] = useState('')
    const [error, setError] = useState<string>()
    const alert = useActionAlert()

    const [{ data: groups, loading: groupsLoading }] = useAuthAxios<DatabaseGroup[]>({ method: 'GET', url: '/databases' }, { useCache: false })
    const [{ loading }, replaceContents] = useAuthAxios({ url: `/databases/${target.id}/replace`, method: 'POST' }, { manual: true })

    const candidates = (groups ?? []).flatMap(({ databases }) => databases).filter((db) => db.id !== target.id && hasFile(db))
    const options = [...candidates.filter((db) => !db.backupOf), ...candidates.filter((db) => db.backupOf)].map((db) => ({ value: String(db.id), label: optionLabel(db) }))
    const chosen = options.find(({ value }) => value === sourceId)

    const onReplace = async () => {
        setError(undefined)
        try {
            await replaceContents({ data: { sourceId: Number(sourceId) } })
            alert.success(`Replaced the contents of ${target.name}`)
            onComplete()
            onClose()
        } catch (caught) {
            console.error(caught)
            setError(errorMessage(caught))
        }
    }

    return (
        <Modal onClose={loading ? undefined : onClose}>
            <ModalTitle>Replace the contents of {target.name}</ModalTitle>
            <ModalContent>
                <div className={styles.dialog}>
                    <SingleSelectField
                        label="Take the contents from"
                        placeholder="Choose a database"
                        selected={chosen ? chosen.value : undefined}
                        onChange={({ selected }) => setSourceId(selected)}
                        loading={groupsLoading}
                        disabled={loading}
                        filterable
                        noMatchText="No database matches"
                    >
                        {options.map(({ value, label }) => (
                            <SingleSelectOption key={value} label={label} value={value} />
                        ))}
                    </SingleSelectField>
                    {chosen && (
                        <ul className={styles.consequences}>
                            <li>
                                <strong>{target.name}</strong> keeps its name, group and the instances that use it.
                            </li>
                            <li>
                                Its contents become those of <strong>{chosen.label}</strong>, which isn&apos;t changed.
                            </li>
                            <li>
                                <UsageSentence databaseId={Number(target.id)} consequence="Each keeps its current data until it is next reset." />
                            </li>
                        </ul>
                    )}
                    {chosen && (
                        <InputField
                            name="typed-confirmation"
                            label={`Type ${target.name} to confirm`}
                            value={typed}
                            onChange={({ value }) => setTyped(value ?? '')}
                            autoComplete="off"
                        />
                    )}
                    {error && (
                        <NoticeBox error title="Couldn't replace the contents">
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
                    <Button destructive onClick={() => void onReplace()} disabled={!chosen || typed.trim() !== target.name} loading={loading}>
                        Replace contents
                    </Button>
                </ButtonStrip>
            </ModalActions>
        </Modal>
    )
}
