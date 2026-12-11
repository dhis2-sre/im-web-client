/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { Condition } from './Condition';
/**
 * ParameterGroup is a named section of a stack's parameters, naturally the component the
 * parameters belong to, with a human-readable title.
 */
export type StackParameterGroup = {
    name?: string;
    title?: string;
    when?: Condition;
};

