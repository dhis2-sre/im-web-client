import { useEffect, useState } from 'react'
import type { FC, ReactElement } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { NonIdealState } from '../../components/index.ts'
import { useAuthAxios, useDeploymentDetails, useLiveComponents } from '../../hooks/index.ts'
import type { LiveComponents } from '../../hooks/use-live-components.ts'
import type { Deployment } from '../../types/index.ts'
import type { SeededInstance } from '../../views/databases/managed-database.ts'
import { databaseInstance, useInstanceDatabase } from '../../views/instances/details/database/use-instance-database.ts'
import styles from './instance-tabs-lab.module.css'
import { LabPage } from './lab-page.tsx'
import type { InstanceData } from './lab-page.tsx'
import { isIn, ITEMS, PRESETS, presetById, SLOTS } from './placement.ts'
import type { ItemKind, LabConfig, Options, Slot, TabId } from './placement.ts'

const STORAGE_KEY = 'im-instance-tabs-lab'

type Saved = { presetId: string; config: LabConfig }

const load = (presetFromUrl: string | null): Saved => {
    if (!presetFromUrl) {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Saved | null
            if (saved?.config?.placement) {
                return saved
            }
        } catch {
            /* A broken or missing save starts from the default preset. */
        }
    }
    const preset = presetById(presetFromUrl)
    return { presetId: preset.id, config: structuredClone(preset.config) }
}

const KIND_TITLES: Record<ItemKind, string> = { fact: 'Facts', section: 'Sections', action: 'Actions' }
const SHORT: Record<Slot, string> = { header: 'Btn', menu: 'Menu', summary: 'Hdr', overview: 'Ovw', running: 'Run', data: 'Data', logs: 'Logs', settings: 'Set' }

type DeploymentGroups = { name: string; deployments: Deployment[] }[]

