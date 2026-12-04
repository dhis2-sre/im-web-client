/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type StackParameter = {
    /**
     * AddOn says this 'true'/'false' parameter switches on an optional part of the instance, to be
     * offered as something to add rather than as one more setting.
     */
    addOn?: boolean;
    /**
     * AllowedValues are the only values the parameter accepts, the same ones deploying or updating
     * an instance validates it against; empty means it is not limited to a list.
     */
    allowedValues?: Array<string>;
    consumed?: boolean;
    defaultValue?: string;
    /**
     * Description says what the parameter is for, in a sentence to show beside it.
     */
    description?: string;
    displayName?: string;
    group?: string;
    /**
     * ImmutableReason says why the parameter cannot be changed once the instance has been deployed;
     * empty means it can.
     */
    immutableReason?: string;
    /**
     * Level says how much attention the parameter needs: "primary" is one most deployments set,
     * "advanced" one whose default most deployments keep.
     */
    level?: 'primary' | 'advanced';
    parameterName?: string;
    priority?: number;
    /**
     * Required says the parameter must have a value for the stack to deploy.
     */
    required?: boolean;
    sensitive?: boolean;
    /**
     * Type says what the parameter's value stands for beyond a string: "boolean" is 'true' or
     * 'false', switching something on or off. Empty means any other value.
     */
    type?: string;
};

