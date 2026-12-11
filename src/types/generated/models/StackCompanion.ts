/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { Condition } from './Condition';
/**
 * StackCompanionResponse names a stack that can be deployed alongside this one. Like Requires it
 * carries only the name, so a client fetches that stack to learn its parameters. When it has a
 * condition, the companion applies only while that condition holds over this stack's parameters.
 */
export type StackCompanion = {
    name?: string;
    when?: Condition;
};

