import type { AnyObject } from 'final-form'
import type { DeploymentNameAvailability } from '../../../types/index.ts'
import { nameReason } from '../../../utils/name-reason.ts'
import { validateDnsLabel } from './validate-dns-label.ts'

type FetchAvailability = (group: string, name: string) => Promise<DeploymentNameAvailability>

/* Final-form runs field validators on every change to any field and only applies the latest run,
 * so answers are cached per group and name, and a run superseded during the debounce never asks.
 * Every answer says how long a name the group allows, so once one has come back a longer name is
 * refused without asking, and onMaxLength lets the field show the count. */
export const createDeploymentNameValidator = (fetchAvailability: FetchAvailability, delay = 300, onMaxLength?: (group: string, maxLength: number) => void) => {
    const answers = new Map<string, string | undefined>()
    const maxLengths = new Map<string, number>()
    let latestRun = 0

    return (name = '', values: { groupName?: string } = {}) => {
        const formatError = validateDnsLabel(name)
        const group = values.groupName
        if (formatError || !group) {
            return formatError
        }

        const maxLength = maxLengths.get(group)
        if (maxLength !== undefined && name.length > maxLength) {
            return `Use ${maxLength} characters or fewer`
        }

        const key = `${group}/${name}`
        if (answers.has(key)) {
            return answers.get(key)
        }

        const run = ++latestRun
        return new Promise<string | undefined>((resolve) => setTimeout(resolve, delay)).then(async () => {
            if (run !== latestRun) {
                return undefined
            }
            try {
                const { available, reason, maxLength } = await fetchAvailability(group, name)
                if (maxLength) {
                    maxLengths.set(group, maxLength)
                    onMaxLength?.(group, maxLength)
                }
                const error = available ? undefined : reason ? nameReason(reason) : "Name isn't available. Choose another."
                answers.set(key, error)
                return error
            } catch {
                return undefined
            }
        })
    }
}

/* A preset being edited keeps its own name in its own group, which the availability check would call taken. */
export const allowOwnName =
    (validate: (name: string, values: AnyObject) => Promise<string | undefined> | string | undefined, own: { name?: string; group?: string } = {}) =>
    (name: string, values: AnyObject) =>
        name === own.name && values.groupName === own.group ? undefined : validate(name, values)
