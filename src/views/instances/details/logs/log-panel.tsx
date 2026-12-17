import { Button } from '@dhis2/ui'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FC, MouseEvent } from 'react'
import { useCopy } from '../../../../hooks/index.ts'
import { useDebouncedState } from '../../../../hooks/use-debounce-state.ts'
import type { InstanceComponent } from '../../../../types/index.ts'
import type { StreamStatus } from './log-connection.ts'
import { createMatcher, linesText, RENDER_LINES } from './log-lines.ts'
import type { LevelFilter } from './log-lines.ts'
import styles from './log-panel.module.css'
import { LogRow } from './log-row.tsx'
import { count, LogSourceBar, LogViewBar } from './log-toolbars.tsx'
import { useFollowScroll } from './use-follow-scroll.ts'
import { useLogStream } from './use-log-stream.ts'

const STATUS_LABELS: Record<StreamStatus, string> = {
    connecting: 'Connecting…',
    live: 'Live',
    waiting: 'Waiting',
    reconnecting: 'Reconnecting…',
    error: 'Not connected',
}
// Long enough to switch tabs while something starts up and come back to all of it
const HIDDEN_GRACE_MS = 10 * 60_000

/* A component's log, followed live: the Logs tab of the component drawer. It stays mounted while another
 * tab is showing, so the reader's choices survive, but streams only while it is the one in sight. */
