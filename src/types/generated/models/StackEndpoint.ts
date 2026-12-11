/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { Condition } from './Condition';
/**
 * An empty suffix is the instance's own address. A condition means the address exists only while it
 * holds over the stack's parameters, as Glowroot's does while DEPLOY_GLOWROOT is on. The suffix is
 * data so a client builds and offers the address from the same declaration the helmfile is checked
 * against, rather than keeping a copy of the template's path.
 */
export type StackEndpoint = {
    pathSuffix?: string;
    when?: Condition;
};

