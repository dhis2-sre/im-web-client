/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { EditInstanceRequest } from './EditInstanceRequest';
/**
 * EditDeploymentRequest is a diff against the deployment, not a snapshot of it. An absent field, an
 * absent stack and an absent parameter all mean unchanged, which is the only contract a form can
 * honour when reads answer with *** in place of every sensitive value.
 */
export type EditDeploymentRequest = {
    description?: string;
    /**
     * Instances are keyed by stack name, the key a deployment's instances are unique by and the only
     * one that can name a companion that does not exist yet.
     */
    instances?: Record<string, EditInstanceRequest>;
    ttl?: number;
};

