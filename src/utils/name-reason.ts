/* im-manager says why a name can't be used in its own words, lowercase and for developers. These
 * put the reasons it gives in the form's words, and pass anything else through with a capital. */

const FORMAT = 'Use only lowercase letters, numbers and hyphens, starting with a letter and ending with a letter or number'

const maxLength = (reason: string) => reason.match(/must be at most (\d+) characters/)?.[1]

const capitalised = (reason: string) => reason.charAt(0).toUpperCase() + reason.slice(1)

const TAKEN = /^an? (deployment|instance|preset) named ".*" already exists/

/* Why one name can't be used. */
export const nameReason = (reason: string) => {
    const max = maxLength(reason)
    if (max && !reason.includes('lowercase')) {
        return `Use ${max} characters or fewer`
    }
    const taken = reason.match(TAKEN)
    if (taken) {
        return `Another ${taken[1] === 'preset' ? 'preset' : 'instance'} in this group has this name`
    }
    if (reason.includes('lowercase')) {
        return FORMAT
    }
    return capitalised(reason)
}

/* A refused create or save in the form's words when it is about the name, and as the server said it otherwise. */
export const nameRefusal = (message: string) => (message.startsWith('name must ') || TAKEN.test(message) ? nameReason(message) : message)

/* Why a bulk deploy can't number its names from the prefix. Its longest name is prefix-count, so a
 * limit on names is a limit on the prefix less the dash and the largest number. */
export const prefixReason = (reason: string, count: number) => {
    const max = maxLength(reason.replace(/^".*" isn't a valid name: /, ''))
    if (max && !reason.includes('lowercase')) {
        return `Use a prefix of ${Number(max) - `-${count}`.length} characters or fewer`
    }
    if (reason.includes('lowercase')) {
        return FORMAT
    }
    return capitalised(reason)
}
