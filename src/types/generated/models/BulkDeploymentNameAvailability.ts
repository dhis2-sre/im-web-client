/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type BulkDeploymentNameAvailability = {
    /**
     * FirstAvailable is the first of prefix-1 to prefix-maxCount that is a valid name and free in the group, whatever the count, so a client can suggest a numbered name. It is left out when there is none.
     */
    firstAvailable?: string;
    /**
     * MaxCount is the most deployments one bulk deploy creates.
     */
    maxCount?: number;
    /**
     * MaxPrefixLength is the longest prefix the group allows for the requested count, so a form can count and cap what is typed.
     */
    maxPrefixLength?: number;
    names?: Array<string>;
    reason?: string;
    taken?: Array<string>;
};

