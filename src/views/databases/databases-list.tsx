import { Button, Checkbox, IconFolder16 } from '@dhis2/ui'
import prettyBytes from 'pretty-bytes'
import { useState } from 'react'
import type { FC } from 'react'
import { Breadcrumbs, FilterFields, GroupFilter, ListPage, MomentFromNow, OnlyMineFilter, SearchFilter } from '../../components/index.ts'
import type { Crumb, ListColumn } from '../../components/index.ts'
import { DatabaseActionsMenu } from './database-actions-menu.tsx'
import { FilestoreMarker, LockMarker } from './database-markers.tsx'
import { buildFlattenedList, buildTree, getNodeByPath } from './database-tree-utils.ts'
import styles from './databases-list.module.css'
import { instanceCount } from './managed-database.ts'
import type { ManagedDatabase } from './managed-database.ts'
import { UploadButton } from './upload-button.tsx'
import { useDatabases } from './use-databases.ts'
import type { GroupWithManagedDatabases } from './use-databases.ts'

const VIEW_MODE_KEY = 'databaseViewMode'

/* A row is a database, or in the tree view a folder: a group, or a path segment within one. */
type DatabaseRow = { key: string; name: string; href: string; database?: ManagedDatabase }

/* Folder links keep the search, so opening a folder doesn't clear it. */
const treeHref = (query: string, group?: string, path?: string) => {
    const params = new URLSearchParams()
    if (query) {
        params.set('q', query)
    }
    if (group) {
        params.set('group', group)
    }
    if (path) {
        params.set('path', path)
    }
    const search = params.toString()
    return search ? `/databases?${search}` : '/databases'
}

/* What the size cell can honestly say. A save creates the record first and fills in the file's URL and
 * size once the dump is uploaded, so a record without a URL is a save still running, or one that never
 * finished: there is nothing to deploy or download. A size of 0 is a record from before sizes were
 * kept, since even an empty dump has a gzip or archive header. */
const DatabaseSize: FC<{ database: ManagedDatabase }> = ({ database }) => {
    if (!database.url) {
        return (
            <span className={styles.noFile} title="The save is still running or never finished, so there's nothing to deploy or download.">
                No file
            </span>
        )
    }
    if (!database.size) {
        return (
            <span className={styles.unknown} title="Size not recorded">
                –
            </span>
        )
    }
    return (
        <span className={styles.size} title={`${database.size.toLocaleString()} bytes`}>
            {prettyBytes(database.size)}
        </span>
    )
}

const databaseRow = (database: ManagedDatabase, name = database.name): DatabaseRow => ({ key: `db-${database.id}`, name, href: `/databases/${database.id}`, database })

const fromDatabase =
    <V,>(value: (database: ManagedDatabase) => V, fallback: V) =>
    (row: DatabaseRow) =>
        row.database ? value(row.database) : fallback

/* The description rides under the name, since most databases have none. */
const columns: ListColumn<DatabaseRow>[] = [
    {
        key: 'name',
        label: 'Name',
        render: (row) =>
            row.database ? (
                row.name
            ) : (
                <span className={styles.folder}>
                    <IconFolder16 />
                    {row.name}
                </span>
            ),
        detail: fromDatabase((db) => db.description, null),
        sortValue: (row) => row.name,
        breakAnywhere: true,
    },
    {
        key: 'size',
        label: 'Size',
        render: fromDatabase((db) => <DatabaseSize database={db} />, null),
        sortValue: fromDatabase((db) => db.size ?? 0, 0),
        nowrap: true,
        align: 'right',
    },
    {
        key: 'changed',
        label: 'Changed',
        render: fromDatabase((db) => <MomentFromNow date={db.contentUpdatedAt ?? db.updatedAt} />, null),
        sortValue: fromDatabase((db) => db.contentUpdatedAt ?? db.updatedAt ?? '', ''),
        nowrap: true,
    },
    {
        key: 'usedBy',
        label: 'Used by',
        render: fromDatabase((db) => (db.usedBy ? instanceCount(db.usedBy) : <span className={styles.unknown}>Not in use</span>), null),
        sortValue: fromDatabase((db) => db.usedBy ?? 0, 0),
        nowrap: true,
    },
    {
        key: 'filestore',
        label: 'Files',
        render: fromDatabase((db) => (db.filestoreId ? <FilestoreMarker /> : null), null),
        sortValue: fromDatabase((db) => Number(!!db.filestoreId), 0),
        nowrap: true,
        align: 'center',
    },
    {
        key: 'lock',
        label: 'Editing',
        render: fromDatabase((db) => (db.lock ? <LockMarker lock={db.lock} /> : null), null),
        sortValue: fromDatabase((db) => Number(!!db.lock), 0),
        nowrap: true,
        align: 'center',
    },
]

