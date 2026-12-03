import moment from 'moment'
import type { Database, DeploymentInstance, Lock } from '../../types/index.ts'

/* Prototype: what the database management prototype needs that im-manager doesn't send yet. The
 * generated types can't be edited, so the proposed fields are added here. /prototype/gaps lists them. */

/* A lock, with when it was taken. On screen a lock is somebody editing the database. */
export type EditingSession = Lock & { createdAt?: string | null }

export type ManagedDatabase = Omit<Database, 'lock'> & {
    lock?: EditingSession | null
    /* When the contents last changed, which a rename doesn't count as, and who changed them. */
    contentUpdatedAt?: string
    contentUpdatedBy?: string | null
    /* How many instances use it, including those in groups the viewer can't see. */
    usedBy?: number
    /* Set on a backup: the instance it was taken from, which may be gone by now. */
    backupOf?: { instanceId: number; instanceName: string; exists: boolean } | null
}

export type UsageInstance = {
    instanceId: number
    deploymentId: number
    name: string
    groupName: string
    owner: string
    /* When the instance's data last came from the database, or was saved to it. */
    seededAt: string
    /* The database has changed since then. */
    stale: boolean
    editing: boolean
}

export type DatabaseUsage = { instances: UsageInstance[]; hidden: number }

/* An instance, with when its data last matched its database and the backup it was last restored from. */
/* PROPOSED: GET /instances/:id/data-size. What the instance's database takes up now (pg_database_size,
 * read in the database pod) and the volume it was given (DATABASE_SIZE). */
export type InstanceDataSize = { usedBytes: number; allocatedBytes: number | null; measuredAt: string }

export type SeededInstance = DeploymentInstance & {
    seededAt?: string
    restoredFrom?: { databaseId: number; name: string; createdAt: string; at: string } | null
}

/* A backup is shown by when it was taken: its file name is an implementation detail. */
export const backupLabel = (backup: Pick<Database, 'createdAt'>) => moment(backup.createdAt).format('D MMM YYYY, HH:mm')

export const instanceCount = (count: number) => `${count} ${count === 1 ? 'instance' : 'instances'}`

/* A record without a file is a save or backup still running, or one that never finished. */
export const hasFile = (database: Pick<Database, 'url'>) => Boolean(database.url)
