import { Checkbox } from '@dhis2/ui'
import { useCallback, useContext, useState } from 'react'
import type { FC } from 'react'
import { AuthContext } from '../../contexts/auth-context.ts'
import { readStored, writeStored } from '../../utils/storage.ts'

/* Whether a list shows only what the signed-in user owns. The choice is remembered per list, since
 * someone who wants only their instances may still want every database. */
export const useOnlyMine = (storageKey: string) => {
    const { currentUser } = useContext(AuthContext)
    const [onlyMine, setStored] = useState(() => readStored(storageKey) === 'true')

    const setOnlyMine = useCallback(
        (value: boolean) => {
            setStored(value)
            writeStored(storageKey, String(value))
        },
        [storageKey]
    )

    const isShown = useCallback((owner?: { id?: number }) => !onlyMine || owner?.id === currentUser?.id, [onlyMine, currentUser])

    return { onlyMine, setOnlyMine, isShown }
}

/* The same words on every list, so the toggle reads as one control wherever it appears. */
export const OnlyMineFilter: FC<{ checked: boolean; onChange: (checked: boolean) => void }> = ({ checked, onChange }) => (
    <Checkbox dense label="Only mine" checked={checked} onChange={({ checked: next }) => onChange(next)} />
)
