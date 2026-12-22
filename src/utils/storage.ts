type Kind = 'local' | 'session'

// Reached for inside the try, since with site data blocked even naming the storage throws
const storage = (kind: Kind) => (kind === 'session' ? sessionStorage : localStorage)

/* Browser storage can be unavailable (blocked site data, some private windows) or full. A value that can't be
 * read counts as never stored, and one that can't be written lasts only until reload, which is no reason to
 * fail whatever the reader was doing. */
export const readStored = (key: string, kind: Kind = 'local'): string | null => {
    try {
        return storage(kind).getItem(key)
    } catch {
        return null
    }
}

export const writeStored = (key: string, value: string | null, kind: Kind = 'local') => {
    try {
        if (value === null) {
            storage(kind).removeItem(key)
        } else {
            storage(kind).setItem(key, value)
        }
    } catch {
        // See above.
    }
}
