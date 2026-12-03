import { IconDimensionData16, IconTerminalWindow16, NoticeBox } from '@dhis2/ui'
import type { AxiosRequestConfig } from 'axios'
import moment from 'moment'
import prettyBytes from 'pretty-bytes'
import { useState } from 'react'
import type { FC, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ActionsMenu, ItemPanelList, MomentFromNow, Panel, useActionAlert } from '../../../../components/index.ts'
import type { ActionItem } from '../../../../components/index.ts'
import { STACK_NAMES } from '../../../../constants.ts'
import { useAuth, useAuthAxios } from '../../../../hooks/index.ts'
import { useDataLayout } from '../../../../prototype/data-layout.ts'
import type { Deployment } from '../../../../types/index.ts'
import { errorMessage } from '../../../../utils/error-message.ts'
import type { SeededInstance } from '../../../databases/managed-database.ts'
import { InstanceBackups } from './instance-backups.tsx'
import styles from './instance-database.module.css'
import { ResetToDatabaseModal } from './reset-to-database-modal.tsx'
import { SaveAsNewDatabaseModal } from './save-as-new-database-modal.tsx'
import { useInstanceDatabase } from './use-instance-database.ts'

type InstanceDatabaseProps = {
    deployment: Deployment
    instance: SeededInstance
    /* The component that holds the data, so a reset leaves the others alone. */
    resetSelector?: string
    /* Under a Data tab, where a Data heading would repeat it. */
    hideTitle?: boolean
    onChanged: () => void
}

/* An instance's data last matched its database when it was created, reset or saved. Within a few
 * minutes of its creation that was the creation, which is the plainer thing to say. */
const lastMatched = (instance: SeededInstance) =>
    Math.abs(moment(instance.seededAt).diff(instance.createdAt, 'minutes')) < 10 ? 'this instance was created' : 'this instance last matched it'

const Fact: FC<{ label: string; children: ReactNode }> = ({ label, children }) => (
    <div className={styles.fact}>
        <dt className={styles.label}>{label}</dt>
        <dd className={styles.value}>{children}</dd>
    </div>
)

/* One action as a row: its name, one sentence on what it does to the data, and its button under
 * them. The button goes through ActionsMenu so confirmation, busy state and refusals behave as
 * everywhere else. */
const ActionRow: FC<{ title: string; item: ActionItem; menuLabel: string; marked?: boolean; children: ReactNode }> = ({ title, item, menuLabel, marked, children }) => (
    <div className={marked ? `${styles.actionRow} ${styles.actionRowMarked}` : styles.actionRow}>
        <div className={styles.actionText}>
            <div className={styles.actionTitle}>{title}</div>
            <p className={styles.actionNote}>{children}</p>
        </div>
        <div className={styles.actionButton}>
            <ActionsMenu label={menuLabel} buttons items={[item]} />
        </div>
    </div>
)

/* One fact set in type alone: a small grey label, the value bold beneath it, and a quiet line under that. */
const FactTile: FC<{ label: string; note?: ReactNode; className?: string; children: ReactNode }> = ({ label, note, className, children }) => (
    <div className={[styles.factTile, className].filter(Boolean).join(' ')}>
        <dt className={styles.label}>{label}</dt>
        <dd className={styles.factValue}>{children}</dd>
        {note && <dd className={styles.factNote}>{note}</dd>}
    </div>
)

/* How much of its volume the instance's data fills, drawn only as a proportion: the words beside it carry the numbers. */
const SizeMeter: FC<{ used: number; allocated: number }> = ({ used, allocated }) => {
    const share = Math.min(1, used / allocated)
    return (
        <span className={styles.meter} role="presentation">
            <span className={styles.meterFill} style={{ width: `${Math.max(share * 100, 1)}%` }} data-nearly-full={share >= 0.85 ? '' : undefined} />
        </span>
    )
}

/* The page's Data section: one panel about the instance's data, set apart from the Running section,
 * which is the machinery. By default it is one row of facts (the source database, when it last
 * changed, the last backup, the size) and then every action as a row: its name, one sentence on
 * what it does to the data, and its button. The rows don't say which copy they act on: Save over the source shows only on
 * the one instance that holds editing, which is taken when an instance is created, so nothing here
 * starts, stops or reports it. Backups fold away below. The two earlier takes (combined, two
 * columns) stay behind ?data= for comparison while the design is settled. */
