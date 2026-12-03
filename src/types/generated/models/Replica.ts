/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Replica is a live pod backing a component. Replicas are discovered from the cluster on demand
 * and never persisted.
 */
export type Replica = {
    /**
     * Containers names the pod's containers in the order it declares them, so a client can offer
     * the log of a sidecar rather than only the log of the container which happens to come first.
     */
    containers?: Array<string>;
    createdAt?: string;
    name?: string;
    phase?: string;
    ready?: boolean;
    restarts?: number;
};

