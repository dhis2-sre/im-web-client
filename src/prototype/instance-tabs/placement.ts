/* The instance tabs lab: every fact, section and action the instance page can show today, and where
 * each one is placed. Only what the client already reads from im-manager (or the mock's PROPOSED
 * endpoints, marked so) is listed, so a layout tried here can be built. Not part of the product. */

export type Slot = 'header' | 'menu' | 'summary' | 'overview' | 'running' | 'data' | 'logs' | 'settings'
export type TabId = 'overview' | 'running' | 'data' | 'logs' | 'settings'
export type ItemKind = 'fact' | 'section' | 'action'

export type Item = {
    id: string
    kind: ItemKind
    label: string
    /* Where the value comes from, shown in the lab so nothing here is invented. */
    source: string
    proposed?: boolean
}

export const ITEMS: Item[] = [
    { id: 'status', kind: 'fact', label: 'Status', source: 'deployStatus of each stack + live component health' },
    { id: 'address', kind: 'fact', label: 'Address', source: 'group hostname + instance name (dhis2-v2 only)' },
    { id: 'version', kind: 'fact', label: 'DHIS2 version', source: 'IMAGE_TAG parameter of dhis2-v2' },
    { id: 'expires', kind: 'fact', label: 'Expires', source: 'createdAt + ttl' },
    { id: 'owner', kind: 'fact', label: 'Owner', source: 'deployment.user.email' },
    { id: 'group', kind: 'fact', label: 'Group', source: 'deployment.groupName' },
    { id: 'created', kind: 'fact', label: 'Created', source: 'deployment.createdAt' },
    { id: 'updated', kind: 'fact', label: 'Updated', source: 'deployment.updatedAt' },
    { id: 'addOns', kind: 'fact', label: 'Add-ons', source: 'DEPLOY_CHAP / ENABLE_DORIS / ENABLE_PGADMIN / DEPLOY_GLOWROOT' },
    { id: 'storage', kind: 'fact', label: 'File storage', source: 'STORAGE_TYPE parameter' },
    { id: 'source', kind: 'fact', label: 'Source database', source: 'DATABASE_ID parameter → GET /databases/:id' },
    { id: 'lastBackup', kind: 'fact', label: 'Last backup', source: 'GET /instances/:id/backups (proposed)', proposed: true },
    { id: 'size', kind: 'fact', label: 'Data size', source: 'GET /instances/:id/data-size (proposed)', proposed: true },

    { id: 'health', kind: 'section', label: 'Health summary', source: 'live components, one line per stack' },
    { id: 'components', kind: 'section', label: 'Components', source: 'GET /deployments/:id/components (the Running tables)' },
    { id: 'backups', kind: 'section', label: 'Backups (with Back up now)', source: 'GET /instances/:id/backups (proposed)', proposed: true },
    { id: 'parameters', kind: 'section', label: 'Parameters', source: 'instance parameters grouped by the stack’s parameter groups' },
    { id: 'logs', kind: 'section', label: 'Logs', source: 'GET /instances/:id/logs, per component' },

    { id: 'open', kind: 'action', label: 'Open DHIS2', source: 'link to the address' },
    { id: 'edit', kind: 'action', label: 'Edit', source: '/instances/:id/edit' },
    { id: 'extend', kind: 'action', label: 'Extend…', source: 'PUT /deployments/:id (ttl)' },
    { id: 'preset', kind: 'action', label: 'Save as preset', source: '/presets/new?instance=' },
    { id: 'pgadmin', kind: 'action', label: 'Open pgAdmin', source: 'pgadmin stack address (only with pgAdmin)' },
    { id: 'restart', kind: 'action', label: 'Restart', source: 'PUT /instances/:id/restart, every stack' },
    { id: 'rebuild', kind: 'action', label: 'Rebuild…', source: 'PUT /instances/:id/reset, every stack' },
    { id: 'delete', kind: 'action', label: 'Delete', source: 'DELETE /deployments/:id' },
    { id: 'saveToSource', kind: 'action', label: 'Save to source', source: 'POST /databases/save/:id (only the editing instance)' },
    { id: 'saveAsNew', kind: 'action', label: 'Save as new database…', source: 'POST /databases/save-as/:id' },
    { id: 'reset', kind: 'action', label: 'Reset from source…', source: 'PUT /instances/:id/reset with the db selector' },
]

