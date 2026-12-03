import {
    Button,
    IconApps16,
    IconCalendar16,
    IconClock16,
    IconClockHistory16,
    IconDimensionData16,
    IconFolder16,
    IconInfo16,
    IconLaunch16,
    IconLink16,
    IconUser16,
    IconVisualizationGauge16,
    Tab,
    TabBar,
} from '@dhis2/ui'
import moment from 'moment'
import prettyBytes from 'pretty-bytes'
import { Fragment, useMemo, useState } from 'react'
import type { FC, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ActionsMenu, componentStatus, MetaFact, MetaLine, MomentFromNow, Page, StatusDot, StatusIndicator, useActionAlert } from '../../components/index.ts'
import type { ActionItem } from '../../components/index.ts'
import { STACK_NAMES } from '../../constants.ts'
import { useAuth, useAuthAxios, useStack } from '../../hooks/index.ts'
import type { LiveComponents } from '../../hooks/use-live-components.ts'
import type { Deployment, DeploymentInstance, DeploymentInstanceDeployState, StackWithParameterGroups } from '../../types/index.ts'
import { groupParametersByComponent } from '../../utils/component-parameters.ts'
import { errorMessage } from '../../utils/error-message.ts'
import { grafanaLogsUrl } from '../../utils/grafana-logs.ts'
import { endpointUrl, ownEndpoint } from '../../utils/stack-endpoints.ts'
import type { InstanceDataSize, ManagedDatabase, SeededInstance } from '../../views/databases/managed-database.ts'
import { ComponentParametersTable } from '../../views/instances/details/component-parameters-table.tsx'
import { InstanceBackups } from '../../views/instances/details/database/instance-backups.tsx'
import { ResetToDatabaseModal } from '../../views/instances/details/database/reset-to-database-modal.tsx'
import { SaveAsNewDatabaseModal } from '../../views/instances/details/database/save-as-new-database-modal.tsx'
import { DeploymentStacks } from '../../views/instances/details/deployment-stacks.tsx'
import { ExtendLifetimeModal } from '../../views/instances/details/extend-lifetime-modal.tsx'
import { InstanceUrl } from '../../views/instances/details/instance-url.tsx'
import { LogPanel } from '../../views/instances/details/logs/log-panel.tsx'
import { deploymentStatus } from '../../views/instances/list/component-health.ts'
import { ExpiresCell } from '../../views/instances/list/expires-cell.tsx'
import { expiresAt } from '../../views/instances/list/instance-filter-rules.ts'
import { RebuildInstanceModal } from '../../views/instances/list/rebuild-instance-modal.tsx'
import styles from './instance-tabs-lab.module.css'
import { isIn, ITEMS, tabLabel, tabOrder } from './placement.ts'
import type { LabConfig, Slot, TabId } from './placement.ts'

export type InstanceData = {
    instance: SeededInstance
    database?: ManagedDatabase
    backups?: ManagedDatabase[]
    size?: InstanceDataSize
    resetSelector?: string
    refetch: () => void
}

type LabPageProps = {
    deployment: Deployment
    components: LiveComponents
    data?: InstanceData
    config: LabConfig
    tab: TabId | null
    onTab: (tab: TabId) => void
    onChanged: () => void
}

/* One sentence per action, for when an action is shown as a row inside a tab. Taken from the
 * dialogs and rows the client already has, so they say what the action really does. */
const SENTENCES: Record<string, string> = {
    open: 'Opens DHIS2 in a new tab.',
    edit: "Changes this instance's settings, add-ons and description.",
    extend: "Keeps this instance for longer before it's deleted.",
    preset: "Saves this instance's settings as a preset for new instances.",
    pgadmin: "Opens pgAdmin, a web console for this instance's database.",
    restart: 'Restarts every component. The instance is unavailable until they are back up.',
    rebuild: 'Destroys every component and deploys it again with the same settings. Everything stored in it is lost.',
    delete: "Deletes the instance and everything in it: its database, files and settings. Saved databases and presets aren't affected.",
    saveToSource: "Writes this instance's data over the source database.",
    saveAsNew: "Saves this instance's data to a new database and makes it this instance's source. The current source isn't changed.",
    reset: "Replaces this instance's database with the source as it is now. Changes made here since then are lost.",
}

