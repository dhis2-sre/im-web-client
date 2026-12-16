import { CheckboxFieldFF } from '@dhis2/ui'
import moment from 'moment'
import { useEffect } from 'react'
import type { FC } from 'react'
import { Field, useField, useForm } from 'react-final-form'
import { useMatch } from 'react-router-dom'
import { useAuthAxios } from '../../../hooks/index.ts'
import type { ManagedDatabase } from '../../databases/managed-database.ts'
import { DATABASE_ID } from '../parameters.ts'

/* A form value of its own rather than a stack parameter, so it is never sent as one: once the
 * instance exists, the form takes the lock for it. */
export const EDIT_DATABASE = 'editDatabase'

/* Using a database and being allowed to save over it are two things, and most people only want the
 * first, so this is one unticked box under the database rather than a choice everyone has to make.
 * Only the new instance form offers it: a preset doesn't store it, and an edit can't change the
 * database. When someone else is editing the database the box says who, and what is still possible. */
export const EditDatabaseCheckbox: FC<{ stackId: string }> = ({ stackId }) => {
    const isNewInstance = useMatch('/instances/new')
    const form = useForm()
    const {
        input: { value: databaseId },
    } = useField(`${stackId}.${DATABASE_ID}`, { subscription: { value: true } })
    const [{ data }] = useAuthAxios<ManagedDatabase>(`/databases/${databaseId}`, { manual: !isNewInstance || !databaseId, useCache: false, autoCatch: true })
    /* axios-hooks keeps the last answer while the next is in flight, so this may still be the database picked before. */
    const database = data && String(data.id) === String(databaseId) ? data : undefined
    const session = database?.lock

    useEffect(() => {
        if (session) {
            form.change(EDIT_DATABASE, false)
        }
    }, [session, form])

    if (!isNewInstance || !database) {
        return null
    }

    return (
        <Field
            name={EDIT_DATABASE}
            type="checkbox"
            component={CheckboxFieldFF}
            label="I'll be saving changes to this database"
            disabled={Boolean(session)}
            helpText={
                session
                    ? `${session.user?.email || 'Someone'} is editing it from ${session.instance?.name || 'another instance'}${session.createdAt ? `, since ${moment(session.createdAt).fromNow()}` : ''}. You can still use this database, and save your changes as a new one.`
                    : `Lets this instance save over ${database.name}. Only one instance can do this at a time. You can also turn it on later.`
            }
        />
    )
}