/* The tree view's rows and breadcrumb for where the search parameters point: the groups at the top,
 * then the folders and databases at a path within one group. The breadcrumb follows the parameters
 * alone, so it is in place while the rows load. */
const treeView = (
    groups: GroupWithManagedDatabases[] | undefined,
    { group, path, query }: { group: string | null; path: string; query: string }
): { crumbs: Crumb[]; rows?: DatabaseRow[] } => {
    const href = (inGroup?: string, atPath?: string) => treeHref(query, inGroup, atPath)
    const root: Crumb = { label: 'Groups', to: href() }
    const groupRows = groups?.map((candidate): DatabaseRow => ({ key: `group-${candidate.name}`, name: candidate.name, href: href(candidate.name) }))
    if (!group) {
        return { crumbs: [root], rows: groupRows }
    }

    const segments = path.split('/').filter(Boolean)
    const crumbs = [root, { label: group, to: href(group) }, ...segments.map((segment, index) => ({ label: segment, to: href(group, segments.slice(0, index + 1).join('/')) }))]
    if (!groups) {
        return { crumbs }
    }
    // A group the filters leave empty is not in the list; fall back to the groups that are.
    const selected = groups.find((candidate) => candidate.name === group)
    if (!selected) {
        return { crumbs: [root], rows: groupRows }
    }

    const node = getNodeByPath(buildTree(selected.databases), path)
    const rows = buildFlattenedList(node, { currentPath: path }).map(
        (item): DatabaseRow => (item.database ? databaseRow(item.database, item.name) : { key: `folder-${item.path}`, name: item.name, href: href(group, item.path) })
    )
    return { crumbs, rows }
}

/* Storage can be unavailable (blocked site data, some private windows); the list then opens flat. */
const readViewMode = () => {
    try {
        return localStorage.getItem(VIEW_MODE_KEY) === 'hierarchy'
    } catch {
        return false
    }
}

export const DatabasesList: FC = () => {
    const { params, groups, groupNames, group, setGroup, clearFilters, total, error, loading, refetch, onlyMine, setOnlyMine, searchTerm, setSearchTerm } = useDatabases()
    const [tree, setTree] = useState<boolean>(readViewMode)
    /* A backup is an ordinary database filed under backups/, so the flat list leaves them out until asked
     * for them. The tree keeps them in their folder. */
    const [showBackups, setShowBackups] = useState(false)
    const refresh = () => void refetch()

    const toggleTree = (next: boolean) => {
        setTree(next)
        try {
            localStorage.setItem(VIEW_MODE_KEY, next ? 'hierarchy' : 'flat')
        } catch {
            // The choice then lasts only until reload, which is no reason to fail the toggle.
        }
    }

    const treeState = tree ? treeView(groups, { group, path: params.get('path') ?? '', query: searchTerm }) : undefined
    const filtered = onlyMine || searchTerm !== '' || group !== null

    return (
        <ListPage
            title="Databases"
            actions={<UploadButton onComplete={refresh} />}
            filters={
                <>
                    <FilterFields>
                        <SearchFilter label="Search databases" value={searchTerm} onChange={setSearchTerm} />
                        <GroupFilter groups={groupNames} selected={group} onChange={setGroup} />
                    </FilterFields>
                    <Checkbox dense checked={tree} label="Tree view" onChange={({ checked }) => toggleTree(checked)} />
                    {!tree && <Checkbox dense checked={showBackups} label="Backups" onChange={({ checked }) => setShowBackups(checked)} />}
                    <OnlyMineFilter checked={onlyMine} onChange={setOnlyMine} />
                </>
            }
            above={treeState && <Breadcrumbs items={treeState.crumbs} />}
            columns={columns}
            rows={treeState?.rows}
            groups={
                treeState
                    ? undefined
                    : groups
                          ?.filter((candidate) => !group || candidate.name === group)
                          .map((candidate) => ({
                              key: candidate.name,
                              title: candidate.name,
                              rows: candidate.databases.filter((db) => showBackups || !db.backupOf).map((db) => databaseRow(db)),
                          }))
                          .filter((candidate) => candidate.rows.length > 0)
            }
            rowKey={(row) => row.key}
            rowHref={(row) => row.href}
            renderRowActions={(row) => row.database && <DatabaseActionsMenu database={row.database} refetch={refresh} />}
            pinned={(row) => !row.database}
            loading={loading}
            error={error ? { title: "Couldn't load databases", description: error.message } : undefined}
            empty={
                filtered && total > 0
                    ? {
                          title: 'No matching databases',
                          action: (
                              <Button small secondary onClick={clearFilters}>
                                  Clear filters
                              </Button>
                          ),
                      }
                    : { title: 'No databases' }
            }
        />
    )
}
