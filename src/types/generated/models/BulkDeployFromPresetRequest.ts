/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { EditInstanceRequest } from './EditInstanceRequest';
export type BulkDeployFromPresetRequest = {
    count?: number;
    description?: string;
    /**
     * Group defaults to the group of the preset
     */
    group?: string;
    /**
     * Instances change the preset's instances the way an edit does, keyed by stack name
     */
    instances?: Record<string, EditInstanceRequest>;
    /**
     * Prefix names the deployments prefix-1 to prefix-count
     */
    prefix?: string;
    ttl?: number;
};

