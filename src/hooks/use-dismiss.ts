import { useEffect } from 'react'
import type { RefObject } from 'react'

/* Dismisses something that opens over the page, such as a menu, on Escape, on a press anywhere outside
 * `inside`, and when focus moves out of it. Listening on the document rather than covering the page means
 * the press that dismisses still reaches what it was aimed at. onDismiss must keep its identity across
 * renders, or the listeners are attached again on every one. */
export const useDismiss = (open: boolean, inside: RefObject<HTMLElement | null>, onDismiss: (reason: 'escape' | 'outside') => void) => {
    useEffect(() => {
        if (!open) {
            return
        }
        const isOutside = (target: EventTarget | null) => !inside.current?.contains(target as Node)
        const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && onDismiss('escape')
        const onPointerDown = (event: PointerEvent) => isOutside(event.target) && onDismiss('outside')
        const onFocusIn = (event: FocusEvent) => isOutside(event.target) && onDismiss('outside')
        document.addEventListener('keydown', onKeyDown)
        document.addEventListener('pointerdown', onPointerDown)
        document.addEventListener('focusin', onFocusIn)
        return () => {
            document.removeEventListener('keydown', onKeyDown)
            document.removeEventListener('pointerdown', onPointerDown)
            document.removeEventListener('focusin', onFocusIn)
        }
    }, [open, inside, onDismiss])
}
