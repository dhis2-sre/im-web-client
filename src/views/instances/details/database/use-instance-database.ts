import { useCallback, useEffect, useRef } from 'react'
import { useAuthAxios } from '../../../../hooks/index.ts'
import { hasFile } from '../../../databases/managed-database.ts'
import type { InstanceDataSize, ManagedDatabase, SeededInstance } from '../../../databases/managed-database.ts'
import { DATABASE_ID } from '../../parameters.ts'

/* The instance of a deployment that carries the database, if any does. */
export const databaseInstance = (instances: SeededInstance[] | undefined) =>
    instances?.find((instance) => {
        const value = instance.parameters?.[DATABASE_ID]?.value
        return Boolean(value) && value !== '0'
    })

/* The database an instance uses, with whoever is editing it, how much room the instance's data
 * takes up, and the instance's backups. A backup is
 * written in the background, so the list is asked again until every backup has its file. */
export const useInstanceDatabase = (instance: SeededInstance) => {
    const databaseId = instance.parameters?.[DATABASE_ID]?.value
    const [{ data: database, error }, refetchDatabase] = useAuthAxios<ManagedDatabase>(`/databases/${databaseId}`, { useCache: false, autoCatch: true })
    const [{ data: backups }, refetchBackups] = useAuthAxios<ManagedDatabase[]>(`/instances/${instance.id}/backups`, { useCache: false, autoCatch: true })
    const [{ data: size }, refetchSize] = useAuthAxios<InstanceDataSize>(`/instances/${instance.id}/data-size`, { useCache: false, autoCatch: true })

    const refetch = useCallback(() => {
        void refetchDatabase()
        void refetchBackups()
        void refetchSize()
    }, [refetchDatabase, refetchBackups, refetchSize])

    /* Something outside these panels, such as the page header's rebuild, can change the instance's data
     * and take a backup. The instance's timestamps move when that happens, and they are how the panels
     * learn of it. The ref starts at the first render's timestamps, because the requests already run on
     * mount, and comparing them rather than counting renders keeps a new refetch function (the database
     * changed) or StrictMode's second mount from asking again. */
    const timestamps = `${instance.seededAt ?? ''}|${instance.updatedAt ?? ''}`
    const seenTimestamps = useRef(timestamps)
    useEffect(() => {
        if (seenTimestamps.current === timestamps) {
            return
        }
        seenTimestamps.current = timestamps
        refetch()
    }, [timestamps, refetch])

    const writing = backups?.some((backup) => !hasFile(backup)) ?? false
    useEffect(() => {
        if (!writing) {
            return
        }
        const timer = setInterval(() => void refetchBackups(), 2000)
        return () => clearInterval(timer)
    }, [writing, refetchBackups])

    /* axios-hooks keeps the last answer while the next is in flight, so right after the instance moves
     * to another database this could still be the old one. */
    const current = database && String(database.id) === String(databaseId) ? database : undefined

    return { database: current, backups, size, error, refetch }
}
