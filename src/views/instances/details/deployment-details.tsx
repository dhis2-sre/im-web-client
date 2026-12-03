import { Button, IconClock16, IconClockHistory16, IconFolder16, IconLink16, IconUser16, Tab, TabBar } from '@dhis2/ui'
import { FC, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { MetaFact, MetaLine, MomentFromNow, Page } from '../../../components/index.ts'
import { STACK_NAMES } from '../../../constants.ts'
import { useDeploymentDetails, useLiveComponents } from '../../../hooks/index.ts'
import { Deployment, DeploymentInstanceDeployState } from '../../../types/index.ts'
import { DEPLOYING_REFUSAL, isDeploying } from '../../../utils/deploy-state.ts'
import { endpointUrl } from '../../../utils/stack-endpoints.ts'
import type { SeededInstance } from '../../databases/managed-database.ts'
import { deploymentStatus } from '../list/component-health.ts'
import { ExpiresCell } from '../list/expires-cell.tsx'
import { InstanceActionsMenu } from '../list/instance-actions-menu.tsx'
import { expiresAt } from '../list/instance-filter-rules.ts'
import { InstanceDatabase } from './database/instance-database.tsx'
import { databaseInstance } from './database/use-instance-database.ts'
import styles from './deployment-details.module.css'
import { DeploymentStacks } from './deployment-stacks.tsx'
import { ExtendLifetimeModal } from './extend-lifetime-modal.tsx'
import { InstanceUrl } from './instance-url.tsx'

/* When it goes away leads, since that is what people check most. DHIS2's address comes last with its
 * buttons, and is left out for a deployment without the stack or a group without a hostname. */
const detailItems = (deployment: Deployment): Record<string, ReactNode> => {
    const dhis2 = deployment.instances?.find((instance) => instance.stackName === STACK_NAMES.DHIS2)
    return {
        expires: (
            <MetaFact icon={<IconClock16 />}>
                <ExpiresCell deployment={deployment} prefix={expiresAt(deployment) < Date.now() ? 'Expired' : 'Expires'} />
            </MetaFact>
        ),
        owner: <MetaFact icon={<IconUser16 />}>Owned by {deployment.user.email}</MetaFact>,
        updated: (
            <MetaFact icon={<IconClockHistory16 />}>
                Updated <MomentFromNow date={deployment.updatedAt} />
            </MetaFact>
        ),
        group: <MetaFact icon={<IconFolder16 />}>{deployment.groupName}</MetaFact>,
        url: dhis2 && deployment.group?.hostname && (
            <MetaFact icon={<IconLink16 />}>
                <InstanceUrl url={endpointUrl(deployment.group, dhis2.name)} />
            </MetaFact>
        ),
    }
}

type DetailsTab = 'stacks' | 'data'

export const DeploymentDetails: FC = () => {
    const navigate = useNavigate()
    const { id } = useParams()
    const [searchParams, setSearchParams] = useSearchParams()
    const [{ data: deployment, error, loading }, refetch] = useDeploymentDetails()
    /* The stacks, the status beside the name and the actions share the one query: it asks the
     * cluster about every component of every instance, and the actions need it to know whether
     * anything can be backed up. */
    const components = useLiveComponents(Number(id))
    const [extending, setExtending] = useState(false)
    /* The stack that carries the database, and the component in it that holds the data, so a reset
     * to the database leaves the other components alone. */
    const withDatabase = databaseInstance(deployment?.instances as SeededInstance[] | undefined)
    const resetSelector = components.instances
        ?.find((candidate) => candidate.instanceId === withDatabase?.id)
        ?.components.find((component) => component.supportedOperations.includes('reset'))?.name
    /* The page opens on Stacks. Data is a tab only for an instance with a database; without one there is nothing to switch to. */
    const tab: DetailsTab = withDatabase && searchParams.get('tab') === 'data' ? 'data' : 'stacks'
    const showTab = (next: DetailsTab) =>
        setSearchParams(
            (params) => {
                if (next === 'stacks') {
                    params.delete('tab')
                } else {
                    params.set('tab', next)
                }
                return params
            },
            { replace: true }
        )

    return (
        <Page
            parent={{ label: 'Instances', to: '/instances' }}
            title={deployment?.name}
            description={deployment?.description || undefined}
            status={deployment && deploymentStatus((deployment.instances ?? []) as DeploymentInstanceDeployState[], components.instances)}
            band
            actions={
                deployment &&
                /* Edit stays a button; the rest fold into a menu beside it once they would crowd the name. */
                ((fits: boolean) => (
                    <>
                        <span title={isDeploying(deployment) ? DEPLOYING_REFUSAL : undefined}>
                            <Button small primary disabled={isDeploying(deployment)} onClick={() => navigate(`/instances/${deployment.id}/edit`)}>
                                Edit
                            </Button>
                        </span>
                        <InstanceActionsMenu
                            deployment={deployment}
                            components={components.instances}
                            includeEdit={false}
                            includePgAdmin={false}
                            buttons={fits}
                            onExtend={() => setExtending(true)}
                            onChanged={() => void refetch()}
                            onDeleted={() => navigate('/instances')}
                        />
                    </>
                ))
            }
            loading={loading && !deployment}
            error={error && !deployment ? { title: "Couldn't load the instance", description: error.message } : undefined}
            summary={deployment && <MetaLine items={detailItems(deployment)} />}
        >
            {deployment && withDatabase && (
                <div className={styles.tabStrip}>
                    <TabBar>
                        <Tab selected={tab === 'stacks'} onClick={() => showTab('stacks')}>
                            Stacks
                        </Tab>
                        <Tab selected={tab === 'data'} onClick={() => showTab('data')}>
                            Data
                        </Tab>
                    </TabBar>
                </div>
            )}
            {deployment && tab === 'stacks' && <DeploymentStacks deployment={deployment} components={components} />}
            {deployment && withDatabase && tab === 'data' && (
                <InstanceDatabase deployment={deployment} instance={withDatabase} resetSelector={resetSelector} hideTitle onChanged={() => void refetch()} />
            )}
            {deployment && extending && <ExtendLifetimeModal deployment={deployment} onClose={() => setExtending(false)} onExtended={() => void refetch()} />}
        </Page>
    )
}
