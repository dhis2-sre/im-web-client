import { Button, Checkbox, SegmentedControl, SingleSelect, SingleSelectOption } from '@dhis2/ui'
import type { FC, Ref } from 'react'
import { LabelledInput, MomentFromNow } from '../../../../components/index.ts'
import type { CopyState } from '../../../../hooks/index.ts'
import type { InstanceComponent } from '../../../../types/index.ts'
import type { LevelFilter } from './log-lines.ts'
import panelStyles from './log-panel.module.css'

/* No "All": tail=0 makes the server send the whole log, however large, and the browser decode all of it. */
const TAILS = [100, 1000, 5000]
const LEVELS = [
    { label: 'All', value: 'all' },
    { label: 'Warnings', value: 'warn' },
    { label: 'Errors', value: 'error' },
]
const COPY_LABELS: Record<CopyState, string> = { idle: 'Copy', copied: 'Copied', failed: 'Copy failed' }

export const count = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`

/* Which log is read: the replica, its container and how far back to start. */
export const LogSourceBar: FC<{
    component: InstanceComponent
    replica: string
    // Empty means whichever container the API picks, the first one the pod declares
    container: string
    tail: number
    onReplica: (name: string) => void
    onContainer: (name: string) => void
    onTail: (lines: number) => void
}> = ({ component, replica, container, tail, onReplica, onContainer, onTail }) => {
    const selected = component.replicas.find(({ name }) => name === replica)
    const containers = selected?.containers ?? []

    return (
        <div className={panelStyles.bar}>
            {component.replicas.length > 1 && (
                <SingleSelect dense prefix="Replica" selected={replica} onChange={({ selected: name }) => onReplica(name)}>
                    {component.replicas.map(({ name }) => (
                        <SingleSelectOption key={name} label={name} value={name} />
                    ))}
                </SingleSelect>
            )}
            {containers.length > 1 && (
                <SingleSelect dense prefix="Container" selected={container || containers[0]} onChange={({ selected: name }) => onContainer(name)}>
                    {containers.map((name) => (
                        <SingleSelectOption key={name} label={name} value={name} />
                    ))}
                </SingleSelect>
            )}
            <SingleSelect dense prefix="Lines" selected={String(tail)} onChange={({ selected: lines }) => onTail(Number(lines))}>
                {TAILS.map((lines) => (
                    <SingleSelectOption key={lines} label={lines.toLocaleString('en')} value={String(lines)} />
                ))}
            </SingleSelect>
            {selected && (
                <>
                    <span className={panelStyles.spacer} />
                    <span className={panelStyles.count}>
                        Started <MomentFromNow date={selected.createdAt} /> · {count(selected.restarts, 'restart', 'restarts')}
                    </span>
                </>
            )}
        </div>
    )
}

/* What of the log is shown and how: the filters, the stream's state, and taking the lines out. */
export const LogViewBar: FC<{
    ref: Ref<HTMLDivElement>
    focusFilter: boolean
    query: string
    onQuery: (value: string) => void
    // Shown once the typed filter has taken effect
    matched?: { visible: number; lines: number }
    level: LevelFilter
    onLevel: (level: LevelFilter) => void
    state: { label: string; tone: string }
    paused: boolean
    onPause: () => void
    onFollow: () => void
    wrap: boolean
    onWrap: (wrap: boolean) => void
    copyState: CopyState
    onCopy: () => void
    onDownload: () => void
}> = ({ ref, focusFilter, query, onQuery, matched, level, onLevel, state, paused, onPause, onFollow, wrap, onWrap, copyState, onCopy, onDownload }) => (
    <div ref={ref} className={panelStyles.bar}>
        {/* Focus starts here rather than on Open in Grafana, where Enter would open another tab */}
        <div className={panelStyles.filter}>
            <LabelledInput
                dense
                clearable
                initialFocus={focusFilter}
                ariaLabel="Filter lines"
                placeholder="Filter lines"
                width="100%"
                value={query}
                onChange={({ value }) => onQuery(value ?? '')}
            />
        </div>
        {matched && (
            <span className={panelStyles.count}>
                {matched.visible.toLocaleString('en')} of {count(matched.lines, 'line', 'lines')}
            </span>
        )}
        <SegmentedControl options={LEVELS} selected={level} onChange={({ value }) => onLevel(value as LevelFilter)} />
        <span className={panelStyles.spacer} />
        <output className={`${panelStyles.state} ${state.tone}`}>{state.label}</output>
        {/* Named so focus can come back here when a control that was just used goes away */}
        {paused ? (
            <Button small secondary name="follow" onClick={onFollow}>
                Resume
            </Button>
        ) : (
            <Button small secondary name="follow" onClick={onPause}>
                Pause
            </Button>
        )}
        <Checkbox dense label="Wrap" checked={wrap} onChange={({ checked }) => onWrap(checked)} />
        <span className={panelStyles.pair}>
            <Button small secondary onClick={onCopy}>
                {COPY_LABELS[copyState]}
            </Button>
            <Button small secondary onClick={onDownload}>
                Download
            </Button>
        </span>
    </div>
)
