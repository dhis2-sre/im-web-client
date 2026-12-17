import { useEffect, useState } from 'react'
import { createLogConnection, EMPTY_VIEW } from './log-connection.ts'
import type { LogView, StreamStatus } from './log-connection.ts'
import type { LogEntry } from './log-lines.ts'
import type { LogSource } from './log-stream.ts'

export const useLogStream = (
    source: LogSource,
    restarts: number,
    // Off while the log is out of sight: the stream stops, and starting again keeps what was held
    { resetKey, active = true }: { resetKey: string; active?: boolean }
): {
    entries: LogEntry[]
    total: number
    dropped: number
    status: StreamStatus
    error?: string
    retry: () => void
} => {
    const [view, setView] = useState<LogView>(EMPTY_VIEW)
    // Creating it has no side effects, so StrictMode calling this twice is harmless
    const [connection] = useState(() => createLogConnection(setView))
    const { instanceId, selector, replica, container, tail } = source

    // Declared first so a reconnect in the same commit sees the new count
    useEffect(() => connection.setRestarts(restarts), [connection, restarts])

    // The drawer rebuilds source every render, so its fields are the dependencies, not the object
    useEffect(() => {
        if (!active) {
            return
        }
        connection.start({ instanceId, selector, replica, container, tail }, resetKey)
        return connection.stop
    }, [connection, active, resetKey, instanceId, selector, replica, container, tail])

    return { ...view, retry: connection.retry }
}
