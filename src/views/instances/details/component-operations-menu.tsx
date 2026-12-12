import type { FC } from 'react'
import { ActionsMenu, useActionAlert } from '../../../components/index.ts'
import { useAuthAxios } from '../../../hooks/index.ts'
import { InstanceComponent, InstanceComponentReplica } from '../../../types/index.ts'
import { grafanaLogsUrl } from '../../../utils/grafana-logs.ts'

export const ComponentOperationsMenu: FC<{
    instanceId: number
    component: InstanceComponent
    replica?: InstanceComponentReplica
    /* For a replica listed under its component: only what acts on that one replica, since the
     * component's row already offers what acts on all of them. */
    replicaOnly?: boolean
    namespace?: string
    instanceName?: string
    groupId?: number
    onChanged: () => void
    onShowLogs: (replica: InstanceComponentReplica) => void
}> = ({ instanceId, component, replica, replicaOnly, namespace, instanceName, groupId, onChanged, onShowLogs }) => {
    const alert = useActionAlert()
    const [, execute] = useAuthAxios({ method: 'PUT', url: '' }, { manual: true, autoCancel: false })

    const grafanaUrl = grafanaLogsUrl({ namespace, instanceName, groupId, component: component.name })
    const supports = (operation: string) => component.supportedOperations.includes(operation) && (!replicaOnly || operation === 'logs')

    const act = (action: 'restart') => async () => {
        try {
            await execute({ url: `/instances/${instanceId}/${action}`, params: { selector: component.name } })
            alert.success(`Restarting ${component.name}…`)
            onChanged()
        } catch (error) {
            console.error(error)
            alert.error(`Couldn't ${action} ${component.name}`)
        }
    }

    return (
        <ActionsMenu
            label={`Actions for ${replica?.name ?? component.name}`}
            dataTest={`component-operations-${component.name}`}
            items={[
                /* Only restarting the whole instance asks first: one component restarting takes nothing down for anyone else. */
                supports('restart') && { label: 'Restart', onClick: act('restart') },
                /* Prototype: resetting and backing up moved to the Database and Backups panels above the stacks. */
                supports('logs') && replica && { label: 'Logs', onClick: () => onShowLogs(replica) },
                !replicaOnly && grafanaUrl && { label: 'Logs in Grafana', onClick: () => void window.open(grafanaUrl, '_blank', 'noopener,noreferrer') },
            ]}
        />
    )
}
