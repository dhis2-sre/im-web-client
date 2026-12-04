/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Condition is a declarative predicate over an instance's parameters: it holds when the named
 * parameter has the given value. Being data rather than code, the same condition both gates a
 * component's presence on the backend and is served to clients, so forms can react to parameter
 * edits without a round trip and cannot disagree with the backend about when something exists.
 */
export type Condition = {
    equals?: string;
    parameter?: string;
};

