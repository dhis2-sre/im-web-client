/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { StackCompanion } from './StackCompanion';
import type { StackEndpoint } from './StackEndpoint';
import type { StackParameter } from './StackParameter';
import type { StackParameterGroup } from './StackParameterGroup';
export type Stack = {
    companions?: Array<StackCompanion>;
    endpoints?: Array<StackEndpoint>;
    name?: string;
    parameterGroups?: Array<StackParameterGroup>;
    parameters?: Array<StackParameter>;
    requires?: Array<Stack>;
};

