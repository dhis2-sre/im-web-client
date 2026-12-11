/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { SaveInstanceRequest } from './SaveInstanceRequest';
export type SaveDeploymentRequest = {
    description?: string;
    group?: string;
    /**
     * Instances are created with the deployment in one transaction, each validated the way saving an instance validates it, so a refused instance leaves no deployment behind. Without them the deployment is created empty.
     */
    instances?: Array<SaveInstanceRequest>;
    name?: string;
    ttl?: number;
};

