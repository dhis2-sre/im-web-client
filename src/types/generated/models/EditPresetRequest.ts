/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { EditInstanceRequest } from './EditInstanceRequest';
export type EditPresetRequest = {
    description?: string;
    /**
     * Group moves the preset to the named group
     */
    group?: string;
    instances?: Record<string, EditInstanceRequest>;
    name?: string;
    ttl?: number;
};