const LabControls: FC<{ saved: Saved; onChange: (saved: Saved) => void; deploymentId: string; onClose: () => void }> = ({ saved, onChange, deploymentId, onClose }) => {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const [{ data: groups }] = useAuthAxios<DeploymentGroups>('/deployments', { useCache: false, autoCatch: true })
    const deployments = (groups ?? []).flatMap((group) => group.deployments ?? []).sort((a, b) => a.name.localeCompare(b.name))
    const { config, presetId } = saved
    const preset = presetById(presetId)
    const modified = JSON.stringify(config) !== JSON.stringify(preset.config)
    const [copied, setCopied] = useState(false)

    const setOption = <K extends keyof Options>(key: K, value: Options[K]) => onChange({ presetId, config: { ...config, options: { ...config.options, [key]: value } } })
    const toggle = (id: string, slot: Slot) => {
        const slots = config.placement[id] ?? []
        const next = slots.includes(slot) ? slots.filter((candidate) => candidate !== slot) : [...slots, slot]
        onChange({ presetId, config: { ...config, placement: { ...config.placement, [id]: next } } })
    }
    const pickPreset = (id: string) => onChange({ presetId: id, config: structuredClone(presetById(id).config) })

    return (
        <aside className={styles.panel} aria-label="Instance tabs lab">
            <div className={styles.panelHead}>
                <strong>Instance tabs lab</strong>
                <button type="button" className={styles.linkButton} onClick={onClose}>
                    Hide
                </button>
            </div>
            <label className={styles.control}>
                <span>Instance</span>
                <select value={deploymentId} onChange={(event) => navigate(`/prototype/instance-tabs/${event.target.value}?${searchParams.toString()}`)}>
                    {deployments.map((deployment) => (
                        <option key={deployment.id} value={deployment.id}>
                            {deployment.name} ({(deployment.instances ?? []).map((instance) => instance.stackName).join(', ')})
                        </option>
                    ))}
                </select>
            </label>
            <label className={styles.control}>
                <span>Start from</span>
                <select value={presetId} onChange={(event) => pickPreset(event.target.value)}>
                    {PRESETS.map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                            {candidate.name}
                        </option>
                    ))}
                </select>
            </label>
            <p className={styles.presetNote}>
                {preset.note}
                {modified && (
                    <>
                        {' '}
                        <em>Changed.</em>{' '}
                        <button type="button" className={styles.linkButton} onClick={() => pickPreset(presetId)}>
                            Undo changes
                        </button>
                    </>
                )}
            </p>

            <fieldset className={styles.options}>
                <legend>Page</legend>
                <label>
                    <input type="checkbox" checked={config.options.tabs} onChange={(event) => setOption('tabs', event.target.checked)} /> Tabs (off: one long page)
                </label>
                <label>
                    <input type="checkbox" checked={config.options.actionsOnTabBar} onChange={(event) => setOption('actionsOnTabBar', event.target.checked)} /> Header actions on
                    the tab bar
                </label>
                <label>
                    <input type="checkbox" checked={config.options.dangerZone} onChange={(event) => setOption('dangerZone', event.target.checked)} /> Rebuild and Delete in a danger
                    zone
                </label>
                <label>
                    <input type="checkbox" checked={config.options.dataFirst} onChange={(event) => setOption('dataFirst', event.target.checked)} /> Data before Running
                </label>
                <label>
                    Actions in a tab{' '}
                    <select value={config.options.tabActions} onChange={(event) => setOption('tabActions', event.target.value as Options['tabActions'])}>
                        <option value="rows">as rows</option>
                        <option value="toolbar">as a toolbar</option>
                    </select>
                </label>
                <label>
                    Running tab called{' '}
                    <select value={config.options.runningLabel} onChange={(event) => setOption('runningLabel', event.target.value as Options['runningLabel'])}>
                        <option>Running</option>
                        <option>Stacks</option>
                        <option>Components</option>
                    </select>
                </label>
            </fieldset>

            <table className={styles.matrix}>
                <thead>
                    <tr>
                        <th />
                        {SLOTS.map((slot) => (
                            <th key={slot.id} title={slot.label}>
                                {SHORT[slot.id]}
                            </th>
                        ))}
                    </tr>
                </thead>
                {(['fact', 'section', 'action'] as ItemKind[]).map((kind) => (
                    <tbody key={kind}>
                        <tr>
                            <th colSpan={SLOTS.length + 1} className={styles.kind}>
                                {KIND_TITLES[kind]}
                            </th>
                        </tr>
                        {ITEMS.filter((item) => item.kind === kind).map((item) => (
                            <tr key={item.id}>
                                <th className={styles.itemName} title={item.source}>
                                    {item.label}
                                    {item.proposed && <span className={styles.proposed}>proposed</span>}
                                </th>
                                {SLOTS.map((slot) => (
                                    <td key={slot.id}>
                                        {slot.kinds.includes(kind) && (
                                            <input
                                                type="checkbox"
                                                aria-label={`${item.label} in ${slot.label}`}
                                                checked={isIn(config.placement, item.id, slot.id)}
                                                onChange={() => toggle(item.id, slot.id)}
                                            />
                                        )}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                ))}
            </table>
            <p className={styles.legend}>
                Btn header button · Menu header ⋯ menu · Hdr facts under the name · then one column per tab. A tab with nothing in it isn&apos;t shown. Hover a name for where its
                value comes from.
            </p>
            <button
                type="button"
                className={styles.copy}
                onClick={() => {
                    void navigator.clipboard.writeText(JSON.stringify({ startedFrom: presetId, ...config }, null, 2))
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1500)
                }}
            >
                {copied ? 'Copied' : 'Copy this layout as JSON'}
            </button>
        </aside>
    )
}

const WithData: FC<{ instance: SeededInstance; resetSelector?: string; render: (data: InstanceData) => ReactElement | null }> = ({ instance, resetSelector, render }) => {
    const { database, backups, size, refetch } = useInstanceDatabase(instance)
    return render({ instance, database, backups, size, resetSelector, refetch })
}

/* The instance page with tabs, laid out from a placement of every fact, section and action the page
 * has today, on the scenario's real instances. Lives at /prototype/instance-tabs/:id. Not part of the product. */
export const InstanceTabsLab: FC = () => {
    const { id } = useParams()
    const [searchParams, setSearchParams] = useSearchParams()
    const [{ data: deployment, error, loading }, refetch] = useDeploymentDetails()
    const components: LiveComponents = useLiveComponents(Number(id))
    const [saved, setSaved] = useState<Saved>(() => load(searchParams.get('preset')))
    const [panelOpen, setPanelOpen] = useState(true)
    const tab = searchParams.get('tab') as TabId | null

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    }, [saved])

    const onTab = (next: TabId) =>
        setSearchParams(
            (params) => {
                params.set('tab', next)
                return params
            },
            { replace: true }
        )

    /* Once the layout is changed here it is kept in this browser, so a ?preset= link no longer overrides it on reload. */
    const change = (next: Saved) => {
        setSaved(next)
        setSearchParams(
            (params) => {
                params.delete('preset')
                return params
            },
            { replace: true }
        )
    }

    const withDatabase = databaseInstance(deployment?.instances as SeededInstance[] | undefined)
    const resetSelector = components.instances
        ?.find((candidate) => candidate.instanceId === withDatabase?.id)
        ?.components.find((component) => component.supportedOperations.includes('reset'))?.name

    const page = (data?: InstanceData) =>
        deployment && <LabPage deployment={deployment} components={components} data={data} config={saved.config} tab={tab} onTab={onTab} onChanged={() => void refetch()} />

    return (
        <div className={panelOpen ? styles.withPanel : undefined}>
            {loading && !deployment && <NonIdealState variant="loading" title="Loading…" />}
            {error && !deployment && <NonIdealState variant="error" title="Couldn't load the instance" description={error.message} />}
            {deployment && withDatabase ? <WithData key={withDatabase.id} instance={withDatabase} resetSelector={resetSelector} render={(data) => page(data) || null} /> : page()}
            {panelOpen ? (
                <LabControls saved={saved} onChange={change} deploymentId={id ?? ''} onClose={() => setPanelOpen(false)} />
            ) : (
                <button type="button" className={styles.showPanel} onClick={() => setPanelOpen(true)}>
                    Lab
                </button>
            )}
        </div>
    )
}
