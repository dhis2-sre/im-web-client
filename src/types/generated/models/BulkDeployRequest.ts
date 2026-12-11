/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { SaveInstanceRequest } from './SaveInstanceRequest';
export type BulkDeployRequest = {
    count?: number;
    description?: string;
    group?: string;
    instances?: Array<SaveInstanceRequest>;
    /**
     * Prefix names the deployments prefix-1 to prefix-count
     */
    prefix?: string;
    ttl?: number;
};

