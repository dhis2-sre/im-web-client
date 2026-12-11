import { useCallback, useEffect, useRef, useState } from 'react'

export type CopyState = 'idle' | 'copied' | 'failed'

const SHOWN_MS = 2000

/* Copying with feedback: the state says how the last copy went for a moment, then goes back to idle. Each
 * copy starts that moment over, so a second one soon after the first is still seen to register. A refused
 * clipboard (no permission) fails, and so does an insecure origin, where navigator.clipboard is missing
 * altogether, which is why the call is made inside the promise. */
export const useCopy = () => {
    const [state, setState] = useState<CopyState>('idle')
    const timeout = useRef<ReturnType<typeof setTimeout>>(undefined)

    useEffect(() => () => clearTimeout(timeout.current), [])

    const copy = useCallback((text: string) => {
        const show = (next: CopyState) => {
            clearTimeout(timeout.current)
            setState(next)
            timeout.current = setTimeout(() => setState('idle'), SHOWN_MS)
        }
        return Promise.resolve()
            .then(() => navigator.clipboard.writeText(text))
            .then(
                () => show('copied'),
                () => show('failed')
            )
    }, [])

    return { state, copy }
}
