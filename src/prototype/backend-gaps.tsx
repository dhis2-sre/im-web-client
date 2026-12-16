import { DataTable, DataTableBody, DataTableCell, DataTableColumnHeader, DataTableHead, DataTableRow } from '@dhis2/ui'
import type { FC, ReactNode } from 'react'
import { Page, Panel } from '../components/index.ts'
import styles from './backend-gaps.module.css'

type Gap = { need: string; assumes: ReactNode; today: ReactNode }

const gaps: Gap[] = [
    {
        need: 'Save as new database',
        assumes: (
            <>
                <code className={styles.code}>POST /databases/save-as/:instanceId</code> takes <code className={styles.code}>moveInstance: true</code>: the instance&apos;s{' '}
                <code className={styles.code}>DATABASE_ID</code> moves to the new database, and any lock it held on the old one is released.
            </>
        ),
        today: (
            <>
                Save As creates the database but leaves <code className={styles.code}>DATABASE_ID</code> alone, and that parameter is immutable after deploy.
            </>
        ),
    },
    {
        need: 'Save to database',
        assumes: <>The lock stays after a save. A save is refused when the database has changed since the instance last matched it, and marks the instance as matching again.</>,
        today: (
            <>
                <code className={styles.code}>POST /databases/save/:instanceId</code> exists. It takes the lock for the save if nobody holds it and releases it afterwards; a lock
                held before stays. It doesn&apos;t check for a changed database.
            </>
        ),
    },
    {
        need: '"The database has changed"',
        assumes: (
            <>
                Each instance records <code className={styles.code}>seededAt</code> (deploy, reset, save). Each database records{' '}
                <code className={styles.code}>contentUpdatedAt</code> and <code className={styles.code}>contentUpdatedBy</code> (upload, save, replace), apart from{' '}
                <code className={styles.code}>updatedAt</code>, which a rename also moves.
            </>
        ),
        today: (
            <>
                Neither exists. <code className={styles.code}>updatedAt</code> on the database is the closest.
            </>
        ),
    },
    {
        need: "Size of this instance's data",
        assumes: (
            <>
                <code className={styles.code}>GET /instances/:id/data-size</code> answers <code className={styles.code}>usedBytes</code>,{' '}
                <code className={styles.code}>allocatedBytes</code> and <code className={styles.code}>measuredAt</code>. im-manager runs one read-only{' '}
                <code className={styles.code}>SELECT pg_database_size(current_database())</code> in the database pod, as it already execs pg_dump there, and reads{' '}
                <code className={styles.code}>allocatedBytes</code> from <code className={styles.code}>DATABASE_SIZE</code>. No values in the data are read.
            </>
        ),
        today: (
            <>
                Only the configured <code className={styles.code}>DATABASE_SIZE</code> is known. Nothing reports what is used.
            </>
        ),
    },
    {
        need: 'Who is editing, and since when',
        assumes: (
            <>
                The lock has <code className={styles.code}>createdAt</code>. <code className={styles.code}>GET /databases/:id</code> returns the lock with its instance and user.
            </>
        ),
        today: <>The lock has no timestamp. A single database comes with the lock&apos;s instance and user empty; only the list fills them in.</>,
    },
    {
        need: 'Editing from the new instance form',
        assumes: <>The client takes the lock right after the instance is created, with the existing endpoint.</>,
        today: <>Works today. It isn&apos;t atomic with the deploy.</>,
    },
    {
        need: 'Back up now',
        assumes: (
            <>
                <code className={styles.code}>POST /instances/:id/backups</code> saves to <code className={styles.code}>backups/&lt;instance&gt;/&lt;timestamp&gt;</code> in the
                instance&apos;s group and records <code className={styles.code}>backupOf</code>, the instance. <code className={styles.code}>GET /instances/:id/backups</code> lists
                them.
            </>
        ),
        today: <>Possible as Save As with a generated name, plus a filter on the name. Nothing links a backup to its instance.</>,
    },
    {
        need: 'Restore',
        assumes: (
            <>
                <code className={styles.code}>POST /instances/:id/restore</code> with <code className={styles.code}>databaseId</code> replaces the instance&apos;s data with that
                database&apos;s and leaves <code className={styles.code}>DATABASE_ID</code> alone. The instance records <code className={styles.code}>restoredFrom</code>.
            </>
        ),
        today: (
            <>
                Nothing. The only way data gets into an instance is a reset from <code className={styles.code}>DATABASE_ID</code>.
            </>
        ),
    },
    {
        need: 'Back up first',
        assumes: (
            <>
                <code className={styles.code}>backupFirst</code> on reset and restore: the backup runs first, and the reset or restore only if it succeeded.
            </>
        ),
        today: <>Nothing. The client would have to wait for the backup&apos;s event, then send the second request.</>,
    },
    {
        need: 'Reset to database',
        assumes: <>A reset marks the instance as matching its database again.</>,
        today: (
            <>
                <code className={styles.code}>PUT /instances/:id/reset?selector=</code> exists and reseeds from whatever <code className={styles.code}>DATABASE_ID</code> resolves
                to now.
            </>
        ),
    },
    {
        need: 'Reset the database and its files together',
        assumes: (
            <>
                Open question. The prototype&apos;s Reset to database resets the database component only, so the file store keeps its files, which may no longer match the database.
            </>
        ),
        today: (
            <>
                <code className={styles.code}>selector</code> resets one component; without it every component is destroyed and redeployed, which is what Rebuild does. Nothing
                resets a database and its file store as a pair.
            </>
        ),
    },
    {
        need: 'Replace contents',
        assumes: (
            <>
                <code className={styles.code}>POST /databases/:id/replace</code> with <code className={styles.code}>sourceId</code> overwrites the target&apos;s file and filestore
                with the source&apos;s, keeping the target&apos;s id, slug, name and group. Refused while the target is locked.
            </>
        ),
        today: <>Nothing. It can be done by hand with copy, delete and rename, which only works for instances that reference the slug.</>,
    },
    {
        need: 'Used by',
        assumes: (
            <>
                <code className={styles.code}>usedBy</code>, a count, on each database, and <code className={styles.code}>GET /databases/:id/usage</code>: the instances in groups
                the caller can see, plus a count of the rest.
            </>
        ),
        today: <>No lookup from a database to its instances. Delete doesn&apos;t check for them.</>,
    },
    {
        need: 'Rename while someone is editing',
        assumes: (
            <>
                <code className={styles.code}>PUT /databases/:id</code> is refused while the database is locked.
            </>
        ),
        today: <>Delete is refused; rename isn&apos;t. Rename also regenerates the slug, so instances that reference the slug lose their database.</>,
    },
]

export const BackendGaps: FC = () => (
    <Page title="Backend gaps" description="What the database management prototype asks of im-manager beyond what it does today. The mock API implements the middle column.">
        <Panel title="Gaps" flush>
            <DataTable>
                <DataTableHead>
                    <DataTableRow>
                        <DataTableColumnHeader>Needed for</DataTableColumnHeader>
                        <DataTableColumnHeader>What the prototype assumes</DataTableColumnHeader>
                        <DataTableColumnHeader>im-manager today</DataTableColumnHeader>
                    </DataTableRow>
                </DataTableHead>
                <DataTableBody>
                    {gaps.map((gap) => (
                        <DataTableRow key={gap.need}>
                            <DataTableCell staticStyle className={styles.need}>
                                {gap.need}
                            </DataTableCell>
                            <DataTableCell staticStyle className={styles.cell}>
                                {gap.assumes}
                            </DataTableCell>
                            <DataTableCell staticStyle className={styles.cell}>
                                {gap.today}
                            </DataTableCell>
                        </DataTableRow>
                    ))}
                </DataTableBody>
            </DataTable>
        </Panel>
    </Page>
)
