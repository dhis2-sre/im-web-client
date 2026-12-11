/* Hand-written types for the deploy events streamed over SSE, which the swagger doesn't describe. */

/* An event published while a deployment deploys. Events carrying an instanceId are that instance's
 * progress and are not persisted; the one without is the outcome of the deploy as a whole. */
export type DeploymentEventData = {
    status: 'started' | 'success' | 'error'
    deploymentId: number
    deploymentName: string
    instanceId?: number
    stackName?: string
    error?: string
}