const ROW_TITLES: Record<string, string> = {
    open: 'Open DHIS2',
    edit: 'Edit settings',
    extend: 'Extend lifetime',
    preset: 'Save as preset',
    pgadmin: 'Open pgAdmin',
    restart: 'Restart',
    rebuild: 'Rebuild',
    delete: 'Delete instance',
    saveToSource: 'Save to source',
    saveAsNew: 'Save as new database',
    reset: 'Reset from source',
}

const STORAGE: Record<string, string> = { minio: 'MinIO, in the instance', s3: 'S3 bucket', filesystem: 'Filesystem volume' }

/* Says Expired once the lifetime is up, as the details page does. */
const expiryPrefix = (deployment: Deployment) => (expiresAt(deployment) < Date.now() ? 'Expired' : undefined)

type Fact = { icon: ReactNode; value: ReactNode; note?: ReactNode }

/* How a fact reads in the header's line: words before its value, and after it. */
const SUMMARY_WORDS: Record<string, [string, string?]> = {
    owner: ['Owned by '],
    updated: ['Updated '],
    created: ['Created '],
    version: ['DHIS2 '],
    source: ['From '],
    lastBackup: ['Last backup '],
    size: ['', ' of data'],
    addOns: ['Add-ons: '],
    storage: ['Files: '],
}

const FactTiles: FC<{ facts: { id: string; label: string; fact: Fact }[] }> = ({ facts }) => (
    <dl className={styles.facts}>
        {facts.map(({ id, label, fact }) => (
            <div key={id} className={styles.fact}>
                <span className={styles.factIcon}>{fact.icon}</span>
                <div>
                    <dt className={styles.factLabel}>{label}</dt>
                    <dd className={styles.factValue}>{fact.value}</dd>
                    {fact.note && <dd className={styles.factNote}>{fact.note}</dd>}
                </div>
            </div>
        ))}
    </dl>
)

const ActionRows: FC<{ actions: { id: string; item: ActionItem }[] }> = ({ actions }) => (
    <div className={styles.rows}>
        {actions.map(({ id, item }) => (
            <div key={id} className={styles.row}>
                <div className={styles.rowTitle}>{ROW_TITLES[id] ?? item.label}</div>
                <p className={styles.rowNote}>{SENTENCES[id]}</p>
                <div className={styles.rowButton}>
                    <ActionsMenu label={item.label} buttons items={[item]} />
                </div>
            </div>
        ))}
    </div>
)

const Section: FC<{ title?: string; children: ReactNode }> = ({ title, children }) => (
    <section className={styles.section}>
        {title && <h3 className={styles.sectionTitle}>{title}</h3>}
        {children}
    </section>
)

/* One line per stack: whether everything in it is running, and which components are not. */
const HealthSummary: FC<{ deployment: Deployment; components: LiveComponents; onOpen: () => void; openLabel: string }> = ({ deployment, components, onOpen, openLabel }) => {
    const stacks = (deployment.instances ?? []) as (DeploymentInstance & DeploymentInstanceDeployState)[]
    return (
        <ul className={styles.health}>
            {stacks.map((stack) => {
                const live = components.instances?.find((candidate) => candidate.instanceId === stack.id)
                const status = deploymentStatus([stack], live && [live])
                const down = live?.components.filter((component) => componentStatus(component).tone !== 'positive') ?? []
                return (
                    <li key={stack.id} className={styles.healthRow}>
                        {status && <StatusDot status={status} />}
                        <span className={styles.healthName}>{stack.stackName}</span>
                        <span className={styles.muted}>
                            {!live
                                ? 'Asking the cluster…'
                                : down.length === 0
                                  ? `${live.components.length} ${live.components.length === 1 ? 'component' : 'components'}, all running`
                                  : `${down.map((component) => component.name).join(', ')} not running`}
                        </span>
                    </li>
                )
            })}
            <li>
                <button type="button" className={styles.linkButton} onClick={onOpen}>
                    See {openLabel}
                </button>
            </li>
        </ul>
    )
}

const StackParameters: FC<{ stack: DeploymentInstance; componentNames: string[] }> = ({ stack, componentNames }) => {
    const { stack: definition } = useStack(stack.stackName)
    const typed = definition as StackWithParameterGroups | undefined
    const { byComponent, leftover } = useMemo(() => groupParametersByComponent(stack.parameters, typed, componentNames), [stack.parameters, typed, componentNames])
    const titled = (name: string) => typed?.parameterGroups?.find((group) => group.name === name)?.title ?? name
    const groups = [...Object.entries(byComponent).filter(([, entries]) => entries.length > 0), ...(leftover.length > 0 ? [['', leftover] as const] : [])]

    return (
        <div className={styles.stackParameters}>
            <h4 className={styles.stackName}>{stack.stackName}</h4>
            {groups.map(([name, entries]) => (
                <details key={name || 'shared'} className={styles.paramGroup}>
                    <summary>
                        <span className={styles.paramTitle}>{name ? titled(name) : `Shared by every component`}</span>
                        <span className={styles.muted}>{entries.length} settings</span>
                    </summary>
                    <ComponentParametersTable parameters={[...entries]} />
                </details>
            ))}
        </div>
    )
}