export const LogPanel: FC<{
    instanceId: number
    component: InstanceComponent
    initialReplica: string
    grafanaUrl?: string
    active: boolean
    // When the drawer opened on this tab or a replica's Logs button did; from the tab bar, focus stays there
    focusFilter: boolean
}> = ({ instanceId, component, initialReplica, grafanaUrl, active, focusFilter }) => {
    // The replica the reader chose, and the one actually streamed, which differ once the chosen one is replaced
    const [picked, setPicked] = useState(initialReplica)
    const [replica, setReplica] = useState(initialReplica)
    // Empty means whichever container the API picks, the first one the pod declares
    const [container, setContainer] = useState('')
    const [tail, setTail] = useState(1000)
    const filter = useDebouncedState({ initialValue: '' })
    const [level, setLevel] = useState<LevelFilter>('all')
    const [wrap, setWrap] = useState(true)
    const { state: copyState, copy } = useCopy()

    /* A pod replaced after a crash takes its name with it, and asking for that name again would only get a 404.
     * Switching here, during render, means no request is ever made for it. The reset key stays on the picked
     * one, so the lines stay and the stream marks the switch with a divider. */
    if (component.replicas.length > 0 && !component.replicas.some(({ name }) => name === replica)) {
        setReplica(component.replicas[0].name)
    }

    const selected = component.replicas.find(({ name }) => name === replica)
    // A log left open in a background browser tab would otherwise stream for hours with nobody reading it
    const [away, setAway] = useState(false)
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined
        const onChange = () => {
            clearTimeout(timer)
            if (document.hidden) {
                timer = setTimeout(() => setAway(true), HIDDEN_GRACE_MS)
            } else {
                setAway(false)
            }
        }
        onChange()
        document.addEventListener('visibilitychange', onChange)
        return () => {
            clearTimeout(timer)
            document.removeEventListener('visibilitychange', onChange)
        }
    }, [])
    const { entries, total, dropped, status, error, retry } = useLogStream(
        { instanceId, selector: component.name, replica, container: container || undefined, tail },
        selected?.restarts ?? 0,
        { resetKey: `${picked}|${container}|${tail}`, active: active && !away }
    )

    const { box, paused, shown, place, pause, follow, onScroll, showEarlier, resetShown } = useFollowScroll({ total, entries })
    const held = paused ? paused.entries : entries
    const matcher = useMemo(() => createMatcher(filter.debouncedValue, level), [filter.debouncedValue, level])
    const visible = useMemo(() => (matcher ? held.filter(matcher) : held), [held, matcher])
    const lineCount = useMemo(() => held.reduce((sum, { kind }) => (kind === 'line' ? sum + 1 : sum), 0), [held])
    const drawn = useMemo(() => (visible.length > shown ? visible.slice(visible.length - shown) : visible), [visible, shown])
    const needle = filter.debouncedValue.toLowerCase()

    const controls = useRef<HTMLDivElement>(null)
    // drawn, wrap and status are here as triggers: each changes the height of what is in the box
    useLayoutEffect(place, [place, drawn, wrap, status])

    /* Try again, Show earlier and the new-lines pill go away once used, and focus would fall out of the
     * drawer's trap to the page behind, so it moves to Pause or Resume instead. */
    const used = useRef<HTMLElement>(undefined)
    useEffect(() => {
        if (used.current && !used.current.isConnected) {
            controls.current?.querySelector<HTMLElement>('button[name="follow"]')?.focus()
        }
        used.current = undefined
    })
    const leaving = (event: MouseEvent<HTMLElement>) => {
        used.current = event.currentTarget
    }

    const setQuery = (value: string) => {
        filter.setValue(value)
        resetShown()
    }
    const clearFilter = () => {
        setQuery('')
        setLevel('all')
    }

    const download = () => {
        // The same lines Copy takes: what the filter and a pause leave in view, not the stream behind them
        const url = URL.createObjectURL(new Blob([linesText(visible)], { type: 'text/plain' }))
        const link = document.createElement('a')
        link.href = url
        link.download = container ? `${replica}-${container}.log` : `${replica}.log`
        link.click()
        setTimeout(() => URL.revokeObjectURL(url))
    }

    const isPaused = paused && (status === 'live' || status === 'reconnecting')
    const label = isPaused ? 'Paused' : STATUS_LABELS[status]
    const liveTone = status === 'live' ? styles.live : ''
    const tone = isPaused ? styles.paused : liveTone
    const empty = entries.length === 0
    const earlier = Math.min(RENDER_LINES, visible.length - drawn.length)
    const statusMessage = () => {
        if (status === 'waiting') {
            return (
                <>
                    <b>{component.name} is still starting up.</b> Logs will appear here when the container starts.
                </>
            )
        }
        if (status === 'error') {
            return (
                <>
                    <b>Couldn&apos;t load the log</b> {error}
                    <Button
                        small
                        secondary
                        onClick={(_, event) => {
                            leaving(event)
                            retry()
                        }}
                    >
                        Try again
                    </Button>
                </>
            )
        }
        return undefined
    }
    const message = statusMessage()

    return (
        <div className={styles.root} hidden={!active}>
            <LogSourceBar
                component={component}
                replica={replica}
                container={container}
                tail={tail}
                onReplica={(name) => {
                    setPicked(name)
                    setReplica(name)
                    setContainer('')
                    follow()
                }}
                onContainer={(name) => {
                    setContainer(name)
                    follow()
                }}
                onTail={(lines) => {
                    setTail(lines)
                    follow()
                }}
            />
            <LogViewBar
                ref={controls}
                focusFilter={focusFilter}
                query={filter.liveValue}
                onQuery={setQuery}
                matched={filter.debouncedValue ? { visible: visible.length, lines: lineCount } : undefined}
                level={level}
                onLevel={(next) => {
                    setLevel(next)
                    resetShown()
                }}
                state={{ label, tone }}
                paused={paused !== undefined}
                onPause={pause}
                onFollow={follow}
                wrap={wrap}
                onWrap={setWrap}
                copyState={copyState}
                onCopy={() => copy(linesText(visible))}
                onDownload={download}
            />
            <div className={styles.frame}>
                <div ref={box} className={wrap ? `${styles.log} ${styles.wrap}` : styles.log} onScroll={onScroll}>
                    {dropped > 0 && (
                        <p className={styles.note}>
                            Showing the most recent lines only.{' '}
                            {grafanaUrl ? (
                                <a href={grafanaUrl} target="_blank" rel="noopener noreferrer">
                                    Older lines are in Grafana
                                </a>
                            ) : (
                                'Older lines are in Grafana'
                            )}
                        </p>
                    )}
                    {earlier > 0 && (
                        <div className={styles.earlier}>
                            <Button
                                small
                                secondary
                                onClick={(_, event) => {
                                    leaving(event)
                                    showEarlier()
                                }}
                            >
                                Show {count(earlier, 'earlier line', 'earlier lines')}
                            </Button>
                        </div>
                    )}
                    <div className={styles.rows}>
                        {drawn.map((entry) => (
                            <LogRow key={entry.id} entry={entry} needle={needle} />
                        ))}
                    </div>
                    {empty && (status === 'connecting' || status === 'reconnecting') && <p className={styles.quiet}>{STATUS_LABELS[status]}</p>}
                    {empty && message && <div className={styles.empty}>{message}</div>}
                    {visible.length === 0 && held.length > 0 && (
                        <div className={styles.empty}>
                            <b>No lines match</b>
                            <Button small secondary onClick={clearFilter}>
                                Clear filter
                            </Button>
                        </div>
                    )}
                </div>
                {paused && total > paused.total && (
                    // A plain button rather than a ui one: a quiet note over the log that also resumes, not an action to compete with the bar
                    <button
                        type="button"
                        className={styles.pill}
                        onClick={(event) => {
                            leaving(event)
                            follow()
                        }}
                    >
                        ↓ {count(total - paused.total, 'new line', 'new lines')}
                    </button>
                )}
            </div>
            {!empty && message && <div className={styles.endbar}>{message}</div>}
        </div>
    )
}