export const SLOTS: { id: Slot; label: string; kinds: ItemKind[] }[] = [
    { id: 'header', label: 'Header button', kinds: ['action'] },
    { id: 'menu', label: 'Header menu', kinds: ['action'] },
    { id: 'summary', label: 'Header facts', kinds: ['fact'] },
    { id: 'overview', label: 'Overview', kinds: ['fact', 'section', 'action'] },
    { id: 'running', label: 'Running', kinds: ['fact', 'section', 'action'] },
    { id: 'data', label: 'Data', kinds: ['fact', 'section', 'action'] },
    { id: 'logs', label: 'Logs', kinds: ['fact', 'section', 'action'] },
    { id: 'settings', label: 'Settings', kinds: ['fact', 'section', 'action'] },
]

export const TAB_IDS: TabId[] = ['overview', 'running', 'data', 'logs', 'settings']

export type Options = {
    /* Tabs, or every area stacked down one page with a heading, as the page is today. */
    tabs: boolean
    /* The header's buttons and menu sit at the right end of the tab bar (YugabyteDB Aeon) instead of beside the name. */
    actionsOnTabBar: boolean
    /* Destructive actions in a tab gather at its foot under "Danger zone" (DigitalOcean, GitHub). */
    dangerZone: boolean
    /* Actions inside a tab: rows (name, sentence, button under) or one toolbar at the top of the tab. */
    tabActions: 'rows' | 'toolbar'
    runningLabel: 'Running' | 'Stacks' | 'Components'
    /* Data above Running, as the page is today. */
    dataFirst: boolean
}

export type Placement = Record<string, Slot[]>
export type LabConfig = { placement: Placement; options: Options }

export type Preset = { id: string; name: string; note: string; config: LabConfig }

const base: Options = { tabs: true, actionsOnTabBar: false, dangerZone: true, tabActions: 'rows', runningLabel: 'Running', dataFirst: false }