const LogsSection: FC<{ deployment: Deployment; components: LiveComponents }> = ({ deployment, components }) => {
    const options = (components.instances ?? []).flatMap((instance) =>
        instance.components.map((component) => ({ key: `${instance.instanceId}:${component.name}`, instance, component }))
    )
    const [picked, setPicked] = useState<string>()
    const chosen = options.find((option) => option.key === picked) ?? options[0]
    if (!chosen) {
        return <p className={styles.muted}>Asking the cluster for components…</p>
    }
    const stack = deployment.instances?.find((instance) => instance.id === chosen.instance.instanceId)
    const replica = chosen.component.replicas[0]?.name
    return (
        <div className={styles.logs}>
            <label className={styles.logPick}>
                Component{' '}
                <select value={chosen.key} onChange={(event) => setPicked(event.target.value)}>
                    {options.map((option) => (
                        <option key={option.key} value={option.key}>
                            {option.instance.stackName} / {option.component.name}
                        </option>
                    ))}
                </select>
            </label>
            {replica ? (
                <LogPanel
                    key={chosen.key}
                    instanceId={chosen.instance.instanceId}
                    component={chosen.component}
                    initialReplica={replica}
                    grafanaUrl={grafanaLogsUrl({
                        namespace: stack?.group?.namespace,
                        instanceName: chosen.instance.instanceName,
                        groupId: stack?.group?.id,
                        component: chosen.component.name,
                    })}
                    active
                    focusFilter={false}
                />
            ) : (
                <p className={styles.muted}>No replicas are running.</p>
            )}
        </div>
    )
}

const SUMMARY_ORDER = ['expires', 'owner', 'updated', 'group', 'address']
const summaryRank = (id: string) => (SUMMARY_ORDER.includes(id) ? SUMMARY_ORDER.indexOf(id) : SUMMARY_ORDER.length)

/* The instance page drawn from a placement: every fact, section and action goes where the lab's
 * matrix puts it, with the client's real data, dialogs and requests behind each. */