export const InstanceDatabase: FC<InstanceDatabaseProps> = ({ deployment, instance, resetSelector, hideTitle, onChanged }) => {
    const { database, backups, size, error, refetch } = useInstanceDatabase(instance)
    const { currentUser } = useAuth()
    const alert = useActionAlert()
    const [dialog, setDialog] = useState<'saveAs' | 'reset' | null>(null)
    const layout = useDataLayout()
    const [, execute] = useAuthAxios({ url: '', method: 'POST' }, { manual: true, autoCancel: false })

    if (!database) {
        return error ? (
            <ItemPanelList title="Data" hideTitle={hideTitle}>
                <Panel title="Database">
                    <NoticeBox warning title="This instance's database no longer exists">
                        The instance keeps running with the data it has, but it can&apos;t be reset or saved.
                    </NoticeBox>
                </Panel>
            </ItemPanelList>
        ) : null
    }

    const instanceId = Number(instance.id)
    const name = deployment.name
    const session = database.lock
    const editingHere = session?.instanceId === instance.id
    const editingMine = editingHere && session?.userId === currentUser?.id
    const changed = moment(database.contentUpdatedAt).isAfter(instance.seededAt)
    const changedNote = `The source has changed since ${lastMatched(instance)}`
    const refresh = () => {
        refetch()
        onChanged()
    }

    const run = async (request: AxiosRequestConfig, done: string, failed: string) => {
        try {
            await execute(request)
            alert.success(done)
            refresh()
        } catch (caught) {
            console.error(caught)
            alert.error(`${failed}: ${errorMessage(caught)}`)
            refresh()
        }
    }

    const save = () => run({ url: `/databases/save/${instanceId}` }, `Saving to ${database.name}…`, "Couldn't save")

    const saveRefusal = session && !editingMine ? `${session.user?.email || 'Someone else'} is editing this database` : changed ? changedNote : undefined

    const saveItem: ActionItem = {
        label: 'Save to source',
        unavailable: saveRefusal,
        confirm: {
            title: `Save to ${database.name}?`,
            message: (
                <>
                    Writes this instance&apos;s data over{' '}
                    <strong>
                        {database.groupName}/{database.name}
                    </strong>
                    .
                    {(database.usedBy ?? 1) > 1 &&
                        ` ${(database.usedBy ?? 1) - 1} other ${database.usedBy === 2 ? 'instance uses' : 'instances use'} it, and each keeps its current data until it is next reset.`}
                </>
            ),
            confirmLabel: 'Save to source',
        },
        onClick: save,
    }
    const instanceItems: ActionItem[] = [
        { label: 'Save as new database…', onClick: () => setDialog('saveAs') },
        { label: 'Reset from source…', destructive: true, onClick: () => setDialog('reset') },
    ]

    const seedLink = (
        <Link to={`/databases/${database.id}`}>
            {database.groupName}/{database.name}
        </Link>
    )
    const lastChanged = (
        <>
            <MomentFromNow date={database.contentUpdatedAt ?? ''} />
            {database.contentUpdatedBy ? ` by ${database.contentUpdatedBy}` : ''}
        </>
    )
    const sizeValue = size && (
        <>
            {prettyBytes(size.usedBytes, { binary: true })}
            {size.allocatedBytes ? (
                <>
                    <span className={styles.muted}> of {prettyBytes(size.allocatedBytes, { binary: true })}</span>
                    <SizeMeter used={size.usedBytes} allocated={size.allocatedBytes} />
                </>
            ) : null}
        </>
    )

    const latestBackup = backups?.[0]
    const rows = (
        <>
            <dl className={styles.factTiles}>
                <FactTile label="Source database">
                    <Link to={`/databases/${database.id}`}>
                        {database.groupName}/{database.name}
                    </Link>
                </FactTile>
                <FactTile label="Last backup" className={styles.factTileBackup}>
                    {latestBackup ? <MomentFromNow date={latestBackup.createdAt ?? ''} /> : <span className={styles.muted}>None yet</span>}
                </FactTile>
                {size && (
                    <FactTile label="Size" note={size.allocatedBytes ? <SizeMeter used={size.usedBytes} allocated={size.allocatedBytes} /> : undefined}>
                        {prettyBytes(size.usedBytes, { binary: true })}
                        {size.allocatedBytes ? <span className={styles.muted}> of {prettyBytes(size.allocatedBytes, { binary: true })}</span> : null}
                    </FactTile>
                )}
            </dl>
            <div className={styles.actionRows}>
                {editingMine && (
                    <ActionRow title="Save to source" item={saveItem} marked menuLabel={`Save ${name}'s data to ${database.name}`}>
                        Writes this instance&apos;s data over the source database.
                    </ActionRow>
                )}
                <ActionRow title="Save as new database" item={instanceItems[0]} menuLabel={`Save ${name}'s data as a new database`}>
                    Saves this instance&apos;s data to a new database and makes it this instance&apos;s source. The current source isn&apos;t changed.
                </ActionRow>
                <ActionRow title="Reset from source" item={instanceItems[1]} menuLabel={`Reset ${name} from ${database.name}`}>
                    Replaces this instance&apos;s database with the source as it is now. Changes made here since then are lost.
                </ActionRow>
            </div>
        </>
    )

    const combined = (
        <div className={styles.combined}>
            <dl className={styles.factRow}>
                <Fact label="Source database">{seedLink}</Fact>
                <Fact label="Source last changed">{lastChanged}</Fact>
                {sizeValue && <Fact label="This instance's data">{sizeValue}</Fact>}
            </dl>
            <div className={styles.combinedActions}>
                <ActionsMenu label={`Data actions for ${name}`} buttons items={[editingMine && saveItem, ...instanceItems]} />
            </div>
        </div>
    )

    const split = (
        <div className={styles.columns}>
            <section className={styles.column} aria-labelledby="data-instance-title">
                <h3 id="data-instance-title" className={styles.title}>
                    <IconTerminalWindow16 />
                    This instance&apos;s data
                </h3>
                {sizeValue && (
                    <dl className={styles.facts}>
                        <Fact label="Size">{sizeValue}</Fact>
                    </dl>
                )}
                <div className={styles.columnActions}>
                    <ActionsMenu label={`Actions on ${name}'s data`} buttons items={instanceItems} />
                </div>
            </section>
            <section className={styles.column} aria-labelledby="data-database-title">
                <h3 id="data-database-title" className={styles.title}>
                    <IconDimensionData16 />
                    Source database
                </h3>
                <dl className={styles.facts}>
                    <Fact label="Name">{seedLink}</Fact>
                    <Fact label="Last changed">{lastChanged}</Fact>
                </dl>
                {editingMine && (
                    <div className={styles.columnActions}>
                        <ActionsMenu label={`Actions on ${database.name}`} buttons items={[saveItem]} />
                    </div>
                )}
            </section>
        </div>
    )

    return (
        <>
            <ItemPanelList title="Data" hideTitle={hideTitle}>
                {layout === 'rows' ? (
                    <>
                        <section className={styles.panel} aria-label="Database">
                            {rows}
                        </section>
                        <section className={styles.panel} aria-label="Backups">
                            <InstanceBackups
                                instanceId={instanceId}
                                instanceName={name}
                                database={database}
                                backups={backups ?? []}
                                card
                                withChap={deployment.instances?.some((stack) => stack.stackName === STACK_NAMES.CHAP)}
                                onChanged={refresh}
                            />
                        </section>
                    </>
                ) : (
                    <section className={styles.panel} aria-label="Database and backups">
                        {layout === 'split' ? split : combined}
                        <InstanceBackups instanceId={instanceId} instanceName={name} database={database} backups={backups ?? []} onChanged={refresh} />
                    </section>
                )}
            </ItemPanelList>
            {dialog === 'saveAs' && (
                <SaveAsNewDatabaseModal
                    instanceId={instanceId}
                    instanceName={name}
                    groupName={deployment.groupName}
                    database={database}
                    editing={editingMine}
                    onClose={() => setDialog(null)}
                    onDone={refresh}
                />
            )}
            {dialog === 'reset' && (
                <ResetToDatabaseModal
                    instanceId={instanceId}
                    instanceName={name}
                    database={database}
                    changed={changed}
                    selector={resetSelector}
                    backups={backups}
                    onClose={() => setDialog(null)}
                    onDone={refresh}
                />
            )}
        </>
    )
}
