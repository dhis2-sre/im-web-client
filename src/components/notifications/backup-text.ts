import type { NotificationEvent } from '../../utils/visible-notifications.ts'

const BACKUP_NAME = /^backups\/([^/]+)\//

/* A backup is an ordinary database saved under backups/<instance>/<timestamp>.pgc, so its save
 * notification names the instance it backs up rather than the file. Returns undefined for any
 * other database, whose notification keeps its usual wording. */
export const backupText = (databaseName: string, status: NotificationEvent['data']['status']) => {
    const instanceName = BACKUP_NAME.exec(databaseName)?.[1]
    if (!instanceName) {
        return undefined
    }
    switch (status) {
        case 'started':
            return `Backing up ${instanceName}…`
        case 'success':
            return `Backed up ${instanceName}`
        case 'error':
            return `Couldn't back up ${instanceName}`
    }
}