export const LabPage: FC<LabPageProps> = ({ deployment, components, data, config, tab, onTab, onChanged }) => {
    const { placement, options } = config
    const navigate = useNavigate()
    const alert = useActionAlert()
    const { currentUser } = useAuth()
    const [dialog, setDialog] = useState<'extend' | 'rebuild' | 'saveAs' | 'reset' | null>(null)
    const [, execute] = useAuthAxios({ url: '', method: 'PUT' }, { manual: true, autoCancel: false })

    const instances = deployment.instances ?? []
    const dhis2 = instances.find((instance) => instance.stackName === STACK_NAMES.DHIS2)
    const pgAdmin = instances.find((instance) => instance.stackName === STACK_NAMES.PG_ADMIN)
    const address = dhis2 && deployment.group?.hostname ? endpointUrl(deployment.group, dhis2.name) : undefined
    const { stack: dhis2Stack } = useStack(STACK_NAMES.DHIS2)
    const pgAdminEndpoint = ownEndpoint(useStack(STACK_NAMES.PG_ADMIN).stack)
    const status = deploymentStatus(instances as DeploymentInstanceDeployState[], components.instances)
    const parameter = (name: string) => dhis2?.parameters?.[name]?.value
    const name = deployment.name
    const deploying = instances.some((instance) => (instance as DeploymentInstanceDeployState).deployStatus === 'deploying')
    const refresh = () => {
        data?.refetch()
        onChanged()
    }

    /* Every fact the page can show, or undefined where this instance has no such thing. */
    const database = data?.database
    const backups = data?.backups
    const latest = backups?.[0]
    const addOns = (dhis2Stack?.parameters ?? [])
        .filter((candidate) => candidate.addOn && parameter(candidate.parameterName ?? '') === 'true')
        .map((candidate) => candidate.displayName ?? candidate.parameterName)
    const facts: Record<string, Fact | undefined> = {
        status: status && { icon: <IconInfo16 />, value: <StatusIndicator status={status} /> },
        address: address && { icon: <IconLink16 />, value: <InstanceUrl url={address} /> },
        version: parameter('IMAGE_TAG') && {
            icon: <IconApps16 />,
            value: parameter('IMAGE_TAG'),
            note: parameter('IMAGE_REPOSITORY') && parameter('IMAGE_REPOSITORY') !== 'core' ? `From ${parameter('IMAGE_REPOSITORY')}` : undefined,
        },
        expires: { icon: <IconClock16 />, value: <ExpiresCell deployment={deployment} prefix={expiryPrefix(deployment)} /> },
        owner: { icon: <IconUser16 />, value: deployment.user?.email },
        group: { icon: <IconFolder16 />, value: deployment.groupName },
        created: { icon: <IconCalendar16 />, value: <MomentFromNow date={deployment.createdAt} />, note: moment(deployment.createdAt).format('D MMM YYYY') },
        updated: { icon: <IconClockHistory16 />, value: <MomentFromNow date={deployment.updatedAt} /> },
        addOns: dhis2 && { icon: <IconApps16 />, value: addOns.length > 0 ? addOns.join(', ') : 'None' },
        storage: parameter('STORAGE_TYPE') && { icon: <IconDimensionData16 />, value: STORAGE[parameter('STORAGE_TYPE') ?? ''] ?? parameter('STORAGE_TYPE') },
        source: database && {
            icon: <IconDimensionData16 />,
            value: (
                <Link to={`/databases/${database.id}`}>
                    {database.groupName}/{database.name}
                </Link>
            ),
            note: (
                <>
                    Changed <MomentFromNow date={database.contentUpdatedAt ?? ''} />
                </>
            ),
        },
        lastBackup: database && {
            icon: <IconClockHistory16 />,
            value: latest ? <MomentFromNow date={latest.createdAt ?? ''} /> : 'None yet',
            note: backups && backups.length > 0 ? `${backups.length} ${backups.length === 1 ? 'backup' : 'backups'} kept` : undefined,
        },
        size: data?.size && {
            icon: <IconVisualizationGauge16 />,
            value: prettyBytes(data.size.usedBytes, { binary: true }),
            note: data.size.allocatedBytes ? `of ${prettyBytes(data.size.allocatedBytes, { binary: true })}` : undefined,
        },
    }

    /* Every action, or undefined where it doesn't apply to this instance. */
    const editingHere = database?.lock?.instanceId === data?.instance.id
    const changed = database && data && moment(database.contentUpdatedAt).isAfter(data.instance.seededAt)
    const actions: Record<string, ActionItem | undefined> = {
        open: address ? { label: 'Open DHIS2', onClick: () => void window.open(address, '_blank', 'noopener,noreferrer') } : undefined,
        edit: { label: 'Edit', unavailable: deploying ? 'Unavailable while deploying' : undefined, onClick: () => navigate(`/instances/${deployment.id}/edit`) },
        extend: { label: 'Extend…', unavailable: deploying ? 'Unavailable while deploying' : undefined, onClick: () => setDialog('extend') },
        preset: dhis2 && { label: 'Save as preset', onClick: () => navigate(`/presets/new?instance=${deployment.id}`) },
        pgadmin:
            pgAdmin && pgAdminEndpoint && deployment.group?.hostname
                ? { label: 'Open pgAdmin', onClick: () => void window.open(endpointUrl(deployment.group, pgAdmin.name, pgAdminEndpoint), '_blank', 'noopener,noreferrer') }
                : undefined,
        restart:
            instances.length > 0
                ? {
                      label: 'Restart',
                      confirm: {
                          title: `Restart ${name}?`,
                          message: 'Every component restarts, so the instance is unavailable until they are back up.',
                          confirmLabel: 'Restart instance',
                      },
                      onClick: async () => {
                          try {
                              for (const instance of instances) {
                                  await execute({ url: `/instances/${instance.id}/restart` })
                              }
                              alert.success(`Restarting ${name}…`)
                              refresh()
                          } catch (error) {
                              alert.error(`Couldn't restart ${name}: ${errorMessage(error)}`)
                          }
                      },
                  }
                : undefined,
        rebuild: instances.length > 0 ? { label: 'Rebuild…', destructive: true, onClick: () => setDialog('rebuild') } : undefined,
        delete: {
            label: 'Delete',
            destructive: true,
            unavailable: deploying ? 'Unavailable while deploying' : undefined,
            confirm: {
                title: `Delete ${name}?`,
                message: "Deletes the instance and everything in it: its database, files and settings. Saved databases and presets aren't affected. This can't be undone.",
                confirmLabel: 'Delete instance',
                destructive: true,
                typed: { name, consequences: instances.length > 1 ? instances.map((instance) => instance.stackName) : undefined },
            },
            onClick: async () => {
                try {
                    await execute({ url: `/deployments/${deployment.id}`, method: 'DELETE' })
                    alert.success(`Deleted ${name}`)
                    navigate('/instances')
                } catch (error) {
                    alert.error(`Couldn't delete ${name}: ${errorMessage(error)}`)
                }
            },
        },
        saveToSource:
            database && editingHere
                ? {
                      label: 'Save to source',
                      unavailable:
                          database.lock && database.lock.userId !== currentUser?.id
                              ? `${database.lock.user?.email || 'Someone else'} is editing this database`
                              : changed
                                ? 'The source has changed since this instance last matched it'
                                : undefined,
                      confirm: {
                          title: `Save to ${database.name}?`,
                          message: `Writes this instance's data over ${database.groupName}/${database.name}.`,
                          confirmLabel: 'Save to source',
                      },
                      onClick: async () => {
                          try {
                              await execute({ url: `/databases/save/${data?.instance.id}`, method: 'POST' })
                              alert.success(`Saving to ${database.name}…`)
                              refresh()
                          } catch (error) {
                              alert.error(`Couldn't save: ${errorMessage(error)}`)
                          }
                      },
                  }
                : undefined,
        saveAsNew: database ? { label: 'Save as new database…', onClick: () => setDialog('saveAs') } : undefined,
        reset: database ? { label: 'Reset from source…', destructive: true, onClick: () => setDialog('reset') } : undefined,
    }

    const factsIn = (slot: Slot) =>
        ITEMS.flatMap((item) => {
            const fact = item.kind === 'fact' && isIn(placement, item.id, slot) ? facts[item.id] : undefined
            return fact ? [{ id: item.id, label: item.label, fact }] : []
        })
    const actionsIn = (slot: Slot) =>
        ITEMS.flatMap((item) => {
            const action = item.kind === 'action' && isIn(placement, item.id, slot) ? actions[item.id] : undefined
            return action ? [{ id: item.id, item: action }] : []
        })
    const sectionIn = (id: string, slot: Slot) => isIn(placement, id, slot) && (id !== 'backups' || Boolean(database))

    const order = tabOrder(options)
    const hasContent = (slot: TabId) => factsIn(slot).length > 0 || actionsIn(slot).length > 0 || ITEMS.some((item) => item.kind === 'section' && sectionIn(item.id, slot))
    const tabs = order.filter(hasContent)
    const current = tab && tabs.includes(tab) ? tab : tabs[0]

    /* Header: Open as the primary button, the other header buttons as today, and the menu. */
    const headerButtons = actionsIn('header')
    const primary = headerButtons.find(({ id }) => id === 'open')
    const rest = headerButtons.filter(({ id }) => id !== 'open')
    const menu = actionsIn('menu')
    const headerActions = (fits: boolean) => (
        <>
            {primary && (
                <Button small primary icon={<IconLaunch16 />} onClick={() => void primary.item.onClick()}>
                    Open DHIS2
                </Button>
            )}
            <ActionsMenu label={`Actions for ${name}`} buttons={fits} items={rest.map(({ item }) => item)} />
            {menu.length > 0 && <ActionsMenu label={`More actions for ${name}`} items={menu.map(({ item }) => item)} />}
        </>
    )
    const anyHeader = headerButtons.length > 0 || menu.length > 0

    /* The header's facts keep the real page's order: expiry, owner, updated, group, address; any others follow. */
    const summary = factsIn('summary').sort((a, b) => summaryRank(a.id) - summaryRank(b.id))

    const area = (slot: TabId) => {
        const slotActions = actionsIn(slot)
        /* Reset stays with the other data actions; the danger zone is for what destroys the instance as a whole. */
        const dangerous = options.dangerZone ? slotActions.filter(({ id }) => id === 'rebuild' || id === 'delete') : []
        const ordinary = slotActions.filter((action) => !dangerous.includes(action))
        const slotFacts = factsIn(slot)
        const openRunning = () => onTab('running')
        return (
            <div className={styles.area}>
                {options.tabActions === 'toolbar' && ordinary.length > 0 && (
                    <div className={styles.toolbar}>
                        <ActionsMenu label={`${tabLabel(slot, options)} actions`} buttons items={ordinary.map(({ item }) => item)} />
                    </div>
                )}
                {slotFacts.length > 0 && <FactTiles facts={slotFacts} />}
                {sectionIn('health', slot) && (
                    <Section title="Health">
                        <HealthSummary deployment={deployment} components={components} onOpen={openRunning} openLabel={tabLabel('running', options)} />
                    </Section>
                )}
                {options.tabActions === 'rows' && ordinary.length > 0 && (
                    <Section>
                        <ActionRows actions={ordinary} />
                    </Section>
                )}
                {sectionIn('components', slot) && <DeploymentStacks deployment={deployment} components={components} />}
                {sectionIn('backups', slot) && database && data && (
                    <InstanceBackups instanceId={Number(data.instance.id)} instanceName={name} database={database} backups={backups ?? []} onChanged={refresh} />
                )}
                {sectionIn('parameters', slot) && (
                    <Section title="Parameters">
                        {instances.map((stack) => (
                            <StackParameters
                                key={stack.id}
                                stack={stack}
                                componentNames={components.instances?.find((live) => live.instanceId === stack.id)?.components.map((component) => component.name) ?? []}
                            />
                        ))}
                    </Section>
                )}
                {sectionIn('logs', slot) && (
                    <Section title="Logs">
                        <LogsSection deployment={deployment} components={components} />
                    </Section>
                )}
                {dangerous.length > 0 && (
                    <section className={styles.danger}>
                        <h3 className={styles.sectionTitle}>Danger zone</h3>
                        <ActionRows actions={dangerous} />
                    </section>
                )}
            </div>
        )
    }

    const tabBar = options.tabs && tabs.length > 0 && (
        <div className={styles.tabStrip}>
            <div className={styles.tabs}>
                <TabBar>
                    {tabs.map((id) => (
                        <Tab key={id} selected={id === current} onClick={() => onTab(id)}>
                            {tabLabel(id, options)}
                        </Tab>
                    ))}
                </TabBar>
            </div>
            {options.actionsOnTabBar && anyHeader && <div className={styles.tabActions}>{headerActions(true)}</div>}
        </div>
    )

    return (
        <Page
            parent={{ label: 'Instances', to: '/instances' }}
            title={deployment.name}
            description={deployment.description || undefined}
            status={status}
            band
            actions={anyHeader && !(options.tabs && options.actionsOnTabBar) ? headerActions : undefined}
            summary={
                summary.length > 0 && (
                    <MetaLine
                        items={Object.fromEntries(
                            summary.map(({ id, fact }) => [
                                id,
                                <MetaFact key={id} icon={fact.icon}>
                                    {SUMMARY_WORDS[id]?.[0]}
                                    {fact.value}
                                    {SUMMARY_WORDS[id]?.[1]}
                                </MetaFact>,
                            ])
                        )}
                    />
                )
            }
        >
            {tabBar}
            {options.tabs
                ? current && area(current)
                : tabs.map((id) => (
                      <Fragment key={id}>
                          {id !== 'running' || !sectionIn('components', 'running') ? <h2 className={styles.stackedHeading}>{tabLabel(id, options)}</h2> : null}
                          {area(id)}
                      </Fragment>
                  ))}
            {dialog === 'extend' && <ExtendLifetimeModal deployment={deployment} onClose={() => setDialog(null)} onExtended={refresh} />}
            {dialog === 'rebuild' && <RebuildInstanceModal deployment={deployment} onClose={() => setDialog(null)} onDone={refresh} />}
            {dialog === 'saveAs' && database && data && (
                <SaveAsNewDatabaseModal
                    instanceId={Number(data.instance.id)}
                    instanceName={name}
                    groupName={deployment.groupName}
                    database={database}
                    editing={editingHere}
                    onClose={() => setDialog(null)}
                    onDone={refresh}
                />
            )}
            {dialog === 'reset' && database && data && (
                <ResetToDatabaseModal
                    instanceId={Number(data.instance.id)}
                    instanceName={name}
                    database={database}
                    changed={Boolean(changed)}
                    selector={data.resetSelector}
                    backups={backups}
                    onClose={() => setDialog(null)}
                    onDone={refresh}
                />
            )}
        </Page>
    )
}
