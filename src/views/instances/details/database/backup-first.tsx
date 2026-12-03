import { CheckboxField } from '@dhis2/ui'
import moment from 'moment'
import type { FC } from 'react'
import type { ManagedDatabase } from '../../../databases/managed-database.ts'

/* Reset and restore both discard the instance's data, and nothing can say whether that data has
 * changed, so each offers a backup first and says when the last one was taken. */
export const BackupFirst: FC<{ checked: boolean; onChange: (checked: boolean) => void; backups?: ManagedDatabase[]; disabled?: boolean }> = ({
    checked,
    onChange,
    backups,
    disabled,
}) => {
    const last = backups?.[0]

    return (
        <CheckboxField
            name="backupFirst"
            label="Back up this instance's data first"
            checked={checked}
            onChange={({ checked: next }) => onChange(next)}
            helpText={last ? `Last backup: ${moment(last.createdAt).fromNow()}` : 'Never backed up'}
            disabled={disabled}
        />
    )
}