export const PRESETS: Preset[] = [
    {
        id: 'today',
        name: 'Today',
        note: 'The page as it is: six header buttons, Data with its actions above Running, no tabs.',
        config: {
            options: { ...base, tabs: false, dangerZone: false, dataFirst: true },
            placement: {
                expires: ['summary'],
                owner: ['summary'],
                updated: ['summary'],
                group: ['summary'],
                address: ['summary'],
                source: ['data'],
                lastBackup: ['data'],
                size: ['data'],
                components: ['running'],
                backups: ['data'],
                edit: ['header'],
                extend: ['header'],
                preset: ['header'],
                restart: ['header'],
                rebuild: ['header'],
                delete: ['header'],
                saveToSource: ['data'],
                saveAsNew: ['data'],
                reset: ['data'],
            },
        },
    },
    {
        id: 'joe',
        name: "Joe's pick",
        note: 'No overview: the page opens on Stacks. The header keeps its facts and Open DHIS2, Edit, Extend and Restart, with Save as preset, pgAdmin, Rebuild and Delete in ⋯. Data as today.',
        config: {
            options: { ...base, dangerZone: false, runningLabel: 'Stacks' },
            placement: {
                address: ['summary'],
                expires: ['summary'],
                owner: ['summary'],
                group: ['summary'],
                updated: ['summary'],
                source: ['data'],
                lastBackup: ['data'],
                size: ['data'],
                components: ['running'],
                backups: ['data'],
                open: ['header'],
                edit: ['header'],
                extend: ['header'],
                restart: ['header'],
                preset: ['menu'],
                pgadmin: ['menu'],
                rebuild: ['menu'],
                delete: ['menu'],
                saveToSource: ['data'],
                saveAsNew: ['data'],
                reset: ['data'],
            },
        },
    },
    {
        id: 'quiet-overview',
        name: 'Quiet overview',
        note: 'Overview answers "is it up, what is it, how do I get in" with no actions. Each tab owns the actions on what it shows; Rebuild and Delete sit in Settings.',
        config: {
            options: base,
            placement: {
                status: ['overview'],
                address: ['overview'],
                version: ['overview'],
                addOns: ['overview'],
                storage: ['overview'],
                expires: ['summary'],
                owner: ['summary'],
                group: ['summary'],
                source: ['overview', 'data'],
                lastBackup: ['overview', 'data'],
                size: ['data'],
                health: ['overview'],
                components: ['running'],
                backups: ['data'],
                parameters: ['settings'],
                logs: ['logs'],
                open: ['header'],
                edit: ['header', 'settings'],
                extend: ['menu', 'settings'],
                preset: ['menu', 'settings'],
                pgadmin: ['menu'],
                restart: ['menu', 'running'],
                rebuild: ['settings'],
                delete: ['settings'],
                saveToSource: ['data'],
                saveAsNew: ['data'],
                reset: ['data'],
            },
        },
    },
    {
        id: 'pinned-actions',
        name: 'Actions on the tab bar',
        note: 'YugabyteDB Aeon: Open + one Actions menu pinned to the tab bar on every tab; the menu holds every page-level action, Delete last.',
        config: {
            options: { ...base, actionsOnTabBar: true, dangerZone: false },
            placement: {
                status: ['overview'],
                address: ['overview'],
                version: ['overview'],
                addOns: ['overview'],
                expires: ['overview'],
                owner: ['summary'],
                group: ['summary'],
                updated: ['summary'],
                source: ['overview', 'data'],
                lastBackup: ['overview', 'data'],
                size: ['overview', 'data'],
                health: ['overview'],
                components: ['running'],
                backups: ['data'],
                parameters: ['settings'],
                logs: ['logs'],
                open: ['header'],
                edit: ['menu'],
                extend: ['menu'],
                preset: ['menu'],
                pgadmin: ['menu'],
                restart: ['menu'],
                rebuild: ['menu'],
                delete: ['menu'],
                saveToSource: ['data'],
                saveAsNew: ['data'],
                reset: ['data'],
            },
        },
    },
    {
        id: 'no-overview',
        name: 'No overview',
        note: 'Land on Running, since that is what most visits check. Facts that would fill an overview move into the header.',
        config: {
            options: { ...base, runningLabel: 'Running' },
            placement: {
                address: ['summary'],
                version: ['summary'],
                expires: ['summary'],
                owner: ['summary'],
                group: ['summary'],
                source: ['data'],
                lastBackup: ['data'],
                size: ['data'],
                components: ['running'],
                backups: ['data'],
                parameters: ['settings'],
                addOns: ['settings'],
                storage: ['settings'],
                logs: ['logs'],
                open: ['header'],
                edit: ['header'],
                extend: ['menu'],
                preset: ['menu'],
                pgadmin: ['menu'],
                restart: ['menu', 'running'],
                rebuild: ['settings'],
                delete: ['settings'],
                saveToSource: ['data'],
                saveAsNew: ['data'],
                reset: ['data'],
            },
        },
    },
    {
        id: 'header-open-only',
        name: 'Only Open in the header',
        note: 'Apollo-style: the header is identity plus one way in. Every other action lives in the tab it changes.',
        config: {
            options: base,
            placement: {
                status: ['overview'],
                address: ['overview'],
                version: ['overview'],
                addOns: ['overview'],
                expires: ['overview', 'settings'],
                owner: ['summary'],
                group: ['summary'],
                source: ['overview', 'data'],
                lastBackup: ['overview', 'data'],
                size: ['data'],
                health: ['overview'],
                components: ['running'],
                backups: ['data'],
                parameters: ['settings'],
                logs: ['logs'],
                open: ['header'],
                edit: ['settings'],
                extend: ['settings'],
                preset: ['settings'],
                pgadmin: ['running'],
                restart: ['running'],
                rebuild: ['settings'],
                delete: ['settings'],
                saveToSource: ['data'],
                saveAsNew: ['data'],
                reset: ['data'],
            },
        },
    },
]

export const DEFAULT_PRESET = 'joe'

export const presetById = (id: string | null) => PRESETS.find((preset) => preset.id === id) ?? PRESETS.find((preset) => preset.id === DEFAULT_PRESET) ?? PRESETS[0]

export const tabLabel = (tab: TabId, options: Options) =>
    tab === 'running' ? options.runningLabel : tab === 'overview' ? 'Overview' : tab === 'data' ? 'Data' : tab === 'logs' ? 'Logs' : 'Settings'

export const tabOrder = (options: Options): TabId[] => (options.dataFirst ? ['overview', 'data', 'running', 'logs', 'settings'] : TAB_IDS)

export const isIn = (placement: Placement, id: string, slot: Slot) => placement[id]?.includes(slot) ?? false
