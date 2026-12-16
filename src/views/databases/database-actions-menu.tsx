import { useState } from 'react'
import type { FC } from 'react'
import { ActionsMenu, useActionAlert } from '../../components/index.ts'
import { useAuthAxios } from '../../hooks/index.ts'
import { baseURL } from '../../hooks/use-auth-axios.ts'
import type { ExternalDownload } from '../../types/index.ts'
import { CopyDatabaseModal } from './copy-database-modal.tsx'
import { lockHolder } from './database-markers.tsx'
import { UsageSentence } from './database-usage.tsx'
import type { ManagedDatabase } from './managed-database.ts'
import { RenameDatabaseModal } from './rename-database-modal.tsx'
import { ReplaceContentsModal } from './replace-contents-modal.tsx'

/* A database's actions: in a row's menu on the list, or as buttons in its details page's header, where
 * a delete leaves the page rather than refreshing it. */
export const DatabaseActionsMenu: FC<{ database: ManagedDatabase; refetch: () => void; buttons?: boolean; onDeleted?: () => void }> = ({
    database,
    refetch,
    buttons,
    onDeleted = refetch,
}) => {
    const [modal, setModal] = useState<'rename' | 'copy' | 'replace' | null>(null)
    const alert = useActionAlert()
    const fullName = `${database.groupName}/${database.name}`
    /* The backend refuses to delete or rename a database someone is editing, so the menu says so up front. */
    const locked = database.lock ? lockHolder(database.lock) : undefined
    const [, fetchDownloadLink] = useAuthAxios<ExternalDownload>({ url: `/databases/${database.id}/external`, method: 'post', data: { expiration: 60 } }, { manual: true })
    const [, deleteDatabase] = useAuthAxios({ url: `/databases/${database.id}`, method: 'delete' }, { manual: true })

    const download = async () => {
        try {
            const { data } = await fetchDownloadLink()
            const link = document.createElement('a')
            link.href = `${baseURL}/databases/external/${data.uuid}`
            link.target = '_blank'
            link.click()
        } catch (error) {
            console.error(error)
            alert.error(`Couldn't download ${fullName}`)
        }
    }

    const remove = async () => {
        try {
            await deleteDatabase()
            alert.success(`Deleted ${fullName}`)
            onDeleted()
        } catch (error) {
            console.error('Error deleting database:', error)
            alert.error(`Couldn't delete ${fullName}`)
        }
    }

    return (
        <>
            <ActionsMenu
                label={`Actions for ${database.name}`}
                buttons={buttons}
                items={[
                    { label: 'Download', onClick: download },
                    { label: 'Edit…', unavailable: locked, onClick: () => setModal('rename') },
                    { label: 'Copy…', onClick: () => setModal('copy') },
                    ...(database.type !== 'fs' ? [{ label: 'Replace contents…', unavailable: locked, onClick: () => setModal('replace') }] : []),
                    {
                        label: 'Delete',
                        destructive: true,
                        unavailable: locked,
                        confirm: {
                            title: `Delete ${database.name}?`,
                            message: (
                                <>
                                    Deletes the database{database.filestoreId ? ' and its linked filestore' : ''} from <strong>{database.groupName}</strong>.{' '}
                                    <UsageSentence databaseId={Number(database.id)} consequence="They keep running, but can no longer be reset." /> This can&apos;t be undone.
                                </>
                            ),
                            confirmLabel: 'Delete database',
                            destructive: true,
                            typed: { name: database.name },
                        },
                        onClick: remove,
                    },
                ]}
            />
            {modal === 'rename' && (
                <RenameDatabaseModal
                    onClose={() => setModal(null)}
                    onComplete={refetch}
                    databaseId={database.id}
                    currentName={database.name}
                    currentDescription={database.description}
                />
            )}
            {modal === 'copy' && (
                <CopyDatabaseModal
                    onClose={() => setModal(null)}
                    onComplete={refetch}
                    databaseId={database.id}
                    currentName={database.name}
                    currentGroup={database.groupName ?? ''}
                />
            )}
            {modal === 'replace' && <ReplaceContentsModal target={database} onClose={() => setModal(null)} onComplete={refetch} />}
        </>
    )
}
