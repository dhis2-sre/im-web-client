import { useCallback, useEffect, useLayoutEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { readStored, writeStored } from '../../utils/storage.ts'

/* A list's filters in the URL, so a filtered list can be shared as a link, and remembered for the tab,
 * so a plain link to the list (the sidebar, a breadcrumb) comes back to them. Per tab rather than for
 * good, so a filter doesn't quietly linger into another day's work. */
export const useSavedSearchParams = (storageKey: string) => {
    const [params, setParams] = useSearchParams()

    /* Arriving with an empty address brings back the tab's last one, before the first paint so the
     * unfiltered list never flashes. A link that names filters wins, and becomes the saved ones. */
    useLayoutEffect(() => {
        const saved = readStored(storageKey, 'session')
        if (params.size === 0 && saved) {
            setParams(saved, { replace: true })
        }
        // Only on arrival: after that, an empty address means the filters were cleared.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
    useEffect(() => writeStored(storageKey, params.toString(), 'session'), [storageKey, params])

    /* Several filters at once. Replacing rather than pushing, so typing a search doesn't leave a history
     * entry per letter. An empty value removes the parameter, so a plain list has a plain address. */
    const update = useCallback(
        (patch: Record<string, string | null>) =>
            setParams(
                (current) => {
                    const next = new URLSearchParams(current)
                    for (const [name, value] of Object.entries(patch)) {
                        if (value) {
                            next.set(name, value)
                        } else {
                            next.delete(name)
                        }
                    }
                    return next
                },
                { replace: true }
            ),
        [setParams]
    )
    const clear = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams])

    return { params, update, clear }
}
