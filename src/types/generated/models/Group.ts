/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { Cluster } from './Cluster';
import type { User } from './User';
/**
 * Group domain object defining a group
 */
export type Group = {
    adminUsers?: Array<User>;
    cluster?: Cluster;
    clusterId?: number;
    /**
     * ClusterUnreachableReason says why instance manager cannot deploy to the group. It is empty when
     * the cluster of the group can be reached.
     */
    clusterUnreachableReason?: string;
    createdAt?: string;
    deployable?: boolean;
    description?: string;
    hostname?: string;
    id?: number;
    name?: string;
    namespace?: string;
    updatedAt?: string;
    users?: Array<User>;
};

