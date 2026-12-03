/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ComponentStatus } from './ComponentStatus';
export type InstanceComponents = {
    /**
     * ClusterUnreachableReason says why the components could not be listed. It is empty when the
     * cluster of the instance's group can be reached.
     */
    clusterUnreachableReason?: string;
    components?: Array<ComponentStatus>;
    instanceId?: number;
    instanceName?: string;
    stackName?: string;
};

