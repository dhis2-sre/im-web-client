import { useCallback, useRef, useState } from 'react'
import type { LogEntry } from './log-lines.ts'
import { RENDER_LINES } from './log-lines.ts'

// Further than this from the end counts as reading back, which pauses following
const FOLLOW_SLACK_PX = 32

type Snapshot = { total: number; entries: LogEntry[] }

/* Keeps the log's box at its end while lines arrive, and pauses when the reader moves up. While paused it
 * holds what had arrived by then, as it was, so the cap dropping old lines can't empty the view. Holding on
 * to the array is safe since appendCapped always makes a new one rather than changing it. */
export const useFollowScroll = (latest: Snapshot) => {
    const [paused, setPaused] = useState<Snapshot>()
    // How many of the latest lines are drawn, which Show earlier raises
    const [shown, setShown] = useState(RENDER_LINES)
    const box = useRef<HTMLDivElement>(null)
    // Where this code last put the view, so any move up from there is the reader's
    const placedTop = useRef(0)
    // How far the view was from the end before earlier lines went in above it
    const fromEnd = useRef<number | undefined>(undefined)

    /* For a layout effect, so neither the jump to the end nor the restored position flickers. The caller
     * runs it whenever the height of what is in the box changes. */
    const place = useCallback(() => {
        const element = box.current
        if (!element) {
            return
        }
        if (fromEnd.current !== undefined) {
            element.scrollTop = element.scrollHeight - fromEnd.current
            fromEnd.current = undefined
        } else if (!paused) {
            element.scrollTop = element.scrollHeight
        }
        placedTop.current = element.scrollTop
    }, [paused])

    const pause = () => setPaused(latest)
    const resetShown = () => setShown(RENDER_LINES)
    const follow = () => {
        setPaused(undefined)
        resetShown()
    }

    /* Any move up pauses, however slow. Clamping to the end, as when the box grows, isn't one, and the
     * slack only decides whether a view moved some other way is still at the end. */
    const onScroll = () => {
        const element = box.current
        if (!element || paused) {
            return
        }
        const below = element.scrollHeight - element.scrollTop - element.clientHeight
        if (below > FOLLOW_SLACK_PX || (below > 1 && element.scrollTop < placedTop.current - 1)) {
            pause()
        }
    }

    const showEarlier = () => {
        const element = box.current
        if (element) {
            fromEnd.current = element.scrollHeight - element.scrollTop
        }
        setShown(shown + RENDER_LINES)
    }

    return { box, paused, shown, place, pause, follow, onScroll, showEarlier, resetShown }
}
